#!/usr/bin/env node
/**
 * Owner-run, one-time: a short spoken preview for each CreatVid (Pruna) voice.
 * Each preview is a 480p p-video-2-pro-avatar take (~3s, ~$0.06; ~$2 for all
 * 30) whose audio track is extracted to MP3 with ffmpeg. Files are written
 * locally; the script prints the upload commands for you to run.
 *
 *   REPLICATE_API_TOKEN=... node scripts/generate-pruna-voice-previews.mjs \
 *     https://<public-portrait.jpg> [outDir]
 *
 * Upload target: R2 bucket creat-vid1 under assets/voice-previews/pruna/<name>.mp3
 * (served via NEXT_PUBLIC_DASHBOARD_ASSET_BASE_URL).
 */
import dns from "node:dns";
import net from "node:net";
import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { loadScriptModule } from "./load-script-module.mjs";

// Local networks without IPv6 time out on Node's 250ms per-address attempts.
net.setDefaultAutoSelectFamily(false);
dns.setDefaultResultOrder("ipv4first");

const run = promisify(execFile);
const token = process.env.REPLICATE_API_TOKEN?.trim();
const portrait = process.argv[2];
if (!token || !portrait?.startsWith("https://")) {
  console.error("Usage: REPLICATE_API_TOKEN=... node scripts/generate-pruna-voice-previews.mjs https://<portrait> [outDir]");
  process.exit(1);
}
const outDir = resolve(process.argv[3] ?? "tmp/pruna-voice-previews");
const ffmpeg = process.env.VIDEO_QA_FFMPEG_PATH || "ffmpeg";
const { PRUNA_VOICES, prunaVoiceId } = await loadScriptModule("lib/voice/pruna-voices.ts");
await mkdir(outDir, { recursive: true });

async function predict(input) {
  const created = await fetch("https://api.replicate.com/v1/models/prunaai/p-video-2-pro-avatar/predictions", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "wait=60" },
    body: JSON.stringify({ input }),
  }).then((r) => r.json());
  let prediction = created;
  while (["starting", "processing"].includes(prediction.status)) {
    await new Promise((done) => setTimeout(done, 2000));
    prediction = await fetch(prediction.urls.get, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json());
  }
  if (prediction.status !== "succeeded") throw new Error(prediction.error ?? `prediction ${prediction.status}`);
  return Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
}

for (const voice of PRUNA_VOICES) {
  const name = voice.name.toLowerCase();
  const videoUrl = await predict({
    image: portrait,
    voice_script: `Hi, I'm ${voice.name}. This is how I sound in your CreatVid videos.`,
    voice: prunaVoiceId(voice),
    voice_language: "English (US)",
    voice_prompt: "Speak naturally, warm and clear.",
    resolution: "480p",
    prompt_upsampling: false,
  });
  const mp4 = join(outDir, `${name}.mp4`);
  await writeFile(mp4, Buffer.from(await fetch(videoUrl).then((r) => r.arrayBuffer())));
  await run(ffmpeg, ["-y", "-loglevel", "error", "-i", mp4, "-vn", "-ac", "1", "-b:a", "96k", join(outDir, `${name}.mp3`)]);
  console.log(`wrote ${join(outDir, `${name}.mp3`)}`);
}
console.log("\nUpload (run yourself), e.g.:");
// Bucket creat-vid1 serves https://media.creatvid.com; dashboard assets live under assets/.
console.log(`for f in ${outDir}/*.mp3; do npx wrangler r2 object put "creat-vid1/assets/voice-previews/pruna/$(basename "$f")" --file "$f" --content-type audio/mpeg --cache-control "public, max-age=31536000, immutable" --remote; done`);
