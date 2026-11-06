#!/usr/bin/env node
/**
 * Owner-run: previews for the Motion modal, rendered with the REAL video
 * composition (remotion/MainVideo, pipeline v2), so each tile shows exactly
 * what that option does in a finished video.
 *
 *   Image movement (6)    transforms/<id>.mp4/.webp/.gif   one still (A) with that preset
 *   Scene transition (7)  transitions/<id>.mp4/.webp/.gif  A → B → A cut with that transition
 *
 * 16:9 at 960×540 like the modal tiles. The .gif (small) is what the Motion
 * card on every create form shows, and the modal's fallback.
 *
 *   node --env-file=.env.prod scripts/generate-motion-previews.mjs image --for a     # ~$0.03, the main still
 *   node --env-file=.env.prod scripts/generate-motion-previews.mjs image --for b     # ~$0.03, the second shot for transitions
 *   ... image --for a --prompt "your own single-character scene"                    # custom scene
 *   node scripts/generate-motion-previews.mjs render                                 # free, local (a few minutes)
 *   node scripts/generate-motion-previews.mjs render slow_push film_burn             # just these presets
 *   node scripts/generate-motion-previews.mjs upload                                 # → assets/transforms/, assets/transitions/
 *
 * Files go to tmp/motion-previews/. After uploading, bump MOTION_PREVIEW_VERSION
 * in app/dashboard/components/create/setting-previews.ts.
 */
import dns from "node:dns";
import net from "node:net";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { loadScriptModule } from "./load-script-module.mjs";
import { ASSET_BASE, isLive, putR2Object } from "./r2-upload.mjs";

net.setDefaultAutoSelectFamily(false);
dns.setDefaultResultOrder("ipv4first");

const OUT = resolve("tmp/motion-previews");
const FPS = 30;
const SCALE = 0.5; // 1920×1080 composition → 960×540 files

/**
 * One clear character, large and centered with margin all round (the motions
 * crop up to ~8% and tilt slightly), on a simple background. A and B differ in
 * colour (warm desert red vs. neon night) so every transition reads clearly.
 */
const SHOTS = {
  a: "a lone astronaut in a white spacesuit standing on a red Martian ridge, seen in three-quarter view, looking toward a huge ringed planet rising over the horizon, fine orange dust blowing in warm sunlight",
  b: "a young woman in a bright yellow raincoat holding a clear umbrella, standing in the middle of a neon-lit Tokyo street at night in the rain, seen in three-quarter view, pink and blue signs reflected on the wet road",
};

const [step, ...rest] = process.argv.slice(2);
const flag = (name) => rest.includes(name);
const option = (name) => {
  const i = rest.indexOf(name);
  return i >= 0 ? rest[i + 1] : undefined;
};
const positional = rest.filter((arg, i) => !arg.startsWith("--") && !rest[i - 1]?.startsWith("--"));

function usage(message) {
  if (message) console.error(message);
  console.error('Usage: scripts/generate-motion-previews.mjs <image --for a|b [--prompt "..."] [--dry-run] | render [ids...] | upload>');
  process.exit(1);
}

function ffmpeg(args) {
  const run = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });
  if (run.status !== 0) throw new Error(`ffmpeg failed (exit ${run.status})`);
}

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

await mkdir(OUT, { recursive: true });
const shotFile = (which) => join(OUT, `shot-${which}.png`);

/* ── 1. Source stills ─────────────────────────────────────────────── */

