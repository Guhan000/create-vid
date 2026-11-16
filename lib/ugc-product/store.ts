/**
 * UGC product reference: product library persistence (server only).
 *
 * `product_references` is service-role only, so every function here takes the
 * caller's user id and filters by it. No function trusts a URL from the
 * browser: image URLs are rebuilt from the stored keys.
 */
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getR2S3Client } from "@/lib/r2/client";
import { publicObjectUrl } from "@/lib/r2/public-url";
import { readImageHeader } from "@/lib/references/image-check";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ProductReferenceRow } from "@/lib/types/database";
import { analysisIssues, hasBlockingIssue, mergeIssues, suggestInteraction } from "./photo-rules";
import type { ProductAnalysis, ProductInteraction, ProductIssue, ProductReferenceStatus, ProductReferenceView } from "./types";

/** Enough bytes for any PNG/WebP header and JPEGs with large EXIF blocks. */
const HEADER_BYTES = 256 * 1024;

function r2Config(): { bucket: string; publicBase: string } {
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  const publicBase = process.env.R2_PUBLIC_BASE_URL?.trim();
  if (!bucket || !publicBase) throw new Error("R2 is not configured for product images.");
  return { bucket, publicBase };
}

export function productImageUrl(objectKey: string): string {
  return publicObjectUrl(r2Config().publicBase, objectKey);
}

/**
 * Pixel size of a stored upload from a short range read (never the whole
 * file). Null when the header can't be read or the image is animated.
 */
export async function readStoredImageSize(objectKey: string): Promise<{ width: number; height: number } | null> {
  const { bucket } = r2Config();
  const object = await getR2S3Client().send(new GetObjectCommand({ Bucket: bucket, Key: objectKey, Range: `bytes=0-${HEADER_BYTES - 1}` }));
  if (!object.Body) return null;
  const bytes = await object.Body.transformToByteArray();
  const info = readImageHeader(bytes.subarray(0, HEADER_BYTES));
  return info && info.width > 0 && info.height > 0 ? { width: info.width, height: info.height } : null;
}

const COLUMNS = "id, user_id, object_key, angle_object_keys, name, interaction, analysis, analysis_model, status, created_at, last_used_at";

export async function findOwnProductByObjectKey(userId: string, objectKey: string): Promise<ProductReferenceRow | null> {
  const { data, error } = await createAdminClient().from("product_references").select(COLUMNS)
    .eq("user_id", userId).eq("object_key", objectKey).maybeSingle();
  if (error) throw new Error(`Could not read product: ${error.message}`);
  return (data as ProductReferenceRow | null) ?? null;
}

export async function getOwnProductReference(userId: string, id: string): Promise<ProductReferenceRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await createAdminClient().from("product_references").select(COLUMNS)
    .eq("user_id", userId).eq("id", id).maybeSingle();
  if (error) throw new Error(`Could not read product: ${error.message}`);
  return (data as ProductReferenceRow | null) ?? null;
}

export async function listRecentProductReferences(userId: string, limit = 12): Promise<ProductReferenceRow[]> {
  const { data, error } = await createAdminClient().from("product_references").select(COLUMNS)
    .eq("user_id", userId).order("last_used_at", { ascending: false }).limit(Math.min(50, Math.max(1, limit)));
  if (error) throw new Error(`Could not list products: ${error.message}`);
  return (data as ProductReferenceRow[] | null) ?? [];
}

/** Insert or refresh the row for this upload (unique per user + main photo). */
export async function upsertProductReference(params: {
  userId: string;
  objectKey: string;
  angleKeys: string[];
  name: string | null;
  analysis: ProductAnalysis | null;
  analysisModel: string | null;
  status: ProductReferenceStatus;
}): Promise<ProductReferenceRow> {
  const { data, error } = await createAdminClient().from("product_references").upsert({
    user_id: params.userId,
    object_key: params.objectKey,
    angle_object_keys: params.angleKeys,
    name: params.name,
    analysis: params.analysis,
    analysis_model: params.analysisModel,
    status: params.status,
    last_used_at: new Date().toISOString(),
  }, { onConflict: "user_id,object_key" }).select(COLUMNS).single();
  if (error || !data) throw new Error(`Could not save product: ${error?.message ?? "no row"}`);
  return data as ProductReferenceRow;
}

/** Remember the user's pose/name choice and bump it to the top of "recent". */
export async function touchProductReference(userId: string, id: string, patch: { name?: string | null; interaction?: ProductInteraction | null } = {}): Promise<void> {
  const { error } = await createAdminClient().from("product_references")
    .update({ ...patch, last_used_at: new Date().toISOString() }).eq("user_id", userId).eq("id", id);
  if (error) throw new Error(`Could not update product: ${error.message}`);
}

/** Form view of a row, with issues recomputed from the stored analysis. */
export function productReferenceView(row: ProductReferenceRow, extraIssues: ProductIssue[] = []): ProductReferenceView {
  const issues = mergeIssues(extraIssues, analysisIssues(row.analysis));
  const suggested = suggestInteraction(row.analysis);
  return {
    id: row.id,
    name: row.name?.trim() || row.analysis?.suggestedName || "Your product",
    objectKey: row.object_key,
    angleObjectKeys: row.angle_object_keys,
    imageUrl: productImageUrl(row.object_key),
    angleUrls: row.angle_object_keys.map(productImageUrl),
    status: row.status,
    interaction: row.interaction ?? suggested,
    suggestedInteraction: suggested,
    category: row.analysis?.category ?? null,
    productType: row.analysis?.productType || null,
    sizeCm: row.analysis?.sizeCm ?? null,
    issues,
    blocked: row.status === "blocked" || hasBlockingIssue(issues),
  };
}
