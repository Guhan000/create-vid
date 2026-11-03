import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// The live ElevenLabs SDK is mocked: any call is counted, never sent.
const plugin = {
  name: "voice-catalog-boundaries",
  setup(build) {
    build.onResolve({ filter: /^@elevenlabs\/elevenlabs-js$/ }, (args) => ({ path: args.path, namespace: "voice-mock" }));
    build.onLoad({ filter: /.*/, namespace: "voice-mock" }, () => ({
      contents: "export class ElevenLabsClient { voices = { search: (...args) => globalThis.__voices.search(...args), getAll: () => ({ voices: [] }) }; textToSpeech = { convert: () => { throw new Error('TTS must not be called'); } }; }",
    }));
  },
};

const catalog = await loadScriptModule("lib/elevenlabs/voice-catalog.ts", [plugin]);
const { listPickerVoices, loadVoiceCatalog, parseVoiceCatalog, resetVoiceCatalogCache, voicePreviewPath, VOICE_CATALOG_PATH } = catalog;

// Fake key: the mocked SDK never sends it.
process.env.ELEVENLABS_API_KEY = "test-key";
let liveCalls = 0;
globalThis.__voices = {
  search: async () => {
    liveCalls += 1;
    return { voices: [{ voiceId: "live-1", name: "Live", labels: {}, previewUrl: "https://hosted/live.mp3" }], hasMore: false };
  },
};

const snapshot = {
  version: 1,
  generatedAt: "2026-11-02T00:00:00.000Z",
  voices: [
    { voiceId: "a", name: "Aria", category: "premade", description: "Warm", previewUrl: "https://media.creatvid.com/assets/voice-previews/elevenlabs/a.mp3", labels: { gender: "female", accent: "american" }, isOwner: false, verifiedLanguages: [], compatibleModelIds: ["eleven_v3"], recommended: true },
    { voiceId: "b", name: "Bala", category: "professional", description: "Tamil storyteller", previewUrl: "https://media.creatvid.com/assets/voice-previews/elevenlabs/b.mp3", labels: { gender: "male" }, isOwner: true, verifiedLanguages: [{ language: "ta", modelId: "eleven_v3" }], compatibleModelIds: ["eleven_v3"] },
    { voiceId: "c", name: "Cole", category: "premade", description: null, previewUrl: null, labels: { gender: "male" }, isOwner: false },
    { voiceId: "", name: "Broken" },
    "not a voice",
  ],
};

function fetchReturning(body, status = 200) {
  let calls = 0;
  const impl = async (url) => {
    calls += 1;
    impl.url = String(url);
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  };
  impl.calls = () => calls;
  return impl;
}

async function test(name, fn) {
  resetVoiceCatalogCache();
  liveCalls = 0;
  delete process.env.ELEVENLABS_RECOMMENDED_VOICE_IDS;
  await fn();
  console.log(`PASS ${name}`);
}

await test("parser keeps valid voices and drops malformed entries", () => {
  const voices = parseVoiceCatalog(snapshot);
  assert.deepEqual(voices.map((voice) => voice.voiceId), ["a", "b", "c"]);
  assert.equal(voices[2].previewUrl, null);
  assert.deepEqual(voices[1].verifiedLanguages, [{ language: "ta", modelId: "eleven_v3" }]);
  assert.equal(parseVoiceCatalog({ version: 2, voices: snapshot.voices }), null);
  assert.equal(parseVoiceCatalog({ version: 1, voices: [] }), null);
  assert.equal(parseVoiceCatalog(null), null);
});

await test("picker reads the R2 snapshot without calling ElevenLabs", async () => {
  const fetchImpl = fetchReturning(snapshot);
  const voices = await listPickerVoices({ preferredLanguage: "ta", preferredModelId: "eleven_v3" }, fetchImpl);
  assert.equal(liveCalls, 0);
  assert.ok(fetchImpl.url.endsWith(`/${VOICE_CATALOG_PATH}`));
  // Native-language voices rank first, then by name, exactly like the live list.
  assert.deepEqual(voices.map((voice) => voice.voiceId), ["b", "a", "c"]);
  assert.ok(voices[0].previewUrl.endsWith(voicePreviewPath("b")));
});

await test("recommended comes from the environment, not the stored file", async () => {
  process.env.ELEVENLABS_RECOMMENDED_VOICE_IDS = "c";
  const voices = await listPickerVoices({}, fetchReturning(snapshot));
  assert.deepEqual(voices.map((voice) => [voice.voiceId, voice.recommended]), [["c", true], ["a", false], ["b", false]]);
});

