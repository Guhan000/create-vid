import { loadScriptModule } from "./load-script-module.mjs";

const { MUSIC_LIBRARY, resolveMusicAssetUrl } = await loadScriptModule("lib/music/catalog.ts");
const NEW_IDS = new Set([
  "cin-noir", "hype-sprint", "trend-glow", "insp-dawn", "corp-spark", "lofi-rain",
  "cozy-cafe", "drama-reveal", "susp-whisper", "action-chase", "quirky-tap", "cin-heritage",
]);
const selected = MUSIC_LIBRARY.filter((track) => NEW_IDS.has(track.id));
if (selected.length !== NEW_IDS.size) throw new Error("Music preview catalog is incomplete.");

if (!process.argv.includes("--upload")) {
  for (const track of selected) console.log(`${track.id} -> ${track.assetKey}`);
  console.log("Dry run. Set the existing ElevenLabs/R2 environment and pass --upload to generate missing MP3s.");
  process.exit(0);
}

const publicBase = process.env.R2_PUBLIC_BASE_URL?.trim().replace(/\/+$/, "");
const libraryBase = process.env.MUSIC_LIBRARY_BASE_URL?.trim().replace(/\/+$/, "");
if (!publicBase || (libraryBase && libraryBase !== publicBase)) {
  throw new Error("Preview uploads require MUSIC_LIBRARY_BASE_URL to match R2_PUBLIC_BASE_URL, or be unset.");
}
if (!process.env.ELEVENLABS_API_KEY || !process.env.R2_BUCKET_NAME) {
  throw new Error("Set ELEVENLABS_API_KEY and the existing R2 upload credentials before --upload.");
}

const { composeBackgroundMusicToMp3 } = await loadScriptModule("lib/elevenlabs/music.ts");
const { buildMusicPreviewPrompt } = await loadScriptModule("lib/music/preview-prompt.ts");
const { uploadPublicMp3 } = await loadScriptModule("lib/r2/upload-public-mp3.ts");
for (const track of selected) {
  const existingUrl = resolveMusicAssetUrl(track.assetKey);
  if (existingUrl) {
    const response = await fetch(existingUrl, { method: "HEAD", signal: AbortSignal.timeout(10000) });
    await response.body?.cancel();
    if (response.ok) { console.log(`Skip existing ${track.id}`); continue; }
    if (response.status !== 404) throw new Error(`Could not verify ${track.id}: HTTP ${response.status}`);
  }
  const body = await composeBackgroundMusicToMp3({ prompt: buildMusicPreviewPrompt(track), durationSeconds: 10 });
  if (!body.length || !(body.subarray(0, 3).toString("ascii") === "ID3" || (body[0] === 0xff && (body[1] & 0xe0) === 0xe0))) {
    throw new Error(`Provider returned an invalid MP3 for ${track.id}`);
  }
  const url = await uploadPublicMp3({ objectKey: track.assetKey, body });
  console.log(`Uploaded ${track.id}: ${url}`);
}
