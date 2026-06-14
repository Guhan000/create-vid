import { buildGenerationAssetKey } from "@/lib/r2/object-keys";
import {
  fluxOutputContentType,
  generateFluxImageUrl,
  type FluxAspectRatio,
  type FluxImageModelId,
  type FluxOutputFormat,
} from "@/lib/replicate/flux-schnell";
import { uploadPublicImage } from "@/lib/r2/upload-public-image";
import type { VideoGenerationImageQualityId } from "@/lib/types/database";
import { buildImageStylePrompt, getVideoStyleLabel } from "@/lib/video-styles/catalog";

export type SceneImageResult = {
  sceneIndex: number;
  /** Permanent R2 URL of the persisted image. */
  imageUrl: string;
  /** R2 object key (useful if we later sign or move the asset). */
  objectKey: string;
  /** Prompt that was actually sent to the selected Flux image model. */
  prompt: string;
  /** Replicate prediction id for traceability. */
  predictionId: string;
  /** Replicate model used for this scene image. */
  modelId: FluxImageModelId;
  /** Mime type written to R2. */
  contentType: "image/webp" | "image/jpeg" | "image/png";
};

const DEFAULT_OUTPUT_FORMAT: FluxOutputFormat = "webp";

/**
 * Apply the user's chosen style as an explicit suffix even though the script
 * step already biases imagePrompts toward the style — reinforcement helps Flux
 * stay on-brand across scenes.
 */
export function composeStyledImagePrompt(
  basePrompt: string,
  videoStyle: string | null,
): string {
  const trimmed = basePrompt.trim();
  const stylePrompt = buildImageStylePrompt(videoStyle);
  const styleLabel = getVideoStyleLabel(videoStyle);
  const videoFrameDirection = [
    "Create one frame from a continuous AI-generated short-form video sequence, not a standalone poster.",
    "Strong subject readability, clear foreground/midground/background separation, dynamic composition, detailed environment, and motion-friendly framing.",
    "Maintain continuity with the other scenes: same visual universe, consistent color palette, lighting direction, lens/composition language, texture level, era, wardrobe logic, props, and recurring character/object traits.",
    "If the prompt includes a recurring person or character, keep face shape, age, hairstyle, outfit, body type, and accessories consistent with the same character across scenes.",
    "No captions, no subtitles, no UI, no watermark, no random logos, no unreadable text blocks.",
  ].join(" ");
  if (!stylePrompt) {
    return `${trimmed}. ${videoFrameDirection}`;
  }
  return [
    trimmed,
    stylePrompt,
    styleLabel
      ? `The final image must clearly read as ${styleLabel}, and this style must stay consistent across every scene image.`
      : null,
    videoFrameDirection,
  ]
    .filter(Boolean)
    .join(". ");
}

export function imageQualityToFluxModel(
  quality: VideoGenerationImageQualityId | null,
): FluxImageModelId {
  switch (quality) {
    case "high":
      return "black-forest-labs/flux-2-pro";
    case "ultra_high":
      return "black-forest-labs/flux-2-max";
    case "low":
    case null:
      return "black-forest-labs/flux-schnell";
  }
}

/**
 * Run a single Flux Schnell prediction and persist the bytes to R2 under a
 * deterministic key so retries land on the same object.
 *
 * Combines the network calls into one Inngest step on purpose: Replicate's
 * output URL expires in ~1h, so we always want to download + re-upload before
 * the step returns.
 */
export async function generateAndPersistSceneImage(params: {
  userId: string;
  generationId: string;
  sceneIndex: number;
  prompt: string;
  aspectRatio: FluxAspectRatio;
  imageQuality?: VideoGenerationImageQualityId | null;
  imageModelId?: FluxImageModelId;
  outputFormat?: FluxOutputFormat;
}): Promise<SceneImageResult> {
  const outputFormat = params.outputFormat ?? DEFAULT_OUTPUT_FORMAT;
  const modelId =
    params.imageModelId ?? imageQualityToFluxModel(params.imageQuality ?? "low");

  const { imageUrl: replicateUrl, predictionId } = await generateFluxImageUrl({
    modelId,
    prompt: params.prompt,
    aspectRatio: params.aspectRatio,
    outputFormat,
  });

  const downloadRes = await fetch(replicateUrl);
  if (!downloadRes.ok) {
    throw new Error(
      `Failed to download Flux image (${downloadRes.status} ${downloadRes.statusText}).`,
    );
  }
  const arrayBuffer = await downloadRes.arrayBuffer();
  if (arrayBuffer.byteLength === 0) {
    throw new Error("Flux returned an empty image body.");
  }
  const buffer = Buffer.from(arrayBuffer);

  const sceneIdPadded = String(params.sceneIndex).padStart(2, "0");
  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: `scene-${sceneIdPadded}.${outputFormat}`,
  });
  const contentType = fluxOutputContentType(outputFormat);

  const imageUrl = await uploadPublicImage({
    objectKey,
    body: buffer,
    contentType,
  });

  return {
    sceneIndex: params.sceneIndex,
    imageUrl,
    objectKey,
    prompt: params.prompt,
    predictionId,
    modelId,
    contentType,
  };
}
