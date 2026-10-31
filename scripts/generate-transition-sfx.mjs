#!/usr/bin/env node
/**
 * Owner-run, one-time: generate the pipeline-v2 transition sound effects with
 * the ElevenLabs Sound Effects API and write them to a LOCAL folder. Nothing
 * is uploaded; the script prints the upload commands to run yourself.
 *
 *   ELEVENLABS_API_KEY=... node scripts/generate-transition-sfx.mjs [outDir]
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
const bucket = process.env.R2_BUCKET_NAME ?? "<your-public-r2-bucket>";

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

console.log("\nListen to each file, then upload them (run these yourself):");
for (const asset of Object.values(TRANSITION_SFX)) {
  console.log(
    `npx wrangler r2 object put ${bucket}/${asset.objectKey} --file ${join(outDir, asset.objectKey)} --content-type audio/mpeg --remote`,
  );
}
console.log("\nFinally set VIDEO_TRANSITION_SFX_ENABLED=true (and TRANSITION_SFX_BASE_URL if the files are not under R2_PUBLIC_BASE_URL).");
