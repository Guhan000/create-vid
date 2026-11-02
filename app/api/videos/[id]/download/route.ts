import { publicObjectUrl } from "@/lib/r2/public-url";
import { createClient } from "@/lib/supabase/server";
import { downloadFilename } from "@/lib/video-generations/download";
import { type NextRequest } from "next/server";

// Download a finished video as a file. Browsers ignore `<a download>` for
// cross-origin links (videos live on the R2 media domain), so the button
// would only open the player. This route checks the caller owns the video
// (row-level security), then streams it from R2 with an attachment header.
// Bytes are streamed through, never buffered.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function plain(message: string, status: number): Response {
  return new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

/** The R2 URL for this row's video, built server-side from its object key. */
function sourceUrl(row: { video_object_key: string | null; video_url: string | null }): string | null {
  const base = process.env.R2_PUBLIC_BASE_URL?.trim().replace(/\/$/, "");
  if (!base) return null;
  if (row.video_object_key) return publicObjectUrl(base, row.video_object_key);
  // Older rows without a key: only follow a URL on our own media domain.
  return row.video_url?.startsWith(`${base}/`) ? row.video_url : null;
}

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  if (!UUID.test(id)) return plain("Video not found.", 404);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return plain("Sign in to download your videos.", 401);

  const { data: row, error } = await supabase
    .from("video_generations")
    .select("id, title, status, video_url, video_object_key")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return plain("Could not load this video. Try again in a moment.", 503);
  if (!row || row.status !== "completed") return plain("Video not found.", 404);

  const url = sourceUrl(row);
  if (!url) return plain("This video has no downloadable file.", 404);

  let upstream: Response;
  try {
    upstream = await fetch(url, { signal: request.signal });
  } catch {
    return plain("The video file is temporarily unavailable. Try again in a moment.", 502);
  }
  if (!upstream.ok || !upstream.body) {
    return plain(upstream.status === 404 ? "The video file is missing." : "The video file is temporarily unavailable.",
      upstream.status === 404 ? 404 : 502);
  }

  const filename = downloadFilename(row.title, row.id);
  const headers = new Headers({
    "Content-Type": "video/mp4",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  const length = upstream.headers.get("content-length");
  if (length && /^\d+$/.test(length)) headers.set("Content-Length", length);
  return new Response(upstream.body, { status: 200, headers });
}
