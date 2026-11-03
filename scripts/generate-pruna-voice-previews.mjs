#!/usr/bin/env node
/**
 * Owner-run: a short spoken preview for each CreatVid (Pruna) voice. Each
 * preview is a 480p p-video-2-pro-avatar take (~3s, ~$0.06) whose audio
 * track is extracted to MP3 with ffmpeg. By default it makes only the voices
 * whose preview is missing on the CDN. Files are written locally; the script
 * prints the upload commands for you to run.
 *
 *   node --env-file=.env.prod scripts/generate-pruna-voice-previews.mjs          # missing voices only
 *   node --env-file=.env.prod scripts/generate-pruna-voice-previews.mjs Orus     # just these voices
 *   ... --all                                         # every voice (~$2)
 *   ... --portrait https://<public-portrait.jpg>      # default: the Bea UGC preset
 *   ... --out <dir>                                   # default: tmp/pruna-voice-previews
 *   ... --dry-run                                     # list only, no paid calls
 *
 * Only the audio is kept, so any clear front-facing portrait works.
 * Upload target: bucket creat-vid1, key assets/voice-previews/pruna/<name>.mp3.
 * Needs ffmpeg on PATH (or VIDEO_QA_FFMPEG_PATH).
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

const ASSET_BASE = "https://media.creatvid.com/assets";
const BUCKET_PREFIX = "creat-vid1/assets/voice-previews/pruna";
const DEFAULT_PORTRAIT = "https://media.creatvid.com/avatars/Bea.webp";

const run = promisify(execFile);
const args = process.argv.slice(2);
const flag = (name) => {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? undefined : args[at + 1];
};
const token = process.env.REPLICATE_API_TOKEN?.trim();
// Backward compatible: a bare https URL as the first argument is the portrait.
const portrait = flag("portrait") ?? (args[0]?.startsWith("https://") ? args[0] : DEFAULT_PORTRAIT);
if (!token || !portrait.startsWith("https://")) {
  console.error("Usage: node --env-file=.env.prod scripts/generate-pruna-voice-previews.mjs [VoiceName ...] [--all] [--portrait https://...] [--out dir]");
  process.exit(1);
}
const outDir = resolve(flag("out") ?? "tmp/pruna-voice-previews");
const ffmpeg = process.env.VIDEO_QA_FFMPEG_PATH || "ffmpeg";
const { PRUNA_VOICES, prunaVoiceId } = await loadScriptModule("lib/voice/pruna-voices.ts");
await mkdir(outDir, { recursive: true });

const flagValues = new Set([flag("portrait"), flag("out")].filter(Boolean));
const named = args.filter((arg) => !arg.startsWith("--") && !arg.startsWith("https://") && !flagValues.has(arg))
  .map((name) => name.toLowerCase());
for (const name of named) {
  if (!PRUNA_VOICES.some((voice) => voice.name.toLowerCase() === name)) {
    console.error(`Unknown voice: ${name}`);
    process.exit(1);
  }
}

async function onCdn(name) {
  const response = await fetch(`${ASSET_BASE}/voice-previews/pruna/${name}.mp3?check=${Date.now()}`, { method: "HEAD" });
  return response.ok;
}

const voices = [];
for (const voice of PRUNA_VOICES) {
  const name = voice.name.toLowerCase();
  if (named.length) {
    if (named.includes(name)) voices.push(voice);
  } else if (args.includes("--all") || !(await onCdn(name))) {
    voices.push(voice);
  }
}
if (!voices.length) {
  console.log("Every CreatVid voice already has a preview on the CDN. Name a voice or pass --all to redo.");
  process.exit(0);
}
console.log(`Generating ${voices.length}: ${voices.map((v) => v.name).join(", ")} (~$${(voices.length * 0.06).toFixed(2)})`);
if (args.includes("--dry-run")) process.exit(0);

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
  if (prediction.status !== "succeeded") throw new Error(prediction.error ?? prediction.detail ?? `prediction ${prediction.status}`);
  return Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
}

const written = [];
for (const voice of voices) {
  const name = voice.name.toLowerCase();
  try {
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
    const mp3 = join(outDir, `${name}.mp3`);
    await run(ffmpeg, ["-y", "-loglevel", "error", "-i", mp4, "-vn", "-ac", "1", "-b:a", "96k", mp3]);
    written.push(mp3);
    console.log(`wrote ${mp3}`);
  } catch (error) {
    console.warn(`skipped ${voice.name}: ${error instanceof Error ? error.message : error} (re-run to retry)`);
  }
}

if (written.length) {
  console.log("\nListen, then upload (run yourself):");
  const env = "WRANGLER_SEND_METRICS=false NODE_OPTIONS=--dns-result-order=ipv4first";
  console.log(`for f in ${written.join(" ")}; do echo "-> $(basename "$f")"; ${env} timeout 60 npx wrangler r2 object put "${BUCKET_PREFIX}/$(basename "$f")" --file "$f" --content-type audio/mpeg --remote < /dev/null; done`);
  console.log("\nVerify (each line should start with 200):");
  console.log(`for f in ${written.join(" ")}; do echo "$(curl -s -o /dev/null -w '%{http_code}' "${ASSET_BASE}/voice-previews/pruna/$(basename "$f")?v=$(date +%s)") $(basename "$f")"; done`);
}
