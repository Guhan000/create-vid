#!/usr/bin/env node
/**
 * Owner-run: preview clips for the Faceless "Video type" tiles (16:9, as the
 * tiles show them). Each tile gets its OWN scene:
 *
 *   Moving Image        a grand, richly detailed still (FLUX 2 Pro) with a
 *                       slow zoom in and back out, rendered locally with
 *                       ffmpeg; loops seamlessly. Shows what the mode does
 *                       to a still image.
 *   Animated AI Scenes  a grand cinematic scene (FLUX 2 Pro) animated by
 *                       p-video-2-pro, the model and settings the mode uses
 *                       (768p, cost mode), 6 s with lots of motion at once.
 *
 *   node --env-file=.env.prod scripts/generate-video-type-previews.mjs image --for moving     # ~$0.03
 *   node --env-file=.env.prod scripts/generate-video-type-previews.mjs image --for animated   # ~$0.03
 *   ... image --for moving --scene samurai                                                    # pick a scene
 *   node scripts/generate-video-type-previews.mjs moving                                      # free, local
 *   node --env-file=.env.prod scripts/generate-video-type-previews.mjs animated               # ~$0.15
 *   node scripts/generate-video-type-previews.mjs upload                                      # → assets/video-types/
 *   node scripts/generate-video-type-previews.mjs scenes                                      # list scenes
 *   ... --dry-run   (image / animated: print the prompt, no paid call)
 *   ... --seed 123  (animated: repeat a take; each run otherwise uses a new seed)
 *
 * Files go to tmp/video-type-previews/ (source-moving.png, source-animated.png,
 * moving.mp4/.webp, full_ai.mp4/.webp). Re-running `image` keeps the previous
 * source as source-<for>.<time>.png. Stock keeps its current preview.
 * After uploading, bump VIDEO_TYPE_MEDIA_VERSION in FacelessVideoForm.tsx so
 * browsers and the CDN fetch the new files.
 */
import dns from "node:dns";
import net from "node:net";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { loadScriptModule } from "./load-script-module.mjs";
import { ASSET_BASE, isLive, putR2Object } from "./r2-upload.mjs";

net.setDefaultAutoSelectFamily(false);
dns.setDefaultResultOrder("ipv4first");

const OUT = resolve("tmp/video-type-previews");
const CLIP = { width: 960, height: 540, fps: 30, seconds: 6 };
const source = (kind) => join(OUT, `source-${kind}.png`);
const meta = (kind) => join(OUT, `source-${kind}.json`);

/*
 * Grand and rich, but readable on a ~250px tile: a large, clear hero subject
 * in the foreground or midground (about a third of the frame), a vast,
 * detailed world around it, bright light and strong color. A tiny subject in
 * a dark wide shot (first try) read as a blur; a lone close-up (second try)
 * felt too plain.
 */

/** Moving Image: stills that reward a slow camera move (depth, layers, detail). */
const MOVING_SCENES = {
  colosseum: {
    image:
      "a gladiator in bronze helmet and red cape seen from behind and slightly to the side, standing large in the foreground at the center of the Colosseum arena, raising his sword to a roaring packed crowd that fills the towering stone tiers, the emperor's canopy draped in purple banners, golden afternoon sun, sand dust glowing in the light, petals thrown from the stands",
  },
  samurai: {
    image:
      "a samurai in ornate red and black armor standing large in the foreground on a stone bridge, seen in three-quarter view from behind, looking toward a huge Japanese castle on a hill, cherry blossom trees in full bloom everywhere, a red torii gate, a river below with koi and lanterns, Mount Fuji with snow under a vivid sunset sky, petals drifting in the air",
  },
  pharaoh: {
    image:
      "a pharaoh's golden ceremonial barge sailing large in the foreground down the Nile at sunset, its rowers and gold sails glowing, the great pyramids and the Sphinx on the far bank, palm trees, flocks of ibis in the orange sky, crowds with torches along the riverbank, rich turquoise and gold details",
  },
};

