#!/usr/bin/env node
/**
 * Owner-run: square thumbnails for visual styles that don't have one yet.
 * By default it makes only the styles whose thumbnail is missing on the CDN
 * (the 10 styles added with the v2 genre presets). FLUX 2 Pro on Replicate,
 * about $0.03 each. Files are written locally; the script prints the upload
 * commands for you to run.
 *
 *   node --env-file=.env.prod scripts/generate-style-thumbnails.mjs            # missing ones only
 *   node --env-file=.env.prod scripts/generate-style-thumbnails.mjs film-noir  # just these ids
 *   ... --force                                                                 # even if present
 *   ... --dry-run                                                               # list only, no paid calls
 *
 * Matches the existing set (1008-1024 px square WebP): one story moment per
 * style (see SUBJECTS), no caption text. Upload target: bucket creat-vid1,
 * key assets/video-style/<id>.webp (served at media.creatvid.com/assets/).
 */
import dns from "node:dns";
import net from "node:net";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { loadScriptModule } from "./load-script-module.mjs";

// Local networks without IPv6 time out on Node's 250ms per-address attempts.
net.setDefaultAutoSelectFamily(false);
dns.setDefaultResultOrder("ipv4first");

const ASSET_BASE = "https://media.creatvid.com/assets";
const BUCKET_PREFIX = "creat-vid1/assets/video-style";

/**
 * One story moment per style, like the original ten thumbnails (an astronaut
 * walking into light in an abandoned subway, a clay inventor building a toy
 * rocket, a pixel explorer with a lantern in a crystal cave): a character in
 * the middle of an action, a specific setting, dramatic light, a hint of plot.
 */
const SUBJECTS = {
  "3d-animated": "a small brave robot carrying a glowing seed across a giant moonlit kitchen floor, gazing up at a towering refrigerator, warm light spilling from the oven window",
  watercolor: "a girl with a red umbrella and her little dog crossing an old stone bridge over a canal in a rainy town at dusk, paper lanterns reflecting in the water",
  "comic-book": "a caped hero catching a falling city bus mid-air above a busy street, debris flying, astonished people looking up",
  "dark-fantasy": "a lone knight holding a torch, facing a colossal sleeping dragon in a cavern of bones and gold coins, mist curling around the stone",
  documentary: "an elderly beekeeper lifting a frame of golden honeycomb in a sunlit meadow at dawn, bees drifting through the warm light",
  "film-noir": "a detective in a trench coat and fedora under a flickering streetlamp in a rain-soaked alley, a mysterious silhouette waiting in a doorway behind him",
  "paper-cutout": "a tiny boat with a glowing paper lantern sailing over layered paper ocean waves toward a lighthouse beneath a crescent moon",
  "oil-painting": "a woman in a flowing blue dress reading a letter on a windswept cliff as a tall ship sails away on a stormy sea",
  "pencil-sketch": "an old clockmaker repairing a giant pocket watch at a cluttered workbench, gears scattered everywhere, a magnifying glass in his hand",
  "retro-vhs": "two teenagers on BMX bikes racing down a suburban street at night toward a strange glowing light in the sky, 1980s summer",
};
const DEFAULT_SUBJECT = "a lone traveler stepping through a hidden door into a glowing ancient city at golden hour";

const token = process.env.REPLICATE_API_TOKEN?.trim();
if (!token) {
  console.error("Set REPLICATE_API_TOKEN (e.g. node --env-file=.env.prod ...). It is never printed.");
  process.exit(1);
}
const force = process.argv.includes("--force");
const requested = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const outDir = resolve("tmp/style-thumbnails");
const catalog = await loadScriptModule("lib/video-styles/catalog.ts");
const allStyles = catalog.VIDEO_STYLE_OPTIONS;
await mkdir(outDir, { recursive: true });

async function onCdn(id) {
  const response = await fetch(`${ASSET_BASE}/video-style/${id}.webp?check=${Date.now()}`, { method: "HEAD" });
  return response.ok;
}

const candidates = requested.length ? requested : allStyles.map((style) => style.id);
const ids = [];
for (const id of candidates) {
  if (!catalog.resolveVideoStyle(id)) {
    console.error(`Unknown style: ${id}`);
    process.exit(1);
  }
  if (!force && await onCdn(id)) continue;
  ids.push(id);
}
if (!ids.length) {
  console.log("Every style already has a thumbnail on the CDN. Pass ids with --force to redo one.");
  process.exit(0);
}
console.log(`Generating ${ids.length}: ${ids.join(", ")} (~$${(ids.length * 0.03).toFixed(2)})`);
if (process.argv.includes("--dry-run")) process.exit(0);

const written = [];
for (const id of ids) {
  const style = catalog.resolveVideoStyle(id);
  const subject = SUBJECTS[style.id] ?? DEFAULT_SUBJECT;
  const prompt = `${style.replicatePrompt}. A single story moment: ${subject}. One clear main character in the middle of the action, strong sense of place, dramatic lighting, rich detail, square composition that shows this visual style clearly. No captions, no title text, no watermark, no border.`;
  try {
    let prediction = await fetch("https://api.replicate.com/v1/models/black-forest-labs/flux-2-pro/predictions", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "wait=60" },
      body: JSON.stringify({ input: { prompt, aspect_ratio: "1:1", output_format: "webp", output_quality: 90 } }),
    }).then((r) => r.json());
    while (["starting", "processing"].includes(prediction.status)) {
      await new Promise((done) => setTimeout(done, 2000));
      prediction = await fetch(prediction.urls.get, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json());
    }
    if (prediction.status !== "succeeded") throw new Error(prediction.error ?? prediction.detail ?? prediction.status);
    const url = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
    const file = join(outDir, `${style.id}.webp`);
    await writeFile(file, Buffer.from(await fetch(url).then((r) => r.arrayBuffer())));
    written.push(file);
    console.log(`wrote ${file}`);
  } catch (error) {
    console.warn(`skipped ${id}: ${error instanceof Error ? error.message : error} (re-run to retry)`);
  }
}

if (written.length) {
  console.log("\nLook at the files, then upload (run yourself):");
  const env = "WRANGLER_SEND_METRICS=false NODE_OPTIONS=--dns-result-order=ipv4first";
  console.log(`for f in ${written.join(" ")}; do echo "-> $(basename "$f")"; ${env} timeout 60 npx wrangler r2 object put "${BUCKET_PREFIX}/$(basename "$f")" --file "$f" --content-type image/webp --remote < /dev/null; done`);
  console.log("\nVerify (each line should start with 200):");
  console.log(`for f in ${written.join(" ")}; do echo "$(curl -s -o /dev/null -w '%{http_code}' "${ASSET_BASE}/video-style/$(basename "$f")?v=$(date +%s)") $(basename "$f")"; done`);
}
