// Type-only: the Lambda client is loaded on first render (see loadLambdaClient).
import type { RenderMediaOnLambdaOutput } from "@remotion/lambda/client";
import { MAIN_COMPOSITION_ID } from "@/lib/remotion/composition-config";
import type { MainVideoInputProps } from "@/lib/remotion/types";
import { masterRenderedVideo, masteringEnabled } from "@/lib/audio-mastering/client";
import { reviewBeforeRender } from "@/lib/video-quality/gates";
import { permanentStepError, stepErrorKind } from "@/lib/video-workflow/errors";
import { findWorkflowJob, recordWorkflowJob, type WorkflowJobKey } from "@/lib/video-workflow/jobs";
import { isStepPending, pauseIfStepDeadlineNear } from "@/lib/video-workflow/step-deadline";

const DEFAULT_POLL_INTERVAL_MS = 2_000;
/**
 * Remotion's Lambda client (~2.8 MB) cost ~100 ms of the executor Worker's
 * startup; with the ElevenLabs SDK it pushed startup past Cloudflare's CPU
 * limit (deploy error 10021). Load it on first render instead.
 */
function loadLambdaClient() {
  return import("@remotion/lambda/client");
}

const DEFAULT_MAX_WAIT_MS = 45 * 60 * 1000;

/**
 * How many frames each Lambda worker handles. Bigger value = fewer concurrent
 * workers per render (less AWS concurrency pressure, less likely to hit
 * "Rate Exceeded"), but each worker is busy longer and must fit inside the
 * function's timeout.
 *
 * Deploy with enough ephemeral disk for OffthreadVideo source caching. Stock
 * renders can touch multiple hosted MP4s in one chunk, so the package script
 * uses 8192MB disk instead of the low 2048MB default.
 */
const DEFAULT_FRAMES_PER_LAMBDA = 120;
const RENDER_DELAY_TIMEOUT_MS = 120_000;
// Final video mastering can take up to 240s after the render finishes.
const MASTERING_RESERVE_MS = 270_000;

// Note: Remotion enforces that you set EITHER `framesPerLambda` OR
// `concurrency` (not both). We picked `framesPerLambda` because it produces
// deterministic chunk sizes and pairs directly with the worker timeout.
// The effective parallel-worker count is roughly `durationInFrames / framesPerLambda`
// (e.g. 1800-frame video / 240 = ~8 parallel workers).

export type LambdaRenderHandle = {
  renderId: string;
  bucketName: string;
  functionName: string;
  region: string;
};

export type LambdaRenderResult = {
  mastering?: import("@/lib/audio-mastering/contract").MasteringReport;
  outputUrl: string;
  bucketName: string;
  outKey: string | null;
  outputSizeInBytes: number | null;
};

function isLambdaRenderHandle(value: unknown): value is LambdaRenderHandle {
  const v = value as Partial<LambdaRenderHandle> | null;
  return Boolean(v && typeof v.renderId === "string" && typeof v.bucketName === "string"
    && typeof v.functionName === "string" && typeof v.region === "string");
}

/** Thrown when AWS responds with a transient throttling / rate-limit error. */
export class LambdaRateLimitError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "LambdaRateLimitError";
  }
}

/**
 * The render itself died (fatal chunk error, mid-render throttling). Polling
 * the same renderId again can never succeed, so this is permanent for the
 * wait step; the orchestrator starts a fresh render instead.
 */
export const RENDER_FAILED_PREFIX = "Lambda render failed:";

export function isRenderFailedMessage(message: string): boolean {
  return message.includes(RENDER_FAILED_PREFIX);
}

/** Heuristic — true if the error message looks like an AWS throttling error. */
function isRateLimitError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const message = `${error.message ?? ""}`.toLowerCase();
  return (
    message.includes("rate exceeded") ||
    message.includes("rateexceeded") ||
    message.includes("toomanyrequests") ||
    message.includes("too many requests") ||
    message.includes("aws concurrency limit reached") ||
    message.includes("throttlingexception") ||
    message.includes("provisionedconcurrencyconfignotfoundexception")
  );
}

