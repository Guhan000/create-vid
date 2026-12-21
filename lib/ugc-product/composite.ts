/**
 * UGC product reference, Lever A: the creator-with-product first frame.
 *
 * FLUX 2 Max gets [creator preset, product photo, angle photos] and makes two
 * seeded candidates in parallel; the vision judge scores both and the best
 * approved one becomes frame 0 of the Pro-avatar take. Fallback ladder (the
 * video never fails because of the product):
 *   attempt 1 → attempt 2 (same pose, judge defects as fixes, new seeds)
 *   → attempt 3 with an easier pose (hold → table) → the unchanged preset.
 * Every FLUX call has its own job key (resumable, never paid twice) and the
 * finished result is stored on the row, so a retried step returns it as is.
 */
import { avatarPresetFromObjectKey } from "@/lib/avatar/presets";
import { buildGenerationAssetKey, versionedFilename } from "@/lib/r2/object-keys";
import { uploadPublicImage } from "@/lib/r2/upload-public-image";
import { generateFluxImageUrl } from "@/lib/replicate/flux-schnell";
import { stableSeed } from "@/lib/replicate/pruna-v2";
import { isImageModerationRejection } from "@/lib/scene-images/safe-prompt";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedVideoGenerationFields } from "@/lib/db/video-generations";
import { saveGenerationProduct } from "@/lib/video-generations/persist";
import { permanentStepError, stepErrorKind } from "@/lib/video-workflow/errors";
import { analyzeProductPhotos } from "./analysis";
import {
  buildCompositePrompt,
  buildTakeProductClause,
  cleanBriefText,
  type ProductAspect,
  type ProductBrief,
  type ProductInteraction,
} from "./composite-prompt";
import { judgeCompositeCandidate, pickBestComposite, softAcceptable, type CompositeVerdict, type NormalizedBox } from "./judge";
import type { GenerationProductReference, ProductAnalysis } from "./types";

export const COMPOSITE_MODEL_ID = "black-forest-labs/flux-2-max" as const;
export const COMPOSITE_RESOLUTION = "2 MP";
/**
 * FLUX 2 Max at 2 MP with 3–4 references often queues + runs past the default
 * 90s; past the budget a prediction is cancelled and re-created (a duplicate
 * image with the same seed). 4 minutes, and the step pauses/resumes the same
 * prediction when the executor deadline nears.
 */
export const PRODUCT_IMAGE_MAX_WAIT_MS = 240_000;
const PRODUCT_IMAGE_RESUME_RESERVE_MS = 60_000;
const MAX_IMAGE_BYTES = 32 * 1024 * 1024;

export type ProductFrameResult = {
  /** Frame 0 for the take: the composite, or the unchanged preset after the ladder. */
  imageUrl: string;
  usedComposite: boolean;
  interaction: ProductInteraction;
  /** Appended to the take direction; null when the creator doesn't hold or show the product. */
  takeClause: string | null;
  faceBox: NormalizedBox | null;
  productBox: NormalizedBox | null;
};

// ---------- pure helpers (tested) ----------

/**
 * At most 3 images, always in the pose the user got (never switched): two
 * candidates, then one retry with the judge's defects as fixes.
 */
export function compositeAttemptPlan(interaction: ProductInteraction): Array<{ attempt: number; interaction: ProductInteraction; withFixes: boolean; candidates: number }> {
  return [
    { attempt: 1, interaction, withFixes: false, candidates: 2 },
    { attempt: 2, interaction, withFixes: true, candidates: 1 },
  ];
}

/** The judge's defects as one corrective sentence (sanitized, capped). */
export function fixesLine(defects: readonly string[]): string {
  const items = defects.map((d) => cleanBriefText(d, 140)).filter(Boolean).slice(0, 4);
  return items.length ? `Fix these problems from the previous attempt: ${items.join("; ")}.` : "";
}

export function productBrief(product: Pick<GenerationProductReference, "name" | "angleUrls">, analysis: ProductAnalysis | null): ProductBrief {
  return {
    name: product.name,
    look: analysis?.look ?? null,
    sizeCm: analysis?.sizeCm ?? null,
    material: analysis && analysis.material !== "mixed" ? analysis.material : null,
    setting: analysis?.suggestedSetting ?? null,
    angleCount: product.angleUrls.length,
  };
}

// ---------- I/O ----------

export async function readGenerationProduct(generationId: string, userId: string): Promise<GenerationProductReference> {
  const { data, error } = await getOwnedVideoGenerationFields(createAdminClient(), generationId, userId, ["product_reference"]);
  if (error || !data) throw new Error(`Could not read the product for ${generationId}: ${error?.message ?? "no row"}`);
  if (!data.product_reference) throw permanentStepError("This video has no product attached.");
  return data.product_reference;
}

