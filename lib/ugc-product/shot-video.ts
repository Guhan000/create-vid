/**
 * UGC product reference, Phase 6: one 3D product shot.
 *
 * FLUX 2 Max hero still (product photos as references) → p-video-2-pro-
 * reference 5s at 768p in cost mode (Ultra: upscaled to 1080p by
 * storeProClip) → product-consistency QA on sampled frames → one re-roll →
 * 2.5D product card fallback (rendered by Remotion from the product photo,
 * so the label always stays crisp). Every paid call has its own job key and
 * the finished shot is stored on the row, so retries never pay twice.
 */
import { buildPVideo2ProReferenceInput, P_VIDEO_2_PRO_REFERENCE_MODEL_ID, stableSeed } from "@/lib/replicate/pruna-v2";
import { generateFluxImageUrl } from "@/lib/replicate/flux-schnell";
import { runReplicateVideoModel } from "@/lib/replicate/run-video-model";
import { PRUNA_PRO_FALLBACK_RULES } from "@/lib/replicate/validation-fallback";
import { isImageModerationRejection } from "@/lib/scene-images/safe-prompt";
import { storeProClip } from "@/lib/scene-videos/persist-scene-video";
import { saveGenerationProduct } from "@/lib/video-generations/persist";
import { inspectRemoteMedia } from "@/lib/video-quality/media-inspection";
import { stepErrorKind } from "@/lib/video-workflow/errors";
import { COMPOSITE_MODEL_ID, COMPOSITE_RESOLUTION, persistGeneratedImage, PRODUCT_IMAGE_MAX_WAIT_MS, productBrief, readGenerationProduct } from "./composite";
import type { ProductAspect } from "./composite-prompt";
import { judgeTakeFrames, type TakeFrameJudgement } from "./judge";
import { buildShotMotionPrompt, buildShotStillPrompt, PRODUCT_SHOT_SECONDS, planProductShots, type PlannedProductShot } from "./shots";
import type { GenerationProductShot } from "./types";

const SHOT_TRANSFER_RESERVE_MS = 180_000;
export const PRODUCT_SHOT_ATTEMPTS = 2;

/** QA verdict on sampled frames: reject a clip whose product visibly drifts. */
export function shotQaRejects(summary: { warped: number[]; badHands: number[]; minConsistency: number }, frames: TakeFrameJudgement[]): boolean {
  const visible = frames.filter((f) => f.productVisible).length;
  return visible < Math.ceil(frames.length / 2) || summary.warped.length >= 2 || summary.minConsistency <= 2 || summary.badHands.length >= 2;
}

/** Plan the shots for this video from the script's product beats (reads the product row). */
export async function planGenerationProductShots(params: {
  userId: string;
  generationId: string;
  scenes: Array<{ index: number; voiceover: string; productBeat?: PlannedProductShot["beat"] | null }>;
  durationSeconds: number;
}): Promise<PlannedProductShot[]> {
  const product = await readGenerationProduct(params.generationId, params.userId);
  return planProductShots({
    scenes: params.scenes,
    durationSeconds: params.durationSeconds,
    interaction: product.interaction,
    angleCount: product.angleUrls.length,
    printedText: product.analysis?.visibleText ?? "",
  });
}

function cardShot(shot: PlannedProductShot, stillUrl: string | null, attempt: number): GenerationProductShot {
  return { sceneIndex: shot.sceneIndex, beat: shot.beat, kind: shot.kind, voiceover: shot.voiceover,
    textStart: shot.textStart, textLength: shot.textLength, textTotal: shot.textTotal, stillUrl,
    videoUrl: null, predictionId: null, durationSeconds: null, resolution: null, attempt, qa: null, fallback: "card" };
}

