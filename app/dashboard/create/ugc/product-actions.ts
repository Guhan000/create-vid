"use server";

import { createClient } from "@/lib/supabase/server";
import { analyzeUploadedProduct, type AnalyzeProductResult } from "@/lib/ugc-product/analyze-upload";
import { listRecentProductReferences, productReferenceView } from "@/lib/ugc-product/store";
import type { ProductReferenceView } from "@/lib/ugc-product/types";

/**
 * UGC product photo check, run right after upload and before any charge.
 * Returns what the product is, the suggested pose, and any photo issues
 * (blocking issues mean Generate refuses this product).
 */
export async function analyzeProductPhoto(input: {
  objectKey: string;
  angleKeys?: string[];
  name?: string | null;
}): Promise<AnalyzeProductResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };
  try {
    return await analyzeUploadedProduct({
      userId: user.id,
      objectKey: input?.objectKey,
      angleKeys: Array.isArray(input?.angleKeys) ? input.angleKeys : [],
      name: typeof input?.name === "string" ? input.name : null,
    });
  } catch (error) {
    console.error("[ugc-product] analyze failed", error);
    return { ok: false, error: "Couldn't check that product photo. Try again." };
  }
}

/** The user's recently used products for the UGC form. */
export async function listRecentProducts(): Promise<{ ok: true; products: ProductReferenceView[] } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };
  try {
    const rows = await listRecentProductReferences(user.id, 12);
    return { ok: true, products: rows.map((row) => productReferenceView(row)) };
  } catch (error) {
    console.error("[ugc-product] list failed", error);
    return { ok: false, error: "Couldn't load your products." };
  }
}
