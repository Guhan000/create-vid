import { buildGenerationAssetKey, versionedFilename } from "@/lib/r2/object-keys";
import {
  fluxOutputContentType,
  fluxReferenceParam,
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
import { findWorkflowJob } from "@/lib/video-workflow/jobs";
import { isImageModerationRejection, rewriteFlaggedImagePrompt } from "./safe-prompt";
import { promptQualityEnabled, QUALITY_IMAGE_SUFFIX } from "@/lib/video-script/prompt-quality";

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
const MAX_IMAGE_BYTES = 32 * 1024 * 1024;

async function readBoundedImage(body: ReadableStream<Uint8Array>, maxBytes: number): Promise<Buffer> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) throw new Error("Flux image exceeds the maximum supported size.");
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }
  if (total === 0) throw new Error("Flux returned an empty image body.");
  return Buffer.concat(chunks, total);
}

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
    // Quality wording (on unless VIDEO_PROMPT_QUALITY_ENABLED=false); absent, the prompt is unchanged.
    ...(promptQualityEnabled() ? [QUALITY_IMAGE_SUFFIX] : []),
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
  /** 2 = quality pipeline: condition on the v2 character sheet when one exists. */
  pipelineVersion?: 1 | 2;
  /** Overrides the job-key label (e.g. one key per 3D Story character sheet). */
  jobLabel?: string;
  /** FLUX 2 output size for this image (AI Film v3 keyframes: "2 MP"); absent = unchanged default. */
  fluxResolution?: string;
}, qualityAttempt = 0): Promise<SceneImageResult> {
  const outputFormat = params.outputFormat ?? DEFAULT_OUTPUT_FORMAT;
  let modelId =
    params.imageModelId ?? imageQualityToFluxModel(params.imageQuality ?? "low");
  if (!params.imageModelId && params.imageQuality === "ultra_high"
    && process.env.VIDEO_FLUX3_PREMIUM_ENABLED === "true") modelId = "black-forest-labs/flux-3-image";
  // Explicit references go to Flux 3 (any pipeline) or, in v2, to a FLUX 2
  // tier through its input_images (3D Story keyframes with character sheets).
  let references = params.imageModelId === "black-forest-labs/flux-3-image"
    || (params.pipelineVersion === 2 && params.imageModelId && params.referenceImages?.length && fluxReferenceParam(params.imageModelId))
    ? params.referenceImages : undefined;
  let prompt = params.prompt;
  // Explicit model requests (including anchor preparation and talking characters)
  // retain their existing routing. Only faceless pipeline calls omit imageModelId.
  const legacyContinuity = process.env.VIDEO_FLUX3_CONTINUITY_ENABLED === "true";
  if (!params.imageModelId && (legacyContinuity || params.pipelineVersion === 2)) {
    const { data, error } = await createAdminClient().from("video_generations")
      .select("generator_family, video_type, visual_anchor, production_plan, edit_decision_list")
      .eq("id", params.generationId).eq("user_id", params.userId).single();
    if (error || !data) throw new Error("Could not load visual continuity anchor.");
    // v2 without the legacy flag: a story with no recurring subject has no sheet.
    const sheetOptional = !legacyContinuity;
    if (data.generator_family === "faceless" && ["moving", "full_ai"].includes(data.video_type ?? "")
      && (data.visual_anchor || !sheetOptional)) {
      if (!data.visual_anchor) throw new Error("Visual anchor must be prepared before scene images.");
      if (process.env.VIDEO_VISUAL_QA_ENABLED === "true" && data.visual_anchor.reviewStatus !== "approved") throw new Error("Visual continuity anchor has not passed quality review.");
      if (params.sceneIndex === 1 && data.visual_anchor.reuseAsFirstScene !== false) return data.visual_anchor.image;
      // v2 keeps the chosen FLUX 2 tier (references via input_images, unless
      // VIDEO_FLUX2_REFERENCE_PARAM=off); otherwise Flux 3 carries the reference.
      modelId = sheetOptional && fluxReferenceParam(modelId) ? modelId : "black-forest-labs/flux-3-image";
      const subject = data.production_plan?.shots.find((shot) => shot.index === params.sceneIndex)?.subject.trim().toLocaleLowerCase("en");
      const useAnchor = !data.edit_decision_list || !data.visual_anchor.referenceSubject ||
        subject === data.visual_anchor.referenceSubject.toLocaleLowerCase("en");
      references = [...new Set([...(useAnchor ? [data.visual_anchor.image.imageUrl] : []), ...(params.referenceImages ?? [])])].slice(0, 2);
      prompt = `${prompt}\n${useAnchor ? "Use the reference image to preserve recurring identity, clothing, materials and visual style, not to copy its pose or composition." : "Do not insert the anchor's unrelated subject into this scene."} Follow this scene's action and location. Continuity bible: ${data.visual_anchor.visualBible}`;
    }
  }

  const tracePresenterImage = params.sceneIndex === 1 && modelId === "black-forest-labs/flux-2-max";
  if (tracePresenterImage) console.info("Presenter image generation started", { generationId: params.generationId, modelId });
  const sceneJobLabel = params.jobLabel ?? (params.assetRole === "continuity_anchor"
    ? "anchor"
    : `scene-${String(params.sceneIndex).padStart(2, "0")}`);
  // Quality replacements get their own key so a rejected image is never resumed.
  const jobKey = `image:${sceneJobLabel}:q${qualityAttempt}`;
  const safeJob = { generationId: params.generationId, jobKey: `${jobKey}:safe` };
  const runFlux = (job: { generationId: string; jobKey: string }, text: string) => generateFluxImageUrl({
    ...(params.fluxResolution ? { resolution: params.fluxResolution } : {}),
    job,
    modelId,
    prompt: text,
    referenceImages: references,
    aspectRatio: params.aspectRatio,
    outputFormat,
  });
  // v2: a creator should never lose a video to a false-positive safety flag
  // on an ordinary prompt. After the neutral rewrite is also flagged, retry
  // without the character reference (input images are moderated strictly),
  // then on FLUX 2 Max at its most permissive safety setting (keeps the look
  // close to the other scenes), and only then on FLUX Schnell (Replicate's own,
  // separate safety checker) as the last resort before failing the video.
  // Each stage has its own job key; a recorded later stage means the earlier
  // ones were already rejected, so a resumed step starts there.
  type FallbackStage = { key: string; model: FluxImageModelId; dropReferences: boolean; safetyTolerance?: number };
  const fallbackStages: FallbackStage[] = params.pipelineVersion === 2 && !params.assetRole
    ? [
        ...(references?.length ? [{ key: `${jobKey}:safe-noref`, model: modelId, dropReferences: true }] : []),
        ...(modelId !== "black-forest-labs/flux-schnell"
          ? [
              { key: `${jobKey}:safe-max`, model: "black-forest-labs/flux-2-max" as FluxImageModelId, dropReferences: true, safetyTolerance: 5 },
              { key: `${jobKey}:safe-alt`, model: "black-forest-labs/flux-schnell" as FluxImageModelId, dropReferences: true },
            ]
          : []),
      ]
    : [];
  const runFallbacks = async (rejection: unknown, safePrompt: string, from = 0) => {
    let lastRejection = rejection;
    for (const stage of fallbackStages.slice(from)) {
      console.info("Retrying a flagged scene image with a fallback", {
        generationId: params.generationId, sceneIndex: params.sceneIndex, from: modelId, to: stage.model,
        references: !stage.dropReferences,
      });
      try {
        const result = await generateFluxImageUrl({
          job: { generationId: params.generationId, jobKey: stage.key },
          modelId: stage.model,
          prompt: safePrompt,
          ...(stage.dropReferences ? {} : { referenceImages: references }),
          ...(stage.safetyTolerance ? { safetyTolerance: stage.safetyTolerance } : {}),
          ...(params.fluxResolution ? { resolution: params.fluxResolution } : {}),
          aspectRatio: params.aspectRatio,
          outputFormat,
        });
        modelId = stage.model;
        if (stage.dropReferences) references = undefined;
        return result;
      } catch (error) {
        if (!isImageModerationRejection(error)) throw error;
        lastRejection = error;
      }
    }
    throw lastRejection;
  };
  // One safety-filter rejection gets one neutral rewrite under its own job key.
  // A ledger entry for that key means an earlier run of this step was already
  // rejected, so go straight to the rewrite instead of paying for the same
  // rejected prompt again (a recorded failed prediction is recreated, not reused).
  const safeRetry = async (rejection: unknown) => {
    let safePrompt: string;
    try {
      safePrompt = await rewriteFlaggedImagePrompt(prompt);
    } catch (rewriteError) {
      console.warn("Flagged image prompt could not be rewritten", {
        generationId: params.generationId, sceneIndex: params.sceneIndex,
        message: rewriteError instanceof Error ? rewriteError.message : String(rewriteError),
      });
      throw rejection;
    }
    console.info("Retrying a flagged scene image with a neutral prompt", {
      generationId: params.generationId, sceneIndex: params.sceneIndex, modelId,
    });
    prompt = safePrompt;
    // A recorded fallback stage: the rewrite was already rejected on a
    // previous run of this step, so resume at the latest recorded stage.
    let resumeAt = -1;
    for (let i = fallbackStages.length - 1; i >= 0 && resumeAt < 0; i--) {
      if (await findWorkflowJob({ generationId: params.generationId, jobKey: fallbackStages[i].key })) resumeAt = i;
    }
    if (resumeAt >= 0) return runFallbacks(rejection, safePrompt, resumeAt);
    return runFlux(safeJob, safePrompt).catch((error: unknown) => {
      if (!isImageModerationRejection(error) || !fallbackStages.length) throw error;
      return runFallbacks(error, safePrompt);
    });
  };
  const { imageUrl: replicateUrl, predictionId } = await findWorkflowJob(safeJob)
    ? await safeRetry(new Error("An earlier attempt of this scene image was blocked by the provider's content filter."))
    : await runFlux({ generationId: params.generationId, jobKey }, prompt).catch((error: unknown) => {
        if (!isImageModerationRejection(error)) throw error;
        return safeRetry(error);
      });
  if (tracePresenterImage) console.info("Presenter image prediction ready", { generationId: params.generationId, predictionId });

  const downloadRes = await fetch(replicateUrl, { signal: AbortSignal.timeout(60_000) }).catch((error: unknown) => {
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
  if (!downloadRes.body) throw new Error("Flux returned an empty image body.");
  let reportedLength = Number(downloadRes.headers.get("content-length"));
  const contentEncoding = downloadRes.headers.get("content-encoding")?.toLowerCase();
  const unencoded = !contentEncoding || contentEncoding === "identity";
  if ((!Number.isSafeInteger(reportedLength) || reportedLength <= 0) && unencoded) {
    // Some output hosts omit Content-Length on GET while exposing it on HEAD.
    // A short best-effort HEAD lets those images use the streaming path too.
    const head = await fetch(replicateUrl, { method: "HEAD", signal: AbortSignal.timeout(5_000) }).catch(() => null);
    if (head?.ok) reportedLength = Number(head.headers.get("content-length"));
  }
  const canStream = Number.isSafeInteger(reportedLength) && reportedLength > 0 &&
    unencoded;
  if (tracePresenterImage) console.info("Presenter image download ready", {
    generationId: params.generationId, contentLength: Number.isSafeInteger(reportedLength) ? reportedLength : null,
    streamedUpload: canStream,
  });
  if (reportedLength > MAX_IMAGE_BYTES) {
    await downloadRes.body.cancel().catch(() => undefined);
    throw new Error("Flux image exceeds the maximum supported size.");
  }

  const sceneIdPadded = String(params.sceneIndex).padStart(2, "0");
  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    // Anchor candidates must be immutable: a concurrent/retried preparation may
    // lose the database claim and must not overwrite the winning reference bytes.
    filename: params.assetRole === "continuity_anchor"
      ? `anchor-${predictionId.replace(/[^a-zA-Z0-9_-]/g, "")}.${outputFormat}`
      : versionedFilename(`scene-${sceneIdPadded}.${outputFormat}`, predictionId),
  });
  const contentType = fluxOutputContentType(outputFormat);

  // In an OpenNext Worker, buffering each image competes for the same 128 MB
  // isolate memory as other concurrent video-generation requests.
  const body = canStream
    ? downloadRes.body
    : await readBoundedImage(downloadRes.body, MAX_IMAGE_BYTES);
  const imageUrl = await uploadPublicImage({
    objectKey,
    body,
    ...(canStream ? { contentLength: reportedLength } : {}),
    contentType,
  }).catch((error: unknown) => {
    throw new Error(
      `Scene image R2 upload failed for scene ${params.sceneIndex} (${modelId}): ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  });
  if (tracePresenterImage) console.info("Presenter image stored", { generationId: params.generationId, predictionId });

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
