import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// Fixes for the plan deviations: SFX ducking, film grain, genre music hints,
// leading-silence trim, the Pruna spoken-length guard. No network.
const { transitionSoundEffects, SFX_SPEECH_DUCK } = await loadScriptModule("lib/remotion/v2-effects.ts");
const genres = await loadScriptModule("lib/video-genres/catalog.ts");
const { MUSIC_LIBRARY } = await loadScriptModule("lib/music/catalog.ts");
const { buildMainVideoInputProps } = await loadScriptModule("lib/remotion/build-input-props.ts");
const { leadingSilenceTrimSeconds, shiftTranscript } = await loadScriptModule("lib/video-workflow/natural-timing.ts");
const { estimatedSpokenSeconds } = await loadScriptModule("lib/scene-videos/persist-presenter-take.ts");

const cases = [];
const test = (name, run) => cases.push({ name, run });

test("transition sounds duck under speech and stay full between sentences", () => {
  const env = { VIDEO_TRANSITION_SFX_ENABLED: "true", R2_PUBLIC_BASE_URL: "https://cdn.example.com" };
  const transitions = [
    { startFrame: 300, transition: { preset: "whip_slide", frames: 14 } },
    { startFrame: 600, transition: { preset: "whip_slide", frames: 14 } },
  ];
  const effects = transitionSoundEffects({ transitions, fps: 30, durationInFrames: 900, enabled: true, env,
    speechFrames: [{ startFrame: 280, endFrame: 310 }] });
  assert.equal(effects[0].volume, Math.round(0.32 * SFX_SPEECH_DUCK * 1000) / 1000, "overlaps a word: ducked");
  assert.equal(effects[1].volume, 0.32, "in a pause: full level");
});
test("film grain is part of the moody genres' grade, absent elsewhere", () => {
  assert.equal(genres.getVideoGenre("horror").grade.grain, 0.4);
  assert.equal(genres.getVideoGenre("mystery").grade.grain, 0.3);
  assert.equal(genres.getVideoGenre("finance").grade.grain, undefined);
  for (const genre of genres.VIDEO_GENRES) {
    const grain = genre.grade.grain ?? 0;
    assert.ok(grain >= 0 && grain <= 0.5, genre.id);
  }
});
test("genre music hints match real catalog tracks for every genre", () => {
  for (const genre of genres.VIDEO_GENRES) {
    assert.ok(MUSIC_LIBRARY.some((track) => genres.genreSuggestsTrack(genre.id, track)), `${genre.id} suggests no track`);
  }
  assert.equal(MUSIC_LIBRARY.some((track) => genres.genreSuggestsTrack("auto", track)), false);
  assert.equal(MUSIC_LIBRARY.some((track) => genres.genreSuggestsTrack(null, track)), false);
});

const words = (start) => ["one", "two", "three", "four", "five", "six"].map((text, i) =>
  ({ text, start: start + i * 4, end: start + i * 4 + 0.6, type: "word" }));
const transcript = (start) => ({ text: "", languageCode: "eng", modelId: "t", audioDurationSecs: start + 24, words: words(start) });
test("leading silence: only noticeable dead air is trimmed, keeping a 0.3s breath", () => {
  assert.equal(leadingSilenceTrimSeconds(transcript(0.2)), 0);
  assert.equal(leadingSilenceTrimSeconds(transcript(0.6)), 0);
  assert.equal(leadingSilenceTrimSeconds(transcript(1.5)), 1.2);
  const shifted = shiftTranscript(transcript(1.5), 1.2);
  assert.ok(Math.abs(shifted.words[0].start - 0.3) < 1e-9);
  assert.ok(Math.abs(shifted.audioDurationSecs - 24.3) < 1e-9);
});
const base = (extra = {}) => ({ aspect: "9:16", title: null, voiceAudioUrl: "https://e/v.mp3",
  scenes: [1, 2].map((index) => ({ index, voiceover: index === 1 ? "one two three" : "four five six", imagePrompt: "p",
    image: { url: `https://e/${index}.png` }, video: null })),
  transcript: transcript(1.5), targetDurationSeconds: 30, captionStyleId: "tiktok", musicTrackId: null, musicAudioUrl: null,
  transitionPreset: "whip_slide", pipelineVersion: 2, fps: 30, ...extra });
