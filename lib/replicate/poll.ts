import {
  isContentModerationMessage,
  isPermanentHttpStatus,
  permanentStepError,
  retriableStepError,
  retryAfterSeconds,
} from "@/lib/video-workflow/errors";
import {
  findWorkflowJob,
  forgetWorkflowJob,
  recordWorkflowJob,
  type WorkflowJobKey,
} from "@/lib/video-workflow/jobs";
import { pauseIfStepDeadlineNear } from "@/lib/video-workflow/step-deadline";

export type PolledPrediction = {
  id: string;
  status: "starting" | "processing" | "succeeded" | "failed" | "canceled";
  output: unknown;
  error: string | null;
  urls: { get: string; cancel: string };
  created_at?: string;
};

const MAX_CONSECUTIVE_POLL_ERRORS = 5;
// Replicate deletes prediction outputs after about an hour.
const OUTPUT_REUSE_WINDOW_MS = 50 * 60 * 1000;
/**
 * A finished prediction older than the reuse window but within this span is
 * the same run still failing to store its output (Replicate deletes outputs
 * after ~1h). Expensive video jobs fail clearly here (credits are refunded)
 * instead of silently paying for the same take again.
 */
const EXPIRED_OUTPUT_GUARD_MS = 6 * 60 * 60 * 1000;
const MAX_POLL_BACKOFF_MS = 15_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Best effort: stop billing for a prediction we are abandoning. */
export async function cancelPrediction(
  prediction: Pick<PolledPrediction, "urls">,
  token: string,
): Promise<void> {
  if (!prediction.urls?.cancel) return;
  await fetch(prediction.urls.cancel, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined);
}

function isRunning(prediction: PolledPrediction): boolean {
  return prediction.status === "starting" || prediction.status === "processing";
}

async function fetchPrediction<T extends PolledPrediction>(
  id: string,
  token: string,
  isPrediction: (value: unknown) => value is T,
): Promise<T | null> {
  const res = await fetch(`https://api.replicate.com/v1/predictions/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(30_000),
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    throw retriableStepError(`Replicate prediction lookup failed: ${res.status}`, {
      provider: "replicate", status: res.status,
    });
  }
  const body = (await res.json()) as unknown;
  return isPrediction(body) ? body : null;
}

/**
 * Idempotent prediction start. With a job key, a retried or resumed step
 * picks up the prediction it already paid for (still running, or finished
 * with a downloadable output) instead of creating a duplicate. The id is
 * recorded before any waiting, so a lost response cannot orphan it.
 */
export async function startOrResumePrediction<T extends PolledPrediction>(params: {
  job?: WorkflowJobKey;
  token: string;
  modelId: string;
  maxWaitMs: number;
  isPrediction: (value: unknown) => value is T;
  create: () => Promise<T>;
  /** Fail instead of re-paying when a finished output expired before it was stored. */
  failOnExpiredOutput?: boolean;
}): Promise<T> {
  if (params.job) {
    const recorded = await findWorkflowJob(params.job);
    if (recorded) {
      const ageMs = Date.now() - Date.parse(recorded.created_at);
      const existing = await fetchPrediction(recorded.external_id, params.token, params.isPrediction);
      if (existing) {
        if (isRunning(existing) && ageMs < params.maxWaitMs) return existing;
        if (existing.status === "succeeded" && ageMs < OUTPUT_REUSE_WINDOW_MS) return existing;
        if (existing.status === "succeeded" && params.failOnExpiredOutput && ageMs < EXPIRED_OUTPUT_GUARD_MS) {
          throw permanentStepError(
            `${params.modelId} finished, but its video could not be stored before Replicate's output expired; not generating it again.`,
            { provider: "replicate" },
          );
        }
        if (isRunning(existing)) await cancelPrediction(existing, params.token);
      }
    }
  }
  const created = await params.create();
  if (params.job) {
    await recordWorkflowJob(params.job, {
      provider: "replicate",
      externalId: created.id,
      modelId: params.modelId,
    });
  }
  return created;
}