async function readBounded(body: ReadableStream<Uint8Array>): Promise<Buffer> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_IMAGE_BYTES) throw new Error("Product frame exceeds the maximum supported size.");
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (!total) throw new Error("FLUX returned an empty product frame.");
  return Buffer.concat(chunks, total);
}

/** Copy a generated image to R2 (Replicate output URLs expire in ~1h). */
export async function persistGeneratedImage(params: { userId: string; generationId: string; url: string; predictionId: string; filename: string }): Promise<{ url: string; objectKey: string }> {
  const response = await fetch(params.url, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok || !response.body) throw new Error(`Product image download failed: ${response.status}`);
  const length = Number(response.headers.get("content-length") ?? 0);
  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: versionedFilename(params.filename, params.predictionId),
  });
  const streamable = Number.isSafeInteger(length) && length > 0 && length <= MAX_IMAGE_BYTES;
  const url = await uploadPublicImage({
    objectKey,
    body: streamable ? response.body : await readBounded(response.body),
    ...(streamable ? { contentLength: length } : {}),
    contentType: "image/webp",
  });
  return { url, objectKey };
}

type Candidate = { url: string; predictionId: string; seed: number; verdict: CompositeVerdict | null; judgeFailed: boolean };

async function runCandidate(params: {
  generationId: string;
  attempt: number;
  index: number;
  prompt: string;
  references: string[];
  aspect: ProductAspect;
  creatorUrl: string;
  productUrls: string[];
}): Promise<Candidate | null> {
  const seed = stableSeed(`${params.generationId}:product:a${params.attempt}:c${params.index}`);
  let image: { imageUrl: string; predictionId: string };
  try {
    image = await generateFluxImageUrl({
      job: { generationId: params.generationId, jobKey: `product:composite:a${params.attempt}:c${params.index}` },
      modelId: COMPOSITE_MODEL_ID,
      prompt: params.prompt,
      referenceImages: params.references,
      aspectRatio: params.aspect,
      outputFormat: "webp",
      resolution: COMPOSITE_RESOLUTION,
      seed,
      maxWaitMs: PRODUCT_IMAGE_MAX_WAIT_MS,
      resumeReserveMs: PRODUCT_IMAGE_RESUME_RESERVE_MS,
    });
  } catch (error) {
    // A safety flag or a permanent input error is a failed candidate; a
    // retriable provider error retries the step (finished jobs resume).
    if (isImageModerationRejection(error) || stepErrorKind(error) === "permanent") return null;
    throw error;
  }
  try {
    const verdict = await judgeCompositeCandidate({
      creatorUrl: params.creatorUrl,
      productUrls: params.productUrls,
      candidateUrl: image.imageUrl,
      brief: params.prompt,
    });
    return { url: image.imageUrl, predictionId: image.predictionId, seed, verdict, judgeFailed: false };
  } catch (error) {
    console.warn("[ugc-product] composite judge unavailable", { message: error instanceof Error ? error.message : String(error) });
    return { url: image.imageUrl, predictionId: image.predictionId, seed, verdict: null, judgeFailed: true };
  }
}

const now = () => new Date().toISOString();

