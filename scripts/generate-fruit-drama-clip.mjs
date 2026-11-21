#!/usr/bin/env node
/**
 * Owner-run: the real AI fruit drama clip for /blog/ai-fruit-drama.
 *
 * One 5-second Seedance 2.0 Fast shot (720p by default, 9:16, sound and
 * dialogue generated in the clip; the page shows it at 540px or less): the cold open of episode 1 from the post's script, with the
 * cast described word for word as in the post's cast sheet.
 *
 *   node scripts/generate-fruit-drama-clip.mjs prompt                       # print the prompt + cost, no paid call
 *   node --env-file=.env.prod scripts/generate-fruit-drama-clip.mjs make    # one paid take at 720p (~$0.75), saved for preview
 *   node --env-file=.env.prod scripts/generate-fruit-drama-clip.mjs make --480   # cheapest take at 480p (~$0.35)
 *   node --env-file=.env.prod scripts/generate-fruit-drama-clip.mjs make --seed 7   # another take, fixed seed
 *   node scripts/generate-fruit-drama-clip.mjs web 2                        # cut the web copy + poster from take 2 (free)
 *   node scripts/generate-fruit-drama-clip.mjs upload                       # put the web copy + poster on R2, then check
 *
 * Takes are never overwritten: tmp/fruit-drama/take-<n>.mp4 (full resolution, with sound).
 * `web <n>` writes remotion/blog/out/tools-assets/blog/ai-fruit-drama/
 * fruit-drama-episode-1.mp4 (540px, sound kept, loudness-normalized) and
 * fruit-drama-episode-1.webp (poster, ≤ 60 KB), the paths the post references.
 * `upload` uses scripts/upload-content-assets.mjs (your own wrangler login;
 * it never overwrites a live file), then `npm run check:assets`.
 *
 * Key used (never printed): REPLICATE_API_TOKEN.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const MODEL = "bytedance/seedance-2.0-fast";
const SECONDS = 5;
/** lib/billing/provider-prices.ts, Seedance 2.0 Fast (USD per second). */
const PRICES = { "480p": 0.07, "720p": 0.15 };
const RESOLUTION = process.argv.includes("--480") ? "480p" : "720p";
const PRICE_PER_SECOND = PRICES[RESOLUTION];

const TAKES = resolve("tmp/fruit-drama");
const OUT_DIR = resolve("remotion/blog/out/tools-assets/blog/ai-fruit-drama");
const WEB_NAME = "fruit-drama-episode-1";
const UPLOAD_PATHS = [`blog/ai-fruit-drama/${WEB_NAME}.mp4`, `blog/ai-fruit-drama/${WEB_NAME}.webp`];

// Cast descriptions are copied word for word from the cast sheet in
// content/blog/ai-fruit-drama.mdx; the line is shot 1 of its episode script.
const PROMPT = [
  "3D animated cartoon, soft cinematic lighting, shallow depth of field, vertical 9:16 soap-opera drama.",
  "A kitchen counter at night, lit by a warm under-cabinet light and the cold glow of a phone screen. A fruit bowl in the background.",
  "Bree, a glossy red strawberry, seeds like freckles, small gold hoop earrings, long lashes, with small cartoon arms, stands on the counter holding up a glowing smartphone, hurt and furious, her eyes shining.",
  "Behind her, Dex, a dark green avocado, gray half-zip hoodie, smug half-smile, freezes mid-step beside the fruit bowl.",
  "Slow push-in on Bree's face. Bree says, angry, her voice cracking: \"Who is 'Lime', Dex? And why is she texting you at 2 a.m.?\"",
  "Cut to Dex: his smug smile drops and he gulps.",
  "Sound: the hum of a fridge, a phone buzz, and a dramatic soap-opera string sting on Dex's reaction.",
  "No on-screen text, no captions, no subtitles, no watermark.",
].join(" ");

function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
  if (r.status !== 0) throw new Error(`${cmd} failed: ${r.stderr.toString().trim().split("\n").slice(-3).join(" ")}`);
  return r.stdout.toString();
}
const ffmpeg = (args) => run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args]);

