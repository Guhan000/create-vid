import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const locale = await loadScriptModule("lib/video-script/locale.ts");
const delivery = await loadScriptModule("lib/elevenlabs/delivery-style.ts");
const models = await loadScriptModule("lib/elevenlabs/model-routing.ts");
const music = await loadScriptModule("lib/music/catalog.ts");
const synthetic = await loadScriptModule("lib/captions/synthetic-transcript.ts");
const voiceAccountMock = [{
  name: "voice-account",
  setup(build) {
    build.onResolve({ filter: /^\.\/voices$/ }, () => ({ path: "voice-account", namespace: "voice-test" }));
    build.onLoad({ filter: /.*/, namespace: "voice-test" }, () => ({
      contents: "export const isElevenLabsVoiceIdAvailable = async (id) => { globalThis.__voiceLookups = [...(globalThis.__voiceLookups ?? []), id]; return id === 'preset' || id === 'account'; };",
    }));
  },
}];
const voiceSelection = await loadScriptModule("lib/elevenlabs/voice-selection.ts", voiceAccountMock);
const catalogChoice = await loadScriptModule("lib/elevenlabs/voice-catalog-choice.ts");

assert.ok(locale.NARRATION_LANGUAGE_CANDIDATES.length >= 80);
assert.equal(new Set(locale.NARRATION_LANGUAGE_CANDIDATES).size, locale.NARRATION_LANGUAGE_CANDIDATES.length);
for (const option of locale.NARRATION_LOCALE_OPTIONS) {
  assert.ok(locale.isAvailableNarrationLocale(option.locale));
  assert.equal(locale.narrationProfile(option.locale).locale, option.locale);
}
for (const family of ["faceless", "gameplay", "avatar", "talking_character"]) {
  for (const language of locale.NARRATION_LANGUAGE_CANDIDATES) {
    assert.equal(locale.isAvailableNarrationLocale(language, family), true, `${language} unavailable in ${family}`);
    assert.equal(models.supportsNarrationLanguage(models.generationNarrationModel(family, language), language), true,
      `${language} has no generation TTS model in ${family}`);
  }
}
assert.equal(locale.isAvailableNarrationLocale("bn-IN"), true);
assert.equal(locale.isAvailableNarrationLocale("xx"), false);
assert.ok(locale.NARRATION_CANDIDATE_OPTIONS.some((option) => option.locale === "bn"));
// Presenter speech needs speed control (v3 has none): Turbo wherever it covers
// the language, v3 + pacing cues only for languages it lacks.
assert.equal(models.generationNarrationModel("avatar", "hi-IN"), "eleven_turbo_v2_5");
assert.equal(models.generationNarrationModel("talking_character", "ar-SA"), "eleven_turbo_v2_5");
assert.equal(models.generationNarrationModel("talking_character", "ta-IN"), "eleven_turbo_v2_5");
assert.equal(models.generationNarrationModel("talking_character", "he-IL"), "eleven_v3");
assert.equal(models.generationNarrationModel("avatar", "te"), "eleven_v3");
assert.equal(models.generationNarrationModel("gameplay", "ja-JP"), "eleven_v3");
assert.equal(models.generationNarrationModel("avatar", "en-US"), "eleven_turbo_v2_5");
process.env.VIDEO_STORY_VOICE_ENABLED = "true";
process.env.ELEVENLABS_NARRATION_MODEL = "eleven_multilingual_v2";
assert.equal(models.generationNarrationModel("faceless", "bn"), "eleven_v3");
assert.equal(models.generationNarrationModel("faceless", "hi"), "eleven_multilingual_v2");
delete process.env.VIDEO_STORY_VOICE_ENABLED;
delete process.env.ELEVENLABS_NARRATION_MODEL;
assert.equal(delivery.VOICE_DELIVERY_STYLES.length, 7);
assert.equal(delivery.directedSpeechText("Hello", "auto"), "Hello");
assert.equal(delivery.directedSpeechText("Hello", "energetic"), "[excited] Hello");
assert.equal(delivery.isVoiceDeliveryStyle("unknown"), false);
assert.deepEqual(await voiceSelection.validateGenerationVoice({ family: "avatar", locale: "hi-IN", voiceId: "account" }), { ok: true, locale: "hi-IN" });
assert.equal((await voiceSelection.validateGenerationVoice({ family: "avatar", locale: "hi-IN", voiceId: "wrong" })).ok, false);
globalThis.__voiceLookups = [];
assert.equal((await voiceSelection.validateGenerationVoice({ family: "avatar", locale: "xx", voiceId: "account" })).ok, false);
assert.deepEqual(globalThis.__voiceLookups, [], "unknown languages fail before provider calls");
assert.equal((await voiceSelection.validateGenerationVoice({ family: "avatar", locale: "en-US", voiceId: "preset" })).ok, true);
assert.equal(catalogChoice.availableVoiceChoice([{ voiceId: "account" }], "preset"), "account");
assert.equal(catalogChoice.availableVoiceChoice([{ voiceId: "account" }], "account"), "account");
assert.equal(catalogChoice.availableVoiceChoice([], "preset"), null);
assert.equal(music.MUSIC_LIBRARY.length, 36);
assert.equal(new Set(music.MUSIC_LIBRARY.map((track) => track.id)).size, 36);
assert.equal(new Set(music.MUSIC_LIBRARY.map((track) => track.assetKey)).size, 36);
for (const track of music.MUSIC_LIBRARY) assert.equal(music.isValidMusicSelection(track.id), true);

const text = "你好世界。今天开始。";
const transcript = synthetic.buildSyntheticTranscriptFromScript({
  script: { fullVoiceoverScript: text, narrationLocale: "zh-CN" }, durationSeconds: 30,
});
assert.equal(transcript.languageCode, "zh-CN");
assert.ok(transcript.words.length > 2, "CJK captions must not collapse into one token");
assert.ok(transcript.words.every((word) => word.end > word.start));

const migration = await readFile("supabase/migrations/20261018120000_add_voice_delivery_style.sql", "utf8");
assert.match(migration, /default 'auto'/);
assert.match(migration, /voice_delivery_style_check/);
const db = new PGlite();
await db.exec("create table public.video_generations (id text primary key); insert into public.video_generations (id) values ('legacy');");
await db.exec(migration);
const rows = await db.query("select voice_delivery_style from public.video_generations where id = 'legacy'");
assert.equal(rows.rows[0].voice_delivery_style, "auto");
await assert.rejects(db.exec("insert into public.video_generations (id, voice_delivery_style) values ('bad', 'unknown')"));
await db.close();
console.log("multilingual modes: pass");