function readLambdaEnv(): {
  region: string;
  functionName: string;
  serveUrl: string;
  pollIntervalMs: number;
  maxWaitMs: number;
  framesPerLambda: number;
  accessKeyId: string | undefined;
  secretAccessKey: string | undefined;
} {
  const region = process.env.REMOTION_AWS_REGION ?? process.env.AWS_REGION;
  const functionName = process.env.REMOTION_FUNCTION_NAME;
  const serveUrl = process.env.REMOTION_SERVE_URL;

  if (!region) {
    throw new Error("Missing REMOTION_AWS_REGION (or AWS_REGION).");
  }
  if (!functionName) {
    throw new Error("Missing REMOTION_FUNCTION_NAME.");
  }
  if (!serveUrl) {
    throw new Error("Missing REMOTION_SERVE_URL.");
  }

  const pollIntervalMs = Number(process.env.REMOTION_POLL_INTERVAL_MS ?? DEFAULT_POLL_INTERVAL_MS);
  const maxWaitMs = Number(process.env.REMOTION_RENDER_MAX_WAIT_MS ?? DEFAULT_MAX_WAIT_MS);
  const framesPerLambda = Number(
    process.env.REMOTION_FRAMES_PER_LAMBDA ?? DEFAULT_FRAMES_PER_LAMBDA,
  );

  return {
    region,
    functionName,
    serveUrl,
    pollIntervalMs: Number.isFinite(pollIntervalMs) ? pollIntervalMs : DEFAULT_POLL_INTERVAL_MS,
    maxWaitMs: Number.isFinite(maxWaitMs) ? maxWaitMs : DEFAULT_MAX_WAIT_MS,
    framesPerLambda: Number.isFinite(framesPerLambda) && framesPerLambda > 0
      ? Math.floor(framesPerLambda)
      : DEFAULT_FRAMES_PER_LAMBDA,
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    // Support either AWS_SECRET_ACCESS_KEY or the Remotion-prefixed variant
    // that the user has in their .env.local.
    secretAccessKey:
      process.env.AWS_SECRET_ACCESS_KEY ??
      process.env.REMOTION_AWS_SECRET_ACCESS_KEY,
  };
}

/** Apply AWS creds into env before calling the Lambda client (it reads process.env). */
function ensureAwsCredsInEnv(env: ReturnType<typeof readLambdaEnv>): void {
  if (env.accessKeyId && !process.env.REMOTION_AWS_ACCESS_KEY_ID) {
    process.env.REMOTION_AWS_ACCESS_KEY_ID = env.accessKeyId;
  }
  if (env.secretAccessKey) {
    if (!process.env.REMOTION_AWS_SECRET_ACCESS_KEY) {
      process.env.REMOTION_AWS_SECRET_ACCESS_KEY = env.secretAccessKey;
    }
    if (!process.env.AWS_SECRET_ACCESS_KEY) {
      process.env.AWS_SECRET_ACCESS_KEY = env.secretAccessKey;
    }
  }
  if (env.region && !process.env.AWS_REGION) {
    process.env.AWS_REGION = env.region;
  }
}

/**
 * Pipeline v2 encoding: near-lossless JPEG frames (default 80 adds visible
 * blocking before H.264 even starts), a lower CRF so the upload survives the
 * platforms' re-encode, and explicit BT.709 colour so phones don't shift it.
 * Legacy renders keep Remotion's defaults.
 */
export function v2EncodingOptions(inputProps: MainVideoInputProps) {
  if (inputProps.pipelineVersion !== 2) return {};
  return {
    jpegQuality: 95,
    crf: 17,
    x264Preset: "medium" as const,
    colorSpace: "bt709" as const,
  };
}

export async function triggerRemotionRender(params: {
  inputProps: MainVideoInputProps;
  outName: string;
  /** Records the render so a retried trigger returns it instead of paying twice. */
  job?: WorkflowJobKey;
}): Promise<LambdaRenderHandle> {
  if (params.job) {
    const recorded = await findWorkflowJob(params.job);
    if (recorded?.data && isLambdaRenderHandle(recorded.data)) return recorded.data;
  }
  await reviewBeforeRender(params.outName, params.inputProps);
  const env = readLambdaEnv();
  ensureAwsCredsInEnv(env);
  const { renderMediaOnLambda } = await loadLambdaClient();

  try {
    const out: RenderMediaOnLambdaOutput = await renderMediaOnLambda({
      region: env.region as Parameters<typeof renderMediaOnLambda>[0]["region"],
      functionName: env.functionName,
      serveUrl: env.serveUrl,
      composition: MAIN_COMPOSITION_ID,
      inputProps: params.inputProps as unknown as Record<string, unknown>,
      codec: "h264",
      imageFormat: "jpeg",
      privacy: "public",
      downloadBehavior: { type: "download", fileName: params.outName },
      // AWS / Remotion-side retries on throttled chunk invocations.
      maxRetries: 3,
      // Remote stock/presenter MP4s can take longer than the 30s default
      // delayRender window to reach their first frame inside a chunk.
      timeoutInMilliseconds: RENDER_DELAY_TIMEOUT_MS,
      // Bigger chunks → fewer parallel workers (less AWS concurrency
      // pressure). Remotion forbids passing `concurrency` together with this,
      // so this single value is the lever for "Rate Exceeded" mitigation.
      framesPerLambda: env.framesPerLambda,
      ...v2EncodingOptions(params.inputProps),
    });

    const handle: LambdaRenderHandle = {
      renderId: out.renderId,
      bucketName: out.bucketName,
      functionName: env.functionName,
      region: env.region,
    };
    if (params.job) {
      await recordWorkflowJob(params.job, {
        provider: "remotion_lambda",
        externalId: handle.renderId,
        modelId: handle.functionName,
        data: handle,
      });
    }
    return handle;
  } catch (error) {
    // Make rate-limit failures retriable instead of treating them as fatal.
    if (isRateLimitError(error)) {
      throw new LambdaRateLimitError(
        `AWS Lambda throttled the render request: ${
          error instanceof Error ? error.message : String(error)
        }`,
        { cause: error },
      );
    }
    throw error;
  }
}