/** Animated AI Scenes: lots of things that move at once, plus a camera move. */
const ANIMATED_SCENES = {
  dragon: {
    image:
      "a colossal red dragon with glowing eyes and huge outstretched wings flying large across the frame over a medieval castle on a cliff, breathing a stream of fire into the sky, knights on horseback with banners charging across the bridge below, a waterfall plunging beside the castle, dramatic golden sunset clouds",
    motion:
      "The dragon beats its huge wings and sweeps across the sky, roaring a long stream of fire. Below, the knights gallop across the bridge with banners streaming, the waterfall crashes into mist, embers and smoke drift up past the castle towers. The camera makes a slow, sweeping crane move upward following the dragon. Epic, cinematic, smooth and realistic motion.",
  },
  pirates: {
    image:
      "a large pirate galleon with billowing black sails and a skull flag battling through a storm in the foreground, crashing through a huge wave, cannons firing with bright flashes and smoke, a second ship in the distance, lightning splitting dark purple clouds, golden lantern light on deck, sea spray everywhere",
    motion:
      "The galleon rises and crashes through the giant wave, sea spray bursting over the deck. The sails snap and billow in the wind, the cannons fire with bright flashes and puffs of smoke, lightning flashes across the clouds and the flag whips in the storm. The camera tracks alongside the ship in a slow, dramatic move. Epic, cinematic, smooth and realistic motion.",
  },
  rocket: {
    image:
      "a giant rocket lifting off its launch tower at sunrise, enormous clouds of white exhaust and bright orange flames billowing out across the pad, crowds of spectators in the foreground watching and pointing, the ocean and a pink and gold sky behind, birds scattering",
    motion:
      "The rocket rises off the pad on a blinding column of fire as huge clouds of exhaust roll outward across the ground. The spectators cheer and raise their arms, birds scatter into the sky, and the launch tower lights flicker. The camera slowly tilts upward following the rocket into the sunrise. Epic, cinematic, smooth and realistic motion.",
  },
  lanterns: {
    image:
      "a grand lantern festival at night in an old Asian river town, thousands of glowing paper lanterns rising into the starry sky, people in the foreground releasing lanterns from wooden boats on the river, ornate temples and bridges lit with warm lights, reflections dancing on the water, fireworks bursting in the distance",
    motion:
      "Thousands of glowing lanterns rise slowly into the night sky as the people on the boats release more of them, the boats drift on the water and the reflections ripple. Fireworks burst and sparkle in the distance and warm lights flicker on the temples. The camera slowly rises upward with the lanterns. Magical, cinematic, smooth and realistic motion.",
  },
};

const KINDS = {
  moving: { scenes: MOVING_SCENES, fallback: "colosseum", label: "Moving Image" },
  animated: { scenes: ANIMATED_SCENES, fallback: "dragon", label: "Animated AI Scenes" },
};

const [step, ...rest] = process.argv.slice(2);
const flag = (name) => rest.includes(name);
const option = (name) => {
  const i = rest.indexOf(name);
  return i >= 0 ? rest[i + 1] : undefined;
};
const dryRun = flag("--dry-run");

function usage(message) {
  if (message) console.error(message);
  console.error(
    "Usage: scripts/generate-video-type-previews.mjs <image --for moving|animated [--scene NAME]|moving|animated|upload|scenes> [--seed N] [--dry-run]",
  );
  process.exit(1);
}

function needToken() {
  const token = process.env.REPLICATE_API_TOKEN?.trim();
  if (!token) usage("Set REPLICATE_API_TOKEN (node --env-file=.env.prod ...). It is never printed.");
  return token;
}

function ffmpeg(args) {
  const run = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });
  if (run.status !== 0) throw new Error(`ffmpeg failed (exit ${run.status})`);
}

