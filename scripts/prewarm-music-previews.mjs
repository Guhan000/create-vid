#!/usr/bin/env node
/**
 * Owner-run: make sure every music library track has a full-length MP3 in R2.
 *
 * The picker preview plays that file straight from R2, and "Library track"
 * background music loops the same file under the whole video. Music is never
 * composed on demand (ElevenLabs Music shares the account's concurrency with
 * video generation), so a missing file means "No preview is available" and a
 * short file (old 10s previews) repeats every few seconds in Library videos.
 *
 *   node --env-file=.env.prod scripts/prewarm-music-previews.mjs                  # report only (no paid calls)
 *   node --env-file=.env.prod scripts/prewarm-music-previews.mjs --upload         # compose + upload MISSING tracks
 *   node --env-file=.env.prod scripts/prewarm-music-previews.mjs --replace-short  # also REPLACE short tracks (implies --upload)
 *
 * A track is "short" when its file plays for less than 80% of its catalog
 * length (measured frame by frame). Tracks are composed at their catalog
 * length, one at a time, and uploaded with the existing R2 credentials to the
 * same key. Full-length files are never touched.
 */
import { loadScriptModule } from "./load-script-module.mjs";

const SHORT_RATIO = 0.8;
const replaceShort = process.argv.includes("--replace-short");
const upload = replaceShort || process.argv.includes("--upload");

const { MUSIC_LIBRARY, resolveMusicAssetUrl } = await loadScriptModule("lib/music/catalog.ts");
const { mp3DurationSeconds } = await loadScriptModule("lib/audio/mp3-slice.ts");

const publicBase = process.env.R2_PUBLIC_BASE_URL?.trim().replace(/\/+$/, "");
const libraryBase = process.env.MUSIC_LIBRARY_BASE_URL?.trim().replace(/\/+$/, "");
if (!libraryBase && !publicBase) {
  throw new Error("Set MUSIC_LIBRARY_BASE_URL or R2_PUBLIC_BASE_URL (e.g. node --env-file=.env.prod ...).");
}

const missing = [];
const short = [];
for (const track of MUSIC_LIBRARY) {
  const url = resolveMusicAssetUrl(track.assetKey);
  // no-store: measure the object in R2, not a CDN copy cached before a replacement.
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(30000) });
  if (response.status === 404) {
    await response.body?.cancel();
    missing.push(track);
    continue;
  }
  if (!response.ok) throw new Error(`Could not read ${track.id}: HTTP ${response.status}`);
  const seconds = mp3DurationSeconds(new Uint8Array(await response.arrayBuffer()));
  if (seconds < track.durationSeconds * SHORT_RATIO) short.push({ track, seconds });
}

console.log(`${MUSIC_LIBRARY.length} tracks: ${missing.length} missing, ${short.length} short (< ${SHORT_RATIO * 100}% of catalog length).`);
for (const track of missing) console.log(`  missing ${track.id} -> ${track.assetKey} (${track.durationSeconds}s)`);
for (const { track, seconds } of short) {
  console.log(`  short   ${track.id} -> ${track.assetKey} (${seconds.toFixed(1)}s of ${track.durationSeconds}s)`);
}
const minutesOf = (tracks) => Math.ceil(tracks.reduce((sum, track) => sum + track.durationSeconds, 0) / 60);

const queue = [...missing, ...(replaceShort ? short.map(({ track }) => track) : [])];
if (!upload || queue.length === 0) {
  if (missing.length) console.log(`Pass --upload to compose the missing tracks (~${minutesOf(missing)} min of music).`);
  if (short.length) console.log(`Pass --replace-short to also replace the short tracks (~${minutesOf(short.map(({ track }) => track))} min of music).`);
  if (!missing.length && !short.length) console.log("Every track is present and full length.");
  process.exit(0);
}
if (libraryBase && libraryBase !== publicBase) {
  throw new Error("Uploads require MUSIC_LIBRARY_BASE_URL to match R2_PUBLIC_BASE_URL, or be unset.");
}
if (!process.env.ELEVENLABS_API_KEY || !process.env.R2_BUCKET_NAME) {
  throw new Error("Set ELEVENLABS_API_KEY and the existing R2 upload credentials before uploading.");
}

const { composeBackgroundMusicToMp3 } = await loadScriptModule("lib/elevenlabs/music.ts");
const { buildMusicPreviewPrompt } = await loadScriptModule("lib/music/preview-prompt.ts");
const { uploadPublicMp3 } = await loadScriptModule("lib/r2/upload-public-mp3.ts");
console.log(`\nComposing ${queue.length} track(s), ~${minutesOf(queue)} min of music, one at a time.`);
let done = 0;
const failed = [];
for (const track of queue) {
  try {
    const body = await composeBackgroundMusicToMp3({
      prompt: buildMusicPreviewPrompt(track),
      durationSeconds: track.durationSeconds,
    });
    if (!body.length || !(body.subarray(0, 3).toString("ascii") === "ID3" || (body[0] === 0xff && (body[1] & 0xe0) === 0xe0))) {
      throw new Error("provider returned an invalid MP3");
    }
    const seconds = mp3DurationSeconds(new Uint8Array(body));
    // Never swap a working file for one that is still short.
    if (seconds < track.durationSeconds * SHORT_RATIO) {
      throw new Error(`composed only ${seconds.toFixed(1)}s of ${track.durationSeconds}s; file left unchanged`);
    }
    const url = await uploadPublicMp3({ objectKey: track.assetKey, body });
    done += 1;
    console.log(`Uploaded ${track.id} (${seconds.toFixed(1)}s): ${url}`);
  } catch (error) {
    failed.push(track.id);
    console.warn(`Skipped ${track.id}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
console.log(`\n${done} uploaded, ${failed.length} skipped${failed.length ? ` (${failed.join(", ")}): re-run to retry` : ""}.`);
if (failed.length) process.exitCode = 1;
