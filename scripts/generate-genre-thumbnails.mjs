#!/usr/bin/env node
/**
 * Owner-run: one 4:3 thumbnail per video genre for the dashboard genre picker
 * (GenrePicker.tsx shows 4:3 tiles). Until now the picker borrowed each
 * genre's first suggested style image; these give every genre its own scene.
 *
 * Each genre gets a scene that reads as that genre at a glance, drawn in a
 * different visual style from the style catalog (GENRE_ART below), so the
 * row looks as varied as the style gallery. FLUX 2 Pro on Replicate, about
 * $0.04 each. Images are saved to tmp/genre-thumbnails/<id>.webp (960×720).
 *
 *   node --env-file=.env.prod scripts/generate-genre-thumbnails.mjs --dry-run    # list + prompts, no paid calls
 *   node --env-file=.env.prod scripts/generate-genre-thumbnails.mjs              # generate the missing ones
 *   node --env-file=.env.prod scripts/generate-genre-thumbnails.mjs mystery      # just these ids
 *   ... --force                                                                   # redo even if already on the CDN
 *   ... --upload                                                                  # upload right after generating
 *   node scripts/generate-genre-thumbnails.mjs --upload-only                     # upload what's in tmp/ (no token needed)
 *
 * Upload target: bucket creat-vid1, key assets/video-genre/<id>.webp, served
 * at media.creatvid.com/assets/video-genre/<id>.webp. Uploading uses your
 * own `wrangler login`; each upload is then checked on the CDN.
 */
import dns from "node:dns";
import net from "node:net";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { loadScriptModule } from "./load-script-module.mjs";
import { ASSET_BASE, isLive, putR2Object } from "./r2-upload.mjs";

// Local networks without IPv6 time out on Node's 250ms per-address attempts.
net.setDefaultAutoSelectFamily(false);
dns.setDefaultResultOrder("ipv4first");

const OUT_DIR = resolve("tmp/genre-thumbnails");
const SIZE = { width: 960, height: 720 };
const COST_EACH = 0.04;

/**
 * Genre → (visual style id from lib/video-styles/catalog.ts, scene). Every
 * genre uses a different style so the picker row has the same variety as
 * the style gallery. Scenes: one clear focal subject mid-moment, a specific
 * setting, light that sets the genre's mood. Nothing graphic or scary for
 * bedtime/kids; no gore anywhere. `reads` (optional) replaces the genre
 * label in the prompt where the label holds a brand or slash ("Reddit",
 * "Tech / AI news") that could tempt the model into drawing logos or text.
 */
