import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// Phase 4: AI Film pipeline. Planner rules (timing, counts, dialogue budget),
// shot prompts and model routing, the audio check + re-roll, and the render
// input (exact length, clip audio, hard cuts). Providers are mocked; no network.
const cases = [];
const test = (name, run) => cases.push({ name, run });

const timing = await loadScriptModule("lib/ai-film/timing.ts");
const verify = await loadScriptModule("lib/ai-film/verify.ts");
const helpers = await loadScriptModule("lib/ai-film/plan-helpers.ts");

// The planner with OpenAI mocked through the observability wrapper.
globalThis.__openai = { content: null, throws: null, calls: [] };
const openAiMock = {
  name: "openai-mock",
  setup(build) {
    build.onResolve({ filter: /^@\/lib\/analytics\/ai-observability$/ }, () => ({ path: "ai-observability", namespace: "mock" }));
    build.onLoad({ filter: /^ai-observability$/, namespace: "mock" }, () => ({
      contents: `export function createObservedOpenAI() { return { chat: { completions: { create: async (request) => {
        globalThis.__openai.calls.push(request);
        if (globalThis.__openai.throws) throw new Error(globalThis.__openai.throws);
        return { choices: [{ finish_reason: "stop", message: { content: globalThis.__openai.content } }] };
      } } } }; }`,
      loader: "js",
    }));
  },
};
const planner = await loadScriptModule("lib/ai-film/plan.ts", [openAiMock]);

const REF = (n, role = "character", name = "") => ({ id: `ref-${n}`, role, name, objectKey: `references/u/${n}.png`, url: `https://cdn.test/${n}.png` });
const SETTINGS = { version: 1, quality: "high", sound: "dialogue", voiceStyle: "natural", references: [], seriesFromId: null };
const input = (extra = {}) => ({ prompt: "10 skeleton walking towards camera and screaming in a foggy graveyard", durationSeconds: 30,
  aspect: "9:16", settings: { sound: "dialogue", references: [] }, styleLabel: "3D Animated", ...extra });

// ---------- timing ----------
test("shot lengths: whole seconds, 5-15 each, always summing to the target", () => {
  for (const total of [30, 60, 90]) {
    const even = timing.evenShotDurations(total);
    assert.equal(even.reduce((a, b) => a + b, 0), total);
    assert.ok(even.every((d) => Number.isInteger(d) && d >= 5 && d <= 15), JSON.stringify(even));
    const { min, max } = timing.shotCountRange(total);
    for (let count = min; count <= max; count += 1) {
      const fitted = timing.fitShotDurations(Array.from({ length: count }, (_, i) => (i % 3) + 1), total);
      assert.equal(fitted.reduce((a, b) => a + b, 0), total, `${total}s/${count}`);
      assert.ok(fitted.every((d) => d >= 5 && d <= 15));
    }
  }
  assert.deepEqual(timing.fitShotDurations([20, 2, 8], 30), [15, 5, 10]);
  assert.throws(() => timing.fitShotDurations([1], 30));
  assert.throws(() => timing.fitShotDurations(new Array(7).fill(1), 30));
  assert.equal(timing.defaultShotCount(30), 4);
  assert.equal(timing.defaultShotCount(60), 9);
  assert.equal(timing.defaultShotCount(90), 13);
});

test("dialogue budget follows the Phase 0 timing (1.6 words/s after 1.5s)", () => {
  assert.equal(timing.dialogueWordBudget(5), 5);
  assert.equal(timing.dialogueWordBudget(7), 8);
  assert.equal(timing.dialogueWordBudget(10), 13);
  assert.equal(timing.dialogueWordBudget(15), 21);
});

// ---------- counts ----------
test("counts in the brief are found and kept verbatim (digits or words)", () => {
  assert.deepEqual(planner.countPhrases("10 skeleton walking towards camera and screaming"), ["10 skeleton"]);
  const found = planner.countPhrases("Ten angry cats chase a dozen mice for 10 seconds");
  assert.ok(found.some((p) => /ten angry cats/i.test(p)));
  assert.ok(found.some((p) => /dozen mice/i.test(p)));
  assert.ok(!found.some((p) => /seconds/i.test(p)), "timing isn't a subject");
  const phrases = ["10 skeleton"];
  assert.equal(planner.enforceCounts("Ten skeletons march out of the fog.", phrases), "Ten skeletons march out of the fog.");
  assert.equal(planner.enforceCounts("10 skeletons scream at the camera.", phrases), "10 skeletons scream at the camera.");
  assert.match(planner.enforceCounts("The skeletons scream at the camera.", phrases), /Exactly as briefed: 10 skeleton\./);
  assert.equal(planner.enforceCounts("A misty graveyard at night.", phrases), "A misty graveyard at night.", "no noun, nothing added");
});

test("lines are trimmed to the word budget, preferring a sentence end", () => {
  assert.equal(planner.fitLine("Short line.", 8), "Short line.");
  assert.equal(planner.fitLine("Nobody believed me. But I kept every single map, every one.", 8), "Nobody believed me.");
  assert.equal(planner.fitLine("one two three four five six seven eight nine ten", 4), "one two three four…");
  assert.equal(planner.fitLine("anything", 0), "");
});

// ---------- fallback + reconcile ----------
test("fallback plan: exact length, counts kept, references on every shot, no dialogue", () => {
  const plan = planner.fallbackAiFilmPlan(input({ settings: { sound: "dialogue", references: [REF(1, "character", "Bones")] } }));
  assert.equal(plan.source, "fallback");
  assert.equal(plan.shots.reduce((a, s) => a + s.durationSeconds, 0), 30);
  assert.ok(plan.shots.every((s) => /10 skeleton/i.test(s.keyframePrompt) && /10 skeleton/i.test(s.motionPrompt)));
  assert.ok(plan.shots.every((s) => s.refIds.join() === "ref-1" && s.dialogue === null));
  assert.deepEqual(plan.shots.map((s) => s.index), plan.shots.map((_, i) => i + 1));
  assert.match(planner.fallbackAiFilmPlan(input({ previous: { title: "Bones", synopsis: "x" } })).title, /Bones \(next episode\)/);
});

const modelPlan = (overrides = {}) => ({
  title: "Graveyard Shift", synopsis: "Ten skeletons wake. They scream.", recurringSubject: "a lanky skeleton with a red bandana",
  voiceCards: [{ speaker: "Bones", voice: "deep raspy male voice" }, { speaker: "Ghost", voice: "unused" }],
  shots: [
    { durationSeconds: 9, refIds: ["ref-1", "ref-9"], keyframePrompt: "The skeletons rise from their graves.", motionPrompt: "They climb out and stagger forward.",
      camera: "low-angle push-in", speaker: "", line: "", delivery: "", sound: "Wind, creaking bones." },
    { durationSeconds: 3, refIds: [], keyframePrompt: "Ten skeletons line up facing the camera.", motionPrompt: "Ten skeletons walk toward the camera.",
      camera: "slow dolly-out", speaker: "Bones", line: "We are free at last, brothers, and tonight the whole town will hear us scream!", delivery: "triumphant, shouting", sound: "Footsteps." },
    { durationSeconds: 8, refIds: [], keyframePrompt: "Close on the ten skeletons.", motionPrompt: "All ten skeletons scream at once.",
      camera: "fast push-in", speaker: "Narrator", line: "Run.", delivery: "whispered", sound: "Ten skeletons screaming in unison." },
    { durationSeconds: 10, refIds: [], keyframePrompt: "The skeletons fade into fog.", motionPrompt: "They dissolve.",
      camera: "crane up", speaker: "", line: "", delivery: "", sound: "Fog hiss." },
  ],
  ...overrides,
});

test("reconcile: fits lengths, enforces counts, trims lines, filters refs, keeps voice cards for speakers only", () => {
  const plan = planner.reconcileAiFilmPlan(modelPlan(), input({ settings: { sound: "dialogue", references: [REF(1)] } }));
  assert.equal(plan.source, "model");
  assert.equal(plan.shots.reduce((a, s) => a + s.durationSeconds, 0), 30);
  assert.ok(plan.shots.every((s) => s.durationSeconds >= 5 && s.durationSeconds <= 15));
  assert.deepEqual(plan.shots[0].refIds, ["ref-1"], "unknown ref-9 dropped");
  assert.match(plan.shots[0].keyframePrompt, /Exactly as briefed: 10 skeleton/, "dropped count restored");
  assert.doesNotMatch(plan.shots[1].keyframePrompt, /Exactly as briefed/, "'Ten skeletons' already keeps the count");
  const line = plan.shots[1].dialogue;
  assert.ok(line && line.speaker === "Bones");
  assert.ok(line.line.split(" ").length <= timing.dialogueWordBudget(plan.shots[1].durationSeconds), line.line);
  assert.deepEqual(Object.keys(plan.voiceCards).sort(), ["Bones", "Narrator"]);
  assert.equal(plan.voiceCards.Bones, "deep raspy male voice");
  assert.match(plan.voiceCards.Narrator, /natural adult voice/, "a speaker without a card gets the default");
  assert.equal(plan.recurringSubject, null, "references carry identity; no sheet");
});

