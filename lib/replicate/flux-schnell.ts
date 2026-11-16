import { pollPrediction, predictionFailure, startOrResumePrediction } from "./poll";
import { FLUX2_FALLBACK_RULES, relaxedInputFor422 } from "./validation-fallback";
import type { WorkflowJobKey } from "@/lib/video-workflow/jobs";
import { providerHttpError } from "@/lib/video-workflow/errors";
/**
 * Replicate Flux Schnell client.
 *
 * Why Flux Schnell:
 * - ~$0.003/image (cheapest fast model at quality parity with SDXL)
 * - 1–3s inference on Replicate's hosted endpoint
 * - Native short-form aspect ratios (9:16, 16:9, 1:1, etc.)
 *
 * We call the REST API directly to avoid pulling in the `replicate` SDK; the
 * inference flow is just a POST + optional poll. Official-model endpoint
 * doesn't require a version hash.
 * @see https://replicate.com/black-forest-labs/flux-schnell/api
 */

export type FluxImageModelId =
  | "black-forest-labs/flux-3-image"
  | "black-forest-labs/flux-schnell"
  | "black-forest-labs/flux-dev"
  | "black-forest-labs/flux-2-pro"
  | "black-forest-labs/flux-2-max";

const FLUX_MODEL_ENDPOINTS: Record<FluxImageModelId, string> = {
  "black-forest-labs/flux-3-image":
    "https://api.replicate.com/v1/models/black-forest-labs/flux-3-image/predictions",
  "black-forest-labs/flux-schnell":
    "https://api.replicate.com/v1/models/black-forest-labs/flux-schnell/predictions",
  "black-forest-labs/flux-dev":
    "https://api.replicate.com/v1/models/black-forest-labs/flux-dev/predictions",
  "black-forest-labs/flux-2-pro":
    "https://api.replicate.com/v1/models/black-forest-labs/flux-2-pro/predictions",
  "black-forest-labs/flux-2-max":
    "https://api.replicate.com/v1/models/black-forest-labs/flux-2-max/predictions",
};

/** Aspect ratios Flux Schnell accepts. The form currently uses a 3-value subset. */
export type FluxAspectRatio =
  | "1:1"
  | "16:9"
  | "9:16"
  | "4:5"
  | "5:4"
  | "3:4"
  | "4:3"
  | "3:2"
  | "2:3"
  | "21:9"
  | "9:21";

export type FluxOutputFormat = "webp" | "jpg" | "png";

type ReplicatePrediction = {
  id: string;
  status: "starting" | "processing" | "succeeded" | "failed" | "canceled";
  output: string | string[] | null;
  error: string | null;
  urls: { get: string; cancel: string };
};

function isReplicatePrediction(value: unknown): value is ReplicatePrediction {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.status === "string" &&
    typeof v.urls === "object" &&
    v.urls !== null
  );
}

function getApiToken(): string {
  const token = process.env.REPLICATE_API_TOKEN?.trim();
  if (!token) {
    throw new Error("Missing REPLICATE_API_TOKEN for image generation.");
  }
  return token;
}

// Images finish in seconds; 2s stays responsive and keeps polling under Replicate's 3000 req/min at scale.
const POLL_INTERVAL_MS = 2000;
const MAX_TOTAL_WAIT_MS = 90_000;

function transportError(
  stage: "create" | "poll",
  modelId: FluxImageModelId,
  error: unknown,
): Error {
  const cause = error instanceof Error ? error.cause : undefined;
  const code = cause && typeof cause === "object" && "code" in cause && typeof cause.code === "string"
    ? ` (${cause.code})`
    : "";
  const detail = error instanceof Error ? error.message : String(error);
  return new Error(
    `Replicate image ${stage} transport failed for ${modelId}: ${detail}${code}`,
    { cause: error },
  );
}

/**
 * Generate a single image and return Replicate's hosted URL (valid ~1h).
 * Caller is responsible for downloading the bytes promptly and persisting them.
 */
export async function generateFluxSchnellImageUrl(params: {
  prompt: string;
  aspectRatio: FluxAspectRatio;
  outputFormat?: FluxOutputFormat;
  /** Optional deterministic seed for reproducibility. */
  seed?: number;
  signal?: AbortSignal;
}): Promise<{ imageUrl: string; predictionId: string }> {
  return generateFluxImageUrl({
    ...params,
    modelId: "black-forest-labs/flux-schnell",
  });
}

