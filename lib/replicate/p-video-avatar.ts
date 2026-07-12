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

const POLL_INTERVAL_MS = 1500;
const MAX_TOTAL_WAIT_MS = 900_000;
const TEXT_FREE_AVATAR_NEGATIVE_PROMPT = [
  "burned-in subtitles",
  "subtitles",
  "captions",
  "French captions",
  "English captions",
  "open captions",
  "closed captions",
  "auto captions",
  "foreign language subtitles",
  "foreign captions",
  "French subtitles",
  "French text",
  "texte français",
  "sous-titres",
  "sous titres",
  "paroles",
  "Spanish subtitles",
  "German subtitles",
  "Italian subtitles",
  "Portuguese subtitles",
  "Japanese subtitles",
  "Korean subtitles",
  "Hindi subtitles",
  "translated subtitles",
  "non-English text",
  "karaoke lyrics",
  "lower thirds",
  "text overlay",
  "words on screen",
  "any text",
  "visible text",
  "bottom text",
  "top text",
  "white subtitle text",
  "yellow subtitle text",
  "caption bar",
  "black caption bar",
  "transcript on screen",
  "speech transcript",
  "random words",
  "letters",
  "numbers",
  "symbols",
  "glyphs",
  "fake language",
  "nonsense text",
  "Chinese characters",
  "Japanese characters",
  "Korean Hangul",
  "Arabic script",
  "Devanagari script",
  "Tamil script",
  "Telugu script",
  "Malayalam script",
  "Cyrillic text",
  "Latin text",
  "handwriting",
  "signs",
  "posters",
  "labels",
  "typography",
  "title card",
  "end card",
  "intro card",
  "watermark",
  "logo",
  "UI",
  "interface",
  "speech bubble",
  "comic bubble",
  "generated text",
  "blurred text",
  "scene change",
  "split screen",
  "extra people",
  "duplicate face",
  "warped face",
  "distorted mouth",
  "deformed lips",
  "broken teeth",
  "lazy eye",
  "crossed eyes",
  "melting skin",
  "face morphing",
  "identity drift",
  "jitter",
  "flicker",
  "frozen frame",
  "jump cut",
  "mouth jitter",
  "lip jitter",
  "bad lip sync",
  "unsynced mouth",
  "blurry",
  "low quality",
].join(", ");

export async function generatePVideoAvatarUrl(params: {
  imageUrl: string;
  audioUrl: string;
  resolution: PVideoAvatarResolution;
  videoPrompt?: string | null;
  voiceScript?: string | null;
  voicePrompt?: string | null;
  negativePrompt?: string | null;
  strengthNegativePrompt?: number;
  disableSafetyFilter?: boolean;
  disablePromptUpsampling?: boolean;
  seed?: number;
  signal?: AbortSignal;
}): Promise<{
  videoUrl: string;
  predictionId: string;
  modelId: typeof P_VIDEO_AVATAR_MODEL_ID;
}> {
  const token = getApiToken();

  const createRes = await fetch(P_VIDEO_AVATAR_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Prefer: "wait=55",
    },
    body: JSON.stringify({
      input: {
        image: params.imageUrl,
        audio: params.audioUrl,
        resolution: params.resolution,
        video_prompt: [
          params.videoPrompt?.trim() ||
            "The person is talking directly to camera with natural lip-sync, stable facial detail, expressive eyes, and subtle presenter gestures.",
          "STRICT TEXT-FREE OUTPUT: keep the entire frame free of visible written characters in every language. Do not add subtitles, captions, labels, title cards, signs, posters, handwriting, glyphs, random characters, logos, watermarks, UI, or text overlays anywhere in the video. Do not translate the speech into on-screen text. If an area would contain text, leave it as plain clean background.",
        ].join(" "),
        negative_prompt:
          params.negativePrompt?.trim() || TEXT_FREE_AVATAR_NEGATIVE_PROMPT,
        strength_negative_prompt: params.strengthNegativePrompt ?? 4,
        disable_safety_filter: params.disableSafetyFilter ?? true,
        disable_prompt_upsampling: params.disablePromptUpsampling ?? false,
        ...(typeof params.seed === "number" ? { seed: params.seed } : {}),
      },
    }),
    signal: params.signal,
  });

  if (!createRes.ok) {
    const body = await createRes.text().catch(() => "");
    throw new Error(
      `Replicate P-Video Avatar request failed: ${createRes.status} ${body}`,
    );
  }

  const initialBody = (await createRes.json()) as unknown;
  if (!isReplicatePrediction(initialBody)) {
    throw new Error("Replicate P-Video Avatar returned an unexpected response shape.");
  }

  let prediction: ReplicatePrediction = initialBody;
  const startedAt = Date.now();
  while (prediction.status === "starting" || prediction.status === "processing") {
    if (Date.now() - startedAt > MAX_TOTAL_WAIT_MS) {
      throw new Error("Replicate P-Video Avatar prediction timed out after 15 minutes.");
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    const pollRes = await fetch(prediction.urls.get, {
      headers: { Authorization: `Bearer ${token}` },
      signal: params.signal,
    });
    if (!pollRes.ok) {
      const body = await pollRes.text().catch(() => "");
      throw new Error(
        `Replicate P-Video Avatar poll failed: ${pollRes.status} ${body}`,
      );
    }
    const nextBody = (await pollRes.json()) as unknown;
    if (!isReplicatePrediction(nextBody)) {
      throw new Error(
        "Replicate P-Video Avatar returned an unexpected response shape on poll.",
      );
    }
    prediction = nextBody;
  }

  if (prediction.status !== "succeeded") {
    const detail = prediction.error ?? "unknown error";
    throw new Error(`Replicate P-Video Avatar prediction ${prediction.status}: ${detail}`);
  }

  const output = prediction.output;
  const videoUrl = Array.isArray(output) ? output[0] : output;
  if (typeof videoUrl !== "string" || !videoUrl.trim()) {
    throw new Error("Replicate P-Video Avatar returned no video URL.");
  }

  return { videoUrl, predictionId: prediction.id, modelId: P_VIDEO_AVATAR_MODEL_ID };
}