test("reconcile: no dialogue in a sound-only film; sheet subject kept without references; bad shot counts fall back", () => {
  const ambient = planner.reconcileAiFilmPlan(modelPlan(), input({ settings: { sound: "ambient", references: [] } }));
  assert.ok(ambient.shots.every((s) => s.dialogue === null));
  assert.deepEqual(ambient.voiceCards, {});
  assert.equal(ambient.recurringSubject, "a lanky skeleton with a red bandana");
  assert.equal(planner.reconcileAiFilmPlan(modelPlan({ shots: [modelPlan().shots[0]] }), input()).source, "fallback");
  assert.equal(planner.reconcileAiFilmPlan(null, input()).source, "fallback");
});

test("planAiFilm: uses the model's plan, sends the counts to keep, and falls back on any failure", async () => {
  globalThis.__openai = { content: JSON.stringify(modelPlan()), throws: null, calls: [] };
  const plan = await planner.planAiFilm(input());
  assert.equal(plan.source, "model");
  const request = globalThis.__openai.calls[0];
  assert.equal(request.response_format.json_schema.strict, true);
  assert.deepEqual(JSON.parse(request.messages[1].content).mustKeepExactly, ["10 skeleton"]);
  assert.match(request.messages[0].content, /Never reduce the number of characters/);
  globalThis.__openai = { content: null, throws: "timeout", calls: [] };
  assert.equal((await planner.planAiFilm(input())).source, "fallback");
  globalThis.__openai = { content: "{not json", throws: null, calls: [] };
  assert.equal((await planner.planAiFilm(input())).source, "fallback");
});

// ---------- audio checks ----------
test("line match, group vocals and speech detection", () => {
  assert.equal(verify.lineMatchPercent("Nobody believed me. But I kept every single map.", "Nobody believed me, but I kept every single map"), 100);
  assert.equal(verify.lineMatchPercent("Stay close to me.", "stay close"), 50);
  assert.equal(verify.lineMatchPercent("", "anything"), 100);
  assert.equal(verify.plansGroupVocals("Ten skeletons screaming in unison."), true);
  assert.equal(verify.plansGroupVocals("Wind and creaking bones."), false);
  assert.equal(verify.containsSpeech({ words: [{ type: "word" }, { type: "spacing" }] }), false);
  assert.equal(verify.containsSpeech({ words: [{ type: "word" }, { type: "word" }] }), true);
});

// ---------- shots ----------
globalThis.__shot = {};
const shotMocks = {
  name: "shot-mocks",
  setup(build) {
    const mocks = {
      "@/lib/supabase/admin": `export function createAdminClient() { const q = { select() { return q; }, eq() { return q; },
        single: async () => ({ data: globalThis.__shot.row, error: null }) }; return { from() { return q; } }; }`,
      "@/lib/replicate/run-video-model": `export async function runReplicateVideoModel(p) { globalThis.__shot.runs.push(p);
        return { videoUrl: "https://replicate.test/" + p.job.jobKey, predictionId: "pred-" + globalThis.__shot.runs.length, modelId: p.modelId, input: p.input }; }`,
      "@/lib/scene-videos/persist-scene-video": `export async function storeProClip(p) { return { videoUrl: "https://r2.test/" + p.fileStem + ".mp4",
        objectKey: p.fileStem, seconds: 7.29, upscaled: p.resolution === "1080p" }; }`,
      "@/lib/elevenlabs/speech-to-text": `export async function transcribeAudioFromUrl(p) { const next = globalThis.__shot.heard.shift();
        if (next instanceof Error) throw next; globalThis.__shot.heardUrls.push(p.audioUrl); return next; }`,
    };
    build.onResolve({ filter: /^@\/lib\/(supabase\/admin|replicate\/run-video-model|scene-videos\/persist-scene-video|elevenlabs\/speech-to-text)$/ },
      (args) => ({ path: args.path, namespace: "mock" }));
    build.onLoad({ filter: /.*/, namespace: "mock" }, (args) => ({ contents: mocks[args.path], loader: "js" }));
  },
};
const shots = await loadScriptModule("lib/ai-film/shot.ts", [shotMocks]);
const said = (text) => ({ text, words: text.split(/\s+/).filter(Boolean).map((t) => ({ text: t, type: "word", start: 0, end: 0 })) });

const dialogueShot = { index: 2, durationSeconds: 7, refIds: ["ref-1"], keyframePrompt: "k", motionPrompt: "Bones steps forward.",
  camera: "slow dolly-in", dialogue: { speaker: "ref-1", line: "Nobody believed me. But I kept every map.", delivery: "quiet, proud" }, sound: "Candles crackle." };
const quietShot = { index: 3, durationSeconds: 6, refIds: [], keyframePrompt: "k", motionPrompt: "The door creaks open.",
  camera: "crane up", dialogue: null, sound: "A deep wooden groan." };
const crowdShot = { ...quietShot, index: 4, sound: "Ten skeletons screaming." };
const filmSettings = { ...SETTINGS, references: [REF(1, "character", "Bones")] };

test("shot prompt: speaker name + fixed voice card + exact quoted line; sound-only and crowd variants; never music", () => {
  const plan = { voiceCards: { "ref-1": "deep raspy male voice" } };
  const dialogue = shots.buildAiFilmShotPrompt({ shot: dialogueShot, plan, settings: filmSettings, styleLabel: "3D Animated", hasReferences: true });
  assert.match(dialogue, /Bones \(voice: deep raspy male voice\) says, quiet, proud: "Nobody believed me\. But I kept every map\."/);
  assert.match(dialogue, /only Bones speaks/);
  assert.match(dialogue, /identical/);
  assert.match(dialogue, /No background music\./);
  assert.match(dialogue, /3D Animated style throughout\./);
  assert.match(shots.buildAiFilmShotPrompt({ shot: quietShot, plan, settings: filmSettings, styleLabel: null, hasReferences: false }), /Nobody speaks/);
  assert.match(shots.buildAiFilmShotPrompt({ shot: crowdShot, plan, settings: filmSettings, styleLabel: null, hasReferences: false }), /only the vocal sounds/);
});

test("shot routing: references → Pro Reference, none → Pro; Expressive turns the upsampler off on dialogue only", () => {
  const withRefs = shots.buildAiFilmShotRequest({ prompt: "p", keyframeUrl: "https://k", referenceUrls: ["https://r"], durationSeconds: 7, aspect: "9:16", seed: 1 });
  assert.equal(withRefs.modelId, "prunaai/p-video-2-pro-reference");
  assert.deepEqual(withRefs.input.image, ["https://r"]);
  assert.equal(withRefs.input.first_frame_image, "https://k");
  const plain = shots.buildAiFilmShotRequest({ prompt: "p", keyframeUrl: "https://k", referenceUrls: [], durationSeconds: 7, aspect: "9:16", seed: 1, promptUpsampler: "off" });
  assert.equal(plain.modelId, "prunaai/p-video-2-pro");
  assert.equal(plain.input.image, "https://k");
  assert.equal(plain.input.prompt_upsampler, "off");
  assert.equal(plain.input.resolution, "768p");
  assert.equal(plain.input.mode, "cost");
  const expressive = { ...SETTINGS, voiceStyle: "expressive" };
  assert.equal(shots.aiFilmShotUpsampler(dialogueShot, expressive), "off");
  assert.equal(shots.aiFilmShotUpsampler(quietShot, expressive), undefined);
  assert.equal(shots.aiFilmShotUpsampler(dialogueShot, SETTINGS), undefined);
});

test("audio verdicts: dialogue threshold, stray voices, crowd vocals allowed, better attempt", () => {
  assert.equal(shots.judgeShotAudio(dialogueShot, said("Nobody believed me but I kept every map")).ok, true);
  assert.equal(shots.judgeShotAudio(dialogueShot, said("something else entirely")).ok, false);
  assert.deepEqual(shots.judgeShotAudio(quietShot, said("hello there")), { lineMatch: null, strayVoice: true, ok: false });
  assert.equal(shots.judgeShotAudio(crowdShot, said("aaah aaah")).ok, true);
  assert.equal(shots.betterAttempt({ lineMatch: 40, ok: false, strayVoice: false }, { lineMatch: 90, ok: true, strayVoice: false }), 1);
  assert.equal(shots.betterAttempt({ lineMatch: 50, ok: false, strayVoice: false }, { lineMatch: 30, ok: false, strayVoice: false }), 0);
  assert.equal(shots.betterAttempt({ lineMatch: null, ok: false, strayVoice: true }, { lineMatch: null, ok: true, strayVoice: false }), 1);
});

const resetShot = (heard, extra = {}) => {
  globalThis.__shot = {
    runs: [], heard, heardUrls: [],
    row: { ai_film_plan: { voiceCards: { "ref-1": "deep raspy" }, shots: [dialogueShot, quietShot, crowdShot] },
      ai_film_settings: filmSettings, video_style: "3d-animated", aspect: "9:16", ...extra },
  };
};
const run = (shotIndex) => shots.generateAndPersistAiFilmShot({ userId: "u", generationId: "g", shotIndex, keyframeUrl: "https://k/1.png" });