export async function composeProductFrame(params: {
  userId: string;
  generationId: string;
  avatarPresetId: string;
  aspect: ProductAspect;
}): Promise<ProductFrameResult> {
  const preset = avatarPresetFromObjectKey(params.avatarPresetId);
  if (!preset) throw permanentStepError("Invalid creator selected.");
  let product = await readGenerationProduct(params.generationId, params.userId);

  // Retried step after success: reuse the stored frame.
  if (product.composite) {
    return {
      imageUrl: product.composite.url,
      usedComposite: true,
      interaction: product.composite.interaction,
      takeClause: buildTakeProductClause({ interaction: product.composite.interaction, brief: { name: product.name } }),
      faceBox: product.composite.faceBox,
      productBox: product.composite.productBox,
    };
  }
  if (product.fallbacks.some((f) => f.stage === "composite" && f.reason.startsWith("ladder_exhausted"))) {
    return { imageUrl: preset.imageUrl, usedComposite: false, interaction: product.interaction, takeClause: null, faceBox: null, productBox: null };
  }

  const productUrls = [product.imageUrl, ...product.angleUrls];
  // Not checked at upload (our outage): check before any paid image call.
  if (!product.analysis) {
    try {
      const { analysis } = await analyzeProductPhotos(productUrls);
      product = await saveGenerationProduct(params.generationId, { analysis });
    } catch (error) {
      console.warn("[ugc-product] analysis still unavailable", { message: error instanceof Error ? error.message : String(error) });
      product = await saveGenerationProduct(params.generationId, { addFallbacks: [{ stage: "analysis", reason: "unavailable_at_generate", at: now() }] });
    }
  }
  if (product.analysis?.policy.level === "blocked") {
    // The generation fails and its credits are refunded (DB trigger).
    throw permanentStepError("This product type can't be promoted in UGC videos.");
  }

  const brief = productBrief(product, product.analysis);
  const references = [preset.imageUrl, ...productUrls];
  let previousDefects: string[] = [];
  const seen: Array<Candidate & { attempt: number }> = [];
  const accept = async (accepted: Candidate, attempt: number, extra: Array<{ stage: "composite" | "judge"; reason: string; at: string }>) => {
    const stored = await persistGeneratedImage({ userId: params.userId, generationId: params.generationId,
      url: accepted.url, predictionId: accepted.predictionId, filename: `product-frame-a${attempt}.webp` });
    await saveGenerationProduct(params.generationId, {
      composite: {
        url: stored.url, objectKey: stored.objectKey, predictionId: accepted.predictionId, seed: accepted.seed,
        attempt, interaction: product.interaction, verdict: accepted.verdict,
        faceBox: accepted.verdict?.faceBox ?? null, productBox: accepted.verdict?.productBox ?? null,
      },
      addFallbacks: [
        ...extra,
        ...(accepted.verdict ? [] : [{ stage: "judge" as const, reason: "composite_judge_unavailable", at: now() }]),
      ],
    });
    return {
      imageUrl: stored.url,
      usedComposite: true,
      interaction: product.interaction,
      takeClause: buildTakeProductClause({ interaction: product.interaction, brief: { name: product.name } }),
      faceBox: accepted.verdict?.faceBox ?? null,
      productBox: accepted.verdict?.productBox ?? null,
    };
  };
  for (const step of compositeAttemptPlan(product.interaction)) {
    const prompt = [buildCompositePrompt({ interaction: step.interaction, brief, aspect: params.aspect }),
      step.withFixes ? fixesLine(previousDefects) : ""].filter(Boolean).join(" ");
    // Settle every candidate: one slow image never throws away the other.
    const settled = await Promise.allSettled(Array.from({ length: step.candidates }, (_, index) =>
      runCandidate({ generationId: params.generationId, attempt: step.attempt, index, prompt, references, aspect: params.aspect,
        creatorUrl: preset.imageUrl, productUrls })));
    const candidates = settled.flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : []));
    const retriable = settled.find((r): r is PromiseRejectedResult => r.status === "rejected");
    seen.push(...candidates.map((c) => ({ ...c, attempt: step.attempt })));

    const judged = candidates.filter((c) => c.verdict);
    const best = pickBestComposite(judged);
    if (best?.verdict?.status === "approved") {
      return accept(best, step.attempt, step.attempt > 1 ? [{ stage: "composite", reason: `accepted_attempt_${step.attempt}`, at: now() }] : []);
    }
    // Judge down for every candidate: take the first frame rather than fail a paid video.
    if (!judged.length && candidates.length && candidates.every((c) => c.judgeFailed) && !retriable) {
      return accept(candidates[0], step.attempt, []);
    }
    // A candidate still owed by the provider: retry the step (finished ones resume, nothing is re-made).
    if (retriable) throw retriable.reason;
    previousDefects = best?.verdict ? [...best.verdict.defects, ...best.verdict.failed.map((d) => `${d} too low`)] : previousDefects;
  }

  // Last resort before dropping the product: the best frame that keeps the
  // creator's face and a clear mouth with a recognisable product.
  const soft = pickBestComposite(seen.filter((c) => c.verdict && softAcceptable(c.verdict)));
  if (soft) {
    return accept(soft, soft.attempt, [{ stage: "composite", reason: `soft_accept:${(soft.verdict?.failed ?? []).join(",")}`.slice(0, 300), at: now() }]);
  }

  // Ladder exhausted: the unchanged creator; the product appears in product shots (or cards).
  await saveGenerationProduct(params.generationId, {
    addFallbacks: [{ stage: "composite", reason: `ladder_exhausted:${previousDefects.slice(0, 3).join(" | ").slice(0, 300)}`, at: now() }],
  });
  return { imageUrl: preset.imageUrl, usedComposite: false, interaction: product.interaction, takeClause: null, faceBox: null, productBox: null };
}
