/**
 * UGC product reference, Phase 7: what the renderer needs from the stored
 * product state. Loaded by the executor's build_remotion_input step only when
 * the workflow flags a product video, so every other render is untouched.
 */
import type { ProductRenderInput } from "@/lib/remotion/product-edit";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVideoGenerationFields } from "@/lib/db/video-generations";
import type { VideoGenerationScene } from "@/lib/types/database";
import type { GenerationProductReference } from "./types";

/** Sample i of 8 sits at (duration − 0.1) × i / 7 (media-inspection service). */
export function warpedSecondsFor(warped: number[], takeSeconds: number | null): number[] {
  if (!takeSeconds || !(takeSeconds > 0)) return [];
  return warped.filter((i) => Number.isInteger(i) && i >= 0 && i <= 7)
    .map((i) => Math.round(((Math.max(0, takeSeconds - 0.1) * i) / 7) * 100) / 100);
}

export function productRenderInput(product: GenerationProductReference, takeSeconds: number | null): ProductRenderInput {
  return {
    imageUrl: product.imageUrl,
    name: product.name,
    endCard: product.endCard,
    faceBox: product.composite?.faceBox ?? null,
    productBox: product.composite?.productBox ?? null,
    shots: product.shots
      .filter((s) => s.videoUrl || s.fallback === "card")
      .map((s) => ({ sceneIndex: s.sceneIndex, videoUrl: s.videoUrl, fallback: s.fallback, durationSeconds: s.durationSeconds,
        textStart: s.textStart, textLength: s.textLength, textTotal: s.textTotal })),
    warpedSeconds: warpedSecondsFor(product.takeCheck?.warped ?? [], takeSeconds),
  };
}

/** Adds `product` to a render payload that carries `productGenerationId` (others pass through as is). */
export async function withProductRender<T extends { productGenerationId?: string; scenes: VideoGenerationScene[] }>(
  payload: T,
): Promise<Omit<T, "productGenerationId"> & { product?: ProductRenderInput }> {
  const { productGenerationId, ...rest } = payload;
  if (!productGenerationId) return rest;
  const { data, error } = await getVideoGenerationFields(createAdminClient(), productGenerationId, ["product_reference"]);
  if (error || !data) throw new Error(`Could not load the product for the render: ${error?.message ?? "no row"}`);
  if (!data.product_reference) return rest;
  const take = payload.scenes[0]?.video;
  return { ...rest, product: productRenderInput(data.product_reference, take?.sourceDurationSeconds ?? take?.durationSeconds ?? null) };
}