test("generate: a heard line passes first time, unmuted at full level, planned length, references counted", async () => {
  resetShot([said("Nobody believed me. But I kept every map.")]);
  const result = await run(2);
  assert.equal(globalThis.__shot.runs.length, 1);
  assert.equal(globalThis.__shot.runs[0].modelId, "prunaai/p-video-2-pro-reference");
  assert.equal(globalThis.__shot.runs[0].job.jobKey, "ai-film:shot-02:r0:d7");
  assert.equal(result.muted, false);
  assert.equal(result.ambientAudio, undefined);
  assert.equal(result.durationSeconds, 7);
  assert.equal(result.sourceDurationSeconds, 7.29);
  assert.equal(result.resolution, "768p");
  assert.equal(result.referenceImages, 2, "reference image + first frame");
});

test("generate: a missed line re-rolls once with a new job key and keeps the better take", async () => {
  resetShot([said("totally different words"), said("Nobody believed me but I kept every map")]);
  const result = await run(2);
  assert.deepEqual(globalThis.__shot.runs.map((r) => r.job.jobKey), ["ai-film:shot-02:r0:d7", "ai-film:shot-02:r1:d7"]);
  assert.notEqual(globalThis.__shot.runs[0].input.seed, globalThis.__shot.runs[1].input.seed);
  assert.match(result.videoUrl, /film-shot-02-r1/);
  resetShot([said("Nobody believed"), said("wrong")]);
  assert.match((await run(2)).videoUrl, /film-shot-02\.mp4/, "first take kept when it was closer");
});

test("generate: stray voice in a sound-only shot re-rolls, then plays at ambient level; crowd shots and silence pass", async () => {
  resetShot([said("hey you over there"), said("still talking here")]);
  const quiet = await run(3);
  assert.equal(globalThis.__shot.runs.length, 2);
  assert.equal(globalThis.__shot.runs[0].modelId, "prunaai/p-video-2-pro", "no refs in this shot");
  assert.equal(quiet.muted, true);
  assert.equal(quiet.ambientAudio, true);
  resetShot([said("aaah aaah aaah")]);
  assert.equal((await run(4)).muted, false);
  assert.equal(globalThis.__shot.runs.length, 1);
  resetShot([new Error("No speech detected in audio")]);
  assert.equal((await run(3)).muted, false, "Scribe's no-speech error = a clean sound-only shot");
});

test("generate: Ultra upscales; Expressive sends upsampler off on the dialogue shot; missing shot/keyframe fail clearly", async () => {
  resetShot([said("Nobody believed me. But I kept every map.")], { ai_film_settings: { ...filmSettings, quality: "ultra_high", voiceStyle: "expressive" } });
  const result = await run(2);
  assert.equal(result.resolution, "1080p");
  assert.equal(result.upscaled, true);
  assert.equal(globalThis.__shot.runs[0].input.prompt_upsampler, "off");
  resetShot([]);
  await assert.rejects(run(9), /missing from the plan/);
  await assert.rejects(shots.generateAndPersistAiFilmShot({ userId: "u", generationId: "g", shotIndex: 2, keyframeUrl: "" }), /keyframe/);
});

// ---------- quality v3 (C4/C5): Pruna-style prompt, turbo, speed/quality mode ----------
test("generate v3: speed mode + directed prompt (upsampler off) on High; Ultra uses quality on Pro and speed on Reference; older plans unchanged", async () => {
  const v3Row = (extra = {}) => ({ ai_film_plan: { quality: "v3", language: "en-US", score: "Low synth drone", voiceCards: { "ref-1": "deep raspy" },
    shots: [dialogueShot, quietShot, crowdShot] }, ...extra });
  resetShot([new Error("No speech detected in audio")], v3Row());
  const high = await run(3);
  const input = globalThis.__shot.runs[0].input;
  assert.equal(globalThis.__shot.runs[0].modelId, "prunaai/p-video-2-pro");
  assert.equal(input.mode, "speed");
  assert.equal(input.prompt_upsampler, "off", "directed prompt: Pruna upsampler off");
  assert.match(input.prompt, /^Use the provided image as the exact first frame\./);
  assert.match(input.prompt, /Music: Low synth drone\./);
  assert.doesNotMatch(input.prompt, /No background music/);
  assert.equal(high.providerMode, "speed", "tracked at the speed price");
  assert.equal("playWindow" in high, false, "v3 never trims");

  resetShot([said("Nobody believed me. But I kept every map.")], v3Row());
  await run(2);
  const spoken = globalThis.__shot.runs[0].input;
  assert.equal(globalThis.__shot.runs[0].modelId, "prunaai/p-video-2-pro-reference");
  assert.equal(spoken.mode, "speed");
  assert.match(spoken.prompt, /Bones is the character from the first image/);
  assert.match(spoken.prompt, /<d>\[English\] Nobody believed me\. But I kept every map\.<\/d>/);

  resetShot([said("hey")], v3Row({ ai_film_settings: { ...filmSettings, quality: "ultra_high", voiceStyle: "expressive" } }));
  await run(3);
  assert.equal(globalThis.__shot.runs[0].input.mode, "quality", "Ultra on Pro");
  assert.equal(globalThis.__shot.runs[0].input.prompt_upsampler, "off", "v3: always directed, upsampler off (Expressive changes delivery words only)");
  resetShot([said("Nobody believed me. But I kept every map.")], v3Row({ ai_film_settings: { ...filmSettings, quality: "ultra_high" } }));
  await run(2);
  assert.equal(globalThis.__shot.runs[0].input.mode, "speed", "Ultra on Reference: no quality mode");

  resetShot([said("Nobody believed me. But I kept every map.")]);
  await run(2);
  const older = globalThis.__shot.runs[0].input;
  assert.equal(older.mode, "cost", "older plans: unchanged");
  assert.match(older.prompt, /No background music\./);
});

// ---------- quality v2 (A1): play windows only for v2 dialogue shots ----------
const timed = (pairs) => ({ text: pairs.map(([word]) => word).join(" "),
  words: pairs.map(([word, start, end]) => ({ text: word, type: "word", start, end })) });
const BONES_LINE = [["Nobody", 2.1, 2.4], ["believed", 2.4, 2.8], ["me.", 2.8, 3.0], ["But", 3.3, 3.5], ["I", 3.5, 3.6],
  ["kept", 3.6, 3.9], ["every", 3.9, 4.2], ["map.", 4.2, 4.6]];
const v2Row = { ai_film_plan: { quality: "v2", voiceCards: { "ref-1": "deep raspy" }, shots: [dialogueShot, quietShot, crowdShot] } };

test("generate v2: a dialogue shot plays from just before its first word; the prompt asks for a quick start", async () => {
  resetShot([timed(BONES_LINE)], v2Row);
  const result = await run(2);
  assert.equal(globalThis.__shot.runs.length, 1);
  assert.deepEqual(result.playWindow, { startSec: 1.8, endSec: 5.3, speechStartSec: 2.1, speechEndSec: 4.6 });
  assert.match(globalThis.__shot.runs[0].input.prompt, /Bones starts speaking within the first second of the shot\./);
  assert.equal(result.durationSeconds, 7, "billing/planned seconds unchanged");
});

test("generate v2: older plans, sound-only shots and shots with no usable words get no play window", async () => {
  resetShot([timed(BONES_LINE)]);
  const older = await run(2);
  assert.equal("playWindow" in older, false, "v1 plan: untouched");
  assert.doesNotMatch(globalThis.__shot.runs[0].input.prompt, /first second/);
  resetShot([new Error("No speech detected in audio")], v2Row);
  assert.equal("playWindow" in (await run(3)), false, "sound-only shot");
  resetShot([said("aaah aaah aaah")], v2Row);
  assert.equal("playWindow" in (await run(4)), false, "crowd shot");
  resetShot([said("Nobody believed me. But I kept every map.")], v2Row);
  assert.equal("playWindow" in (await run(2)), false, "zero-length word timings: play untrimmed");
});

// ---------- orchestration helpers ----------
test("helpers: script pack, keyframe references (refs, else the sheet) and keyframe prompt", () => {
  const plan = { title: "T", synopsis: "S", voiceCards: {}, recurringSubject: "a red robot", source: "model",
    sheet: { imageUrl: "https://sheet.png", objectKey: "s", predictionId: "p", modelId: "m", contentType: "image/png" },
    shots: [dialogueShot, quietShot] };
  const pack = helpers.aiFilmScriptPack(plan);
  assert.deepEqual(pack.scenes.map((s) => [s.index, s.voiceover]), [[2, dialogueShot.dialogue.line], [3, ""]]);
  assert.equal(pack.fullVoiceoverScript, dialogueShot.dialogue.line);
  assert.deepEqual(helpers.aiFilmKeyframeReferences(dialogueShot, plan, filmSettings), ["https://cdn.test/1.png"]);
  assert.deepEqual(helpers.aiFilmKeyframeReferences(quietShot, plan, filmSettings), ["https://sheet.png"]);
  assert.match(helpers.aiFilmKeyframePrompt(dialogueShot, plan, filmSettings), /image 1 is Bones \(character\)/);
  assert.match(helpers.aiFilmKeyframePrompt(dialogueShot, plan, filmSettings), /about to speak/);
  assert.match(helpers.aiFilmKeyframePrompt(quietShot, plan, filmSettings), /recurring subject \(a red robot\)/);
  assert.equal(helpers.aiFilmImageModel("ultra_high"), "black-forest-labs/flux-2-max");
});

// ---------- render ----------
const props = await loadScriptModule("lib/remotion/build-input-props.ts");
const clip = (index, seconds, extra = {}) => ({ index, voiceover: "", imagePrompt: "", image: { url: `https://img/${index}.png` },
  video: { url: `https://clip/${index}.mp4`, durationSeconds: seconds, sourceDurationSeconds: seconds + 0.29, muted: false, ...extra } });
