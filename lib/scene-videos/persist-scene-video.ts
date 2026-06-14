import { generatePVideoUrl, type PVideoResolution } from "@/lib/replicate/p-video";
import { buildGenerationAssetKey } from "@/lib/r2/object-keys";
import { uploadPublicVideo } from "@/lib/r2/upload-public-video";
import { buildImageStylePrompt } from "@/lib/video-styles/catalog";

export type SceneVideoResult = {
  sceneIndex: number;
  videoUrl: string;
  objectKey: string;
  predictionId: string;
  modelId: string;
  contentType: "video/mp4";
  durationSeconds: number;
  resolution: PVideoResolution;
  provider?: "pexels" | "pixabay";
  sourceId?: string;
  sourceUrl?: string;
  thumbnailUrl?: string | null;
  sourceDurationSeconds?: number;
  width?: number;
  height?: number;
  fps?: number | null;
  muted?: boolean;
  authorName?: string | null;
  authorUrl?: string | null;
  searchQuery?: string;
};

export type FullAiQualityId = "high" | "ultra_high";

export function fullAiQualityToResolution(
  quality: FullAiQualityId | null | undefined,
): PVideoResolution {
  return quality === "ultra_high" ? "1080p" : "720p";
}

export function fullAiClipDurationSeconds(params: {
  totalDurationSeconds: 30 | 60 | 90;
  sceneCount: number;
}): number {
  const sceneCount = Math.max(1, params.sceneCount);
  return Math.max(1, Math.min(10, Math.round(params.totalDurationSeconds / sceneCount)));
}

export function composeImageToVideoPrompt(params: {
  imagePrompt: string;
  videoStyle: string | null;
  clipDurationSeconds: number;
}): string {
  const stylePrompt = buildImageStylePrompt(params.videoStyle);
  return [
    "Animate the provided image into a polished short-form video clip.",
    `Clip length: ${params.clipDurationSeconds} seconds.`,
    params.imagePrompt.trim(),
    stylePrompt
      ? `${stylePrompt} Preserve this style exactly; do not change the character design, wardrobe, environment, palette, or lighting from the source image.`
      : "Preserve the source image's visual style, palette, lighting, environment, and subject identity.",
    "Use subtle cinematic motion: parallax, gentle camera drift, natural subject movement, atmospheric movement, and believable depth.",
    "No captions, no subtitles, no UI, no logos, no watermarks, no generated text overlays.",
    "No audio is needed; final voiceover and background music are added separately.",
  ].join(" ");
}

export async function generateAndPersistSceneVideo(params: {
  userId: string;
  generationId: string;
  sceneIndex: number;
  imageUrl: string;
  prompt: string;
  videoStyle: string | null;
  durationSeconds: number;
  resolution: PVideoResolution;
}): Promise<SceneVideoResult> {
  const pVideoResult = await generatePVideoUrl({
    prompt: composeImageToVideoPrompt({
      imagePrompt: params.prompt,
      videoStyle: params.videoStyle,
      clipDurationSeconds: params.durationSeconds,
    }),
    imageUrl: params.imageUrl,
    durationSeconds: params.durationSeconds,
    resolution: params.resolution,
    fps: 24,
    draft: false,
    promptUpsampling: true,
  });

  const downloadRes = await fetch(pVideoResult.videoUrl);
  if (!downloadRes.ok) {
    throw new Error(
      `Failed to download P-Video clip (${downloadRes.status} ${downloadRes.statusText}).`,
    );
  }
  const arrayBuffer = await downloadRes.arrayBuffer();
  if (arrayBuffer.byteLength === 0) {
    throw new Error("P-Video returned an empty video body.");
  }

  const sceneIdPadded = String(params.sceneIndex).padStart(2, "0");
  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: `scene-${sceneIdPadded}-video.mp4`,
  });
  const videoUrl = await uploadPublicVideo({
    objectKey,
    body: Buffer.from(arrayBuffer),
    contentType: "video/mp4",
  });

  return {
    sceneIndex: params.sceneIndex,
    videoUrl,
    objectKey,
    predictionId: pVideoResult.predictionId,
    modelId: pVideoResult.modelId,
    contentType: "video/mp4",
    durationSeconds: params.durationSeconds,
    resolution: params.resolution,
  };
}
