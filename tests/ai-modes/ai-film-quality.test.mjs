import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";
import * as audit from "../../scripts/ai-film-audit.mjs";

// AI Film quality v2. A0 covers the opt-in stamp, the kill switch and the
// audit's pure scoring. Later phases add their cases here. No network, no ffmpeg.
const cases = [];
const test = (name, run) => cases.push({ name, run });

const quality = await loadScriptModule("lib/ai-film/quality.ts");

const PLAN = { version: 1, title: "T", synopsis: "S", voiceCards: {}, recurringSubject: null, sheet: null, shots: [], source: "model" };

// ---------- opt-in stamp + kill switch ----------
test("kill switch: on by default, off only for the exact string false", () => {
  assert.equal(quality.aiFilmQualityV2Enabled({}), true);
  assert.equal(quality.aiFilmQualityV2Enabled({ AI_FILM_QUALITY_V2: "true" }), true);
  assert.equal(quality.aiFilmQualityV2Enabled({ AI_FILM_QUALITY_V2: "" }), true);
  assert.equal(quality.aiFilmQualityV2Enabled({ AI_FILM_QUALITY_V2: "false" }), false);
});

test("stamp: a new plan gets quality v2 when on and is untouched when off", () => {
  const on = quality.stampQualityVersion(PLAN, true);
  assert.equal(on.quality, "v2");
  assert.equal(PLAN.quality, undefined, "the input plan is not mutated");
  const off = quality.stampQualityVersion(PLAN, false);
  assert.equal(off, PLAN);
  assert.equal("quality" in off, false);
});

test("older plans (no stamp) and unknown values stay on the original path", () => {
  assert.equal(quality.isQualityV2Plan(PLAN), false);
  assert.equal(quality.isQualityV2Plan(null), false);
  assert.equal(quality.isQualityV2Plan(undefined), false);
  assert.equal(quality.isQualityV2Plan({ ...PLAN, quality: "v3" }), false);
  assert.equal(quality.isQualityV2Plan({ ...PLAN, quality: "v2" }), true);
});

// ---------- audit scoring (pure) ----------
test("audit: silences parse, including one still open at the end", () => {
  const log = "[silencedetect] silence_start: 0.2\n[silencedetect] silence_end: 2.1 | silence_duration: 1.9\n[silencedetect] silence_start: 55\n";
  assert.deepEqual(audit.parseSilences(log, 60), [[0.2, 2.1], [55, 60]]);
});

test("audit: cuts → shot lengths, and a 5s grid is flagged as uniform", () => {
  const cuts = audit.parseCuts("pts_time:5 x pts_time:10 y pts_time:15 pts_time:0.04");
  assert.deepEqual(cuts, [5, 10, 15]);
  assert.deepEqual(audit.shotLengths(cuts, 20), [5, 5, 5, 5]);
  assert.equal(audit.uniformGridPercent([5, 5, 5, 5]), 100);
  assert.equal(audit.uniformGridPercent([6.2, 4.1, 8, 5.5, 7.3]), 20);
  assert.equal(audit.uniformGridPercent([5, 5]), 0, "too few shots to call a grid");
});

test("audit: the churned-film shape fails; a tight film passes", () => {
  // 12 × 5s, every shot opens on ~2s of silence, a long silent tail and a black ending.
  const cuts = Array.from({ length: 11 }, (_, i) => (i + 1) * 5);
  const silences = Array.from({ length: 12 }, (_, i) => [i * 5, i * 5 + 2.2]);
  silences.push([54.5, 60]);
  const bad = audit.scoreFilm({ duration: 60, silences, cuts, loudness: { integrated: -17, range: 18.6 }, blackTail: 6 });
  assert.equal(bad.passed, false);
  const failed = bad.checks.filter((check) => !check.ok).map((check) => check.key).sort();
  assert.deepEqual(failed, ["blackTailSeconds", "deadAirPercent", "loudnessRangeLu", "longestSilenceSeconds", "silentShotOpeningsPercent", "uniformGridPercent"].sort());

  const good = audit.scoreFilm({
    duration: 54, silences: [[20, 20.8], [41, 41.6]], cuts: [6.5, 14, 20, 28.5, 34, 42, 48],
    loudness: { integrated: -14, range: 8 }, blackTail: 1.2,
  });
  assert.equal(good.passed, true, JSON.stringify(good.checks.filter((check) => !check.ok)));
  assert.ok(good.metrics.deadAirPercent < 5);
});

test("audit: a missing loudness value is reported as n/a, never a fake pass/fail", () => {
  const result = audit.scoreFilm({ duration: 30, silences: [], cuts: [10, 20], loudness: { integrated: null, range: null }, blackTail: 0 });
  assert.equal(result.checks.find((check) => check.key === "loudnessRangeLu").value, null);
  assert.equal(result.checks.find((check) => check.key === "loudnessRangeLu").ok, true);
});

// =====================================================================
// A1: natural timing (play windows), render trims, caption offsets
// =====================================================================
const natural = await loadScriptModule("lib/ai-film/natural-timing.ts");
const props = await loadScriptModule("lib/remotion/build-input-props.ts");
const helpers = await loadScriptModule("lib/ai-film/plan-helpers.ts");
const scene = await loadScriptModule("remotion/Scene.tsx");
const speechMock = {
  name: "speech-mock",
  setup(build) {
    build.onResolve({ filter: /elevenlabs\/speech-to-text$/ }, () => ({ path: "stt", namespace: "mock" }));
    build.onLoad({ filter: /^stt$/, namespace: "mock" }, () => ({ contents: "export async function transcribeAudioFromUrl() { return null; }", loader: "js" }));
  },
};
const finalTranscript = await loadScriptModule("lib/captions/final-video-transcript.ts", [speechMock]);

