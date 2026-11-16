/**
 * UGC product reference: per-video product state builders (pure, tested).
 * The stored shape is `video_generations.product_reference`; writes go
 * through `saveGenerationProduct` in lib/video-generations/persist.ts.
 */
import type { ProductReferenceRow } from "@/lib/types/database";
import type { GenerationProductReference, ProductInteraction } from "./types";

/** The row a create action stores before the workflow starts. */
export function initialGenerationProduct(params: {
  row: Pick<ProductReferenceRow, "id" | "name" | "analysis">;
  imageUrl: string;
  angleUrls: string[];
  interaction: ProductInteraction;
  name?: string | null;
  endCard?: boolean;
  shots?: boolean;
}): GenerationProductReference {
  return {
    version: 1,
    productId: params.row.id,
    name: params.name?.trim() || params.row.name?.trim() || params.row.analysis?.suggestedName || "the product",
    interaction: params.interaction,
    imageUrl: params.imageUrl,
    angleUrls: params.angleUrls,
    analysis: params.row.analysis,
    endCard: Boolean(params.endCard),
    shotsEnabled: params.shots !== false,
    composite: null,
    takeCheck: null,
    shots: [],
    fallbacks: [],
  };
}

export type GenerationProductPatch = Partial<Omit<GenerationProductReference, "version" | "productId" | "fallbacks" | "shots">> & {
  /** Appended to the stored list (never replaces it). */
  addFallbacks?: GenerationProductReference["fallbacks"];
  /** Replace-or-add by sceneIndex. */
  upsertShots?: GenerationProductReference["shots"];
};

/**
 * Merge a step's result into the stored state. Fallbacks only grow and shots
 * are keyed by scene, so a retried step never drops another step's result.
 */
export function mergeGenerationProduct(current: GenerationProductReference, patch: GenerationProductPatch): GenerationProductReference {
  const { addFallbacks, upsertShots, ...fields } = patch;
  const shots = [...current.shots];
  for (const shot of upsertShots ?? []) {
    const at = shots.findIndex((s) => s.sceneIndex === shot.sceneIndex);
    if (at >= 0) shots[at] = shot; else shots.push(shot);
  }
  shots.sort((a, b) => a.sceneIndex - b.sceneIndex);
  return {
    ...current,
    ...fields,
    version: 1,
    productId: current.productId,
    shots,
    fallbacks: [...current.fallbacks, ...(addFallbacks ?? [])],
  };
}