/**
 * Poll a Replicate prediction until it settles. A single 429/5xx or network
 * blip while polling no longer throws away a running (and billing)
 * prediction, and giving up cancels it.
 */
export async function pollPrediction<T extends PolledPrediction>(params: {
  prediction: T;
  token: string;
  label: string;
  maxWaitMs: number;
  intervalMs: number;
  signal?: AbortSignal;
  isPrediction: (value: unknown) => value is T;
  /** Recorded job: lets a long wait pause and resume in a later workflow step. */
  job?: WorkflowJobKey;
  /** Executor time to keep for download/upload after the prediction finishes. */
  resumeReserveMs?: number;
}): Promise<T> {
  let prediction = params.prediction;
  const createdAt = prediction.created_at ? Date.parse(prediction.created_at) : Number.NaN;
  // Measure from the provider's creation time so resumed waits share one budget.
  const startedAt = Number.isFinite(createdAt) ? Math.min(createdAt, Date.now()) : Date.now();
  let consecutiveErrors = 0;

  while (isRunning(prediction)) {
    if (Date.now() - startedAt > params.maxWaitMs || params.signal?.aborted) {
      await cancelPrediction(prediction, params.token);
      if (params.job) await forgetWorkflowJob(params.job).catch(() => undefined);
      throw retriableStepError(
        `${params.label} prediction timed out after ${Math.round(params.maxWaitMs / 1000)}s.`,
        { provider: "replicate" },
      );
    }
    if (params.job) pauseIfStepDeadlineNear(params.label, params.resumeReserveMs ?? 60_000);
    await sleep(params.intervalMs);

    let pollRes: Response;
    try {
      pollRes = await fetch(prediction.urls.get, {
        headers: { Authorization: `Bearer ${params.token}` },
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      consecutiveErrors += 1;
      if (consecutiveErrors > MAX_CONSECUTIVE_POLL_ERRORS) {
        throw retriableStepError(
          `${params.label} poll transport failed: ${error instanceof Error ? error.message : String(error)}`,
          { provider: "replicate", cause: error },
        );
      }
      await sleep(Math.min(MAX_POLL_BACKOFF_MS, params.intervalMs * 2 ** consecutiveErrors));
      continue;
    }

    if (!pollRes.ok) {
      const body = await pollRes.text().catch(() => "");
      const message = `${params.label} poll failed: ${pollRes.status} ${body}`;
      if (isPermanentHttpStatus(pollRes.status)) {
        throw permanentStepError(message, { provider: "replicate", status: pollRes.status });
      }
      consecutiveErrors += 1;
      if (consecutiveErrors > MAX_CONSECUTIVE_POLL_ERRORS) {
        throw retriableStepError(message, { provider: "replicate", status: pollRes.status });
      }
      const retryAfterMs = (retryAfterSeconds(pollRes.headers) ?? 0) * 1000;
      await sleep(Math.min(
        MAX_POLL_BACKOFF_MS,
        Math.max(retryAfterMs, params.intervalMs * 2 ** consecutiveErrors),
      ));
      continue;
    }

    const nextBody = (await pollRes.json()) as unknown;
    if (!params.isPrediction(nextBody)) {
      throw new Error(`${params.label} returned an unexpected response shape on poll.`);
    }
    consecutiveErrors = 0;
    prediction = nextBody;
  }
  return prediction;
}

/** Turn a settled, unsuccessful prediction into the right step error. */
export function predictionFailure(label: string, prediction: PolledPrediction): Error {
  const detail = prediction.error ?? "unknown error";
  const message = `${label} prediction ${prediction.status}: ${detail}`;
  // Safety filters return the same verdict for the same prompt; retrying the
  // identical request only pays for more rejections.
  return isContentModerationMessage(detail)
    ? permanentStepError(
        `${message} The prompt was blocked by the provider's content filter; adjust the topic and try again.`,
        { provider: "replicate" },
      )
    : retriableStepError(message, { provider: "replicate" });
}