const GENRE_ART = {
  mystery: {
    style: "film-noir",
    scene: "a detective in a trench coat holding a flashlight in a dusty attic, discovering a wall covered in old photographs, newspaper clippings and maps connected by string, a single beam of light cutting through the dark, one photo circled",
  },
  horror: {
    style: "dark-fantasy",
    scene: "a young woman holding a candle at the end of a long hallway in an abandoned Victorian mansion, a tall shadowy figure barely visible in a far doorway behind her, cold moonlight through broken windows, peeling wallpaper, eerie stillness",
  },
  motivation: {
    style: "cinematic",
    scene: "a determined runner sprinting up the last steps of a long stone staircase at sunrise above a city skyline, breath visible in the cold air, golden rim light, fists clenched, triumphant moment just before the top",
  },
  drama_story: {
    style: "realistic",
    reads: "personal relationship drama story",
    scene: "a young woman sitting on the edge of a bed late at night, staring at her phone in shock, a half-packed suitcase and a man's jacket on the chair beside her, warm lamp light mixed with the blue glow of the screen, a tense emotional moment",
  },
  history: {
    style: "oil-painting",
    scene: "a Roman general in a red cloak on horseback addressing his legion before battle at dawn, eagle standards and rows of shields under a dramatic stormy sky, ancient hills in the distance",
  },
  facts: {
    style: "3d-animated",
    reads: "fun surprising facts",
    scene: "a curious cartoon octopus scientist in tiny round glasses juggling a glowing globe, a small planet, a lightbulb and a dinosaur bone in a colorful lab full of surprising objects, playful bright lighting, a sense of wonder",
  },
  bedtime: {
    style: "watercolor",
    scene: "a little fox curled up asleep in a tiny wooden boat drifting on a calm lake under a huge full moon and stars, fireflies glowing over the water, a cosy cottage with one lit window on the far shore",
  },
  finance: {
    style: "minimalist",
    scene: "a small green sapling growing out of the top of a neat stack of gold coins on a clean desk, a soft upward-trending line chart drawn faintly on the wall behind it, calm morning light",
  },
  scifi: {
    style: "cyberpunk",
    scene: "an astronaut standing on a rain-slicked landing platform looking up as a colossal spaceship descends over a futuristic megacity at night, neon signs and flying vehicles below",
  },
  comedy: {
    style: "comic-book",
    scene: "a cat in a chef's hat panicking as a birthday cake explodes in a tiny kitchen, frosting and sprinkles flying everywhere, a shocked dog peeking around the doorframe, slapstick energy",
  },
  kids_education: {
    style: "claymotion",
    scene: "a friendly clay dinosaur teacher pointing at a big chalkboard drawing of the solar system while two clay kids with backpacks look up amazed, a bright cheerful classroom with paper planets hanging from the ceiling",
  },
  tech_news: {
    style: "digital-art",
    reads: "technology and artificial intelligence news",
    scene: "a sleek humanoid robot presenter on a dark keynote stage unveiling a glowing holographic device that floats above its open palm, beams of blue and white light, audience silhouettes in the foreground",
  },
  travel: {
    style: "documentary",
    scene: "a traveler with a backpack standing on a cliff path overlooking a turquoise bay with whitewashed houses, small fishing boats and the sea glowing at golden hour",
  },
};

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const requested = args.filter((arg) => !arg.startsWith("--"));
const dryRun = flag("--dry-run");
const uploadOnly = flag("--upload-only");
const upload = flag("--upload") || uploadOnly;

const genres = (await loadScriptModule("lib/video-genres/catalog.ts")).VIDEO_GENRES;
const styles = await loadScriptModule("lib/video-styles/catalog.ts");

// Fail fast if the catalogs and GENRE_ART drift apart.
const missingArt = genres.filter((g) => !GENRE_ART[g.id]).map((g) => g.id);
if (missingArt.length) {
  console.error(`Add a GENRE_ART entry for: ${missingArt.join(", ")}`);
  process.exit(1);
}
for (const [id, art] of Object.entries(GENRE_ART)) {
  if (!genres.some((g) => g.id === id)) {
    console.error(`GENRE_ART has "${id}", which is not in lib/video-genres/catalog.ts`);
    process.exit(1);
  }
  if (!styles.resolveVideoStyle(art.style)) {
    console.error(`GENRE_ART.${id} uses unknown style "${art.style}"`);
    process.exit(1);
  }
}
for (const id of requested) {
  if (!genres.some((g) => g.id === id)) {
    console.error(`Unknown genre: ${id}. Known: ${genres.map((g) => g.id).join(", ")}`);
    process.exit(1);
  }
}

const candidates = requested.length ? requested : genres.map((g) => g.id);
await mkdir(OUT_DIR, { recursive: true });

const onCdn = (id) => isLive(`video-genre/${id}.webp`);

function promptFor(id) {
  const genre = genres.find((g) => g.id === id);
  const art = GENRE_ART[id];
  const style = styles.resolveVideoStyle(art.style);
  return [
    `${style.replicatePrompt}.`,
    `A single story moment: ${art.scene}.`,
    `It must read instantly as a ${art.reads ?? genre.label.toLowerCase()} video.`,
    "One clear focal subject in the middle of the action, strong sense of place, mood-setting light, rich detail.",
    "Wide 4:3 landscape composition with the subject near the center so it still reads as a small thumbnail.",
    "No captions, no title text, no letters, no logos, no watermark, no border.",
  ].join(" ");
}

