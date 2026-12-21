/**
 * UGC product reference: check + analyse an uploaded product photo (server
 * only; the UGC create form calls it through a server action, before any
 * credit is charged).
 *
 * 1. Ownership and existence of every key (`resolveUserImages`).
 * 2. Pixel size re-measured from the stored file (512 px floor).
 * 3. Cached analysis reused when the same photo + angles was analysed before.
 * 4. Per-user limit (6/min, 30/day), counted only when a paid call is made.
 * 5. One vision call; if it's unavailable the row is saved as `pending` and
 *    the workflow checks the photo again before any paid image call.
 */
import { resolveUserImages } from "@/lib/references/validate";
import { createAdminClient } from "@/lib/supabase/admin";
import { consumeToolRateLimits } from "@/lib/db/rate-limits";
import { analyzeProductPhotos } from "./analysis";
import { cleanBriefText } from "./composite-prompt";
import { mergeIssues, photoSizeIssues, PRODUCT_MAX_ANGLES, PRODUCT_NAME_MAX } from "./photo-rules";
import {
  findOwnProductByObjectKey,
  productImageUrl,
  productReferenceView,
  readStoredImageSize,
  touchProductReference,
  upsertProductReference,
} from "./store";
import type { ProductIssue, ProductReferenceView } from "./types";

export const PRODUCT_ANALYSIS_LIMITS = { burst: { limit: 6, windowSeconds: 60 }, daily: 30 } as const;

export type AnalyzeProductResult = { ok: true; product: ProductReferenceView } | { ok: false; error: string };

const sameKeys = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((key, i) => key === b[i]);

async function consumeAnalysisLimit(userId: string): Promise<{ allowed: boolean; retryAfter: number }> {
  const { data, error } = await consumeToolRateLimits(createAdminClient(), {
    p_buckets: [
      { key: `ugc-product:analyze:burst:${userId}`, limit: PRODUCT_ANALYSIS_LIMITS.burst.limit, window_seconds: PRODUCT_ANALYSIS_LIMITS.burst.windowSeconds },
      { key: `ugc-product:analyze:day:${userId}`, limit: PRODUCT_ANALYSIS_LIMITS.daily, window_seconds: 86_400 },
    ],
  });
  if (error || !data) throw new Error(`Rate limiter unavailable: ${error?.message ?? "empty response"}`);
  return { allowed: data.allowed, retryAfter: Math.max(1, data.retry_after_seconds) };
}

export async function analyzeUploadedProduct(params: {
  userId: string;
  objectKey: string;
  angleKeys?: readonly string[];
  name?: string | null;
}): Promise<AnalyzeProductResult> {
  const objectKey = typeof params.objectKey === "string" ? params.objectKey.trim() : "";
  if (!objectKey) return { ok: false, error: "Upload a product photo first." };
  const angleKeys = [...new Set((params.angleKeys ?? []).map((key) => String(key).trim()).filter((key) => key && key !== objectKey))];
  if (angleKeys.length > PRODUCT_MAX_ANGLES) return { ok: false, error: `Add at most ${PRODUCT_MAX_ANGLES} extra angle photos.` };

  const resolved = await resolveUserImages(params.userId, [objectKey, ...angleKeys].map((key) => ({ objectKey: key, url: "" })));
  if (!resolved.ok) return resolved;

  const sizeWarnings: ProductIssue[] = [];
  for (const [i, key] of [objectKey, ...angleKeys].entries()) {
    const size = await readStoredImageSize(key);
    if (!size) return { ok: false, error: i === 0 ? "We couldn't read that photo. Upload it again as JPG or PNG." : "We couldn't read an extra angle photo. Remove it and upload it again." };
    const issues = photoSizeIssues(size);
    const blocking = issues.find((issue) => issue.severity === "blocking");
    if (blocking) return { ok: false, error: i === 0 ? blocking.message : `An extra angle photo is too small. ${blocking.message}` };
    if (i === 0) sizeWarnings.push(...issues);
  }

  const name = cleanBriefText(params.name, PRODUCT_NAME_MAX) || null;
  const existing = await findOwnProductByObjectKey(params.userId, objectKey);
  if (existing?.analysis && sameKeys(existing.angle_object_keys, angleKeys)) {
    if (name && name !== existing.name) await touchProductReference(params.userId, existing.id, { name });
    else await touchProductReference(params.userId, existing.id);
    return { ok: true, product: productReferenceView({ ...existing, name: name ?? existing.name }, sizeWarnings) };
  }

  let limit: Awaited<ReturnType<typeof consumeAnalysisLimit>>;
  try {
    limit = await consumeAnalysisLimit(params.userId);
  } catch (error) {
    console.error("[ugc-product] rate limiter failed", error);
    return { ok: false, error: "Product checks are busy right now. Try again in a minute." };
  }
  if (!limit.allowed) return { ok: false, error: "You've checked a lot of product photos today. Try again later or pick one from Recent products." };

  let analysis = null;
  let analysisModel: string | null = null;
  try {
    const result = await analyzeProductPhotos([objectKey, ...angleKeys].map(productImageUrl));
    analysis = result.analysis;
    analysisModel = result.model;
  } catch (error) {
    // Never block the user on our outage: the workflow re-checks this photo.
    console.error("[ugc-product] analysis unavailable", { message: error instanceof Error ? error.message : String(error) });
  }

  const row = await upsertProductReference({
    userId: params.userId,
    objectKey,
    angleKeys,
    name: name ?? existing?.name ?? null,
    analysis,
    analysisModel,
    status: !analysis ? "pending" : analysis.policy.level === "blocked" ? "blocked" : "ready",
  });
  return { ok: true, product: productReferenceView(row, mergeIssues(sizeWarnings)) };
}