if (step === "image") {
  const which = option("--for");
  if (!SHOTS[which]) usage("Pick which still: --for a  (main)  or  --for b  (second shot for transitions)");
  const scene = option("--prompt") ?? SHOTS[which];
  const prompt = [
    "Cinematic film still, razor sharp and highly detailed, bright and well exposed, vivid rich color with strong contrast, crisp high-resolution 8K detail.",
    `Scene: ${scene}.`,
    "16:9 frame with ONE single character, large and instantly recognizable near the center, with clear space on every side, on a simple uncluttered background.",
    "No text, no letters, no logos, no watermark, no border.",
  ].join(" ");
  console.log(`Still ${which.toUpperCase()} (~$0.03)\n${prompt}`);
  if (flag("--dry-run")) process.exit(0);
  const token = process.env.REPLICATE_API_TOKEN?.trim();
  if (!token) usage("Set REPLICATE_API_TOKEN (node --env-file=.env.prod ...). It is never printed.");
  const url = await predict(token, "black-forest-labs/flux-2-pro", { prompt, aspect_ratio: "16:9", output_format: "png" });
  if (existsSync(shotFile(which))) await copyFile(shotFile(which), join(OUT, `shot-${which}.${Date.now()}.png`));
  await writeFile(shotFile(which), Buffer.from(await fetch(url).then((r) => r.arrayBuffer())));
  console.log(`\nwrote ${shotFile(which)}\nHappy? ${which === "a" ? 'Make still B too ("image --for b"), then' : "Then"} run "render". Not happy? Run this again.`);
  process.exit(0);
}

/* ── 2. Render with the real composition ──────────────────────────── */

/** Still → 1920×1080 JPEG data URI (the composition loads it like any scene image). */
async function dataUri(file) {
  const jpg = join(OUT, `${file.endsWith("a.png") ? "a" : "b"}.render.jpg`);
  ffmpeg(["-i", file, "-vf", "scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080", "-q:v", "2", jpg]);
  return `data:image/jpeg;base64,${(await readFile(jpg)).toString("base64")}`;
}