test("v2 render skips the dead air: audio trimmed, every timing moved with it", () => {
  const props = buildMainVideoInputProps(base());
  assert.equal(props.voiceTrimBeforeFrames, 36, "(1.5 − 0.3)s at 30fps");
  const firstWord = props.captions.chunks[0].words[0];
  assert.equal(firstWord.startFrame, 9, "first caption at 0.3s");
  // Last word ends at 1.5 + 20 + 0.6 = 22.1s → 20.9s after the trim, + 0.8s hold.
  assert.equal(props.durationInFrames, Math.round(21.7 * 30));
  const legacy = buildMainVideoInputProps(base({ pipelineVersion: 1 }));
  assert.equal(legacy.voiceTrimBeforeFrames, undefined, "v1 unchanged");
  const silent = buildMainVideoInputProps(base({ voiceAudioUrl: "" }));
  assert.equal(silent.voiceTrimBeforeFrames, undefined, "no narration audio, nothing to trim");
});
test("presenter cost guard estimates spoken length from the locale rate", () => {
  const thirtyEightSeconds = Array(94).fill("word").join(" ");
  assert.ok(estimatedSpokenSeconds(thirtyEightSeconds, "en-US") > 37, "would overshoot a 30s cap: rewrite");
  assert.ok(estimatedSpokenSeconds(Array(74).fill("word").join(" "), "en-US") < 37, "fits: left alone");
});

const { relaxedInputFor422, PRUNA_PRO_FALLBACK_RULES, FLUX2_FALLBACK_RULES } = await loadScriptModule("lib/replicate/validation-fallback.ts");
test("schema fallback: a rejected Pro cost mode retries once in speed; unrelated 422s are not retried", () => {
  const input = { prompt: "p", mode: "cost", enable_safety_filter: true, duration: 5 };
  const body = '{"detail":"- input.mode: mode must be one of the following: \\"speed\\", \\"quality\\""}';
  assert.deepEqual(relaxedInputFor422(422, body, input, PRUNA_PRO_FALLBACK_RULES),
    { prompt: "p", mode: "speed", enable_safety_filter: true, duration: 5 });
  assert.equal(relaxedInputFor422(422, '{"detail":"input.duration must be <= 15"}', input, PRUNA_PRO_FALLBACK_RULES), null);
  assert.equal(relaxedInputFor422(500, body, input, PRUNA_PRO_FALLBACK_RULES), null, "only validation errors");
  assert.equal(relaxedInputFor422(422, body, { ...input, mode: "speed" }, PRUNA_PRO_FALLBACK_RULES), null, "no second retry");
  const unknown = relaxedInputFor422(422, "Additional property enable_safety_filter is not allowed", input, PRUNA_PRO_FALLBACK_RULES);
  assert.equal("enable_safety_filter" in unknown, false);
  assert.deepEqual(relaxedInputFor422(422, "input.resolution: must be one of", { prompt: "x", resolution: "2 MP" }, FLUX2_FALLBACK_RULES), { prompt: "x" });
});
const { providerCostInputFromRow } = await loadScriptModule("lib/video-generations/provider-cost.ts");
test("a speed-mode fallback clip is priced at the speed rate", () => {
  const clip = { url: "u", objectKey: "k", predictionId: "p", modelId: "prunaai/p-video-2-pro", contentType: "video/mp4",
    durationSeconds: 6, resolution: "768p", providerMode: "speed" };
  const cost = providerCostInputFromRow({ scenes: [{ index: 1, video: clip }], pipeline_version: 2 }, []);
  assert.deepEqual(cost.videoClips[0], { modelId: "prunaai/p-video-2-pro", resolution: "768p-speed", billedSeconds: 6 });
});

let failed = 0;
for (const { name, run } of cases) {
  try {
    await run();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}`);
    console.error(error);
  }
}
if (failed) {
  console.error(`${failed} deviation-fix test(s) failed.`);
  process.exit(1);
}
console.log(`${cases.length} deviation-fix tests passed (no network).`);