const W = (pairs) => pairs.map(([text, start, end]) => ({ text, start, end, type: "word" }));
const BONES = W([["Nobody", 2.1, 2.4], ["believed", 2.4, 2.8], ["me.", 2.8, 3.0], ["But", 3.3, 3.5], ["kept", 3.6, 3.9], ["map.", 4.2, 4.6]]);

test("A1 play window: cuts the silent lead-in, keeps a short pre-roll and a beat after the line", () => {
  assert.deepEqual(natural.shotPlayWindow({ clipSeconds: 7.29, words: BONES }),
    { startSec: 1.8, endSec: 5.3, speechStartSec: 2.1, speechEndSec: 4.6 });
  assert.equal(natural.shotPlayWindow({ clipSeconds: 7.29, words: BONES, finalShot: true }).endSec, 6.1, "final shot holds longer");
  assert.equal(natural.shotPlayWindow({ clipSeconds: 7.29, words: W([["Go", 0.1, 0.4], ["now", 0.4, 0.8]]) }).startSec, 0, "tiny head trim skipped");
});

test("A1 play window: never shorter than 2.5s, never past the clip, and null without usable words", () => {
  const short = natural.shotPlayWindow({ clipSeconds: 7.29, words: W([["Run!", 3.0, 3.3]]) });
  assert.deepEqual([short.startSec, short.endSec], [2.7, 5.2]);
  const late = natural.shotPlayWindow({ clipSeconds: 7.29, words: W([["Wait", 6.8, 7.2]]) });
  assert.deepEqual([late.startSec, late.endSec], [4.79, 7.29]);
  assert.equal(natural.shotPlayWindow({ clipSeconds: 7.29, words: [] }), null);
  assert.equal(natural.shotPlayWindow({ clipSeconds: 7.29, words: [{ text: " ", start: 1, end: 2, type: "spacing" }] }), null);
  assert.equal(natural.shotPlayWindow({ clipSeconds: null, words: BONES }), null);
  assert.equal(natural.shotPlayWindow({ clipSeconds: 7.29, words: W([["after", 8, 8.5]]) }), null, "words past the clip");
  assert.equal(natural.shotPlayWindow({ clipSeconds: 7.29, words: W([["zero", 2, 2]]) }), null, "zero-length words");
});

const clipV = (index, seconds, extra = {}) => ({ index, voiceover: "", imagePrompt: "", image: { url: `https://img/${index}.png` },
  video: { url: `https://clip/${index}.mp4`, durationSeconds: seconds, sourceDurationSeconds: seconds + 0.29, muted: false, ...extra } });
const filmScenes = () => [
  clipV(1, 7, { playWindow: { startSec: 1.8, endSec: 5.3, speechStartSec: 2.1, speechEndSec: 4.6 } }),
  clipV(2, 6),
  clipV(3, 5, { playWindow: { startSec: 0, endSec: 4, speechStartSec: 0.2, speechEndSec: 3.3 } }),
];
const filmRender = (extra = {}) => ({ aspect: "9:16", title: "T", voiceAudioUrl: "", scenes: filmScenes(), targetDurationSeconds: 30,
  transcript: helpers.EMPTY_TRANSCRIPT, musicTrackId: null, musicAudioUrl: null, musicSettings: null, captionStyleId: "off",
  captionSettings: null, pipelineVersion: 2, fps: 24, hookText: null, emphasisPhrases: [], transitionSound: false, grade: null,
  transitionPreset: "off", preferSceneVideo: true, sceneTimingMode: "scene_duration", sceneSound: true, aiFilm: true, ...extra });

test("A1 render: natural length = sum of play windows; the trimmed clip starts at its window; short audio fades", () => {
  const out = props.buildMainVideoInputProps(filmRender({ aiFilmNatural: true }));
  assert.equal(out.durationInFrames, Math.round(13.5 * 24), "3.5s + 6s + 4s, not padded to 30s");
  assert.deepEqual(out.scenes.map((s) => [s.startFrame, s.endFrame]), [[0, 84], [84, 228], [228, 324]]);
  assert.equal(out.scenes[0].videoTrimStartFrames, 43);
  assert.equal("videoTrimStartFrames" in out.scenes[1], false, "sound-only shot plays from its start");
  assert.equal("videoTrimStartFrames" in out.scenes[2], false, "zero head trim");
  assert.ok(out.scenes.every((s) => s.audioFadeFrames === 3 && s.videoPlaybackRate === 1 && s.videoMuted === false && !s.transitionIn));
  assert.equal(out.backgroundMusic, null);
});

test("A1 render guard: without aiFilmNatural the same scenes render exactly as before (target length, no trims or fades)", () => {
  const out = props.buildMainVideoInputProps(filmRender());
  assert.equal(out.durationInFrames, 30 * 24);
  assert.ok(out.scenes.every((s) => !("videoTrimStartFrames" in s) && !("audioFadeFrames" in s)));
  // AI Clip (aiFilm + exactSeconds) keeps its exact trim.
  const clipOnly = props.buildMainVideoInputProps(filmRender({ scenes: [clipV(1, 5)], exactSeconds: 3, fps: 30 }));
  assert.equal(clipOnly.durationInFrames, 90);
  assert.ok(!("audioFadeFrames" in clipOnly.scenes[0]));
});

