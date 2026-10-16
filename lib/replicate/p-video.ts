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

const POLL_INTERVAL_MS = 1200;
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

  const createRes = await fetch(`https://api.replicate.com/v1/models/${modelId}/predictions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Prefer: "wait=55",
    },
    body: JSON.stringify({
      input: buildPVideoInput(params),
    }),
    signal,
  });

  if (!createRes.ok) {
    const body = await createRes.text().catch(() => "");
    throw new Error(`Replicate P-Video request failed: ${createRes.status} ${body}`);
  }

  const initialBody = (await createRes.json()) as unknown;
  if (!isReplicatePrediction(initialBody)) {
    throw new Error("Replicate P-Video returned an unexpected response shape.");
  }

  let prediction: ReplicatePrediction = initialBody;
  const startedAt = Date.now();
  while (prediction.status === "starting" || prediction.status === "processing") {
    if (Date.now() - startedAt > maxWaitMs) {
      throw new Error(
        `Replicate P-Video prediction timed out after ${Math.round(maxWaitMs / 1000)}s.`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    const pollRes = await fetch(prediction.urls.get, {
      headers: { Authorization: `Bearer ${token}` },
      signal,
    });
    if (!pollRes.ok) {
      const body = await pollRes.text().catch(() => "");
      throw new Error(`Replicate P-Video poll failed: ${pollRes.status} ${body}`);
    }
    const nextBody = (await pollRes.json()) as unknown;
    if (!isReplicatePrediction(nextBody)) {
      throw new Error("Replicate P-Video returned an unexpected response shape on poll.");
    }
    prediction = nextBody;
  }

  if (prediction.status !== "succeeded") {
    const detail = prediction.error ?? "unknown error";
    throw new Error(`Replicate P-Video prediction ${prediction.status}: ${detail}`);
  }

  const output = prediction.output;
  const videoUrl = Array.isArray(output) ? output[0] : output;
  if (typeof videoUrl !== "string" || !videoUrl.trim()) {
    throw new Error("Replicate P-Video returned no video URL.");
  }

  return { videoUrl, predictionId: prediction.id, modelId };
}
