import { pollPrediction, predictionFailure, startOrResumePrediction } from "./poll";
import type { WorkflowJobKey } from "@/lib/video-workflow/jobs";
import { providerHttpError } from "@/lib/video-workflow/errors";
export const P_VIDEO_MODEL_ID = "prunaai/p-video" as const;
export const P_VIDEO_2_MODEL_ID = "prunaai/p-video-2" as const;
export type PVideoModelId = typeof P_VIDEO_MODEL_ID | typeof P_VIDEO_2_MODEL_ID;
export type PVideoResolution = "720p" | "1080p";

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
    throw new Error("Missing REPLICATE_API_TOKEN for video generation.");
  }
  return token;
}

// Clips take minutes; at scale, faster polling would hit Replicate's 3000 req/min API limit.
const POLL_INTERVAL_MS = 3000;
const DEFAULT_MAX_TOTAL_WAIT_MS = 180_000;

export type PVideoRequest = {
  modelId?: PVideoModelId;
  lastFrameImageUrl?: string | null;
  saveAudio?: boolean;
  prompt: string;
  imageUrl: string;
  audioUrl?: string | null;
  durationSeconds: number;
  resolution: PVideoResolution;
  fps?: 24 | 48;
  draft?: boolean;
  promptUpsampling?: boolean;
  seed?: number;
  maxWaitMs?: number;
  signal?: AbortSignal;
  /** Workflow job key: makes the prediction resumable and retry-safe. */
  job?: WorkflowJobKey;
  /** Executor time to keep for download/upload once the prediction finishes. */
  resumeReserveMs?: number;
};

export function buildPVideoInput(params: PVideoRequest): Record<string, unknown> {
  const max = params.modelId === P_VIDEO_2_MODEL_ID ? 20 : 10;
  if (!Number.isFinite(params.durationSeconds) || params.durationSeconds < 1 || params.durationSeconds > max) {
    throw new Error(`P-Video duration must be between 1 and ${max} seconds.`);
  }
  return {
    prompt: params.prompt, image: params.imageUrl,
    ...(params.lastFrameImageUrl ? { last_frame_image: params.lastFrameImageUrl } : {}),
    ...(params.audioUrl ? { audio: params.audioUrl } : {}),
    duration: Math.round(params.durationSeconds), resolution: params.resolution,
    fps: params.fps ?? 24, draft: params.draft ?? false,
    prompt_upsampling: params.promptUpsampling ?? true,
    save_audio: params.saveAudio ?? Boolean(params.audioUrl), disable_safety_filter: false,
    ...(typeof params.seed === "number" ? { seed: params.seed } : {}),
  };
}

export async function generatePVideoUrl(params: PVideoRequest): Promise<{ videoUrl: string; predictionId: string; modelId: PVideoModelId }> {
  const token = getApiToken();
  const modelId = params.modelId ?? P_VIDEO_MODEL_ID;
  if (modelId !== P_VIDEO_MODEL_ID && modelId !== P_VIDEO_2_MODEL_ID) throw new Error("Unsupported P-Video model.");
  const maxWaitMs = params.maxWaitMs ?? DEFAULT_MAX_TOTAL_WAIT_MS;
  const deadline = AbortSignal.timeout(maxWaitMs);
  const signal = params.signal ? AbortSignal.any([params.signal, deadline]) : deadline;

  const initialBody = await startOrResumePrediction({
    job: params.job,
    token,
    modelId: modelId,
    maxWaitMs: maxWaitMs,
    isPrediction: isReplicatePrediction,
    create: async () => {
      const createRes = await fetch(`https://api.replicate.com/v1/models/${modelId}/predictions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          // Recorded jobs return at once so the id is saved before any waiting.
          ...(params.job ? {} : { Prefer: "wait=55" }),
        },
        body: JSON.stringify({
          input: buildPVideoInput(params),
        }),
        signal,
      });

      if (!createRes.ok) {
        const body = await createRes.text().catch(() => "");
        throw providerHttpError({
          provider: "replicate",
          status: createRes.status,
          headers: createRes.headers,
          message: `Replicate P-Video request failed: ${createRes.status} ${body}`,
        });
      }

      const created = (await createRes.json()) as unknown;
      if (!isReplicatePrediction(created)) {
        throw new Error("Replicate P-Video returned an unexpected response shape.");
      }
      return created;
    },
  });

  const prediction = await pollPrediction({
    prediction: initialBody,
    token,
    label: "Replicate P-Video",
    maxWaitMs,
    intervalMs: POLL_INTERVAL_MS,
    signal,
    isPrediction: isReplicatePrediction,
    job: params.job,
    resumeReserveMs: params.resumeReserveMs,
  });

  if (prediction.status !== "succeeded") {
    throw predictionFailure("Replicate P-Video", prediction);
  }

  const output = prediction.output;
  const videoUrl = Array.isArray(output) ? output[0] : output;
  if (typeof videoUrl !== "string" || !videoUrl.trim()) {
    throw new Error("Replicate P-Video returned no video URL.");
  }

  return { videoUrl, predictionId: prediction.id, modelId };
}
