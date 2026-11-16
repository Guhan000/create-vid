import { NextResponse, type NextRequest } from "next/server";
import { uploadPublicImage } from "@/lib/r2/upload-public-image";
import { checkReferenceImage, REFERENCE_MAX_BYTES } from "@/lib/references/image-check";
import { buildReferenceKey } from "@/lib/references/keys";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { aiModesEnabledFor } from "@/lib/video-workflow/ai-modes";
import { photoSizeIssues } from "@/lib/ugc-product/photo-rules";

// Image uploads for AI Film references, AI Clip frames/references and UGC
// product photos (`?purpose=product`). Signed-in users only (middleware returns
// 401 otherwise; checked again here), same-origin only, and rate limited per
// user through the shared Supabase limiter so it holds across Worker isolates.
// AI Film / AI Clip uploads stay behind the AI modes rollout flag; product
// photos are open to every UGC user and must be at least 512 px on each side.

const BURST = { limit: 12, windowSeconds: 60 };
const DAILY = 150;
/** Multipart overhead on top of the 10 MB image limit. */
const MAX_REQUEST_BYTES = REFERENCE_MAX_BYTES + 64 * 1024;

function error(message: string, status: number, headers?: HeadersInit): NextResponse {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === request.nextUrl.host;
  } catch {
    return false;
  }
}

async function consumeUploadLimit(userId: string): Promise<{ allowed: boolean; retryAfter: number }> {
  const { data, error: rpcError } = await createAdminClient().rpc("consume_tool_rate_limits", {
    p_buckets: [
      { key: `references:burst:${userId}`, limit: BURST.limit, window_seconds: BURST.windowSeconds },
      { key: `references:day:${userId}`, limit: DAILY, window_seconds: 86_400 },
    ],
  });
  if (rpcError || !data) throw new Error(`Rate limiter unavailable: ${rpcError?.message ?? "empty response"}`);
  return { allowed: data.allowed, retryAfter: Math.max(1, data.retry_after_seconds) };
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!sameOrigin(request)) return error("Forbidden", 403);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return error("Sign in to upload images.", 401);
  const productPhoto = request.nextUrl.searchParams.get("purpose") === "product";
  if (!productPhoto && !aiModesEnabledFor(user.id)) return error("Image uploads aren't available on your account yet.", 403);

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_REQUEST_BYTES) return error("Images must be 10 MB or smaller.", 413);

  let file: File | null = null;
  try {
    const form = await request.formData();
    const value = form.get("file");
    file = value instanceof File ? value : null;
  } catch {
    return error("Upload one image file.", 400);
  }
  if (!file) return error("Upload one image file.", 400);
  if (file.size > REFERENCE_MAX_BYTES) return error("Images must be 10 MB or smaller.", 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = checkReferenceImage(bytes);
  // Validate before counting, so a wrong file never costs one of the user's uploads.
  if (!check.ok) return error(check.error, 415);
  const sizeIssue = productPhoto ? photoSizeIssues(check.info).find((issue) => issue.severity === "blocking") : undefined;
  if (sizeIssue) return error(sizeIssue.message, 415);

  let limit: Awaited<ReturnType<typeof consumeUploadLimit>>;
  try {
    limit = await consumeUploadLimit(user.id);
  } catch (e) {
    console.error("[references] rate limiter failed", e);
    return error("Uploads are busy right now. Try again in a minute.", 503);
  }
  if (!limit.allowed) {
    return error("You've uploaded a lot of images in a short time. Try again shortly.", 429, { "Retry-After": String(limit.retryAfter) });
  }

  const objectKey = buildReferenceKey(user.id, crypto.randomUUID(), check.info.extension);
  try {
    const url = await uploadPublicImage({ objectKey, body: Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength), contentType: check.info.contentType });
    return NextResponse.json(
      { objectKey, url, width: check.info.width, height: check.info.height, contentType: check.info.contentType },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("[references] upload failed", e);
    return error("Couldn't save that image. Try again.", 502);
  }
}