export async function generateFluxImageUrl(params: {
  referenceImages?: string[];
  modelId: FluxImageModelId;
  prompt: string;
  aspectRatio: FluxAspectRatio;
  outputFormat?: FluxOutputFormat;
  /** Optional deterministic seed for reproducibility. */
  seed?: number;
  signal?: AbortSignal;
  /** Workflow job key: makes the prediction resumable and retry-safe. */
  job?: WorkflowJobKey;
  /** Executor time to keep for download/upload once the prediction finishes. */
  resumeReserveMs?: number;
  /** FLUX 2 only: provider safety strictness, 1 (strict) to 5 (permissive). */
  safetyTolerance?: number;
  /** FLUX 2 only: output size (e.g. "2 MP") for this call; absent = the env default, as before. */
  resolution?: string;
  /**
   * Per-call wait budget (queue + run). Absent = the model default (90s; 180s
   * for Flux 3), unchanged. UGC product frames (2 MP, 3–4 references) need more.
   */
  maxWaitMs?: number;
}): Promise<{ imageUrl: string; predictionId: string; modelId: FluxImageModelId }> {
  const token = getApiToken();
  const outputFormat: FluxOutputFormat = params.outputFormat ?? "webp";
  const endpoint = FLUX_MODEL_ENDPOINTS[params.modelId];
  const timeoutMs = params.maxWaitMs ?? (params.modelId === "black-forest-labs/flux-3-image" ? 180_000 : MAX_TOTAL_WAIT_MS);
  const deadline = AbortSignal.timeout(timeoutMs);
  const signal = params.signal ? AbortSignal.any([params.signal, deadline]) : deadline;

  const initialBody = await startOrResumePrediction({
    job: params.job,
    token,
    modelId: params.modelId,
    maxWaitMs: timeoutMs,
    isPrediction: isReplicatePrediction,
    create: async () => {
      const post = (input: Record<string, unknown>) => fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          // Recorded jobs return at once so the id is saved before any waiting.
          ...(params.job ? {} : { Prefer: "wait=55" }),
        },
        body: JSON.stringify({ input }),
        signal,
      }).catch((error: unknown) => {
        throw transportError("create", params.modelId, error);
      });
      const input = buildFluxInput({
        modelId: params.modelId,
        prompt: params.prompt,
        aspectRatio: params.aspectRatio,
        outputFormat,
        seed: params.seed,
        referenceImages: params.referenceImages,
        safetyTolerance: params.safetyTolerance,
        ...(params.resolution ? { resolution: params.resolution } : {}),
      });
      let createRes = await post(input);
      if (createRes.status === 422 && params.modelId.startsWith("black-forest-labs/flux-2-")) {
        // A FLUX 2 resolution string the live schema rejects: retry once at the default (free; nothing ran).
        const body = await createRes.text().catch(() => "");
        const relaxed = relaxedInputFor422(422, body, input, FLUX2_FALLBACK_RULES);
        if (!relaxed) {
          throw providerHttpError({ provider: "replicate", status: 422, headers: createRes.headers,
            message: `Replicate request failed: 422 ${body}` });
        }
        console.warn("FLUX 2: schema rejected an input, retrying once", { body: body.slice(0, 500) });
        createRes = await post(relaxed);
      }

      if (!createRes.ok) {
        const body = await createRes.text().catch(() => "");
        throw providerHttpError({
          provider: "replicate",
          status: createRes.status,
          headers: createRes.headers,
          message: `Replicate request failed: ${createRes.status} ${body}`,
        });
      }

      const created = (await createRes.json()) as unknown;
      if (!isReplicatePrediction(created)) {
        throw new Error("Replicate returned an unexpected response shape.");
      }
      return created;
    },
  });
  const prediction = await pollPrediction({
    prediction: initialBody,
    token,
    label: `Replicate image (${params.modelId})`,
    maxWaitMs: timeoutMs,
    intervalMs: POLL_INTERVAL_MS,
    signal,
    isPrediction: isReplicatePrediction,
    job: params.job,
    resumeReserveMs: params.resumeReserveMs,
  });

  if (prediction.status !== "succeeded") {
    throw predictionFailure("Replicate", prediction);
  }

  const output = prediction.output;
  const imageUrl = Array.isArray(output) ? output[0] : output;
  if (typeof imageUrl !== "string" || !imageUrl.trim()) {
    throw new Error("Replicate returned no image URL.");
  }

  return { imageUrl, predictionId: prediction.id, modelId: params.modelId };
}