function need(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Set ${name} (node --env-file=.env.prod …). It is never printed.`);
  return value;
}

async function replicate(model, input) {
  const token = need("REPLICATE_API_TOKEN");
  let p = await fetch(`https://api.replicate.com/v1/models/${model}/predictions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "wait=60" },
    body: JSON.stringify({ input }),
  }).then((r) => r.json());
  while (["starting", "processing"].includes(p.status)) {
    await new Promise((done) => setTimeout(done, 4000));
    p = await fetch(p.urls.get, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json());
  }
  if (p.status !== "succeeded") throw new Error(`${model}: ${p.error ?? p.detail ?? p.status}`);
  return Array.isArray(p.output) ? p.output[0] : p.output;
}

function takes() {
  if (!existsSync(TAKES)) return [];
  return readdirSync(TAKES)
    .map((f) => /^take-(\d+)\.mp4$/.exec(f))
    .filter(Boolean)
    .map((m) => Number(m[1]))
    .sort((a, b) => a - b);
}

async function make(seed) {
  const input = { prompt: PROMPT, duration: SECONDS, resolution: RESOLUTION, aspect_ratio: "9:16", generate_audio: true, ...(seed === undefined ? {} : { seed }) };
  console.log(`Generating ${SECONDS}s ${RESOLUTION} with ${MODEL} (about $${(SECONDS * PRICE_PER_SECOND).toFixed(2)})…`);
  const url = await replicate(MODEL, input);
  await mkdir(TAKES, { recursive: true });
  const n = (takes().at(-1) ?? 0) + 1;
  const file = join(TAKES, `take-${n}.mp4`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download ${res.status}`);
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
  console.log(`Saved take ${n}: ${file}`);
  console.log(`Preview it (with sound), then: node scripts/generate-fruit-drama-clip.mjs web ${n}`);
}

function web(n) {
  const src = join(TAKES, `take-${n}.mp4`);
  if (!existsSync(src)) throw new Error(`No take ${n} in ${TAKES}. Takes: ${takes().join(", ") || "none"}`);
  run("mkdir", ["-p", OUT_DIR]);
  const mp4 = join(OUT_DIR, `${WEB_NAME}.mp4`);
  const webp = join(OUT_DIR, `${WEB_NAME}.webp`);
  ffmpeg([
    "-i", src,
    // Never upscale: a 480p take stays 480 wide.
    "-vf", "scale='min(540,iw)':-2,fps=24",
    "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "96k", "-ar", "48000",
    "-c:v", "libx264", "-crf", "26", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
    mp4,
  ]);
  // Poster from 1.2 s in: Bree is on screen holding the phone.
  const png = join(TAKES, "poster.png");
  ffmpeg(["-ss", "1.2", "-i", mp4, "-frames:v", "1", png]);
  for (const q of [72, 62, 52, 42]) {
    run("convert", [png, "-resize", "540x>", "-quality", String(q), webp]);
    if (statSync(webp).size <= 61_440) break;
  }
  const kb = (f) => `${Math.round(statSync(f).size / 1024)} KB`;
  console.log(`Web copy: ${mp4} (${kb(mp4)})`);
  console.log(`Poster:   ${webp} (${kb(webp)})`);
  console.log("Preview both, then: node scripts/generate-fruit-drama-clip.mjs upload");
}

function upload() {
  for (const p of UPLOAD_PATHS) {
    if (!existsSync(join(resolve("remotion/blog/out/tools-assets"), p))) throw new Error(`Missing ${p}: run \`web <take>\` first.`);
  }
  const up = spawnSync("node", ["scripts/upload-content-assets.mjs", ...UPLOAD_PATHS], { stdio: "inherit" });
  if (up.status !== 0) process.exit(up.status ?? 1);
  const check = spawnSync("npm", ["run", "check:assets"], { stdio: "inherit" });
  process.exit(check.status ?? 0);
}

const [cmd, arg] = process.argv.slice(2);
const seedAt = process.argv.indexOf("--seed");
const seed = seedAt > 0 ? Number(process.argv[seedAt + 1]) : undefined;

if (cmd === "prompt") {
  console.log(`${MODEL} · ${SECONDS}s · ${RESOLUTION} · 9:16 · sound on · about $${(SECONDS * PRICE_PER_SECOND).toFixed(2)} a take\n\n${PROMPT}`);
} else if (cmd === "make") {
  await make(seed);
} else if (cmd === "web") {
  web(Number(arg ?? takes().at(-1)));
} else if (cmd === "upload") {
  upload();
} else {
  console.log("Usage: prompt [--480] | make [--480] [--seed N] | web <take> | upload   (see the header of this file)");
}