test("A1 render: natural seconds per shot (window, else planned, else the clip, else 5s)", () => {
  assert.equal(props.aiFilmNaturalSeconds(clipV(1, 7, { playWindow: { startSec: 1, endSec: 4, speechStartSec: 1.2, speechEndSec: 3.4 } })), 3);
  assert.equal(props.aiFilmNaturalSeconds(clipV(1, 6)), 6);
  assert.equal(props.aiFilmNaturalSeconds({ video: { durationSeconds: 6, sourceDurationSeconds: 4.8 } }), 4.8);
  assert.equal(props.aiFilmNaturalSeconds({ video: null }), 5);
});

test("A1 captions: words shift by the trimmed lead-in; words inside the cut lead-in are dropped; untrimmed clips unchanged", () => {
  const transcript = { text: "", languageCode: "en", modelId: "scribe_v2", audioDurationSecs: null,
    words: W([["um", 0.5, 0.9], ["Nobody", 2.1, 2.4]]) };
  const trimmed = finalTranscript.mapFinalClipTranscript([{ scene: { index: 1, startFrame: 0, endFrame: 84, videoTrimStartFrames: 43, videoPlaybackRate: 1 }, transcript }], 24, 324);
  assert.deepEqual(trimmed.words.map((w) => w.text), ["Nobody"]);
  assert.ok(Math.abs(trimmed.words[0].start - (2.1 - 43 / 24)) < 1e-9);
  const plain = finalTranscript.mapFinalClipTranscript([{ scene: { index: 1, startFrame: 0, endFrame: 168, videoPlaybackRate: 1 }, transcript }], 24, 168);
  assert.deepEqual(plain.words.map((w) => [w.text, w.start, w.end]), [["um", 0.5, 0.9], ["Nobody", 2.1, 2.4]]);
});

test("A1/A2 Remotion: clip audio fade ramps in and out, and is flat in the middle", () => {
  assert.equal(scene.clipFadeGain(0, 24, 3), 1 / 3);
  assert.equal(scene.clipFadeGain(2, 24, 3), 1);
  assert.equal(scene.clipFadeGain(12, 24, 3), 1);
  assert.equal(scene.clipFadeGain(23, 24, 3), 1 / 3);
  assert.equal(scene.clipFadeGain(5, 24, 0), 1, "no fade = full level");
});

// =====================================================================
// A2: the score (mood → library track, ducking, on by default)
// =====================================================================
const music = await loadScriptModule("lib/ai-film/music.ts");
const settingsModule = await loadScriptModule("lib/ai-film/settings.ts");