await test("label, category and search filters apply to the snapshot", async () => {
  const fetchImpl = fetchReturning(snapshot);
  assert.deepEqual((await listPickerVoices({ gender: "male" }, fetchImpl)).map((v) => v.voiceId), ["b", "c"]);
  assert.deepEqual((await listPickerVoices({ category: "premade" }, fetchImpl)).map((v) => v.voiceId), ["a", "c"]);
  assert.deepEqual((await listPickerVoices({ search: "storyteller" }, fetchImpl)).map((v) => v.voiceId), ["b"]);
  assert.equal(fetchImpl.calls(), 1, "the snapshot is cached between requests");
  assert.equal(liveCalls, 0);
});

await test("a missing snapshot falls back to the live list and is not refetched every request", async () => {
  const missing = fetchReturning("Not found", 404);
  assert.deepEqual((await listPickerVoices({}, missing)).map((v) => v.voiceId), ["live-1"]);
  await listPickerVoices({}, missing);
  assert.equal(missing.calls(), 1);
  assert.equal(liveCalls >= 1, true);
});

await test("a broken snapshot or network error falls back to the live list", async () => {
  assert.equal(await loadVoiceCatalog(fetchReturning("{not json")), null);
  resetVoiceCatalogCache();
  const failing = async () => { throw new Error("offline"); };
  assert.deepEqual((await listPickerVoices({}, failing)).map((v) => v.voiceId), ["live-1"]);
});

await test("voiceType needs the live list", async () => {
  const fetchImpl = fetchReturning(snapshot);
  await listPickerVoices({ voiceType: "personal" }, fetchImpl);
  assert.equal(fetchImpl.calls(), 0);
  assert.equal(liveCalls, 1);
});

await test("no TTS preview route remains and the pickers play stored clips", async () => {
  for (const path of ["app/api/faceless/voice-preview/route.ts", "app/api/voice/preview/route.ts"]) {
    await assert.rejects(access(path), `${path} must stay deleted`);
  }
  for (const path of ["app/dashboard/components/faceless/FacelessVideoForm.tsx", "app/dashboard/components/avatar/AvatarVideoForm.tsx"]) {
    const source = await readFile(path, "utf8");
    assert.doesNotMatch(source, /voice-preview|api\/voice\/preview/, `${path} must not request generated previews`);
    assert.match(source, /audio\.src = (v|voice)\.previewUrl|audio\.src = url/);
  }
});

await test("music previews play the R2 file directly, with no preview route", async () => {
  await assert.rejects(access("app/api/faceless/music-preview/[trackId]/route.ts"), "the music preview route must stay deleted");
  const { musicPreviewUrl, resolveMusicAssetUrl, MUSIC_LIBRARY, MUSIC_LIBRARY_VERSION } = await loadScriptModule("lib/music/catalog.ts");
  delete process.env.NEXT_PUBLIC_MUSIC_LIBRARY_BASE_URL;
  assert.equal(musicPreviewUrl({ assetKey: "music/noir-strings.mp3" }), `https://media.creatvid.com/music/noir-strings.mp3?v=${MUSIC_LIBRARY_VERSION}`);
  process.env.NEXT_PUBLIC_MUSIC_LIBRARY_BASE_URL = "https://cdn.example.com/";
  assert.equal(musicPreviewUrl({ assetKey: "music/a b.mp3" }), `https://cdn.example.com/music/a%20b.mp3?v=${MUSIC_LIBRARY_VERSION}`);
  delete process.env.NEXT_PUBLIC_MUSIC_LIBRARY_BASE_URL;
  assert.ok(MUSIC_LIBRARY.every((track) => musicPreviewUrl(track).startsWith("https://media.creatvid.com/music/")));
  // Renders use the same versioned URL, so a replaced track is never served from a stale cache.
  process.env.MUSIC_LIBRARY_BASE_URL = "https://media.creatvid.com";
  assert.equal(resolveMusicAssetUrl("music/noir-strings.mp3"), musicPreviewUrl({ assetKey: "music/noir-strings.mp3" }));
  delete process.env.MUSIC_LIBRARY_BASE_URL;
  for (const path of ["app/dashboard/components/faceless/FacelessVideoForm.tsx", "app/dashboard/components/avatar/AvatarVideoForm.tsx"]) {
    const source = await readFile(path, "utf8");
    assert.doesNotMatch(source, /music-preview|buildMusicPreviewPath|createObjectURL\(blob\)/, `${path} must not download music previews through the app`);
    assert.match(source, /musicPreviewUrl\(track\)/);
    // Previews are capped; videos keep the full track.
    assert.match(source, /audio\.currentTime >= MUSIC_PREVIEW_SECONDS[\s\S]{0,80}audio\.pause\(\)[\s\S]{0,60}audio\.currentTime = 0/);
  }
});

console.log("Voice catalog + music previews: R2 snapshot, fallback and preview checks passed (no ElevenLabs calls).");