export async function generateAndPersistProductShot(params: {
  userId: string;
  generationId: string;
  shot: PlannedProductShot;
  aspect: ProductAspect;
  resolution: "768p" | "1080p";
  /** Set by the workflow when the shot step failed for good: record the card fallback only. */
  fallbackReason?: string | null;
}): Promise<GenerationProductShot> {
  const product = await readGenerationProduct(params.generationId, params.userId);
  const existing = product.shots.find((s) => s.sceneIndex === params.shot.sceneIndex);
  if (existing && (existing.videoUrl || existing.fallback)) return existing;
  const sceneId = String(params.shot.sceneIndex).padStart(2, "0");
  const at = () => new Date().toISOString();
  const recordCard = async (reason: string, stillUrl: string | null, attempt: number) => {
    const card = cardShot(params.shot, stillUrl, attempt);
    await saveGenerationProduct(params.generationId, {
      upsertShots: [card],
      addFallbacks: [{ stage: "shot", reason: `scene_${sceneId}:${reason}`.slice(0, 300), at: at() }],
    });
    return card;
  };
  if (params.fallbackReason) return recordCard(params.fallbackReason, null, 0);

  const brief = productBrief(product, product.analysis);
  const references = [product.imageUrl, ...product.angleUrls];
  let stillUrl: string | null = null;
  let lastReason = "qa_rejected";
  for (let attempt = 1; attempt <= PRODUCT_SHOT_ATTEMPTS; attempt++) {
    const seed = stableSeed(`${params.generationId}:product-shot:${params.shot.sceneIndex}:a${attempt}`);
    let still: { imageUrl: string; predictionId: string };
    try {
      still = await generateFluxImageUrl({
        job: { generationId: params.generationId, jobKey: `product:shot:s${sceneId}:a${attempt}:still` },
        modelId: COMPOSITE_MODEL_ID,
        prompt: buildShotStillPrompt({ kind: params.shot.kind, brief, aspect: params.aspect }),
        referenceImages: references,
        aspectRatio: params.aspect,
        outputFormat: "webp",
        resolution: COMPOSITE_RESOLUTION,
        seed,
        maxWaitMs: PRODUCT_IMAGE_MAX_WAIT_MS,
        resumeReserveMs: SHOT_TRANSFER_RESERVE_MS,
      });
    } catch (error) {
      if (isImageModerationRejection(error) || stepErrorKind(error) === "permanent") {
        lastReason = "still_rejected";
        continue;
      }
      throw error;
    }
    stillUrl = (await persistGeneratedImage({ userId: params.userId, generationId: params.generationId, url: still.imageUrl,
      predictionId: still.predictionId, filename: `product-shot-${sceneId}-a${attempt}-still.webp` })).url;

    let generated: Awaited<ReturnType<typeof runReplicateVideoModel>>;
    try {
      generated = await runReplicateVideoModel({
        modelId: P_VIDEO_2_PRO_REFERENCE_MODEL_ID,
        label: "Product shot",
        input: buildPVideo2ProReferenceInput({
          prompt: buildShotMotionPrompt({ kind: params.shot.kind, brief }),
          firstFrameUrl: stillUrl,
          referenceImageUrls: references,
          durationSeconds: PRODUCT_SHOT_SECONDS,
          aspect: params.aspect,
          seed,
        }),
        maxWaitMs: 300_000,
        job: { generationId: params.generationId, jobKey: `product:shot:s${sceneId}:a${attempt}:video` },
        resumeReserveMs: SHOT_TRANSFER_RESERVE_MS,
        validationFallback: PRUNA_PRO_FALLBACK_RULES,
      });
    } catch (error) {
      if (stepErrorKind(error) === "permanent" || (error instanceof Error && isImageModerationRejection(error))) {
        lastReason = "video_rejected";
        continue;
      }
      throw error;
    }
    const stored = await storeProClip({
      userId: params.userId, generationId: params.generationId,
      fileStem: `product-shot-${sceneId}-a${attempt}`, jobStem: `product-shot:s${sceneId}:a${attempt}`,
      generated, resolution: params.resolution,
    });

    let qa: GenerationProductShot["qa"] = null;
    try {
      const inspection = await inspectRemoteMedia(stored.videoUrl, "video");
      const verdict = await judgeTakeFrames({ productUrl: product.imageUrl, frames: inspection.frames });
      qa = { minConsistency: verdict.summary.minConsistency, warped: verdict.summary.warped };
      if (shotQaRejects(verdict.summary, verdict.frames)) {
        lastReason = `qa_rejected_min_${verdict.summary.minConsistency}`;
        continue;
      }
    } catch (error) {
      // QA outage: keep the clip rather than lose a paid shot.
      console.warn("[ugc-product] shot QA unavailable", { generationId: params.generationId, message: error instanceof Error ? error.message : String(error) });
    }

    const shot: GenerationProductShot = {
      sceneIndex: params.shot.sceneIndex, beat: params.shot.beat, kind: params.shot.kind, voiceover: params.shot.voiceover,
      textStart: params.shot.textStart, textLength: params.shot.textLength, textTotal: params.shot.textTotal,
      stillUrl, videoUrl: stored.videoUrl, predictionId: generated.predictionId,
      durationSeconds: stored.seconds ?? PRODUCT_SHOT_SECONDS, resolution: stored.upscaled ? "1080p" : "768p",
      attempt, qa, fallback: null,
    };
    await saveGenerationProduct(params.generationId, {
      upsertShots: [shot],
      ...(attempt > 1 || !qa ? { addFallbacks: [{ stage: "shot" as const, reason: `scene_${sceneId}:${!qa ? "qa_unavailable" : `accepted_attempt_${attempt}`}`, at: at() }] } : {}),
    });
    return shot;
  }
  return recordCard(lastReason, stillUrl, PRODUCT_SHOT_ATTEMPTS);
}
