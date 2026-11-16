/**
 * UGC product reference: product consistency check of the finished take.
 * Log-only by the owner's decision (no take re-roll): 8 frames sampled by the
 * media-inspection service, judged against the product photo, stored as
 * `product_reference.takeCheck`. The renderer later places product shots
 * over warped moments. Never throws: a QA outage must not fail a video.
 */
import { saveGenerationProduct } from "@/lib/video-generations/persist";
import { inspectRemoteMedia } from "@/lib/video-quality/media-inspection";
import { judgeTakeFrames } from "./judge";

export type ProductTakeCheckResult =
  | { ok: true; status: "stable" | "warped"; warped: number[]; minConsistency: number }
  | { ok: false; reason: string };

export async function checkProductTake(params: { generationId: string; takeUrl: string; productUrl: string }): Promise<ProductTakeCheckResult> {
  try {
    if (!params.takeUrl.startsWith("https://") || !params.productUrl.startsWith("https://")) throw new Error("Take check needs HTTPS media.");
    const inspection = await inspectRemoteMedia(params.takeUrl, "video");
    const { summary } = await judgeTakeFrames({ productUrl: params.productUrl, frames: inspection.frames });
    await saveGenerationProduct(params.generationId, {
      takeCheck: { frames: summary.frames, warped: summary.warped, badHands: summary.badHands, minConsistency: summary.minConsistency },
    });
    return { ok: true, status: summary.status, warped: summary.warped, minConsistency: summary.minConsistency };
  } catch (error) {
    const reason = (error instanceof Error ? error.message : String(error)).slice(0, 200);
    console.warn("[ugc-product] take check skipped", { generationId: params.generationId, reason });
    await saveGenerationProduct(params.generationId, {
      addFallbacks: [{ stage: "judge", reason: `take_check_skipped: ${reason}`, at: new Date().toISOString() }],
    }).catch(() => undefined);
    return { ok: false, reason };
  }
}
