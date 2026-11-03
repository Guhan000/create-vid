import { pollPrediction, predictionFailure, startOrResumePrediction } from "./poll";
import type { WorkflowJobKey } from "@/lib/video-workflow/jobs";
import { providerHttpError } from "@/lib/video-workflow/errors";
export const P_VIDEO_AVATAR_MODEL_ID = "prunaai/p-video-avatar" as const;
export type PVideoAvatarResolution = "720p" | "1080p";

const P_VIDEO_AVATAR_ENDPOINT =
  "https://api.replicate.com/v1/models/prunaai/p-video-avatar/predictions";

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
    throw new Error("Missing REPLICATE_API_TOKEN for avatar video generation.");
  }
  return token;
}

// Takes run for minutes; at scale, faster polling would hit Replicate's 3000 req/min API limit.
const POLL_INTERVAL_MS = 3000;
const MAX_TOTAL_WAIT_MS = 900_000;

export async function generatePVideoAvatarUrl(params: {
  imageUrl: string;
  audioUrl?: string | null;
  resolution: PVideoAvatarResolution;
  videoPrompt?: string | null;
  voice?: string | null;
  voiceLanguage?: string | null;
  voiceScript?: string | null;
  voicePrompt?: string | null;
  negativePrompt?: string | null;
  strengthNegativePrompt?: number;
  disableSafetyFilter?: boolean;
  disablePromptUpsampling?: boolean;
  noOp?: boolean;
  seed?: number;
  maxWaitMs?: number;
  signal?: AbortSignal;
  /** Workflow job key: makes the prediction resumable and retry-safe. */
  job?: WorkflowJobKey;
  /** Executor time to keep for download/upload once the prediction finishes. */
  resumeReserveMs?: number;
}): Promise<{
  videoUrl: string;
  predictionId: string;
  modelId: typeof P_VIDEO_AVATAR_MODEL_ID;
}> {
  const token = getApiToken();

  const initialBody = await startOrResumePrediction({
    job: params.job,
    token,
    modelId: P_VIDEO_AVATAR_MODEL_ID,
    maxWaitMs: params.maxWaitMs ?? MAX_TOTAL_WAIT_MS,
    isPrediction: isReplicatePrediction,
    create: async () => {
      const createRes = await fetch(P_VIDEO_AVATAR_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          // Recorded jobs return at once so the id is saved before any waiting.
          ...(params.job ? {} : { Prefer: "wait=55" }),
        },
        body: JSON.stringify({
          input: {
            image: params.imageUrl,
            ...(params.audioUrl ? { audio: params.audioUrl } : {}),
            no_op: params.noOp ?? false,
            voice: params.voice?.trim() || "Zephyr (Female)",
            voice_language: params.voiceLanguage?.trim() || "English (US)",
            ...(params.voiceScript?.trim()
              ? { voice_script: params.voiceScript.trim() }
              : {}),
            voice_prompt: params.voicePrompt?.trim() || "Say the following.",
            resolution: params.resolution,
            video_prompt: params.videoPrompt?.trim() || "The person is talking.",
            negative_prompt: params.negativePrompt?.trim() ?? "",
            strength_negative_prompt: params.strengthNegativePrompt ?? 0.5,
            disable_safety_filter: params.disableSafetyFilter ?? true,
            disable_prompt_upsampling: params.disablePromptUpsampling ?? false,
            ...(typeof params.seed === "number" ? { seed: params.seed } : {}),
          },
        }),
        signal: params.signal,
      });

      if (!createRes.ok) {
        const body = await createRes.text().catch(() => "");
        throw providerHttpError({
          provider: "replicate",
          status: createRes.status,
          headers: createRes.headers,
          message: `Replicate P-Video Avatar request failed: ${createRes.status} ${body}`,
        });
      }

      const created = (await createRes.json()) as unknown;
      if (!isReplicatePrediction(created)) {
        throw new Error("Replicate P-Video Avatar returned an unexpected response shape.");
      }
      return created;
    },
  });

  const maxWaitMs = params.maxWaitMs ?? MAX_TOTAL_WAIT_MS;
  const prediction = await pollPrediction({
    prediction: initialBody,
    token,
    label: "Replicate P-Video Avatar",
    maxWaitMs,
    intervalMs: POLL_INTERVAL_MS,
    signal: params.signal,
    isPrediction: isReplicatePrediction,
    job: params.job,
    resumeReserveMs: params.resumeReserveMs,
  });

  if (prediction.status !== "succeeded") {
    throw predictionFailure("Replicate P-Video Avatar", prediction);
  }

  const output = prediction.output;
  const videoUrl = Array.isArray(output) ? output[0] : output;
  if (typeof videoUrl !== "string" || !videoUrl.trim()) {
    throw new Error("Replicate P-Video Avatar returned no video URL.");
  }

  return { videoUrl, predictionId: prediction.id, modelId: P_VIDEO_AVATAR_MODEL_ID };
}
