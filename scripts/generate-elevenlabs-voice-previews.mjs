#!/usr/bin/env node
/**
 * Owner-run: snapshot the account's ElevenLabs voices and make one short
 * English preview MP3 per voice. The voice picker then reads both from R2
 * and never calls ElevenLabs, so browsing voices cannot use the TTS
 * concurrency that video generation needs (5 slots on Creator).
 *
 *   node --env-file=.env.prod scripts/generate-elevenlabs-voice-previews.mjs [outDir]
 *
 * Use the ELEVENLABS_API_KEY of the account that production generates with:
 * the catalog lists that account's voices. Runs one request at a time.
 * Re-run after adding or removing voices: MP3s already in outDir are reused
 * (delete a file to regenerate it), and the catalog is rebuilt every run.
 * Files are written locally; the script prints the upload commands for you.
 *
 * Upload target: R2 bucket creat-vid1 under assets/voice-previews/elevenlabs/
 * (served via NEXT_PUBLIC_DASHBOARD_ASSET_BASE_URL, default media.creatvid.com/assets).
 */
import dns from "node:dns";
import net from "node:net";
import { access, mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { loadScriptModule } from "./load-script-module.mjs";

// Local networks without IPv6 time out on Node's 250ms per-address attempts.
net.setDefaultAutoSelectFamily(false);
dns.setDefaultResultOrder("ipv4first");

const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
if (!apiKey) {
  console.error("Usage: ELEVENLABS_API_KEY=... node scripts/generate-elevenlabs-voice-previews.mjs [outDir]");
  process.exit(1);
}
const outDir = resolve(process.argv[2] ?? "tmp/elevenlabs-voice-previews");
const MODELS = [process.env.ELEVENLABS_PREVIEW_SCRIPT_MODEL?.trim() || "eleven_v3", "eleven_turbo_v2_5"];
const MAX_RATE_LIMIT_WAITS = 6;

const { listElevenLabsVoices } = await loadScriptModule("lib/elevenlabs/voices.ts");
const { VOICE_CATALOG_PATH, VOICE_PREVIEW_DIR, voicePreviewPath } = await loadScriptModule("lib/elevenlabs/voice-catalog.ts");
const { dashboardAssetUrl } = await loadScriptModule("app/dashboard/components/create/dashboard-assets.ts");
const { VOICE_PREVIEW_SAMPLE_TEXT } = await loadScriptModule("lib/elevenlabs/voice-preview-text.ts");
const { readableStreamToBuffer } = await loadScriptModule("lib/elevenlabs/stream-to-buffer.ts");

const client = new ElevenLabsClient({ apiKey, timeoutInSeconds: 120, maxRetries: 0 });
await mkdir(outDir, { recursive: true });

const exists = (path) => access(path).then(() => true, () => false);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function synthesize(voiceId) {
  let lastError;
  for (const modelId of MODELS) {
    for (let wait = 0; wait <= MAX_RATE_LIMIT_WAITS; wait++) {
      try {
        const stream = await client.textToSpeech.convert(voiceId, {
          text: VOICE_PREVIEW_SAMPLE_TEXT,
          modelId,
          languageCode: "en",
          outputFormat: "mp3_44100_128",
        });
        return await readableStreamToBuffer(stream);
      } catch (error) {
        lastError = error;
        const status = error?.statusCode ?? error?.status;
        // Concurrency is shared with live generations; wait for a free slot.
        if (status === 429 && wait < MAX_RATE_LIMIT_WAITS) {
          await sleep(15_000);
          continue;
        }
        break;
      }
    }
  }
  throw lastError;
}

const voices = await listElevenLabsVoices({ pageSize: 100 });
console.log(`${voices.length} voices in the account.`);

let generated = 0;
let reused = 0;
const failed = [];
const catalogVoices = [];
for (const voice of voices) {
  const file = join(outDir, `${voice.voiceId}.mp3`);
  let hasPreview = await exists(file);
  if (hasPreview) {
    reused += 1;
  } else {
    try {
      await writeFile(file, await synthesize(voice.voiceId));
      hasPreview = true;
      generated += 1;
      console.log(`wrote ${voice.name} (${voice.voiceId})`);
    } catch (error) {
      failed.push(voice.name);
      console.warn(`no preview for ${voice.name} (${voice.voiceId}): ${error instanceof Error ? error.message : error}`);
    }
  }
  catalogVoices.push({
    ...voice,
    // Read from the environment at request time, never from the stored file.
    recommended: undefined,
    // Our R2 clip; ElevenLabs' hosted sample (a CDN file, not an API call) otherwise.
    previewUrl: hasPreview ? dashboardAssetUrl(voicePreviewPath(voice.voiceId)) : voice.previewUrl ?? null,
  });
}

const catalogFile = join(outDir, "catalog.json");
await writeFile(catalogFile, `${JSON.stringify({ version: 1, generatedAt: new Date().toISOString(), voices: catalogVoices }, null, 2)}\n`);
console.log(`\n${generated} generated, ${reused} reused, ${failed.length} failed${failed.length ? ` (${failed.join(", ")})` : ""}.`);
console.log(`Catalog: ${catalogFile}`);

const prefix = `creat-vid1/assets/${VOICE_PREVIEW_DIR}`;
// No --cache-control: wrangler 4.122 rejects its comma/space value ("Unknown argument").
// Wrangler can finish an upload and then hang on its metrics call (IPv6 here), so
// metrics are off, IPv4 is preferred, stdin is closed and each put is capped at 60s.
const env = "WRANGLER_SEND_METRICS=false NODE_OPTIONS=--dns-result-order=ipv4first";
console.log("\nUpload (run yourself). MP3s first, then the catalog that points at them:");
console.log(`for f in ${outDir}/*.mp3; do echo "-> $(basename "$f")"; ${env} timeout 60 npx wrangler r2 object put "${prefix}/$(basename "$f")" --file "$f" --content-type audio/mpeg --remote < /dev/null; done`);
console.log(`${env} timeout 60 npx wrangler r2 object put "creat-vid1/assets/${VOICE_CATALOG_PATH}" --file "${catalogFile}" --content-type application/json --remote < /dev/null`);
console.log("\nVerify (every line should say 200):");
console.log(`for f in ${outDir}/*.mp3 ${catalogFile}; do echo "$(curl -s -o /dev/null -w '%{http_code}' "${dashboardAssetUrl(VOICE_PREVIEW_DIR)}/$(basename "$f")") $(basename "$f")"; done`);