const withEnv = (vars, run) => {
  const saved = Object.fromEntries(Object.keys(vars).map((key) => [key, process.env[key]]));
  try {
    for (const [key, value] of Object.entries(vars)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    return run();
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
};

test("A2 music: moods normalize; a mood picks a free, calm-first track, the same one every time for a film", () => {
  assert.equal(music.normalizeAiFilmMood("suspense"), "Suspense");
  assert.equal(music.normalizeAiFilmMood("jazz"), "Cinematic");
  assert.equal(music.normalizeAiFilmMood(undefined), "Cinematic");
  const suspense = music.pickAiFilmTrack("Suspense", "g1");
  assert.equal(suspense.mood, "Suspense");
  assert.equal(suspense.creditCost, 0);
  assert.notEqual(suspense.intensity, "high");
  const first = music.pickAiFilmTrack("Cinematic", "film-abc");
  assert.equal(music.pickAiFilmTrack("Cinematic", "film-abc").id, first.id, "deterministic");
  assert.equal(first.mood, "Cinematic");
  assert.notEqual(first.intensity, "high");
  assert.equal(music.pickAiFilmTrack("Action", "x").mood, "Action");
  assert.equal(music.pickAiFilmTrack("nonsense", "x").mood, "Cinematic");
});

test("A2 music: on by default; off when switched off, for Expressive voice, or with no public music URL", () => {
  withEnv({ MUSIC_LIBRARY_BASE_URL: "https://music.test", R2_PUBLIC_BASE_URL: undefined }, () => {
    const on = music.aiFilmMusicFor({ mood: "Suspense", seedKey: "g1", musicOn: true, voiceStyle: "natural" });
    const track = music.pickAiFilmTrack("Suspense", "g1");
    assert.equal(on.trackId, track.id);
    assert.ok(on.url.startsWith(`https://music.test/${track.assetKey}`), on.url);
    assert.equal(on.volume, 0.18);
    assert.equal(music.aiFilmMusicFor({ mood: "Suspense", seedKey: "g1", musicOn: false, voiceStyle: "natural" }), null);
    assert.equal(music.aiFilmMusicFor({ mood: "Suspense", seedKey: "g1", musicOn: true, voiceStyle: "expressive" }), null);
  });
  withEnv({ MUSIC_LIBRARY_BASE_URL: undefined, R2_PUBLIC_BASE_URL: undefined }, () => {
    assert.equal(music.aiFilmMusicFor({ mood: "Suspense", seedKey: "g1", musicOn: true, voiceStyle: "natural" }), null);
  });
});

test("A2 settings: only an explicit music:false is stored, so existing settings stay identical", () => {
  assert.equal(settingsModule.normalizeAiFilmSettings({ music: false }).music, false);
  assert.equal("music" in settingsModule.normalizeAiFilmSettings({}), false);
  assert.equal("music" in settingsModule.normalizeAiFilmSettings({ music: true }), false);
  assert.equal("music" in settingsModule.normalizeAiFilmSettings({ music: "no" }), false);
});

test("A2 render extras: v2 plans get natural length + their score; older plans get nothing", () => {
  assert.deepEqual(helpers.aiFilmRenderExtras({}), {});
  assert.deepEqual(helpers.aiFilmRenderExtras({ quality: "v2", music: null }), { aiFilmNatural: true });
  assert.deepEqual(helpers.aiFilmRenderExtras({ quality: "v2", music: { trackId: "susp-whisper", url: "https://m/q.mp3", volume: 0.18 } }),
    { aiFilmNatural: true, musicTrackId: "susp-whisper", musicAudioUrl: "https://m/q.mp3", musicSettings: { volume: 0.18, source: "library" } });
  assert.deepEqual(helpers.aiFilmRenderExtras({ quality: "v2", music: { trackId: "x", url: "http://insecure", volume: 0.2 } }), { aiFilmNatural: true });
});

test("A2 render: the score plays quietly and ducks under each line, from the play windows (captions on or off)", () => {
  const out = props.buildMainVideoInputProps(filmRender({ aiFilmNatural: true, musicTrackId: "susp-whisper",
    musicAudioUrl: "https://m/q.mp3", musicSettings: { volume: 0.18, source: "library" } }));
  assert.equal(out.backgroundMusic.url, "https://m/q.mp3");
  assert.equal(out.backgroundMusic.volume, 0.18);
  assert.equal(out.backgroundMusic.envelope.speechGain, 0.35);
  assert.deepEqual(out.backgroundMusic.envelope.speech, [{ startFrame: 7, endFrame: 68 }, { startFrame: 232, endFrame: 308 }]);
  assert.equal(out.musicFade, null, "the envelope carries its own fades");
});

// =====================================================================
// A3: planner v2 (shots sized to lines, long lines split, mood, rules)
// =====================================================================
const LONG_THEO = "I saw the house on Willow Lane burn down twenty years ago and nobody got out alive that night. So tell me who is really calling me from inside it right now.";

test("A3 line sizing: the shot is sized to the line (English rule unchanged: 1.6 words/s − 1.5s)", () => {
  const words = (n) => Array.from({ length: n }, (_, i) => `w${i}`).join(" ");
  assert.equal(natural.secondsForLine(words(5)), 5);
  assert.equal(natural.secondsForLine(words(8)), 7);
  assert.equal(natural.secondsForLine(words(21)), 15);
  assert.equal(natural.secondsForLine(words(22)), null);
  assert.equal(natural.lineBudget(7), 8);
});

test("A3 German: a 14-word line gets a long enough shot and is kept whole (the old 5s shot cut it)", () => {
  const planner = plannerModule;
  const line = "Du verdienst den schönsten Saal. Und beim Geschenk könnte er sich mehr Mühe geben.";
  const seconds = natural.secondsForLine(line, "de-DE");
  assert.ok(seconds !== null && seconds > 5 && seconds <= 15, String(seconds));
  assert.equal(planner.fitDialogueLine(line, seconds, "de-DE"), line);
  assert.notEqual(planner.fitDialogueLine(line, 5, "de-DE"), line, "what the 5s shots did");
});

test("A3 long lines: split at a sentence (then clause, then middle word); every part fits a shot; nothing lost", () => {
  const parts = natural.splitLongLine(LONG_THEO);
  assert.equal(parts.length, 2);
  assert.equal(parts.join(" "), LONG_THEO);
  assert.ok(parts.every((part) => natural.secondsForLine(part) !== null));
  const noStops = Array.from({ length: 30 }, (_, i) => `word${i}`).join(" ");
  const middle = natural.splitLongLine(noStops);
  assert.equal(middle.join(" "), noStops);
  assert.ok(middle.length >= 2 && middle.every((part) => natural.secondsForLine(part) !== null));
  assert.deepEqual(natural.splitLongLine("Short and sweet."), ["Short and sweet."]);
});

test("A3 durations: natural (below the target is fine); over the ceiling silent beats shrink first; too many shots throw", () => {
  const w = (n) => Array.from({ length: n }, (_, i) => `w${i}`).join(" ");
  assert.deepEqual(natural.naturalShotDurations([{ proposed: 5, line: w(8) }, { proposed: 6, line: null }, { proposed: 5, line: w(5) }], 60), [7, 6, 5]);
  assert.deepEqual(natural.naturalShotDurations([{ proposed: 10, line: null }, { proposed: 5, line: w(8) }], 15), [8, 7]);
  const crowded = natural.naturalShotDurations(Array.from({ length: 5 }, () => ({ proposed: 5, line: w(21) })), 60);
  assert.equal(crowded.reduce((a, b) => a + b, 0), 60);
  assert.ok(crowded.every((d) => d >= 5 && d <= 15));
  assert.throws(() => natural.naturalShotDurations(Array.from({ length: 13 }, () => ({ proposed: 5, line: null })), 60));
});

// Planner with OpenAI mocked through the observability wrapper (no network).
globalThis.__openai = { content: null, calls: [] };
const openAiMock = {
  name: "openai-mock",
  setup(build) {
    build.onResolve({ filter: /^@\/lib\/analytics\/ai-observability$/ }, () => ({ path: "ai-observability", namespace: "mock" }));
    build.onLoad({ filter: /^ai-observability$/, namespace: "mock" }, () => ({
      contents: `export function createObservedOpenAI() { return { chat: { completions: { create: async (request) => {
        globalThis.__openai.calls.push(request);
        return { choices: [{ finish_reason: "stop", message: { content: globalThis.__openai.content } }] };
      } } } }; }`,
      loader: "js",
    }));
  },
};
const plannerModule = await loadScriptModule("lib/ai-film/plan.ts", [openAiMock]);
const SHOT = (extra) => ({ durationSeconds: 5, refIds: [], keyframePrompt: "k", motionPrompt: "m", camera: "c", speaker: "", line: "", delivery: "", sound: "s", ...extra });
const modelPlan = (extra = {}) => JSON.stringify({ title: "Late Call", synopsis: "s", recurringSubject: "", mood: "Suspense",
  voiceCards: [{ speaker: "Dana", voice: "warm" }, { speaker: "Theo", voice: "thin" }],
  shots: [SHOT({ speaker: "Dana", line: "You're live, Theo. What kept you up tonight?", delivery: "warm" }),
    SHOT({ speaker: "Theo", line: LONG_THEO, delivery: "whispered" }),
    SHOT({ durationSeconds: 6 })], ...extra });
const planInput = (extra = {}) => ({ prompt: "A late-night radio call", durationSeconds: 60, aspect: "9:16",
  settings: { sound: "dialogue", references: [] }, styleLabel: null, ...extra });

test("A3 planner v2: shots sized to lines, a long line continues in the next shot, natural total, mood kept", async () => {
  globalThis.__openai = { content: modelPlan(), calls: [] };
  const plan = await plannerModule.planAiFilm(planInput({ qualityV2: true }));
  assert.equal(plan.source, "model");
  assert.deepEqual(plan.shots.map((s) => s.durationSeconds), [7, 14, 10, 6]);
  assert.deepEqual(plan.shots.map((s) => s.index), [1, 2, 3, 4]);
  assert.equal(plan.shots[0].dialogue.line, "You're live, Theo. What kept you up tonight?");
  assert.equal(`${plan.shots[1].dialogue.line} ${plan.shots[2].dialogue.line}`, LONG_THEO, "no words lost");
  assert.equal(plan.shots[2].dialogue.speaker, "Theo");
  assert.match(plan.shots[2].motionPrompt, /keeps talking/);
  assert.equal(plan.shots[3].dialogue, null);
  assert.ok(plan.shots.reduce((sum, s) => sum + s.durationSeconds, 0) <= 60);
  assert.equal(plan.mood, "Suspense");
  const request = globalThis.__openai.calls[0];
  assert.equal(request.response_format.json_schema.name, "ai_film_plan_v2");
  assert.deepEqual(request.response_format.json_schema.schema.properties.mood.enum, [...music.AI_FILM_MUSIC_MOODS]);
  const system = request.messages[0].content;
  for (const rule of [/size the shot to the line, never the line to the shot/, /^Structure: /m, /^Acting: /m, /^Shots: vary/m, /^mood: /m, /must not exceed 60 seconds/]) {
    assert.match(system, rule);
  }
  assert.doesNotMatch(system, /summing to exactly/);
  assert.doesNotMatch(system, /Keep lines short/);
});

test("A3 planner v2: an unknown mood falls back to Cinematic; non-English dialogue keeps the language block", async () => {
  globalThis.__openai = { content: modelPlan({ mood: "Polka" }), calls: [] };
  assert.equal((await plannerModule.planAiFilm(planInput({ qualityV2: true }))).mood, "Cinematic");
  globalThis.__openai = { content: modelPlan(), calls: [] };
  await plannerModule.planAiFilm(planInput({ qualityV2: true, settings: { sound: "dialogue", references: [], language: "de-DE" } }));
  const system = globalThis.__openai.calls[0].messages[0].content;
  assert.match(system, /DIALOGUE LANGUAGE: German/);
  assert.match(system, /Every line is spoken in German/);
  assert.match(system, /translated into German with the same meaning/);
});

test("A3 guard: without qualityV2 the planner request and plan are the original ones", async () => {
  globalThis.__openai = { content: modelPlan(), calls: [] };
  const plan = await plannerModule.planAiFilm(planInput());
  const request = globalThis.__openai.calls[0];
  assert.equal(request.response_format.json_schema.name, "ai_film_plan_v1");
  assert.equal("mood" in request.response_format.json_schema.schema.properties, false);
  const system = request.messages[0].content;
  assert.match(system, /summing to exactly 60/);
  assert.match(system, /Keep lines short and natural/);
  assert.doesNotMatch(system, /^Structure: /m);
  assert.equal("mood" in plan, false);
  // v1 rules: 3 shots can't fill 60s (min 4), so the deterministic plan is used, exactly as before.
  assert.equal(plan.source, "fallback");
  assert.equal(plan.shots.reduce((sum, s) => sum + s.durationSeconds, 0), 60);
});

test("A3 ambient films: no dialogue rule changes; silent shots keep their planned lengths", async () => {
  globalThis.__openai = { content: modelPlan({ shots: [SHOT({ durationSeconds: 8 }), SHOT({ durationSeconds: 7 }), SHOT({ durationSeconds: 9 })] }), calls: [] };
  const plan = await plannerModule.planAiFilm(planInput({ qualityV2: true, durationSeconds: 30, settings: { sound: "ambient", references: [] } }));
  assert.deepEqual(plan.shots.map((s) => s.durationSeconds), [8, 7, 9]);
  assert.ok(plan.shots.every((s) => s.dialogue === null));
  assert.match(globalThis.__openai.calls[0].messages[0].content, /No dialogue in this film/);
});

// =====================================================================
// A4: on-screen text (planner parse, render cards, end-card hold)
// =====================================================================
const bibleModelPlan = (extra = {}) => JSON.stringify({ title: "Late Call", synopsis: "s", recurringSubject: "", mood: "Suspense",
  hookText: "One sentence changed everything.", endCardText: "Who is at the door? Comment for part 2.",
  cast: [{ name: "Lena", look: "dark brown bun, gold earrings, cream knit sweater" }, { name: "Lena", look: "duplicate" }, { name: "Emir", look: "short black hair, beard, dark green shirt" }],
  locations: [{ id: "Kitchen Table", description: "warm kitchen, oak table, string lights" }],
  props: [{ id: "photo", description: "printed photo of a small hall with string lights" }],
  voiceCards: [{ speaker: "Lena", voice: "warm" }, { speaker: "Emir", voice: "calm" }],
  shots: [
    SHOT({ speaker: "Lena", line: "That's exactly how I pictured our wedding.", castNames: ["Lena", "emir", "Ghost"], locationId: "kitchen-table", propIds: ["photo", "ring"], onScreenText: "" }),
    SHOT({ speaker: "", line: "", castNames: ["Lena"], locationId: "nowhere", propIds: [], onScreenText: "Mira: You deserve more." }),
    SHOT({ speaker: "Emir", line: LONG_THEO, castNames: ["Emir"], locationId: "kitchen-table", propIds: ["photo"], onScreenText: "A sign" }),
  ], ...extra });

test("A4/A5 planner v2: texts and the continuity bible are parsed, cleaned and tied to known names/ids", async () => {
  globalThis.__openai = { content: bibleModelPlan(), calls: [] };
  const plan = await plannerModule.planAiFilm(planInput({ qualityV2: true }));
  assert.equal(plan.hookText, "One sentence changed everything.");
  assert.equal(plan.endCardText, "Who is at the door? Comment for part 2.");
  assert.deepEqual(plan.cast.map((member) => member.name), ["Lena", "Emir"], "duplicates dropped");
  assert.deepEqual(plan.locations, [{ id: "kitchen-table", description: "warm kitchen, oak table, string lights" }]);
  assert.deepEqual(plan.shots[0].castNames, ["Lena", "Emir"], "unknown cast dropped, names canonical");
  assert.equal(plan.shots[0].locationId, "kitchen-table");
  assert.deepEqual(plan.shots[0].propIds, ["photo"], "unknown prop dropped");
  assert.equal("onScreenText" in plan.shots[0], false);
  assert.equal("locationId" in plan.shots[1], false, "unknown place dropped");
  assert.equal(plan.shots[1].onScreenText, "Mira: You deserve more.");
  // The long line split into two shots: the text card isn't repeated on the continuation.
  assert.equal(plan.shots[2].onScreenText, "A sign");
  assert.equal("onScreenText" in plan.shots[3], false);
  assert.deepEqual(plan.shots[3].castNames, ["Emir"]);
  const request = globalThis.__openai.calls[0];
  const schema = request.response_format.json_schema.schema;
  for (const key of ["hookText", "endCardText", "cast", "locations", "props"]) assert.ok(schema.required.includes(key), key);
  for (const key of ["onScreenText", "castNames", "locationId", "propIds"]) assert.ok(schema.properties.shots.items.required.includes(key), key);
  assert.match(request.messages[0].content, /^On-screen text/m);
  assert.match(request.messages[0].content, /^Ending: the film never ends on black/m);
  assert.match(request.messages[0].content, /^Continuity: /m);
});

test("A4 guard: the v1 planner has none of the new fields or rules", async () => {
  globalThis.__openai = { content: bibleModelPlan(), calls: [] };
  const plan = await plannerModule.planAiFilm(planInput({ durationSeconds: 30 }));
  for (const key of ["hookText", "endCardText", "cast", "locations", "props"]) assert.equal(key in plan, false, key);
  assert.ok(plan.shots.every((shot) => !("castNames" in shot) && !("onScreenText" in shot)));
  const request = globalThis.__openai.calls[0];
  assert.equal("hookText" in request.response_format.json_schema.schema.properties, false);
  assert.doesNotMatch(request.messages[0].content, /On-screen text|^Continuity: /m);
});

test("A4 render extras: hook, message and end-card texts only for v2 plans", () => {
  const shots = [{ index: 1, onScreenText: "Hi" }, { index: 2 }, { index: 3, onScreenText: "  " }];
  assert.deepEqual(helpers.aiFilmRenderExtras({ quality: "v2", music: null, shots, hookText: " Hook ", endCardText: "Part 2?" }),
    { aiFilmNatural: true, hookText: "Hook", aiFilmText: { endCard: "Part 2?", messages: [{ shotIndex: 1, text: "Hi" }] } });
  assert.deepEqual(helpers.aiFilmRenderExtras({ quality: "v2", music: null, shots: [{ index: 1 }], hookText: null, endCardText: null }), { aiFilmNatural: true });
  assert.deepEqual(helpers.aiFilmRenderExtras({ shots, hookText: "Hook", endCardText: "End" }), {}, "older plan: nothing");
});

test("A4 render: the end card freezes the last frame for 2.5s (silent clip, dimmed), message cards sit over their shot", () => {
  const out = props.buildMainVideoInputProps(filmRender({ aiFilmNatural: true, hookText: "One call changed everything",
    aiFilmText: { endCard: "Who was calling?", messages: [{ shotIndex: 2, text: "Unknown: I see you" }, { shotIndex: 9, text: "no shot" }] } }));
  assert.equal(out.durationInFrames, Math.round((13.5 + 2.5) * 24));
  const last = out.scenes.at(-1);
  assert.deepEqual([last.startFrame, last.endFrame], [228, 384]);
  assert.equal(last.videoHoldFrames, 60);
  assert.equal(last.videoPlayFrames, 96, "plays its 4s, then holds");
  assert.equal(last.videoPlaybackRate, 1, "never slowed down to fill the hold");
  assert.deepEqual(out.textCards, [
    { kind: "message", text: "Unknown: I see you", startFrame: 84 + 6, endFrame: 228 },
    { kind: "end", text: "Who was calling?", startFrame: 384 - 60, endFrame: 384 },
  ]);
  assert.equal(out.hook.text, "One call changed everything");
  assert.equal("textCardLocale" in out, false);
  const german = props.buildMainVideoInputProps(filmRender({ aiFilmNatural: true, narrationLocale: "de-DE", aiFilmText: { endCard: "Teil 2?", messages: [] } }));
  assert.equal(german.textCardLocale, "de-DE");
});

test("A4 render guard: texts are ignored without aiFilmNatural, and no card/hold without text", () => {
  const older = props.buildMainVideoInputProps(filmRender({ aiFilmText: { endCard: "End", messages: [{ shotIndex: 1, text: "Hi" }] } }));
  assert.equal(older.durationInFrames, 30 * 24);
  assert.equal("textCards" in older, false);
  const plain = props.buildMainVideoInputProps(filmRender({ aiFilmNatural: true, aiFilmText: { endCard: "   ", messages: [] } }));
  assert.equal(plain.durationInFrames, Math.round(13.5 * 24));
  assert.equal("textCards" in plain, false);
  assert.ok(!("videoHoldFrames" in plain.scenes.at(-1)));
});

test("A4 Remotion: a held tail is silent (the fade ends where playback stops)", () => {
  assert.equal(scene.clipFadeGain(95, 96, 3), 1 / 3);
  assert.equal(scene.clipFadeGain(96, 96, 3), 0);
  assert.equal(scene.clipFadeGain(140, 96, 3), 0);
});

// =====================================================================
// A5: continuity anchors and keyframe references
// =====================================================================
const continuity = await loadScriptModule("lib/ai-film/continuity.ts");
const v2Shot = (index, extra = {}) => ({ index, durationSeconds: 7, refIds: [], keyframePrompt: `frame ${index}`, motionPrompt: "m", camera: "c", dialogue: null, sound: "s", ...extra });
const bible = (extra = {}) => ({ version: 1, title: "T", synopsis: "S", voiceCards: {}, recurringSubject: null, sheet: null, source: "model", quality: "v2",
  cast: [{ name: "Dana", look: "navy blazer, headset" }, { name: "Lily", look: "pink floral pajamas" }, { name: "Cop", look: "uniform" }],
  locations: [{ id: "desk", description: "call centre desk" }, { id: "hall", description: "dark hallway" }],
  props: [{ id: "phone", description: "black smartphone" }, { id: "photo", description: "wedding photo" }],
  shots: [
    v2Shot(1, { castNames: ["Dana"], locationId: "desk", propIds: ["phone"] }),
    v2Shot(2, { castNames: ["Lily"], locationId: "hall", propIds: ["phone"] }),
    v2Shot(3, { castNames: ["Dana"], locationId: "desk" }),
    v2Shot(4, { castNames: ["Lily", "Cop"], locationId: "hall", propIds: ["photo"] }),
  ], ...extra });
const NO_REFS = { ...SETTINGS_V2(), references: [] };
function SETTINGS_V2() { return { version: 1, quality: "high", sound: "dialogue", voiceStyle: "natural", references: [], seriesFromId: null, language: "en-US" }; }

test("A5 candidates: only what recurs (2+ shots), taken in turn (cast, place, object), capped at 4", () => {
  const picked = continuity.aiFilmAnchorCandidates(bible(), NO_REFS, "9:16");
  assert.deepEqual(picked.map((item) => `${item.kind}:${item.id}`), ["cast:Dana", "location:desk", "prop:phone", "cast:Lily"]);
  assert.ok(!picked.some((item) => item.id === "Cop" || item.id === "photo"), "single-shot items are not drawn");
  assert.deepEqual(picked.map((item) => item.aspect), ["16:9", "9:16", "1:1", "16:9"]);
  assert.ok(picked.every((item) => /No text|No people|Nobody/.test(item.prompt)));
  assert.equal(new Set(picked.map((item) => item.jobLabel)).size, 4, "unique job keys");
});

test("A5 candidates: no cast sheets with the user's references or in a next episode; nothing for older plans", () => {
  const withRefs = continuity.aiFilmAnchorCandidates(bible(), { ...NO_REFS, references: [REF_V2(1)] }, "9:16");
  assert.ok(withRefs.every((item) => item.kind !== "cast"));
  const episode = continuity.aiFilmAnchorCandidates(bible(), { ...NO_REFS, seriesFromId: "00000000-0000-4000-8000-000000000000" }, "9:16");
  assert.ok(episode.every((item) => item.kind !== "cast"));
  assert.deepEqual(continuity.aiFilmAnchorCandidates({ ...bible(), quality: undefined }, NO_REFS, "9:16"), []);
});
function REF_V2(n) { return { id: `ref-${n}`, role: "character", name: "Dana", objectKey: `references/u/${n}.png`, url: `https://cdn.test/${n}.png` }; }

test("A5 keyframes: the shot's references, then cast sheet, place plate and object image, described in order (max 4)", () => {
  const anchors = [
    { kind: "cast", id: "Dana", imageUrl: "https://a/dana.png" }, { kind: "location", id: "desk", imageUrl: "https://a/desk.png" },
    { kind: "prop", id: "phone", imageUrl: "https://a/phone.png" }, { kind: "cast", id: "Lily", imageUrl: "https://a/lily.png" },
  ].map((anchor) => ({ ...anchor, objectKey: "k", predictionId: "p", modelId: "m", contentType: "image/png" }));
  const plan = bible({ anchors });
  assert.deepEqual(helpers.aiFilmKeyframeReferences(plan.shots[0], plan, NO_REFS), ["https://a/dana.png", "https://a/desk.png", "https://a/phone.png"]);
  const prompt = helpers.aiFilmKeyframePrompt(plan.shots[0], plan, NO_REFS);
  assert.match(prompt, /image 1 is Dana's character sheet; image 2 is the desk location .*; image 3 is the phone/);
  assert.match(prompt, /Exact looks, the same in every shot: Dana: navy blazer, headset\./);
  assert.match(prompt, /Place, unchanged between shots: call centre desk\./);
  assert.match(prompt, /Objects, unchanged between shots: black smartphone\./);
  // User reference first; capped at 4.
  const withRef = { ...NO_REFS, references: [REF_V2(1)] };
  const crowded = { ...plan.shots[1], refIds: ["ref-1"], castNames: ["Lily", "Dana"], propIds: ["phone"] };
  const refs = helpers.aiFilmKeyframeReferences(crowded, plan, withRef);
  assert.equal(refs.length, 4);
  assert.equal(refs[0], "https://cdn.test/1.png");
});

test("A5 guard: older plans and v2 shots with nothing recurring keep the original keyframe inputs exactly", () => {
  const anchorsless = bible();
  const shot = { ...anchorsless.shots[0] };
  assert.equal(continuity.aiFilmV2KeyframeImages(shot, anchorsless, NO_REFS), null);
  const older = { ...bible(), quality: undefined, anchors: [{ kind: "cast", id: "Dana", imageUrl: "https://a/dana.png" }] };
  assert.equal(continuity.aiFilmV2KeyframeImages(shot, older, NO_REFS), null);
  assert.equal(continuity.aiFilmV2ContinuityText(shot, older), "");
  assert.equal(helpers.aiFilmKeyframePrompt(shot, older, NO_REFS), "frame 1", "identical to the original prompt");
  assert.deepEqual(helpers.aiFilmKeyframeReferences(shot, older, NO_REFS), []);
});

// =====================================================================
// A6: short-script hint
// =====================================================================
const estimate = await loadScriptModule("lib/ai-film/script-estimate.ts");

test("A6 estimate: quoted lines in any common quote style; spaced languages only; hint below 60% of the pick", () => {
  const english = `Dana: "You're live, Theo. What kept you up tonight?" Theo: “Someone keeps calling me.”`;
  assert.deepEqual(estimate.quotedLines(english), ["You're live, Theo. What kept you up tonight?", "Someone keeps calling me."]);
  assert.equal(estimate.estimateDialogueSeconds(english, "en-US"), Math.round(8 / 1.6 + 1 + 4 / 1.6 + 1));
  assert.equal(estimate.quotedLines("Lena: „Genau so hab ich mir unsere Hochzeit vorgestellt.“").length, 1);
  assert.equal(estimate.estimateDialogueSeconds("No quotes here at all", "en-US"), null);
  assert.equal(estimate.estimateDialogueSeconds("「こんにちは」", "ja-JP"), null, "unspaced language: no estimate");
  assert.equal(estimate.shortScriptHint(12, 60), true);
  assert.equal(estimate.shortScriptHint(40, 60), false);
  assert.equal(estimate.shortScriptHint(null, 60), false);
});

// =====================================================================
// A7: quality metrics
// =====================================================================
test("A7 metrics: film length, speech coverage, longest quiet stretch and what the film used", () => {
  const plan = { ...bible({ music: { trackId: "t", url: "https://m", volume: 0.18 }, mood: "Suspense", hookText: "Hook", endCardText: null,
    anchors: [{ kind: "cast", id: "Dana" }] }), shots: [v2Shot(1, { dialogue: { speaker: "Dana", line: "x", delivery: "d" } }), v2Shot(2), v2Shot(3, { dialogue: { speaker: "Dana", line: "y", delivery: "d" }, onScreenText: "Hi" })] };
  const metrics = helpers.aiFilmQualityMetrics({ generationId: "g", plan, settings: { ...NO_REFS }, scenes: filmScenes(), filmSeconds: 13.5, targetSeconds: 60 });
  // Timeline: shot 1 plays 1.8→5.3 (speech 0.3→2.8), shot 2 plays 6s (3.5→9.5), shot 3 from 9.5 (speech 9.7→12.8).
  assert.equal(metrics.film_seconds, 13.5);
  assert.equal(metrics.trimmed_shots, 2);
  assert.equal(metrics.lead_in_cut_seconds, 1.8);
  assert.equal(metrics.speech_seconds, 5.6);
  assert.equal(metrics.speech_coverage_pct, 41);
  assert.equal(metrics.longest_quiet_seconds, 6.9);
  assert.equal(metrics.dialogue_shots, 2);
  assert.equal(metrics.music, true);
  assert.equal(metrics.mood, "Suspense");
  assert.equal(metrics.hook_text, true);
  assert.equal(metrics.end_card, false);
  assert.equal(metrics.message_cards, 1);
  assert.equal(metrics.anchors, 1);
  assert.equal(metrics.target_seconds, 60);
  assert.ok(Object.values(metrics).every((value) => value === null || ["string", "number", "boolean"].includes(typeof value)));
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
  console.error(`${failed} AI Film quality test(s) failed.`);
  process.exit(1);
}
console.log(`${cases.length} AI Film quality tests passed.`);