const renderInput = (scenes, extra = {}) => ({ aspect: "9:16", title: "T", voiceAudioUrl: "", scenes, targetDurationSeconds: 30,
  transcript: helpers.EMPTY_TRANSCRIPT, musicTrackId: null, musicAudioUrl: null, musicSettings: null, captionStyleId: "off",
  captionSettings: null, pipelineVersion: 2, fps: 24, hookText: null, emphasisPhrases: [], transitionSound: false, grade: null,
  transitionPreset: "off", preferSceneVideo: true, sceneTimingMode: "scene_duration", sceneSound: true, aiFilm: true, ...extra });

test("render: exactly the target length, windows = planned seconds, clips unmuted at 1×, hard cuts, no voice or music", () => {
  const out = props.buildMainVideoInputProps(renderInput([clip(1, 8), clip(2, 7), clip(3, 8), clip(4, 7, { muted: true, ambientAudio: true })]));
  assert.equal(out.durationInFrames, 30 * 24);
  assert.equal(out.fps, 24);
  assert.deepEqual(out.scenes.map((s) => [s.startFrame, s.endFrame]), [[0, 192], [192, 360], [360, 552], [552, 720]]);
  assert.ok(out.scenes.slice(0, 3).every((s) => s.videoMuted === false && s.videoPlaybackRate === 1 && !s.ambientVolume));
  assert.ok(out.scenes[3].videoMuted === true && out.scenes[3].ambientVolume > 0, "stray-voice shot plays at ambient level");
  assert.ok(out.scenes.every((s) => !s.transitionIn), "hard cuts");
  assert.equal(out.voiceAudioUrl, "");
  assert.equal(out.backgroundMusic, null);
  assert.equal(out.hook, null);
  assert.deepEqual(out.soundEffects ?? [], []);
  assert.deepEqual(out.captions.chunks, []);
  // Without the flag the same scenes would follow the returned clip lengths instead.
  const narratedStyle = props.buildMainVideoInputProps(renderInput([clip(1, 8), clip(2, 7), clip(3, 8), clip(4, 7)], { aiFilm: false }));
  assert.notEqual(narratedStyle.durationInFrames, 720);
});

test("render: captions come from the clips' own speech when a style is chosen", () => {
  const transcript = { text: "We are free", languageCode: "en", modelId: "scribe_v2", audioDurationSecs: null,
    words: [{ text: "We", start: 9.0, end: 9.2, type: "word" }, { text: " ", start: 9.2, end: 9.25, type: "spacing" },
      { text: "are", start: 9.25, end: 9.5, type: "word" }, { text: " ", start: 9.5, end: 9.55, type: "spacing" },
      { text: "free", start: 9.55, end: 10.0, type: "word" }] };
  const out = props.buildMainVideoInputProps(renderInput([clip(1, 8), clip(2, 7), clip(3, 8), clip(4, 7)],
    { transcript, captionStyleId: "spotlight" }));
  assert.ok(out.captions.chunks.length >= 1);
  assert.equal(out.captions.chunks[0].startFrame, Math.round(9 * 24));
  assert.equal(out.durationInFrames, 720, "captions never change the length");
});

// ---------- Cloudflare workflow orchestration (platform + executor faked) ----------
const workflowModule = await (async () => {
  const { build } = await import("esbuild");
  const { createRequire } = await import("node:module");
  const result = await build({ entryPoints: ["workers/video-generation-workflow.ts"], bundle: true, write: false,
    platform: "node", format: "cjs", packages: "external", plugins: [{ name: "cf", setup(b) {
      b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: "cf", namespace: "mock" }));
      b.onLoad({ filter: /^cf$/, namespace: "mock" }, () => ({ contents: "export class WorkflowEntrypoint { constructor(ctx, env) { this.env = env; } }", loader: "js" }));
    } }] });
  const loaded = { exports: {} };
  new Function("module", "exports", "require", result.outputFiles[0].text)(loaded, loaded.exports, createRequire(import.meta.url));
  return loaded.exports;
})();

function fakeWorkflow(responses) {
  const actions = [];
  const sleeps = [];
  const env = {
    VIDEO_WORKFLOW_TRIGGER_SECRET: "s",
    VIDEO_EXECUTOR: { fetch: async (_url, init) => {
      const request = JSON.parse(init.body);
      actions.push(request);
      const reply = responses(request);
      if (reply instanceof Error) return new Response(JSON.stringify({ ok: false, message: reply.message, retriable: false }), { status: 200 });
      return new Response(JSON.stringify({ ok: true, data: reply ?? null }), { status: 200 });
    } },
  };
  const step = { do: async (_name, _config, fn) => fn(), sleep: async (name) => { sleeps.push(name); } };
  const workflow = new workflowModule.VideoGenerationWorkflow({}, env);
  return { workflow, step, actions, sleeps };
}

const filmPlan = { version: 1, title: "Graveyard Shift", synopsis: "s", voiceCards: {}, recurringSubject: null, sheet: null, source: "model",
  shots: [{ ...dialogueShot, index: 1, durationSeconds: 15 }, { ...quietShot, index: 2, durationSeconds: 15 }] };
const filmPayload = (extra = {}) => ({ generationId: "g1", userId: "u1", generationMode: "ai_film", prompt: "10 skeleton walking",
  durationSeconds: 30, aspect: "9:16", pipelineVersion: 2, videoStyle: "3d-animated", captionStyleId: "off", captionSettings: null,
  aiFilm: filmSettings, ...extra });
const happy = (request) => {
  switch (request.action) {
    case "prepare_ai_film": return filmPlan;
    case "generate_scene_image": return { sceneIndex: request.payload.sceneIndex, imageUrl: `https://img/${request.payload.sceneIndex}.png`,
      objectKey: "k", predictionId: "p", modelId: "m", contentType: "image/png" };
    case "generate_ai_film_video": return { sceneIndex: request.payload.shotIndex, videoUrl: `https://clip/${request.payload.shotIndex}.mp4`,
      objectKey: "k", predictionId: "p", modelId: "prunaai/p-video-2-pro", contentType: "video/mp4", durationSeconds: 15, resolution: "768p", muted: false };
    case "persist_images_start_videoing": return [];
    case "persist_images_start_rendering": return request.payload.script.scenes.map((scene) => ({ ...scene, image: { url: "https://img" },
      video: { url: `https://clip/${scene.index}.mp4`, durationSeconds: 15, sourceDurationSeconds: 15.29, muted: false } }));
    case "build_remotion_input": return { durationInFrames: 720, fps: 24, scenes: [] };
    case "transcribe_final_scene_videos": return { text: "hi", languageCode: "en", modelId: "scribe_v2", words: [], audioDurationSecs: null };
    case "trigger_render": return { renderId: "r", bucketName: "b", functionName: "f", region: "us" };
    case "wait_render": return { outputUrl: "https://out/g1.mp4", outKey: "g1.mp4", outputSizeInBytes: 10 };
    default: return { ok: true };
  }
};

test("workflow: an AI Film runs only its own steps, in order, with hard-cut exact-length render input", async () => {
  const { workflow, step, actions, sleeps } = fakeWorkflow(happy);
  const result = await workflow.run({ payload: filmPayload() }, step);
  assert.deepEqual(result, { ok: true, generationId: "g1", videoUrl: "https://out/g1.mp4" });
  assert.deepEqual(actions.map((a) => a.action), ["prepare_ai_film", "generate_scene_image", "generate_scene_image",
    "persist_images_start_videoing", "generate_ai_film_video", "generate_ai_film_video", "persist_images_start_rendering",
    "build_remotion_input", "trigger_render", "persist_render_handle", "wait_render", "persist_complete"]);
  for (const narrated of ["generate_script", "generate_voice", "generate_music", "transcribe_voice"]) {
    assert.ok(!actions.some((a) => a.action === narrated), narrated);
  }
  const keyframe = actions.find((a) => a.action === "generate_scene_image").payload;
  assert.equal(keyframe.imageModelId, "black-forest-labs/flux-2-pro");
  assert.deepEqual(keyframe.referenceImages, ["https://cdn.test/1.png"]);
  const render = actions.find((a) => a.action === "build_remotion_input").payload;
  assert.equal(render.aiFilm, true);
  assert.equal(render.transitionPreset, "off");
  assert.equal(render.voiceAudioUrl, "");
  assert.equal(render.musicAudioUrl, null);
  assert.equal(render.targetDurationSeconds, 30);
  assert.deepEqual(sleeps.filter((name) => name.startsWith("pace-ai-film")), ["pace-ai-film-shot-after-01"]);
});

