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
          update(values) { globalThis.__prep.updates.push(values);
            if (values.ai_film_plan && !globalThis.__prep.stored) globalThis.__prep.stored = values.ai_film_plan;
            return q; },
          then(resolve) { resolve({ error: null }); } };
        return { from() { return q; } }; }`,
      "@/lib/scene-images/persist-scene-image": `export const composeStyledImagePrompt = (p) => p;
        export async function generateAndPersistSceneImage() { globalThis.__prep.sheetCalls += 1;
          if (globalThis.__prep.sheetFails) throw new Error("Image flagged by moderation");
          return { imageUrl: "https://sheet.png", objectKey: "s", predictionId: "p", modelId: "black-forest-labs/flux-2-max", contentType: "image/png" }; }`,
      "./plan": `export async function planAiFilm() { return { version: 1, title: "T", synopsis: "S", voiceCards: {},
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