/** Resize to 960×720 WebP when sharp is available (it ships with Next); otherwise keep the original. */
async function toThumbnail(buffer) {
  try {
    const { default: sharp } = await import("sharp");
    return await sharp(buffer).resize(SIZE.width, SIZE.height, { fit: "cover" }).webp({ quality: 86 }).toBuffer();
  } catch {
    return buffer;
  }
}

async function generate(id, token) {
  let prediction = await fetch("https://api.replicate.com/v1/models/black-forest-labs/flux-2-pro/predictions", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "wait=60" },
    body: JSON.stringify({ input: { prompt: promptFor(id), aspect_ratio: "4:3", output_format: "webp", output_quality: 95 } }),
  }).then((r) => r.json());
  while (["starting", "processing"].includes(prediction.status)) {
    await new Promise((done) => setTimeout(done, 2000));
    prediction = await fetch(prediction.urls.get, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json());
  }
  if (prediction.status !== "succeeded") throw new Error(prediction.error ?? prediction.detail ?? prediction.status);
  const url = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
  const image = Buffer.from(await fetch(url).then((r) => r.arrayBuffer()));
  const file = join(OUT_DIR, `${id}.webp`);
  await writeFile(file, await toThumbnail(image));
  return file;
}

/* ── Generate ─────────────────────────────────────────────────────── */

const files = [];
if (uploadOnly) {
  for (const id of candidates) {
    const file = join(OUT_DIR, `${id}.webp`);
    if (existsSync(file)) files.push({ id, file });
  }
  if (!files.length) {
    console.error(`No images in ${OUT_DIR} to upload. Generate them first.`);
    process.exit(1);
  }
} else {
  const ids = [];
  for (const id of candidates) {
    if (!flag("--force") && !requested.length && (await onCdn(id))) continue;
    ids.push(id);
  }
  if (!ids.length) {
    console.log("Every genre already has a thumbnail on the CDN. Pass ids or --force to redo one.");
    process.exit(0);
  }
  console.log(`Generating ${ids.length} genre thumbnail(s): ${ids.join(", ")} (~$${(ids.length * COST_EACH).toFixed(2)})`);
  if (dryRun) {
    for (const id of ids) console.log(`\n[${id}] style=${GENRE_ART[id].style}\n${promptFor(id)}`);
    process.exit(0);
  }
  const token = process.env.REPLICATE_API_TOKEN?.trim();
  if (!token) {
    console.error("Set REPLICATE_API_TOKEN (e.g. node --env-file=.env.prod ...). It is never printed.");
    process.exit(1);
  }
  for (const id of ids) {
    try {
      const file = await generate(id, token);
      files.push({ id, file });
      console.log(`wrote ${file}`);
    } catch (error) {
      console.warn(`skipped ${id}: ${error instanceof Error ? error.message : error} (re-run with "${id}" to retry)`);
    }
  }
  if (!files.length) process.exit(1);
  if (!upload) {
    console.log(`\nLook at the images in ${OUT_DIR}, then upload them with:\n  node scripts/generate-genre-thumbnails.mjs --upload-only`);
    console.log("Redo any one you don't like with:  node --env-file=.env.prod scripts/generate-genre-thumbnails.mjs <id> --force");
    process.exit(0);
  }
}

/* ── Upload + verify ──────────────────────────────────────────────── */

console.log(`\nUploading ${files.length} file(s) to assets/video-genre/ ...`);
let failed = 0;
for (const { id, file } of files) {
  const error = await putR2Object({ key: `video-genre/${id}.webp`, file, contentType: "image/webp" });
  if (error) {
    failed++;
    console.warn(`✗ ${id}: upload failed: ${error}`);
    continue;
  }
  const live = await onCdn(id);
  if (!live) failed++;
  console.log(`${live ? "✓" : "✗"} ${id}  ${ASSET_BASE}/video-genre/${id}.webp${live ? "" : "  (not reachable yet)"}`);
}
console.log(failed ? `\n${failed} failed. Re-run --upload-only to retry.` : "\nAll genre thumbnails are live.");
console.log("If these replace earlier uploads, bump GENRE_ART_VERSION in app/dashboard/components/create/GenrePicker.tsx so browsers and the CDN fetch the new files.");
process.exit(failed ? 1 : 0);
