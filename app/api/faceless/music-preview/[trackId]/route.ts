import {
  getMusicTrackById,
  resolveMusicAssetUrl,
  type MusicTrack,
} from "@/lib/music/catalog";
import { composeBackgroundMusicToMp3 } from "@/lib/elevenlabs/music";
import { buildMusicPreviewPrompt } from "@/lib/music/preview-prompt";
import { uploadPublicMp3 } from "@/lib/r2/upload-public-mp3";
import { createClient } from "@/lib/supabase/server";
import { NextResponse, type NextRequest } from "next/server";

const MUSIC_PREVIEW_DURATION_SECONDS = 10;

type RouteContext = {
  params: Promise<{
    trackId: string;
  }>;
};

function looksLikeMp3(buffer: Buffer): boolean {
  return (
    buffer.subarray(0, 3).toString("ascii") === "ID3" ||
    (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)
  );
}

function looksLikeWav(buffer: Buffer): boolean {
  return (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WAVE"
  );
}

function decodeBase64Audio(buffer: Buffer): Buffer | null {
  const text = buffer.toString("utf8").trim();
  const base64 = text.startsWith("data:")
    ? text.slice(text.indexOf(",") + 1)
    : text;
  const clean = base64.replace(/\s+/g, "");

  if (clean.length < 32 || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) {
    return null;
  }

  const decoded = Buffer.from(clean, "base64");
  return looksLikeMp3(decoded) || looksLikeWav(decoded) ? decoded : null;
}

function normalizeAudioAsset(buffer: Buffer): {
  body: Buffer;
  contentType: "audio/mpeg" | "audio/wav";
} {
  if (looksLikeMp3(buffer)) {
    return { body: buffer, contentType: "audio/mpeg" };
  }

  if (looksLikeWav(buffer)) {
    return { body: buffer, contentType: "audio/wav" };
  }

  const decoded = decodeBase64Audio(buffer);
  if (decoded) {
    return {
      body: decoded,
      contentType: looksLikeWav(decoded) ? "audio/wav" : "audio/mpeg",
    };
  }

  throw new Error(
    "Music asset is not playable audio. Re-upload the preview as a binary MP3 file.",
  );
}

function toResponseBody(buffer: Buffer): ArrayBuffer {
  const arrayBuffer = new ArrayBuffer(buffer.byteLength);
  new Uint8Array(arrayBuffer).set(buffer);
  return arrayBuffer;
}

async function fetchStaticPreviewAsset(
  audioUrl: string | null,
): Promise<{
  body: Buffer;
  contentType: "audio/mpeg" | "audio/wav";
} | null> {
  if (!audioUrl) {
    return null;
  }

  const assetResponse = await fetch(audioUrl, {
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });

  if (assetResponse.status === 404) {
    return null;
  }

  if (!assetResponse.ok) {
    throw new Error(`Music asset returned ${assetResponse.status}.`);
  }

  return normalizeAudioAsset(Buffer.from(await assetResponse.arrayBuffer()));
}

async function generatePreviewAsset(track: MusicTrack): Promise<{
  body: Buffer;
  contentType: "audio/mpeg";
}> {
  const body = await composeBackgroundMusicToMp3({
    prompt: buildMusicPreviewPrompt(track),
    durationSeconds: MUSIC_PREVIEW_DURATION_SECONDS,
  });

  if (!looksLikeMp3(body)) {
    throw new Error("Generated music preview was not a playable MP3.");
  }

  return { body, contentType: "audio/mpeg" };
}

function rangedAudioResponse(params: {
  body: Buffer;
  contentType: "audio/mpeg" | "audio/wav";
  range: string | null;
}): NextResponse {
  const { body, contentType, range } = params;
  const commonHeaders = {
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=300",
    "Content-Type": contentType,
  };

  if (!range) {
    return new NextResponse(toResponseBody(body), {
      headers: {
        ...commonHeaders,
        "Content-Length": String(body.length),
      },
    });
  }

  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match) {
    return new NextResponse(null, {
      status: 416,
      headers: {
        ...commonHeaders,
        "Content-Range": `bytes */${body.length}`,
      },
    });
  }

  const start = match[1] ? Number(match[1]) : 0;
  const end = match[2] ? Number(match[2]) : body.length - 1;
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    end < start ||
    start >= body.length
  ) {
    return new NextResponse(null, {
      status: 416,
      headers: {
        ...commonHeaders,
        "Content-Range": `bytes */${body.length}`,
      },
    });
  }

  const clampedEnd = Math.min(end, body.length - 1);
  const chunk = body.subarray(start, clampedEnd + 1);

  return new NextResponse(toResponseBody(chunk), {
    status: 206,
    headers: {
      ...commonHeaders,
      "Content-Range": `bytes ${start}-${clampedEnd}/${body.length}`,
      "Content-Length": String(chunk.length),
    },
  });
}

export async function GET(
  req: NextRequest,
  { params }: RouteContext,
): Promise<NextResponse> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { trackId } = await params;
  const track = getMusicTrackById(trackId.trim());
  if (!track) {
    return NextResponse.json({ error: "Unknown music track." }, { status: 404 });
  }

  const audioUrl = resolveMusicAssetUrl(track.assetKey);
  const libraryBase = process.env.MUSIC_LIBRARY_BASE_URL?.trim().replace(/\/+$/, "");
  const r2Base = process.env.R2_PUBLIC_BASE_URL?.trim().replace(/\/+$/, "");
  const canCacheInR2 = Boolean(audioUrl && r2Base && (!libraryBase || libraryBase === r2Base));

  try {
    let normalized = await fetchStaticPreviewAsset(audioUrl);
    if (!normalized) {
      normalized = await generatePreviewAsset(track);
      if (canCacheInR2) {
        try {
          // Persist once so subsequent creators hear the same example without
          // repeated provider calls; playback still succeeds if storage is down.
          await uploadPublicMp3({ objectKey: track.assetKey, body: normalized.body });
        } catch (error) {
          console.warn("Could not cache music preview", {
            trackId: track.id,
            message: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }

    return rangedAudioResponse({
      ...normalized,
      range: req.headers.get("range"),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Music preview is unavailable.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
