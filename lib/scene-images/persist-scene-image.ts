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
import { createAdminClient } from "@/lib/supabase/admin";
import { reviewVisualFrames, type VisualReview } from "@/lib/video-quality/visual-review";

export type SceneImageResult = {
  qualityReview?: VisualReview;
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
    "One decisive cinematic moment with a clearly identifiable subject and action, plausible anatomy and geometry, intentional focal point, clean foreground/midground/background separation, natural material detail, and motion-friendly composition within the requested aspect ratio.",
    "Maintain continuity with the other scenes: same visual universe, consistent color palette, lighting direction, lens/composition language, texture level, era, wardrobe logic, props, and recurring character/object traits.",
    "If the prompt includes a recurring person or character, keep face shape, age, hairstyle, outfit, body type, and accessories consistent with the same character across scenes.",
    "Preserve the exact stated prop condition and spatial relationships. Do not add unsupported people, products, signage, or story events. Leave breathing room for captions without making the subject tiny.",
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
  assetRole?: "continuity_anchor";
  referenceImages?: string[];
  userId: string;
  generationId: string;
  sceneIndex: number;
  prompt: string;
  aspectRatio: FluxAspectRatio;
  imageQuality?: VideoGenerationImageQualityId | null;
  imageModelId?: FluxImageModelId;
  outputFormat?: FluxOutputFormat;
}, qualityAttempt = 0): Promise<SceneImageResult> {
  const outputFormat = params.outputFormat ?? DEFAULT_OUTPUT_FORMAT;
  let modelId =
    params.imageModelId ?? imageQualityToFluxModel(params.imageQuality ?? "low");
  if (!params.imageModelId && params.imageQuality === "ultra_high"
    && process.env.VIDEO_FLUX3_PREMIUM_ENABLED === "true") modelId = "black-forest-labs/flux-3-image";
  let references = params.imageModelId === "black-forest-labs/flux-3-image" ? params.referenceImages : undefined;
  let prompt = params.prompt;
  // Explicit model requests (including anchor preparation and talking characters)
  // retain their existing routing. Only faceless pipeline calls omit imageModelId.
  if (!params.imageModelId && process.env.VIDEO_FLUX3_CONTINUITY_ENABLED === "true") {
    const { data, error } = await createAdminClient().from("video_generations")
      .select("generator_family, video_type, visual_anchor, production_plan, edit_decision_list")
      .eq("id", params.generationId).eq("user_id", params.userId).single();
    if (error || !data) throw new Error("Could not load visual continuity anchor.");
    if (data.generator_family === "faceless" && ["moving", "full_ai"].includes(data.video_type ?? "")) {
      if (!data.visual_anchor) throw new Error("Visual anchor must be prepared before scene images.");
      if (process.env.VIDEO_VISUAL_QA_ENABLED === "true" && data.visual_anchor.reviewStatus !== "approved") throw new Error("Visual continuity anchor has not passed quality review.");
      if (params.sceneIndex === 1 && data.visual_anchor.reuseAsFirstScene !== false) return data.visual_anchor.image;
      modelId = "black-forest-labs/flux-3-image";
      const subject = data.production_plan?.shots.find((shot) => shot.index === params.sceneIndex)?.subject.trim().toLocaleLowerCase("en");
      const useAnchor = !data.edit_decision_list || !data.visual_anchor.referenceSubject ||
        subject === data.visual_anchor.referenceSubject.toLocaleLowerCase("en");
      references = [...new Set([...(useAnchor ? [data.visual_anchor.image.imageUrl] : []), ...(params.referenceImages ?? [])])].slice(0, 2);
      prompt = `${prompt}\n${useAnchor ? "Use the reference image to preserve recurring identity, clothing, materials and visual style, not to copy its pose or composition." : "Do not insert the anchor's unrelated subject into this scene."} Follow this scene's action and location. Continuity bible: ${data.visual_anchor.visualBible}`;
    }
  }

  const { imageUrl: replicateUrl, predictionId } = await generateFluxImageUrl({
    modelId,
    prompt,
    referenceImages: references,
    aspectRatio: params.aspectRatio,
    outputFormat,
  });

  const downloadRes = await fetch(replicateUrl).catch((error: unknown) => {
    throw new Error(
      `Flux image download transport failed for scene ${params.sceneIndex} (${modelId}): ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  });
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
    // Anchor candidates must be immutable: a concurrent/retried preparation may
    // lose the database claim and must not overwrite the winning reference bytes.
    filename: params.assetRole === "continuity_anchor"
      ? `anchor-${predictionId.replace(/[^a-zA-Z0-9_-]/g, "")}.${outputFormat}`
      : process.env.VIDEO_VISUAL_QA_ENABLED === "true"
        ? `scene-${sceneIdPadded}-${predictionId.replace(/[^a-zA-Z0-9_-]/g, "")}.${outputFormat}`
        : `scene-${sceneIdPadded}.${outputFormat}`,
  });
  const contentType = fluxOutputContentType(outputFormat);

  const imageUrl = await uploadPublicImage({
    objectKey,
    body: buffer,
    contentType,
  }).catch((error: unknown) => {
    throw new Error(
      `Scene image R2 upload failed for scene ${params.sceneIndex} (${modelId}): ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  });

  const qualityReview = process.env.VIDEO_VISUAL_QA_ENABLED === "true" && (!params.imageModelId || params.assetRole === "continuity_anchor")
    ? await reviewVisualFrames({ frames: [imageUrl], referenceUrl: references?.[0], brief: prompt }) : undefined;
  if (qualityReview) {
    const { error } = await createAdminClient().from("video_asset_reviews").upsert({
      generation_id: params.generationId, user_id: params.userId, asset_id: predictionId,
      scene_index: params.sceneIndex, asset_url: imageUrl, review: qualityReview,
    }, { onConflict: "generation_id,asset_id" });
    if (error) throw new Error("Could not persist visual quality review.");
    if (qualityReview.status !== "approved") {
      if (qualityAttempt === 0) return generateAndPersistSceneImage(params, 1);
      throw new Error(`Visual quality rejected scene ${params.sceneIndex} after two candidates; revise the brief or anchor before retrying.`);
    }
  }

  return {
    ...(qualityReview ? { qualityReview } : {}),
    sceneIndex: params.sceneIndex,
    imageUrl,
    objectKey,
    prompt,
    predictionId,
    modelId,
    contentType,
  };
}