test("workflow v2: a quality-v2 plan renders at natural length with its score; an older plan's render input has neither", async () => {
  const v2Plan = { ...filmPlan, quality: "v2", music: { trackId: "susp-whisper", url: "https://music.test/music/quiet-clue.mp3", volume: 0.18 } };
  const fresh = fakeWorkflow((request) => (request.action === "prepare_ai_film" ? v2Plan : happy(request)));
  await fresh.workflow.run({ payload: filmPayload() }, fresh.step);
  const render = fresh.actions.find((a) => a.action === "build_remotion_input").payload;
  assert.equal(render.aiFilmNatural, true);
  assert.equal(render.musicTrackId, "susp-whisper");
  assert.equal(render.musicAudioUrl, "https://music.test/music/quiet-clue.mp3");
  assert.deepEqual(render.musicSettings, { volume: 0.18, source: "library" });
  assert.equal(render.aiFilm, true);
  assert.equal(render.transitionPreset, "off");

  const silent = fakeWorkflow((request) => (request.action === "prepare_ai_film" ? { ...v2Plan, music: null } : happy(request)));
  await silent.workflow.run({ payload: filmPayload() }, silent.step);
  const quietRender = silent.actions.find((a) => a.action === "build_remotion_input").payload;
  assert.equal(quietRender.aiFilmNatural, true);
  assert.equal(quietRender.musicAudioUrl, null, "music off: no score");

  const older = fakeWorkflow(happy);
  await older.workflow.run({ payload: filmPayload() }, older.step);
  const oldRender = older.actions.find((a) => a.action === "build_remotion_input").payload;
  assert.equal("aiFilmNatural" in oldRender, false);
  assert.equal(oldRender.musicTrackId, null);
  assert.equal(oldRender.musicSettings, null);
});

test("workflow v2 (A4/A7): texts reach the render; completion carries the quality event; older plans send neither", async () => {
  const v2Plan = { ...filmPlan, quality: "v2", music: null, hookText: "One call changed everything", endCardText: "Who was calling? Part 2 soon",
    shots: filmPlan.shots.map((shot, i) => (i === 1 ? { ...shot, onScreenText: "Unknown: I see you" } : shot)) };
  const fresh = fakeWorkflow((request) => (request.action === "prepare_ai_film" ? v2Plan : happy(request)));
  await fresh.workflow.run({ payload: filmPayload() }, fresh.step);
  const render = fresh.actions.find((a) => a.action === "build_remotion_input").payload;
  assert.equal(render.hookText, "One call changed everything");
  assert.deepEqual(render.aiFilmText, { endCard: "Who was calling? Part 2 soon", messages: [{ shotIndex: 2, text: "Unknown: I see you" }] });
  const complete = fresh.actions.find((a) => a.action === "persist_complete").payload;
  assert.equal(complete.qualityEvent.distinctId, "u1");
  assert.equal(complete.qualityEvent.properties.generation_id, "g1");
  assert.equal(complete.qualityEvent.properties.quality_version, "v2");
  assert.equal(complete.qualityEvent.properties.end_card, true);
  assert.equal(complete.qualityEvent.properties.message_cards, 1);

  const older = fakeWorkflow(happy);
  await older.workflow.run({ payload: filmPayload() }, older.step);
  assert.equal(older.actions.find((a) => a.action === "build_remotion_input").payload.hookText, null);
  assert.equal("aiFilmText" in older.actions.find((a) => a.action === "build_remotion_input").payload, false);
  assert.equal("qualityEvent" in older.actions.find((a) => a.action === "persist_complete").payload, false);
});

test("workflow v3: keyframes raw at 2 MP; captions in the plan's language; full-clip render; quality event; v2 keyframes unchanged", async () => {
  const v3Plan = { ...filmPlan, quality: "v3", language: "de-DE", targetSeconds: 30,
    shots: filmPlan.shots.map((shot) => ({ ...shot, keyframe: { scene: `scene ${shot.index}`, subjects: [], background: "rich", lighting: "warm",
      color_palette: [], mood: "tense", style: "photoreal", composition: "vertical", camera: { angle: "low", distance: "medium", lens_mm: 35, f_number: "f/2", iso: 400, focus: "eyes" } } })) };
  const fresh = fakeWorkflow((request) => (request.action === "prepare_ai_film" ? v3Plan : happy(request)));
  await fresh.workflow.run({ payload: filmPayload({ captionStyleId: "spotlight" }) }, fresh.step);
  const keyframes = fresh.actions.filter((a) => a.action === "generate_scene_image").map((a) => a.payload);
  assert.ok(keyframes.every((payload) => payload.promptMode === "raw" && payload.fluxResolution === "2 MP"));
  assert.equal(JSON.parse(keyframes[0].prompt).scene, "scene 1");
  assert.equal(fresh.actions.find((a) => a.action === "transcribe_final_scene_videos").payload.languageCode, "de-DE");
  assert.equal(fresh.actions.find((a) => a.action === "persist_complete").payload.qualityEvent.properties.quality_version, "v3");
  const v3Render = fresh.actions.find((a) => a.action === "build_remotion_input").payload;
  assert.equal("aiFilmNatural" in v3Render, false, "v3 never uses the v2 trimmed path");
  assert.equal(v3Render.aiFilmFullClips, true, "v3: every clip in full");
  assert.equal(v3Render.musicAudioUrl, null, "v3: the model's own music, no library score");

  const older = fakeWorkflow(happy);
  await older.workflow.run({ payload: filmPayload() }, older.step);
  const v1Keyframe = older.actions.find((a) => a.action === "generate_scene_image").payload;
  assert.equal(v1Keyframe.promptMode, "styled");
  assert.equal("fluxResolution" in v1Keyframe, false);
});

test("workflow: captions transcribe the final clips before the render", async () => {
  const { workflow, step, actions } = fakeWorkflow(happy);
  await workflow.run({ payload: filmPayload({ captionStyleId: "spotlight" }) }, step);
  const order = actions.map((a) => a.action);
  const at = (name) => order.indexOf(name);
  assert.ok(at("transcribe_final_scene_videos") > at("persist_images_start_rendering"));
  assert.ok(at("persist_final_caption_transcript") < order.lastIndexOf("build_remotion_input"));
  assert.equal(order.filter((a) => a === "build_remotion_input").length, 2);
});

test("workflow: a failed shot marks the generation failed (credits refund) and stops", async () => {
  const { workflow, step, actions } = fakeWorkflow((request) =>
    request.action === "generate_ai_film_video" ? new Error("Content moderation: flagged") : happy(request));
  await assert.rejects(workflow.run({ payload: filmPayload() }, step), /moderation/);
  assert.equal(actions.at(-1).action, "mark_failed");
  assert.equal(actions.at(-1).payload.generationId, "g1");
  assert.ok(!actions.some((a) => a.action === "trigger_render"));
});

test("workflow: narrated payloads still take the original pipeline (first step = script)", async () => {
  const { workflow, step, actions } = fakeWorkflow((request) => request.action === "generate_script" ? new Error("stop here") : happy(request));
  await assert.rejects(workflow.run({ payload: { generationId: "n1", userId: "u", generationMode: "stock", prompt: "money tips",
    durationSeconds: 30, aspect: "9:16", scriptMode: false, videoStyle: null, elevenLabsVoiceId: "v", musicTrackId: null,
    captionStyleId: "off" } }, step), /stop here/);
  assert.equal(actions[0].action, "generate_script");
  assert.ok(!actions.some((a) => a.action.includes("ai_film")));
});

// ---------- prepare: the optional subject sheet never fails the film ----------
globalThis.__prep = {};
const prepMocks = {
  name: "prep-mocks",
  setup(b) {
    const mocks = {
      "@/lib/supabase/admin": `export function createAdminClient() {
        const q = { select() { return q; }, eq() { return q; }, is() { return q; },
          single: async () => ({ data: globalThis.__prep.row(), error: null }),
          maybeSingle: async () => ({ data: globalThis.__prep.parent ?? null, error: null }),
          update(values) { globalThis.__prep.updates.push(values);
            if (values.ai_film_plan && !globalThis.__prep.stored) globalThis.__prep.stored = values.ai_film_plan;
            return q; },
          then(resolve) { resolve({ error: null }); } };
        return { from() { return q; } }; }`,
      "@/lib/scene-images/persist-scene-image": `export const composeStyledImagePrompt = (p) => p;
        export async function generateAndPersistSceneImage(p) { globalThis.__prep.sheetCalls += 1;
          (globalThis.__prep.images ??= []).push(p);
          if (globalThis.__prep.sheetFails) throw new Error("Image flagged by moderation");
          if ((globalThis.__prep.failLabels ?? []).includes(p.jobLabel)) throw new Error("Image flagged by moderation");
          const imageUrl = p.jobLabel && p.jobLabel !== "ai-film-sheet" ? "https://img.test/" + p.jobLabel + ".png" : "https://sheet.png";
          return { imageUrl, objectKey: "s", predictionId: "p", modelId: "black-forest-labs/flux-2-max", contentType: "image/png" }; }`,
      "./plan": `export async function planAiFilm(input) { globalThis.__prep.planInput = input;
        if (globalThis.__prep.plan) return JSON.parse(JSON.stringify(globalThis.__prep.plan));
        return { version: 1, title: "T", synopsis: "S", voiceCards: {},
        recurringSubject: "a red robot", sheet: null, source: "model",
        shots: [{ index: 1, durationSeconds: 15, refIds: [], keyframePrompt: "k", motionPrompt: "m", camera: "c", dialogue: null, sound: "s" },
                { index: 2, durationSeconds: 15, refIds: [], keyframePrompt: "k", motionPrompt: "m", camera: "c", dialogue: null, sound: "s" }] }; }`,
    };
    b.onResolve({ filter: /^(@\/lib\/supabase\/admin|@\/lib\/scene-images\/persist-scene-image|\.\/plan)$/ }, (a) =>
      a.path === "./plan" && !a.importer.endsWith("prepare.ts") ? undefined : ({ path: a.path, namespace: "mock" }));
    b.onLoad({ filter: /.*/, namespace: "mock" }, (a) => ({ contents: mocks[a.path], loader: "js" }));
  },
};
const prep = await loadScriptModule("lib/ai-film/prepare.ts", [prepMocks]);
const prepRow = () => ({ user_id: "u", prompt: "A red robot explores", duration_seconds: 30, aspect: "9:16", video_style: null,
  generator_family: "ai_film", ai_film_settings: { references: [] }, ai_film_plan: globalThis.__prep.stored ?? null });