/** Replicate prediction with polling; returns the first output URL. */
async function predict(token, model, input) {
  let prediction = await fetch(`https://api.replicate.com/v1/models/${model}/predictions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "wait=60" },
    body: JSON.stringify({ input }),
  }).then((r) => r.json());
  while (["starting", "processing"].includes(prediction.status)) {
    await new Promise((done) => setTimeout(done, 3000));
    prediction = await fetch(prediction.urls.get, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json());
  }
  if (prediction.status !== "succeeded") throw new Error(prediction.error ?? prediction.detail ?? prediction.status);
  return Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
}

async function download(url, file) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`download failed: ${response.status}`);
  await writeFile(file, Buffer.from(await response.arrayBuffer()));
}

async function sceneOf(kind) {
  try {
    return JSON.parse(await readFile(meta(kind), "utf8")).scene;
  } catch {
    return KINDS[kind].fallback;
  }
}

/** 16:9 still for a poster, same framing as the clips. */
function poster(input, output) {
  ffmpeg([
    "-i", input, "-frames:v", "1",
    "-vf", "scale=1280:720:force_original_aspect_ratio=increase:flags=lanczos,crop=1280:720",
    "-c:v", "libwebp", "-quality", "88", output,
  ]);
}

function imagePrompt(scene) {
  return [
    "Epic cinematic film still, shot on a large-format cinema camera, ultra-detailed and razor sharp, bright and well exposed, vivid rich color with strong contrast, volumetric light, crisp high-resolution 8K detail, no murky or muddy shadows.",
    `Scene: ${scene}.`,
    "16:9 frame. The main subject is large, clear and instantly recognizable, filling about a third of the frame near the center, set in a grand, richly detailed world with clear foreground, midground and background layers. It must read well even as a small thumbnail.",
    "No text, no letters, no logos, no watermark, no border.",
  ].join(" ");
}

await mkdir(OUT, { recursive: true });

/* ── Scenes list ──────────────────────────────────────────────────── */

if (step === "scenes") {
  for (const [kind, { scenes, fallback, label }] of Object.entries(KINDS)) {
    console.log(`${label} (--for ${kind}): ${Object.keys(scenes).map((s) => (s === fallback ? `${s} (default)` : s)).join(", ")}`);
  }
  process.exit(0);
}

/* ── 1. Source images (one per tile) ──────────────────────────────── */

if (step === "image") {
  const kind = option("--for");
  if (!KINDS[kind]) usage('Pick which tile: --for moving  or  --for animated');
  const { scenes, fallback } = KINDS[kind];
  const scene = option("--scene") ?? fallback;
  if (!scenes[scene]) usage(`Unknown ${kind} scene "${scene}". Pick: ${Object.keys(scenes).join(", ")}`);
  const prompt = imagePrompt(scenes[scene].image);
  console.log(`${KINDS[kind].label} · scene: ${scene} (~$0.03)\n${prompt}`);
  if (dryRun) process.exit(0);
  const token = needToken();
  const url = await predict(token, "black-forest-labs/flux-2-pro", { prompt, aspect_ratio: "16:9", output_format: "png" });
  if (existsSync(source(kind))) {
    const stamp = Date.now();
    await copyFile(source(kind), join(OUT, `source-${kind}.${stamp}.png`));
    if (existsSync(meta(kind))) await copyFile(meta(kind), join(OUT, `source-${kind}.${stamp}.json`));
  }
  await download(url, source(kind));
  await writeFile(meta(kind), JSON.stringify({ scene, createdAt: new Date().toISOString() }, null, 2));
  const next = kind === "moving" ? "moving" : "animated";
  console.log(`\nwrote ${source(kind)}\nLook at it. Happy? Run "${next}". Not happy? Run this again or try another --scene ("scenes" lists them).`);
  process.exit(0);
}

if (!["moving", "animated", "upload"].includes(step ?? "")) usage();

/* ── 2. Moving Image: zoom in and back out (seamless loop) ────────── */

if (step === "moving") {
  if (!existsSync(source("moving"))) usage('No Moving Image source yet. Run "image --for moving" first.');
  const frames = CLIP.fps * CLIP.seconds;
  // 1 → 1.12 → 1 over the clip with a gentle drift right, eased by a cosine so
  // the last frame meets the first. Upscaled first so the zoom moves in
  // sub-pixel steps (no jitter), like the soft Ken Burns in real renders.
  const ease = `(1-cos(2*PI*on/${frames}))/2`;
  const vf = [
    "scale=5120:2880:force_original_aspect_ratio=increase:flags=lanczos,crop=5120:2880",
    `zoompan=z='1+0.12*${ease}':x='(iw-iw/zoom)*(0.5+0.15*${ease})':y='(ih-ih/zoom)*0.45':d=${frames}:s=${CLIP.width}x${CLIP.height}:fps=${CLIP.fps}`,
    "format=yuv420p",
  ].join(",");
  const out = join(OUT, "moving.mp4");
  console.log(`Rendering moving.mp4 from scene "${await sceneOf("moving")}" (zoom in and out, 6 s) ...`);
  ffmpeg([
    "-i", source("moving"), "-vf", vf, "-frames:v", String(frames),
    "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-movflags", "+faststart", "-an", out,
  ]);
  poster(source("moving"), join(OUT, "moving.webp"));
  console.log(`wrote ${out}\nwrote ${join(OUT, "moving.webp")}`);
  process.exit(0);
}

/* ── 3. Animated AI Scenes: real p-video-2-pro clip ───────────────── */

if (step === "animated") {
  if (!existsSync(source("animated"))) usage('No Animated AI source yet. Run "image --for animated" first.');
  const scene = await sceneOf("animated");
  const motion = (ANIMATED_SCENES[scene] ?? ANIMATED_SCENES[KINDS.animated.fallback]).motion;
  const pruna = await loadScriptModule("lib/replicate/pruna-v2.ts");
  // A fresh seed per run so a retry gives a different take; --seed repeats one.
  const seed = Number(option("--seed") ?? Math.floor(Math.random() * 2_000_000_000));
  console.log(`Scene: ${scene} · p-video-2-pro 768p cost mode · ${CLIP.seconds}s 16:9 · seed ${seed} (~$${(CLIP.seconds * 0.025).toFixed(2)})\n${motion}`);
  if (dryRun) process.exit(0);
  const token = needToken();

  // The model needs an HTTPS first frame: upload the still to Replicate's file store.
  const form = new FormData();
  form.append("content", new Blob([await readFile(source("animated"))], { type: "image/png" }), "video-type-source.png");
  const uploaded = await fetch("https://api.replicate.com/v1/files", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  }).then((r) => r.json());
  if (!uploaded?.urls?.get) throw new Error(`Replicate file upload failed: ${uploaded?.detail ?? JSON.stringify(uploaded)}`);

  // Same input builder the pipeline uses (768p, cost mode, safety filter on).
  const input = pruna.buildPVideo2ProInput({
    prompt: motion,
    imageUrl: uploaded.urls.get,
    durationSeconds: CLIP.seconds,
    aspect: "16:9",
    seed,
  });
  console.log("Generating (usually 1-3 minutes) ...");
  const url = await predict(token, pruna.P_VIDEO_2_PRO_MODEL_ID, input);
  const raw = join(OUT, "full_ai.raw.mp4");
  await download(url, raw);

  // Tile-sized, silent, with a quick fade at each end so the loop reads as a cut.
  const out = join(OUT, "full_ai.mp4");
  const fadeOut = (CLIP.seconds - 0.3).toFixed(2);
  ffmpeg([
    "-i", raw, "-t", String(CLIP.seconds),
    "-vf", `scale=${CLIP.width}:${CLIP.height}:force_original_aspect_ratio=increase:flags=lanczos,crop=${CLIP.width}:${CLIP.height},fps=${CLIP.fps},fade=t=in:st=0:d=0.3,fade=t=out:st=${fadeOut}:d=0.3,format=yuv420p`,
    "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-movflags", "+faststart", "-an", out,
  ]);
  poster(source("animated"), join(OUT, "full_ai.webp"));
  console.log(`wrote ${raw} (original)\nwrote ${out}\nwrote ${join(OUT, "full_ai.webp")}`);
  console.log(`Seed ${seed}. Not happy with the motion? Run "animated" again for a new take.`);
  process.exit(0);
}

/* ── 4. Upload ────────────────────────────────────────────────────── */

const FILES = [
  { name: "moving.mp4", type: "video/mp4" },
  { name: "moving.webp", type: "image/webp" },
  { name: "full_ai.mp4", type: "video/mp4" },
  { name: "full_ai.webp", type: "image/webp" },
].filter((f) => existsSync(join(OUT, f.name)));
if (!FILES.length) usage(`Nothing to upload in ${OUT}. Run "moving" and "animated" first.`);

console.log(`Uploading ${FILES.length} file(s) to assets/video-types/ (replaces the current ones) ...`);
let failed = 0;
for (const f of FILES) {
  const key = `video-types/${f.name}`;
  const error = await putR2Object({ key, file: join(OUT, f.name), contentType: f.type });
  const live = !error && (await isLive(key));
  if (!live) failed++;
  console.log(`${live ? "✓" : "✗"} ${ASSET_BASE}/${key}${error ? `  (${error})` : live ? "" : "  (not reachable yet)"}`);
}
console.log(
  failed
    ? `\n${failed} failed. Re-run "upload" to retry.`
    : "\nUploaded. Bump VIDEO_TYPE_MEDIA_VERSION in app/dashboard/components/faceless/FacelessVideoForm.tsx so browsers and the CDN fetch the new files.",
);
process.exit(failed ? 1 : 0);