/** Tile files from a raw render: crisp mp4, first-frame webp poster, small gif for the Motion card. */
function finish(raw, base, { fade }) {
  const seconds = Number(spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", raw]).stdout.toString().trim());
  const fades = fade ? `,fade=t=in:st=0:d=0.2,fade=t=out:st=${(seconds - 0.2).toFixed(2)}:d=0.2` : "";
  // 768×432 is still 2× the modal tile, and keeps each clip well under 1 MB.
  ffmpeg([
    "-i", raw, "-vf", `scale=768:432:flags=lanczos,fps=${FPS}${fades},format=yuv420p`,
    "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-movflags", "+faststart", "-an", `${base}.mp4`,
  ]);
  // Poster from 0.6 s in (frame 0 can be mid-fade or mid-settle).
  ffmpeg(["-ss", "0.6", "-i", `${base}.mp4`, "-frames:v", "1", "-c:v", "libwebp", "-quality", "84", `${base}.webp`]);
  // Small GIF for the Motion card on the create forms (and the modal's fallback).
  ffmpeg([
    "-i", `${base}.mp4`,
    "-vf", "fps=12,scale=256:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle",
    `${base}.gif`,
  ]);
}

if (step === "render") {
  for (const which of ["a", "b"]) if (!existsSync(shotFile(which))) usage(`Still ${which.toUpperCase()} is missing. Run "image --for ${which}" first.`);
  const [{ bundle }, renderer] = await Promise.all([import("@remotion/bundler"), import("@remotion/renderer")]);
  const types = await loadScriptModule("lib/remotion/types.ts");
  const transforms = (await loadScriptModule("lib/remotion/transforms.ts")).VISUAL_TRANSFORM_PRESETS;
  const transitions = (await loadScriptModule("lib/remotion/transitions.ts")).VISUAL_TRANSITION_PRESETS.filter((t) => t.id !== "off");
  const config = await loadScriptModule("lib/remotion/composition-config.ts");

  const known = new Set([...transforms, ...transitions].map((p) => p.id));
  for (const id of positional) if (!known.has(id)) usage(`Unknown preset "${id}". Known: ${[...known].join(", ")}`);
  const wanted = (id) => !positional.length || positional.includes(id);

  const [imageA, imageB] = [await dataUri(shotFile("a")), await dataUri(shotFile("b"))];
  console.log("Bundling the video composition (first time takes a minute) ...");
  const serveUrl = await bundle({ entryPoint: resolve("remotion/index.tsx") });
  const browser = await renderer.openBrowser("chrome");

  const base = (scenes, durationInFrames, transformPreset) => ({
    ...types.DEFAULT_INPUT_PROPS,
    aspect: "16:9",
    fps: FPS,
    durationInFrames,
    pipelineVersion: 2,
    transitionPreset: "off",
    transformPreset,
    scenes,
  });
  const scene = (index, imageUrl, startFrame, endFrame, transformPreset, transitionIn) => ({
    index, sourceType: "image", imageUrl, startFrame, endFrame, animation: "zoomIn", transformPreset,
    ...(transitionIn ? { transitionIn } : {}),
  });

  async function render(inputProps, rawFile, frameRange) {
    const composition = await renderer.selectComposition({ serveUrl, id: config.MAIN_COMPOSITION_ID, inputProps, puppeteerInstance: browser });
    await renderer.renderMedia({
      serveUrl, composition, inputProps, codec: "h264", outputLocation: rawFile, scale: SCALE, muted: true,
      imageFormat: "jpeg", jpegQuality: 92, crf: 16, puppeteerInstance: browser, logLevel: "error",
      ...(frameRange ? { frameRange } : {}),
    });
  }

  const jobs = [
    ...transforms.filter((p) => wanted(p.id)).map((p) => ({ kind: "transforms", preset: p })),
    ...transitions.filter((p) => wanted(p.id)).map((p) => ({ kind: "transitions", preset: p })),
  ];
  try {
    for (const [n, { kind, preset }] of jobs.entries()) {
      const dir = join(OUT, kind);
      await mkdir(dir, { recursive: true });
      const raw = join(dir, `${preset.id}.raw.mp4`);
      process.stdout.write(`[${n + 1}/${jobs.length}] ${kind}/${preset.id} ... `);
      if (kind === "transforms") {
        // One 5 s scene, as in a real video; frames 20+ only, so the tile shows
        // the preset's movement rather than the scene's opening settle.
        await render(base([scene(0, imageA, 0, 150, preset.id)], 150, preset.id), raw, [20, 149]);
        finish(raw, join(dir, preset.id), { fade: true });
      } else {
        // A → B → A with the transition into each cut (exact preset length);
        // stills keep the default movement, like a real video.
        const into = { preset: preset.id, frames: preset.durationFrames };
        const drift = "cinematic_drift";
        await render(
          base([scene(0, imageA, 0, 50, drift), scene(1, imageB, 50, 110, drift, into), scene(2, imageA, 110, 150, drift, into)], 150, drift),
          raw,
        );
        finish(raw, join(dir, preset.id), { fade: false });
      }
      await rm(raw);
      console.log("done");
    }
  } finally {
    await browser.close({ silent: true });
  }
  console.log(`\nRendered ${jobs.length} preview(s) into ${OUT}/transforms and ${OUT}/transitions.\nLook at the .mp4 files, then run "upload".`);
  process.exit(0);
}

/* ── 3. Upload ────────────────────────────────────────────────────── */

if (step !== "upload") usage();
const files = [];
for (const kind of ["transforms", "transitions"]) {
  const dir = join(OUT, kind);
  if (!existsSync(dir)) continue;
  for (const name of spawnSync("ls", [dir]).stdout.toString().split("\n").filter((f) => /\.(mp4|webp|gif)$/.test(f) && !f.includes(".raw."))) {
    const type = name.endsWith(".mp4") ? "video/mp4" : name.endsWith(".webp") ? "image/webp" : "image/gif";
    files.push({ key: `${kind}/${name}`, file: join(dir, name), type });
  }
}
if (!files.length) usage(`Nothing to upload. Run "render" first.`);
console.log(`Uploading ${files.length} file(s) (replaces the current previews) ...`);
let failed = 0;
for (const f of files) {
  const error = await putR2Object({ key: f.key, file: f.file, contentType: f.type });
  const live = !error && (await isLive(f.key));
  if (!live) failed++;
  console.log(`${live ? "✓" : "✗"} ${ASSET_BASE}/${f.key}${error ? `  (${error})` : live ? "" : "  (not reachable yet)"}`);
}
console.log(
  failed
    ? `\n${failed} failed. Re-run "upload" to retry.`
    : "\nUploaded. Bump MOTION_PREVIEW_VERSION in app/dashboard/components/create/setting-previews.ts so browsers and the CDN fetch the new files.",
);
process.exit(failed ? 1 : 0);
