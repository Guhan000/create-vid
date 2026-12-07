import { NextResponse, type NextRequest } from "next/server";
import { isStudioAuth } from "@/lib/auth/backend";

/**
 * Video uploads for the editor (R4 · E-D8): the user's own clip, MP4 or MOV,
 * up to 200 MB and 60 seconds. The body is streamed to R2 (never held whole
 * in memory) at studio/<user>/uploads/<uuid>.mp4, the prefix parseEdl
 * accepts. The length is read by the browser before upload and checked
 * here; the editor uses it as the clip's own length. Images use
 * /api/studio/uploads.
 */
const MAX_BYTES = 200 * 1024 * 1024;
const MAX_SECONDS = 60;
const BURST = { limit: 6, windowSeconds: 600 };
const DAILY = 60;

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

/** MP4 and MOV both start with a size and "ftyp" at byte 4. */
function looksLikeVideo(head: Uint8Array): boolean {
  return head.length >= 8 && head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70;
}

export async function PUT(request: NextRequest): Promise<NextResponse> {
  if (!isStudioAuth) return error("Not found", 404);
  if (!sameOrigin(request)) return error("Forbidden", 403);
  const [{ getStudioUser }, { consumeRateLimitBuckets }, { uploadPublicVideoStream }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/tools/rate-limit"),
    import("@/lib/r2/upload-public-video"),
  ]);
  const user = await getStudioUser();
  if (!user) return error("Sign in to upload videos.", 401);

  const type = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (type !== "video/mp4" && type !== "video/quicktime") return error("Upload an MP4 or MOV video.", 415);
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (!Number.isFinite(declared) || declared <= 0) return error("Upload one video file.", 411);
  if (declared > MAX_BYTES) return error("Videos must be 200 MB or smaller.", 413);
  const seconds = Number(request.nextUrl.searchParams.get("seconds"));
  if (!Number.isFinite(seconds) || seconds <= 0) return error("Couldn't read that video's length.", 400);
  if (seconds > MAX_SECONDS + 0.5) return error("Videos must be 60 seconds or shorter.", 413);
  if (!request.body) return error("Upload one video file.", 400);

  try {
    const limit = await consumeRateLimitBuckets([
      { key: `studio-video-upload:burst:${user.id}`, limit: BURST.limit, window_seconds: BURST.windowSeconds },
      { key: `studio-video-upload:day:${user.id}`, limit: DAILY, window_seconds: 86_400 },
    ]);
    if (!limit.allowed) return error("You've uploaded a lot of videos in a short time. Try again shortly.", 429, { "Retry-After": String(Math.max(1, limit.retry_after_seconds)) });
  } catch {
    return error("Uploads are busy right now. Try again in a minute.", 503);
  }

  const key = `studio/${user.id}/uploads/${crypto.randomUUID()}.mp4`;
  let total = 0;
  const head = new Uint8Array(8);
  let headBytes = 0;
  try {
    const url = await uploadPublicVideoStream({
      objectKey: key,
      body: request.body,
      onChunk: (chunk) => {
        total += chunk.byteLength;
        if (total > MAX_BYTES) throw new UploadRefused("Videos must be 200 MB or smaller.", 413);
        if (headBytes < 8) {
          const take = Math.min(8 - headBytes, chunk.byteLength);
          head.set(chunk.subarray(0, take), headBytes);
          headBytes += take;
          if (headBytes === 8 && !looksLikeVideo(head)) throw new UploadRefused("Upload an MP4 or MOV video.", 415);
        }
      },
      beforeComplete: () => {
        if (headBytes < 8) throw new UploadRefused("Upload an MP4 or MOV video.", 415);
      },
    });
    return NextResponse.json({ key, url, seconds: Math.min(MAX_SECONDS, Math.round(seconds * 1000) / 1000) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof UploadRefused) return error(e.message, e.status);
    console.error("[studio video upload] failed", e);
    return error("Couldn't save that video. Try again.", 502);
  }
}

class UploadRefused extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}
