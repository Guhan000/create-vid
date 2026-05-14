import { buildGenerationAssetKey } from "@/lib/r2/object-keys";
import {
  fluxOutputContentType,
  generateFluxSchnellImageUrl,
  type FluxAspectRatio,
  type FluxOutputFormat,
} from "@/lib/replicate/flux-schnell";
import { uploadPublicImage } from "@/lib/r2/upload-public-image";

export type SceneImageResult = {
  sceneIndex: number;
  /** Permanent R2 URL of the persisted image. */
  imageUrl: string;
  /** R2 object key (useful if we later sign or move the asset). */
  objectKey: string;
  /** Prompt that was actually sent to Flux Schnell. */
  prompt: string;
  /** Replicate prediction id for traceability. */
  predictionId: string;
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
  const style = videoStyle?.trim();
  if (!style) {
    return trimmed;
  }
  return `${trimmed}. Visual style: ${style}.`;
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
  outputFormat?: FluxOutputFormat;
}): Promise<SceneImageResult> {
  const outputFormat = params.outputFormat ?? DEFAULT_OUTPUT_FORMAT;

  const { imageUrl: replicateUrl, predictionId } = await generateFluxSchnellImageUrl({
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
    contentType,
  };
}
