#!/usr/bin/env node
/**
 * Owner-run, one-time: square thumbnails for visual styles that don't have one
 * yet (by default, the 10 styles added with the v2 genre presets). Uses FLUX 2
 * Pro on Replicate (~$0.03 each, ~$0.30 total) and writes local WebP files;
 * the script prints the upload commands for you to run.
 *
 *   REPLICATE_API_TOKEN=... node scripts/generate-style-thumbnails.mjs [styleId ...]
 *
 * Upload target: the dashboard asset bucket under video-style/<id>.webp.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { loadScriptModule } from "./load-script-module.mjs";

const NEW_STYLES = ["3d-animated", "watercolor", "comic-book", "dark-fantasy", "documentary",
  "film-noir", "paper-cutout", "oil-painting", "pencil-sketch", "retro-vhs"];
const token = process.env.REPLICATE_API_TOKEN?.trim();
if (!token) {
  console.error("Set REPLICATE_API_TOKEN in your shell first (it is never printed).");
  process.exit(1);
}
const ids = process.argv.slice(2).length ? process.argv.slice(2) : NEW_STYLES;
const outDir = resolve("tmp/style-thumbnails");
const { resolveVideoStyle } = await loadScriptModule("lib/video-styles/catalog.ts");
await mkdir(outDir, { recursive: true });

for (const id of ids) {
  const style = resolveVideoStyle(id);
  if (!style) {
    console.error(`Unknown style: ${id}`);
    process.exit(1);
  }
  const prompt = `${style.replicatePrompt}. A single striking example scene that shows this style clearly: a traveler standing before an ancient city at golden hour. No text, no watermark.`;
  let prediction = await fetch("https://api.replicate.com/v1/models/black-forest-labs/flux-2-pro/predictions", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "wait=60" },
    body: JSON.stringify({ input: { prompt, aspect_ratio: "1:1", output_format: "webp", output_quality: 90 } }),
  }).then((r) => r.json());
  while (["starting", "processing"].includes(prediction.status)) {
    await new Promise((done) => setTimeout(done, 2000));
    prediction = await fetch(prediction.urls.get, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json());
  }
  if (prediction.status !== "succeeded") {
    console.error(`${id}: ${prediction.error ?? prediction.status}`);
    process.exit(1);
  }
  const url = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
  const file = join(outDir, `${style.id}.webp`);
  await writeFile(file, Buffer.from(await fetch(url).then((r) => r.arrayBuffer())));
  console.log(`wrote ${file}`);
}
console.log("\nUpload (run yourself), e.g.:");
console.log(`for f in ${outDir}/*.webp; do npx wrangler r2 object put <dashboard-asset-bucket>/video-style/$(basename "$f") --file "$f" --content-type image/webp --remote; done`);