/**
 * Poll the Lambda render until it succeeds, fails, or exceeds the max wait
 * window. Inngest gives this step a long timeout so the loop can run to
 * completion without checkpointing.
 *
 * Two layers of resilience:
 *   1. `getRenderProgress` itself can be throttled — we swallow + backoff
 *      and try again (it's just a status read).
 *   2. The render can finish with a fatal error caused by AWS throttling
 *      mid-render — we surface that as `LambdaRateLimitError` so the caller
 *      can decide to retry the whole render.
 */
export async function waitForRemotionRender(
  handle: LambdaRenderHandle,
): Promise<LambdaRenderResult> {
  const env = readLambdaEnv();
  ensureAwsCredsInEnv(env);

  const deadline = Date.now() + env.maxWaitMs;
  let consecutivePollErrors = 0;

  const { getRenderProgress } = await loadLambdaClient();
  while (Date.now() < deadline) {
    // Inside the workflow executor, hand back "pending" well before the step
    // timeout and keep polling this same render from a fresh step.
    pauseIfStepDeadlineNear(
      `Lambda render ${handle.renderId}`,
      masteringEnabled() ? MASTERING_RESERVE_MS : 30_000,
    );
    try {
      const progress = await getRenderProgress({
        renderId: handle.renderId,
        bucketName: handle.bucketName,
        functionName: handle.functionName,
        region: handle.region as Parameters<typeof getRenderProgress>[0]["region"],
      });
      consecutivePollErrors = 0;

      if (progress.fatalErrorEncountered) {
        const detail =
          progress.errors?.[0]?.message ?? "Render failed without details.";
        throw permanentStepError(
          isRateLimitError(new Error(detail))
            ? `${RENDER_FAILED_PREFIX} AWS throttling stopped the render: ${detail}`
            : `${RENDER_FAILED_PREFIX} ${detail}`,
          { provider: "remotion-lambda" },
        );
      }

      if (progress.done && progress.outputFile) {
        const mastered = await masterRenderedVideo(progress.outputFile);
        return {
          outputUrl: progress.outputFile,
          bucketName: progress.bucket ?? handle.bucketName,
          outKey: progress.outKey ?? null,
          outputSizeInBytes: progress.outputSizeInBytes ?? null,
          ...(mastered ?? {}),
        };
      }
    } catch (error) {
      // Already classified — propagate so the orchestrator decides whether to
      // poll again (rate limit) or start a fresh render (render failed).
      if (error instanceof LambdaRateLimitError || stepErrorKind(error) || isStepPending(error)) {
        throw error;
      }
      if (isRateLimitError(error)) {
        // The progress call itself was throttled. Swallow + backoff a few
        // times before giving up — this is a non-fatal condition.
        consecutivePollErrors += 1;
        if (consecutivePollErrors >= 8) {
          throw new LambdaRateLimitError(
            "AWS keeps throttling getRenderProgress; giving up after 8 attempts.",
            { cause: error },
          );
        }
        await sleep(Math.min(15_000, env.pollIntervalMs * 2 ** consecutivePollErrors));
        continue;
      }
      throw error;
    }

    await sleep(env.pollIntervalMs);
  }
  throw new Error(
    `Lambda render did not complete within ${env.maxWaitMs}ms (renderId=${handle.renderId}).`,
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