test("prepare: plans once, draws the subject sheet, and continues without it if the sheet fails", async () => {
  globalThis.__prep = { updates: [], sheetCalls: 0, row: prepRow };
  const plan = await prep.prepareAiFilmPlan({ generationId: "g" });
  assert.equal(plan.sheet.imageUrl, "https://sheet.png");
  assert.equal(globalThis.__prep.updates[0].current_step, "imaging");
  assert.equal(globalThis.__prep.updates[0].title, "T");
  globalThis.__prep = { updates: [], sheetCalls: 0, sheetFails: true, row: prepRow };
  const without = await prep.prepareAiFilmPlan({ generationId: "g" });
  assert.equal(globalThis.__prep.sheetCalls, 1);
  assert.equal(without.sheet, null, "film continues with no sheet");
  assert.equal(without.shots.length, 2);
});

test("prepare: quality v2 is stamped on new plans only, and the kill switch leaves them unstamped", async () => {
  const saved = process.env.AI_FILM_QUALITY_V2;
  try {
    delete process.env.AI_FILM_QUALITY_V2;
    globalThis.__prep = { updates: [], sheetCalls: 0, row: prepRow };
    assert.equal((await prep.prepareAiFilmPlan({ generationId: "g" })).quality, "v2");
    assert.equal(globalThis.__prep.updates[0].ai_film_plan.quality, "v2");

    process.env.AI_FILM_QUALITY_V2 = "false";
    globalThis.__prep = { updates: [], sheetCalls: 0, row: prepRow };
    const off = await prep.prepareAiFilmPlan({ generationId: "g" });
    assert.equal("quality" in off, false);

    assert.equal(globalThis.__prep.planInput.qualityV2, undefined, "switch off: the original planner");
    assert.equal("music" in off, false);

    // v2: the planner gets qualityV2 and the plan stores its score (or null when music is off).
    const savedMusic = process.env.MUSIC_LIBRARY_BASE_URL;
    process.env.MUSIC_LIBRARY_BASE_URL = "https://music.test";
    try {
      delete process.env.AI_FILM_QUALITY_V2;
      globalThis.__prep = { updates: [], sheetCalls: 0, row: prepRow };
      const scored = await prep.prepareAiFilmPlan({ generationId: "g" });
      assert.equal(globalThis.__prep.planInput.qualityV2, true);
      assert.match(scored.music.url, /^https:\/\/music\.test\/music\//);
      assert.equal(scored.music.volume, 0.18);
      assert.deepEqual(globalThis.__prep.updates[0].ai_film_plan.music, scored.music, "stored with the first write");
      globalThis.__prep = { updates: [], sheetCalls: 0,
        row: () => ({ ...prepRow(), ai_film_settings: { references: [], music: false } }) };
      assert.equal((await prep.prepareAiFilmPlan({ generationId: "g" })).music, null, "music switched off");
    } finally {
      if (savedMusic === undefined) delete process.env.MUSIC_LIBRARY_BASE_URL;
      else process.env.MUSIC_LIBRARY_BASE_URL = savedMusic;
    }

    // An existing (older) plan is never re-stamped, even with the switch on.
    delete process.env.AI_FILM_QUALITY_V2;
    const older = { version: 1, title: "Old", synopsis: "S", voiceCards: {}, recurringSubject: null, sheet: null, source: "model",
      shots: [{ index: 1, durationSeconds: 30, refIds: [], keyframePrompt: "k", motionPrompt: "m", camera: "c", dialogue: null, sound: "s" }] };
    globalThis.__prep = { updates: [], sheetCalls: 0, stored: older, row: prepRow };
    const kept = await prep.prepareAiFilmPlan({ generationId: "g" });
    assert.equal("quality" in kept, false);
    assert.equal(globalThis.__prep.updates.length, 0, "an existing plan is not rewritten");
  } finally {
    if (saved === undefined) delete process.env.AI_FILM_QUALITY_V2;
    else process.env.AI_FILM_QUALITY_V2 = saved;
  }
});

// ---------- quality v2 (A5): continuity images drawn once at planning ----------
const biblePlan = () => ({ version: 1, title: "T", synopsis: "S", voiceCards: {}, recurringSubject: "a girl in pajamas", sheet: null, source: "model",
  cast: [{ name: "Dana", look: "40s dispatcher, curly dark hair, navy blazer, headset" }, { name: "Lily", look: "8-year-old girl, long dark hair, pink floral pajamas" }],
  locations: [{ id: "call-center", description: "a dim 911 call centre with blue monitors" }, { id: "hallway", description: "a dark hallway" }],
  props: [{ id: "phone", description: "a black smartphone" }],
  shots: [1, 2, 3, 4].map((index) => ({ index, durationSeconds: 7, refIds: [], keyframePrompt: "k", motionPrompt: "m", camera: "c", dialogue: null, sound: "s",
    castNames: index % 2 ? ["Dana"] : ["Lily"], locationId: index % 2 ? "call-center" : "hallway", ...(index % 2 ? {} : { propIds: ["phone"] }) })) });

test("prepare v2: draws cast/place/object images once (max 4), skips the old single sheet, and a failed one never fails the film", async () => {
  const saved = process.env.AI_FILM_QUALITY_V2;
  delete process.env.AI_FILM_QUALITY_V2;
  try {
    globalThis.__prep = { updates: [], sheetCalls: 0, images: [], plan: biblePlan(), failLabels: ["ai-film-anchor-prop-phone"], row: prepRow };
    const plan = await prep.prepareAiFilmPlan({ generationId: "g" });
    const labels = globalThis.__prep.images.map((image) => image.jobLabel);
    assert.deepEqual(labels, ["ai-film-anchor-cast-dana", "ai-film-anchor-location-call-center", "ai-film-anchor-prop-phone", "ai-film-anchor-cast-lily"]);
    assert.ok(!labels.includes("ai-film-sheet"), "cast sheets replace the single subject sheet");
    assert.ok(globalThis.__prep.images.every((image) => image.assetRole === "continuity_anchor"));
    assert.equal(globalThis.__prep.images.find((image) => image.jobLabel === "ai-film-anchor-prop-phone").aspectRatio, "1:1");
    assert.deepEqual(plan.anchors.map((anchor) => `${anchor.kind}:${anchor.id}`), ["cast:Dana", "location:call-center", "cast:Lily"], "the flagged object is skipped");
    assert.equal(plan.sheet, null);
    // A retried step with the anchors already stored draws nothing again.
    globalThis.__prep = { updates: [], sheetCalls: 0, images: [], stored: plan, row: prepRow };
    await prep.prepareAiFilmPlan({ generationId: "g" });
    assert.equal(globalThis.__prep.images.length, 0);
  } finally {
    if (saved === undefined) delete process.env.AI_FILM_QUALITY_V2;
    else process.env.AI_FILM_QUALITY_V2 = saved;
  }
});

test("prepare v2: user references keep identity (no cast sheets); older plans never draw anchors", async () => {
  const saved = process.env.AI_FILM_QUALITY_V2;
  delete process.env.AI_FILM_QUALITY_V2;
  try {
    globalThis.__prep = { updates: [], sheetCalls: 0, images: [], plan: biblePlan(),
      row: () => ({ ...prepRow(), ai_film_settings: { references: [{ objectKey: "references/u/1.png", url: "https://cdn.test/1.png", role: "character", name: "Dana" }] } }) };
    await prep.prepareAiFilmPlan({ generationId: "g" });
    assert.ok(globalThis.__prep.images.every((image) => !image.jobLabel.startsWith("ai-film-anchor-cast")));
    assert.ok(globalThis.__prep.images.some((image) => image.jobLabel === "ai-film-anchor-location-call-center"));
    process.env.AI_FILM_QUALITY_V2 = "false";
    globalThis.__prep = { updates: [], sheetCalls: 0, images: [], plan: biblePlan(), row: prepRow };
    const older = await prep.prepareAiFilmPlan({ generationId: "g" });
    assert.deepEqual(globalThis.__prep.images.map((image) => image.jobLabel), ["ai-film-sheet"], "switch off: only the original sheet");
    assert.equal("anchors" in older, false);
  } finally {
    if (saved === undefined) delete process.env.AI_FILM_QUALITY_V2;
    else process.env.AI_FILM_QUALITY_V2 = saved;
  }
});

// ---------- dialogue language ----------
const language = await loadScriptModule("lib/ai-film/language.ts");

test("language: curated list, normalization, English budget unchanged, other languages scaled", () => {
  assert.equal(language.normalizeAiFilmLanguage(undefined), "en-US");
  assert.equal(language.normalizeAiFilmLanguage("ta-in"), "ta-IN");
  assert.equal(language.normalizeAiFilmLanguage("de"), "de");
  assert.equal(language.normalizeAiFilmLanguage("xx-YY"), "en-US");
  assert.equal(language.normalizeAiFilmLanguage("he-IL"), "he-IL", "same list as Faceless narration");
  assert.equal(language.normalizeAiFilmLanguage("ml"), "ml");
  assert.ok(language.AI_FILM_LANGUAGES.length >= 80, "every narration language is offered");
  assert.equal(language.isAiFilmLanguage("ja-JP"), true);
  assert.equal(language.isAiFilmLanguage(42), false);
  for (const seconds of [5, 7, 10, 15]) assert.equal(language.dialogueBudget(seconds, "en-US"), timing.dialogueWordBudget(seconds));
  assert.equal(language.dialogueBudget(7, "ta-IN"), 5, "Tamil words are long: fewer per shot");
  assert.ok(language.dialogueBudget(7, "es-ES") >= 8);
  assert.equal(language.aiFilmLanguageName("ta-IN"), "Tamil");
});

test("language: lines fit by words in any script (sentence end preferred); short lines untouched", () => {
  const tamil = "யாரும் நம்பவில்லை. ஆனால் நான் எல்லா வரைபடங்களையும் வைத்திருந்தேன் இன்று வரை";
  assert.equal(language.fitLineForLanguage(tamil, 3, "ta-IN"), "யாரும் நம்பவில்லை.");
  assert.equal(language.fitLineForLanguage("யாரும் நம்பவில்லை", 5, "ta-IN"), "யாரும் நம்பவில்லை");
  const japanese = language.fitLineForLanguage("誰も信じなかったけど、地図は全部取ってある。本当に全部だよ", 4, "ja-JP");
  assert.ok(japanese.startsWith("誰も"), japanese);
  assert.ok(language.countDialogueUnits(japanese.replace("…", ""), "ja-JP") <= 4, japanese);
  assert.equal(language.fitLineForLanguage("Hola", 0, "es-ES"), "");
  assert.equal(planner.fitDialogueLine("One two three four five six seven eight nine ten", 7), "One two three four five six seven eight…", "English: Phase 0 rule");
});

test("language: the line check keeps vowel signs, compares Chinese/Japanese by character, English unchanged", () => {
  assert.deepEqual(verify.spokenWords("Don't stop, Café!"), ["dont", "stop", "cafe"]);
  assert.equal(verify.lineMatchPercent("Nobody believed me", "nobody believed me"), 100);
  assert.equal(verify.lineMatchPercent("நான் வருவேன்", "நான் வருவேன்", "ta-IN"), 100);
  assert.equal(verify.lineMatchPercent("நான் வருவேன்", "நான் வரமாட்டேன்", "ta-IN"), 50, "a different verb is a different word");
  assert.equal(verify.lineMatchPercent("地図は全部", "地図は全部取ってある", "ja-JP"), 100);
  assert.equal(verify.lineMatchPercent("没人相信我", "我相信", "zh-CN"), 40);
  assert.ok(verify.lineMatchPercent("Nadie me creyó", "Nobody believed me", "es-ES") < 60, "English heard for a Spanish line fails the check");
});

const spanishShots = (line) => [
  { durationSeconds: 7, refIds: [], keyframePrompt: "Bones faces the camera", motionPrompt: "Bones talks", camera: "push-in", speaker: "Bones", line, delivery: "proud", sound: "wind" },
  ...[7, 8, 8].map((durationSeconds) => ({ durationSeconds, refIds: [], keyframePrompt: "k", motionPrompt: "m", camera: "c", speaker: "", line: "", delivery: "", sound: "s" })),
];

test("planner: lines in the film's language are fitted per language and voice cards name it; English unchanged", async () => {
  const raw = { title: "T", synopsis: "S", recurringSubject: "", voiceCards: [{ speaker: "Bones", voice: "deep raspy male voice." }],
    shots: spanishShots("Nadie me creyó, pero guardé cada mapa y cada carta y cada libro de la biblioteca.") };
  const spanish = planner.reconcileAiFilmPlan(raw, input({ settings: { sound: "dialogue", references: [], language: "es-ES" } }));
  const line = spanish.shots[0].dialogue.line;
  assert.ok(language.countDialogueUnits(line.replace("…", ""), "es-ES") <= language.dialogueBudget(7, "es-ES"), line);
  assert.match(spanish.voiceCards.Bones, /^deep raspy male voice; speaks Spanish with a native accent$/);
  const english = planner.reconcileAiFilmPlan(raw, input());
  assert.equal(english.voiceCards.Bones, "deep raspy male voice.", "English voice cards untouched");
  assert.ok(english.shots[0].dialogue.line.split(" ").length <= 8);

  globalThis.__openai = { content: JSON.stringify(raw), throws: null, calls: [] };
  await planner.planAiFilm(input({ settings: { sound: "dialogue", references: [], language: "ta-IN" } }));
  const [system, user] = globalThis.__openai.calls[0].messages.map((m) => m.content);
  assert.match(system, /DIALOGUE LANGUAGE: Tamil \(தமிழ்\), locale ta-IN/);
  assert.match(system, /translated into Tamil/);
  assert.match(system, /Every line is spoken in Tamil/);
  assert.match(system, /native script/);
  assert.match(system, /a 7s shot: at most 5 words/);
  assert.match(system, /only line is in Tamil/);
  assert.equal(JSON.parse(user).dialogueLanguage, "Tamil");
  assert.equal(JSON.parse(user).dialogueLanguageNative, "தமிழ்");
  globalThis.__openai = { content: JSON.stringify(raw), throws: null, calls: [] };
  await planner.planAiFilm(input());
  assert.doesNotMatch(globalThis.__openai.calls[0].messages[0].content, /spoken in|native script|DIALOGUE LANGUAGE/);
  assert.equal(JSON.parse(globalThis.__openai.calls[0].messages[1].content).dialogueLanguage, undefined);
});

test("shot prompt + audio check: other languages name the language and are checked in it; English wording unchanged", () => {
  const plan = { voiceCards: { "ref-1": "deep raspy male voice" } };
  const tamil = shots.buildAiFilmShotPrompt({ shot: dialogueShot, plan, settings: { ...filmSettings, language: "ta-IN" }, styleLabel: null, hasReferences: true });
  assert.match(tamil, /Bones \(voice: deep raspy male voice\) says in Tamil, quiet, proud: "/);
  assert.match(tamil, /Spoken language: Tamil \(தமிழ்\)\. Bones says this exact Tamil line word for word with native pronunciation/);
  const english = shots.buildAiFilmShotPrompt({ shot: dialogueShot, plan, settings: { ...filmSettings, language: "en-US" }, styleLabel: null, hasReferences: true });
  assert.match(english, /says, quiet, proud: "Nobody believed me/);
  assert.doesNotMatch(english, /Spoken language/, "English prompt unchanged");
  const tamilShot = { ...dialogueShot, dialogue: { ...dialogueShot.dialogue, line: "யாரும் நம்பவில்லை" } };
  assert.equal(shots.judgeShotAudio(tamilShot, { text: "யாரும் நம்பவில்லை.", words: [] }, "ta-IN").ok, true);
  assert.equal(shots.judgeShotAudio(tamilShot, { text: "Nobody believed me.", words: [] }, "ta-IN").ok, false);
  assert.equal(helpers.aiFilmCaptionLocale("en-US"), undefined, "English captions: unchanged auto-detect");
  assert.equal(helpers.aiFilmCaptionLocale(undefined), undefined);
  assert.equal(helpers.aiFilmCaptionLocale("ta-IN"), "ta-IN");
});

test("three hard languages end to end (offline): Tamil, Japanese, Arabic", async () => {
  const cases3 = [
    { locale: "ta-IN", name: "Tamil", native: "தமிழ்", line: "யாரும் நம்பவில்லை, ஆனால் எல்லா வரைபடங்களையும் நான் பத்திரமாக வைத்திருந்தேன், இன்றும் கூட." },
    { locale: "ja-JP", name: "Japanese", native: "日本語", line: "誰も信じてくれなかったけど、地図は全部取ってある。今夜、最後の扉が開くんだ。" },
    { locale: "ar-SA", name: "Arabic", native: "العربية", line: "لم يصدقني أحد، لكنني احتفظت بكل خريطة، والليلة سيفتح الباب الأخير أخيراً." },
  ];
  for (const { locale, name, native, line } of cases3) {
    assert.equal(language.normalizeAiFilmLanguage(locale), locale);
    assert.equal(language.aiFilmLanguageName(locale), name);
    assert.equal(language.aiFilmLanguageNativeName(locale), native);
    // Planner: long line fitted to the shot, voice card names the language, prompt carries the language block.
    const raw = { title: "T", synopsis: "S", recurringSubject: "", voiceCards: [{ speaker: "Bones", voice: "deep raspy male voice" }], shots: spanishShots(line) };
    const plan = planner.reconcileAiFilmPlan(raw, input({ settings: { sound: "dialogue", references: [], language: locale } }));
    const fitted = plan.shots[0].dialogue.line;
    const budget = language.dialogueBudget(7, locale);
    assert.ok(budget >= 3, `${name} budget ${budget}`);
    assert.ok(language.countDialogueUnits(fitted.replace("…", ""), locale) <= budget, `${name}: ${fitted}`);
    assert.ok(fitted.length > 0 && line.startsWith(fitted.replace(/…$/, "").trim()), `${name} keeps the start of the line`);
    assert.match(plan.voiceCards.Bones, new RegExp(`speaks ${name} with a native accent`));
    globalThis.__openai = { content: JSON.stringify(raw), throws: null, calls: [] };
    await planner.planAiFilm(input({ settings: { sound: "dialogue", references: [], language: locale } }));
    assert.match(globalThis.__openai.calls[0].messages[0].content, new RegExp(`DIALOGUE LANGUAGE: ${name} \\(${native}\\), locale ${locale}`));
    // Shot prompt names the language twice (says in …, Spoken language: …).
    const prompt = shots.buildAiFilmShotPrompt({ shot: { ...dialogueShot, dialogue: { ...dialogueShot.dialogue, line: fitted } }, plan: { voiceCards: plan.voiceCards },
      settings: { ...filmSettings, language: locale }, styleLabel: null, hasReferences: false });
    assert.match(prompt, new RegExp(`says in ${name}, `));
    assert.match(prompt, new RegExp(`Spoken language: ${name} \\(${native}\\)`));
    assert.ok(prompt.includes(`"${fitted}"`), "the exact line in its own script");
    // Speech check: the same line heard back passes; English heard instead fails (one re-roll).
    const spoken = { ...dialogueShot, dialogue: { ...dialogueShot.dialogue, line: fitted } };
    assert.equal(shots.judgeShotAudio(spoken, { text: fitted.replace("…", ""), words: [] }, locale).ok, true, `${name} heard correctly`);
    assert.equal(shots.judgeShotAudio(spoken, { text: "Nobody believed me but I kept every map.", words: [] }, locale).ok, false, `${name}: English is rejected`);
    // Captions run in the language.
    assert.equal(helpers.aiFilmCaptionLocale(locale), locale);
  }
});

// ---------- next episode: same cast ----------
const PREVIOUS = { title: "Graveyard Shift", synopsis: "Bones finds a map.", voiceCards: { Bones: "deep raspy male voice" },
  recurringSubject: "a lanky skeleton with a red bandana and a brass pocket watch", castShots: ["Close-up of Bones, a lanky skeleton with a red bandana"] };

test("next episode: returning speakers keep their names and voice cards; the recurring subject carries over", async () => {
  const raw = { title: "T2", synopsis: "S2", recurringSubject: "a short skeleton in a top hat",
    voiceCards: [{ speaker: "bones", voice: "high squeaky voice" }, { speaker: "Mira", voice: "bright young woman" }],
    shots: [
      { durationSeconds: 7, refIds: [], keyframePrompt: "k", motionPrompt: "m", camera: "c", speaker: "bones", line: "We meet again.", delivery: "dry", sound: "s" },
      { durationSeconds: 7, refIds: [], keyframePrompt: "k", motionPrompt: "m", camera: "c", speaker: "Mira", line: "Who are you?", delivery: "scared", sound: "s" },
      ...[8, 8].map((durationSeconds) => ({ durationSeconds, refIds: [], keyframePrompt: "k", motionPrompt: "m", camera: "c", speaker: "", line: "", delivery: "", sound: "s" })),
    ] };
  const plan = planner.reconcileAiFilmPlan(raw, input({ previous: PREVIOUS }));
  assert.equal(plan.shots[0].dialogue.speaker, "Bones", "renamed to the series spelling");
  assert.deepEqual(plan.voiceCards, { Bones: "deep raspy male voice", Mira: "bright young woman" }, "returning voice reused; new character keeps its own");
  assert.equal(plan.recurringSubject, PREVIOUS.recurringSubject, "same subject, so the previous sheet is reused");
  assert.equal(planner.fallbackAiFilmPlan(input({ previous: PREVIOUS })).recurringSubject, PREVIOUS.recurringSubject);
  const withRefs = planner.reconcileAiFilmPlan(raw, input({ previous: PREVIOUS, settings: { sound: "dialogue", references: [REF(1)] } }));
  assert.equal(withRefs.recurringSubject, null, "references carry identity instead");
  assert.equal(planner.inheritSeriesCast(plan, input({ previous: PREVIOUS })).voiceCards.Bones, "deep raspy male voice", "idempotent");

  globalThis.__openai = { content: JSON.stringify(raw), throws: null, calls: [] };
  await planner.planAiFilm(input({ previous: PREVIOUS }));
  const [system, user] = globalThis.__openai.calls[0].messages.map((m) => m.content);
  assert.match(system, /SAME cast/);
  assert.match(system, /keep these exact speaker names: Bones/);
  assert.match(system, /recurringSubject: exactly previousEpisode\.recurringSubject/);
  const sent = JSON.parse(user).previousEpisode;
  assert.deepEqual(sent.speakers, ["Bones"]);
  assert.equal(sent.castShots[0], PREVIOUS.castShots[0]);
});

test("next episode: keyframes are conditioned on the sheet and the previous episode's cast frames", () => {
  const shot = { index: 1, durationSeconds: 7, refIds: [], keyframePrompt: "Bones waves", motionPrompt: "m", camera: "c", dialogue: null, sound: "s" };
  const plan = { voiceCards: {}, recurringSubject: "a lanky skeleton", sheet: { imageUrl: "https://sheet.png" },
    series: { fromId: "p", images: ["https://ep1-a.png", "https://ep1-b.png", "https://ep1-c.png"] }, shots: [shot] };
  assert.deepEqual(helpers.aiFilmKeyframeReferences(shot, plan, SETTINGS), ["https://sheet.png", "https://ep1-a.png", "https://ep1-b.png"]);
  const prompt = helpers.aiFilmKeyframePrompt(shot, plan, SETTINGS);
  assert.match(prompt, /Reference image 1 shows the recurring subject \(a lanky skeleton\)/);
  assert.match(prompt, /Reference images 2-3 are frames from the previous episode/);
  assert.match(prompt, /look exactly as in the reference images/);
  assert.match(prompt, /don't add characters/);
  const noSheet = { ...plan, sheet: null, recurringSubject: null, series: { fromId: "p", images: ["https://ep1-a.png"] } };
  assert.deepEqual(helpers.aiFilmKeyframeReferences(shot, noSheet, SETTINGS), ["https://ep1-a.png"]);
  assert.match(helpers.aiFilmKeyframePrompt(shot, noSheet, SETTINGS), /Reference image 1 is a frame from the previous episode/);
  const oneOff = { ...plan, series: undefined };
  assert.deepEqual(helpers.aiFilmKeyframeReferences(shot, oneOff, SETTINGS), ["https://sheet.png"], "one-off films unchanged");
  assert.match(helpers.aiFilmKeyframePrompt(shot, oneOff, SETTINGS), /The reference image shows the recurring subject/);
  const refShot = { ...shot, refIds: ["ref-1"] };
  assert.deepEqual(helpers.aiFilmKeyframeReferences(refShot, plan, filmSettings), ["https://cdn.test/1.png"], "user references win");
});

test("prepare: a next episode reuses the previous sheet, voice cards and cast frames (no new sheet)", async () => {
  const parentId = "11111111-1111-4111-8111-111111111111";
  globalThis.__prep = { updates: [], sheetCalls: 0,
    row: () => ({ ...prepRow(), ai_film_settings: { references: [], seriesFromId: parentId } }),
    parent: { title: "Ep 1", prompt: "p", scenes: [{ index: 1, image: { url: "https://ep1-1.png" } }, { index: 2, image: { url: "https://ep1-2.png" } }],
      ai_film_plan: { title: "Ep 1", synopsis: "S1", voiceCards: { Robo: "tinny voice" }, recurringSubject: "a red robot",
        sheet: { imageUrl: "https://ep1-sheet.png", objectKey: "k", predictionId: "p", modelId: "m", contentType: "image/png" },
        shots: [{ index: 1, keyframePrompt: "Wide street", dialogue: null }, { index: 2, keyframePrompt: "Robo close-up", dialogue: { speaker: "Robo", line: "hi", delivery: "" } }] } } };
  const plan = await prep.prepareAiFilmPlan({ generationId: "g2" });
  assert.equal(globalThis.__prep.sheetCalls, 0, "the previous sheet is reused, not redrawn");
  assert.equal(plan.sheet.imageUrl, "https://ep1-sheet.png");
  assert.deepEqual(plan.series, { fromId: parentId, images: ["https://ep1-2.png", "https://ep1-1.png"] }, "speaking shots first");
  const previous = globalThis.__prep.planInput.previous;
  assert.deepEqual(previous.voiceCards, { Robo: "tinny voice" });
  assert.equal(previous.recurringSubject, "a red robot");
  assert.deepEqual(previous.castShots, ["Robo close-up", "Wide street"]);
  assert.equal(prep.withSeriesContinuity({ recurringSubject: "something else", sheet: null }, { sheet: { imageUrl: "x" }, recurringSubject: "a red robot", castImages: [] }, parentId, false).sheet, null,
    "a different subject gets its own sheet");
});

let failed = 0;
for (const { name, run: runCase } of cases) {
  try {
    await runCase();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}`);
    console.error(error);
  }
}
if (failed) {
  console.error(`${failed} AI Film pipeline test(s) failed.`);
  process.exit(1);
}
console.log(`${cases.length} AI Film pipeline tests passed.`);
