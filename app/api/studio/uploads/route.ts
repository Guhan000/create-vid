import { NextResponse, type NextRequest } from "next/server";
import { isStudioAuth } from "@/lib/auth/backend";

/**
 * Studio image uploads (R1a · A6): Create box references and cast photos.
 * Signed-in only, same origin, PNG/JPEG/WebP up to 10 MB, checked by their
 * bytes, rate limited per user in D1. Stored at studio/<user>/uploads/<uuid>.<ext>;
 * the engine only accepts keys under the user's own prefix.
 */
const BURST = { limit: 12, windowSeconds: 60 };
const DAILY = 150;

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

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!isStudioAuth) return error("Not found", 404);
  if (!sameOrigin(request)) return error("Forbidden", 403);
  const [{ getStudioUser }, { checkReferenceImage, REFERENCE_MAX_BYTES }, { consumeRateLimitBuckets }, { uploadPublicImage }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/references/image-check"),
    import("@/lib/tools/rate-limit"),
    import("@/lib/r2/upload-public-image"),
  ]);
  const user = await getStudioUser();
  if (!user) return error("Sign in to upload images.", 401);

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > REFERENCE_MAX_BYTES + 64 * 1024) return error("Images must be 10 MB or smaller.", 413);
  let file: File | null = null;
  try {
    const value = (await request.formData()).get("file");
    file = value instanceof File ? value : null;
  } catch {
    return error("Upload one image file.", 400);
  }
  if (!file) return error("Upload one image file.", 400);
  if (file.size > REFERENCE_MAX_BYTES) return error("Images must be 10 MB or smaller.", 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = checkReferenceImage(bytes);
  // Checked before counting, so a wrong file never uses up an upload.
  if (!check.ok) return error(check.error, 415);

  try {
    const limit = await consumeRateLimitBuckets([
      { key: `studio-upload:burst:${user.id}`, limit: BURST.limit, window_seconds: BURST.windowSeconds },
      { key: `studio-upload:day:${user.id}`, limit: DAILY, window_seconds: 86_400 },
    ]);
    if (!limit.allowed) return error("You've uploaded a lot of images in a short time. Try again shortly.", 429, { "Retry-After": String(Math.max(1, limit.retry_after_seconds)) });
  } catch {
    return error("Uploads are busy right now. Try again in a minute.", 503);
  }

  const key = `studio/${user.id}/uploads/${crypto.randomUUID()}.${check.info.extension}`;
  try {
    const url = await uploadPublicImage({ objectKey: key, body: Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength), contentType: check.info.contentType });
    return NextResponse.json({ key, url, width: check.info.width, height: check.info.height }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[studio uploads] upload failed", e);
    return error("Couldn't save that image. Try again.", 502);
  }
}