/**
 * FLUX 2 Pro/Max take reference images as `input_images` (max 8; Replicate
 * schema checked 2026-11-01). VIDEO_FLUX2_REFERENCE_PARAM overrides the name;
 * "off" routes references to Flux 3 instead.
 */
export const FLUX2_REFERENCE_PARAM_DEFAULT = "input_images";

export function fluxReferenceParam(
  modelId: FluxImageModelId,
  env: Record<string, string | undefined> = process.env,
): string | null {
  if (modelId !== "black-forest-labs/flux-2-pro" && modelId !== "black-forest-labs/flux-2-max") return null;
  const configured = env.VIDEO_FLUX2_REFERENCE_PARAM?.trim();
  if (configured === "off") return null;
  const name = configured || FLUX2_REFERENCE_PARAM_DEFAULT;
  return /^[a-z_]+$/.test(name) ? name : null;
}

export function buildFluxInput(params: {
  modelId: FluxImageModelId;
  prompt: string;
  aspectRatio: FluxAspectRatio;
  outputFormat: FluxOutputFormat;
  seed?: number;
  referenceImages?: string[];
  /** FLUX 2 only: provider safety strictness, 1 (strict) to 5 (permissive); omitted = model default. */
  safetyTolerance?: number;
  /** FLUX 2 only: per-call output size (e.g. "2 MP"); absent = VIDEO_FLUX2_RESOLUTION or the model default, as before. */
  resolution?: string;
  env?: Record<string, string | undefined>;
}): Record<string, unknown> {
  if ((params.referenceImages?.length ?? 0) > 10) throw new Error("Flux supports at most ten reference images.");
  if (params.referenceImages?.some((url) => !url.startsWith("https://"))) throw new Error("Reference images must use HTTPS.");
  const flux2ReferenceParam = fluxReferenceParam(params.modelId, params.env);
  if (params.referenceImages?.length && params.modelId !== "black-forest-labs/flux-3-image" && !flux2ReferenceParam) {
    throw new Error("Reference conditioning requires the Flux 3 image adapter.");
  }
  const base = {
    prompt: params.prompt,
    aspect_ratio: params.aspectRatio,
    output_format: params.outputFormat,
    ...(typeof params.seed === "number" ? { seed: params.seed } : {}),
  };

  if (params.modelId === "black-forest-labs/flux-3-image") {
    // Flux 3's image schema differs from Schnell/Flux 2; do not send unsupported seed fields.
    return { prompt: params.prompt, aspect_ratio: params.aspectRatio,
      output_format: params.outputFormat, images: params.referenceImages ?? [],
      resolution: "2k", grounding: false, safety_tolerance: 2, output_quality: 90 };
  }

  if (params.modelId !== "black-forest-labs/flux-schnell") {
    // Pipeline v2 sharpness: FLUX 2 Pro/Max at ~2MP. Opt-in because the exact
    // enum string must match the model's Replicate schema (check its API tab,
    // e.g. "2 MP"); a wrong value would fail paid image calls.
    const resolution = params.resolution?.trim() || (params.env ?? process.env).VIDEO_FLUX2_RESOLUTION?.trim();
    const references = flux2ReferenceParam && params.referenceImages?.length
      ? { [flux2ReferenceParam]: params.referenceImages } : {};
    const tolerance = typeof params.safetyTolerance === "number" && params.modelId.startsWith("black-forest-labs/flux-2-")
      ? { safety_tolerance: Math.min(5, Math.max(1, Math.round(params.safetyTolerance))) } : {};
    return resolution
      ? { ...base, ...references, ...tolerance, resolution, output_quality: 95 }
      : { ...base, ...references, ...tolerance };
  }

  return {
    ...base,
    num_outputs: 1,
    num_inference_steps: 4,
    output_quality: 90,
    go_fast: true,
    megapixels: "1",
  };
}

/** Content type for a given Flux output format — used when persisting to R2. */
export function fluxOutputContentType(format: FluxOutputFormat): "image/webp" | "image/jpeg" | "image/png" {
  switch (format) {
    case "webp":
      return "image/webp";
    case "jpg":
      return "image/jpeg";
    case "png":
      return "image/png";
  }
}
