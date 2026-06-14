export const P_VIDEO_MODEL_ID = "prunaai/p-video" as const;
export type PVideoResolution = "720p" | "1080p";

const P_VIDEO_ENDPOINT =
  "https://api.replicate.com/v1/models/prunaai/p-video/predictions";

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

function clampDuration(durationSeconds: number): number {
  return Math.max(1, Math.min(10, Math.round(durationSeconds)));
}

export async function generatePVideoUrl(params: {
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
}): Promise<{ videoUrl: string; predictionId: string; modelId: typeof P_VIDEO_MODEL_ID }> {
  const token = getApiToken();

  const createRes = await fetch(P_VIDEO_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Prefer: "wait=55",
    },
    body: JSON.stringify({
      input: {
        prompt: params.prompt,
        image: params.imageUrl,
        ...(params.audioUrl ? { audio: params.audioUrl } : {}),
        duration: clampDuration(params.durationSeconds),
        resolution: params.resolution,
        fps: params.fps ?? 24,
        draft: params.draft ?? false,
        prompt_upsampling: params.promptUpsampling ?? true,
        ...(typeof params.seed === "number" ? { seed: params.seed } : {}),
      },
    }),
    signal: params.signal,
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
  const maxWaitMs = params.maxWaitMs ?? DEFAULT_MAX_TOTAL_WAIT_MS;
  while (prediction.status === "starting" || prediction.status === "processing") {
    if (Date.now() - startedAt > maxWaitMs) {
      throw new Error(
        `Replicate P-Video prediction timed out after ${Math.round(maxWaitMs / 1000)}s.`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    const pollRes = await fetch(prediction.urls.get, {
      headers: { Authorization: `Bearer ${token}` },
      signal: params.signal,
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

  return { videoUrl, predictionId: prediction.id, modelId: P_VIDEO_MODEL_ID };
}
