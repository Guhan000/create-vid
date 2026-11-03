#!/usr/bin/env node
/**
 * Owner-run, one-time: generate the pipeline-v2 transition sound effects with
 * the ElevenLabs Sound Effects API and write them to a LOCAL folder. Nothing
 * is uploaded; the script prints the upload commands to run yourself.
 *
 *   node --env-file=.env.prod scripts/generate-transition-sfx.mjs [outDir]
 *
 * Then upload every file to the public R2 bucket under `sfx/` (the printed
 * wrangler commands), confirm the URLs load, and only then set
 * VIDEO_TRANSITION_SFX_ENABLED=true. Rendering references these files, so a
 * missing one would fail the Lambda render.
 *
 * Cost: ElevenLabs bills sound generation per second of audio (7 short clips,
 * ~7 seconds total). Re-running overwrites the local files only.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { loadScriptModule } from "./load-script-module.mjs";

const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
if (!apiKey) {
  console.error("Set ELEVENLABS_API_KEY in your shell first (it is never printed).");
  process.exit(1);
}
const outDir = resolve(process.argv[2] ?? "tmp/transition-sfx");
// creat-vid1 serves media.creatvid.com (R2_PUBLIC_BASE_URL); files land at <host>/sfx/<name>.mp3.
const bucket = process.env.R2_BUCKET_NAME?.trim() || "creat-vid1";
const publicBase = (process.env.TRANSITION_SFX_BASE_URL || process.env.R2_PUBLIC_BASE_URL || "https://media.creatvid.com").trim().replace(/\/+$/, "");

const { TRANSITION_SFX } = await loadScriptModule("lib/remotion/sfx.ts");
await mkdir(join(outDir, "sfx"), { recursive: true });

for (const asset of Object.values(TRANSITION_SFX)) {
  const response = await fetch("https://api.elevenlabs.io/v1/sound-generation", {
    method: "POST",
    headers: { "xi-api-key": apiKey, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({
      text: asset.prompt,
      duration_seconds: Math.max(0.5, asset.durationSeconds),
      prompt_influence: 0.6,
    }),
  });
  if (!response.ok) {
    console.error(`Failed ${asset.id}: ${response.status} ${await response.text().catch(() => "")}`);
    process.exit(1);
  }
  const file = join(outDir, asset.objectKey);
  await writeFile(file, Buffer.from(await response.arrayBuffer()));
  console.log(`wrote ${file}`);
}

// Wrangler can hang after a successful put (metrics/IPv6): metrics off, IPv4, stdin closed, capped.
const env = "WRANGLER_SEND_METRICS=false NODE_OPTIONS=--dns-result-order=ipv4first";
console.log("\nListen to each file, then upload them (run these yourself):");
for (const asset of Object.values(TRANSITION_SFX)) {
  console.log(
    `${env} timeout 60 npx wrangler r2 object put "${bucket}/${asset.objectKey}" --file "${join(outDir, asset.objectKey)}" --content-type audio/mpeg --remote < /dev/null`,
  );
}
console.log("\nVerify (every line should start with 200):");
console.log(`for k in ${Object.values(TRANSITION_SFX).map((asset) => asset.objectKey).join(" ")}; do echo "$(curl -s -o /dev/null -w '%{http_code}' "${publicBase}/$k?v=$(date +%s)") $k"; done`);
console.log("\nOnly when all 7 are 200: add VIDEO_TRANSITION_SFX_ENABLED=true to .env.prod, run `npm run video-executor:secrets:prod`,");
console.log("and add it to the Cloudflare app variables too (the Inngest fallback renders with the same code).");
