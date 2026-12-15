import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// AI Film content-filter handling: the safer fallback brief, the per-shot
// ladder (neutral rewrite → Pro without references → keyframe still), the
// stills cap at persistence, and the render + captions of a still shot.
// Providers and the database are mocked; no network.
const cases = [];
const test = (name, run) => cases.push({ name, run });

const BLOCKED = "Pruna P-Video 2 Pro Reference prediction failed: Async prediction failed: RuntimeError: Content moderation: "
  + "Blocked by content policy (violence). You can disable it through the API with enable_safety_filter=false. "
  + "The prompt was blocked by the provider's content filter; adjust the topic and try again.";

// ---------- fallback brief ----------
const planner = await loadScriptModule("lib/ai-film/plan.ts", [{
  name: "openai-off",
  setup(build) {
    build.onResolve({ filter: /^@\/lib\/analytics\/ai-observability$/ }, () => ({ path: "obs", namespace: "mock" }));
    build.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
      contents: "export function createObservedOpenAI() { throw new Error('no network in tests'); }", loader: "js" }));
  },
}]);

const DAISY = "TITLE: Daisy & Lily: Double Trouble EPISODE 1: The Cookie Heist Create a funny, heartwarming 90-second 3D animated family comedy featuring two adorable female Maltipoo sisters. Use the uploaded reference images to preserve their exact appearance throughout the movie. **CHARACTERS AND VOICES** Daisy: Larger puppy with a fluffy white coat, light pink ears, pink nose and pink collar. Feisty, mischievous, confident and protective of Lily. Youthful, distinctly feminine, sassy and expressive voice. Lily: Smaller puppy with a uniform cream-colored coat and ears, dark nose and lavender collar. Gentle, shy and sweet.";

test("fallback brief: no markdown, cut at a sentence end, never mid-word or on a dangling comma", () => {
  const brief = planner.fallbackBrief(DAISY);
  assert.ok(brief.length <= 600, String(brief.length));
  assert.doesNotMatch(brief, /\*\*/);
  assert.doesNotMatch(brief, /[,;:]$/);
  assert.ok(DAISY.replace(/\*\*/g, "").includes(`${brief}.`), `cut at a sentence end: ${brief.slice(-60)}`);
  assert.equal(planner.fallbackBrief("## Heading\n- one **bold** idea.\n- two"), "Heading one bold idea. two");
  assert.equal(planner.fallbackBrief("10 skeleton walking towards camera"), "10 skeleton walking towards camera");
  assert.equal(planner.fallbackBrief("word ".repeat(200), 50).length <= 50, true);
  assert.doesNotMatch(planner.fallbackBrief("word ".repeat(200), 50), /\s$/);
});

test("fallback plan: shot prompts use the clean brief and end with one full stop", () => {
  const plan = planner.fallbackAiFilmPlan({ prompt: DAISY, durationSeconds: 90, aspect: "9:16",
    settings: { sound: "ambient", references: [] }, styleLabel: "3D Animated" });
  assert.equal(plan.shots.length, 13);
  for (const shot of plan.shots) {
    assert.doesNotMatch(shot.motionPrompt, /\*\*|,\.|\.\./, shot.motionPrompt.slice(0, 120));
    assert.match(shot.motionPrompt, /Clear, expressive motion and faces/);
  }
  assert.match(plan.shots[2].motionPrompt, /^Shot 3 of 13: TITLE: Daisy/);
  assert.match(plan.shots[0].motionPrompt, /Open on the characters in their setting/);
  assert.match(plan.shots[12].motionPrompt, /The big moment lands/);
  assert.equal(new Set(plan.shots.map((shot) => planner.fallbackShotDirection(shot.index - 1, 13))).size, 6,
    "opening, four rising beats and the ending: shots that share one brief still differ");
  assert.doesNotMatch(plan.shots.map((shot) => shot.motionPrompt).join(" "), /\b(fight|attack|danger|weapon|escalat)/i);
});

// ---------- the shot ladder ----------
globalThis.__shot = {};
const shotMocks = {
  name: "shot-mocks",
  setup(build) {
    const mocks = {
      "@/lib/supabase/admin": `export function createAdminClient() { const q = { select() { return q; }, eq() { return q; },
        single: async () => ({ data: globalThis.__shot.row, error: null }) }; return { from() { return q; } }; }`,
      "@/lib/replicate/run-video-model": `export async function runReplicateVideoModel(p) { globalThis.__shot.runs.push(p);
        const fail = globalThis.__shot.fail(p); if (fail) throw new Error(fail);
        return { videoUrl: "https://replicate.test/" + p.job.jobKey, predictionId: "pred-" + globalThis.__shot.runs.length, modelId: p.modelId, input: p.input }; }`,
      "@/lib/scene-videos/persist-scene-video": `export async function storeProClip(p) { globalThis.__shot.stored.push(p.fileStem);
        return { videoUrl: "https://r2.test/" + p.fileStem + ".mp4", objectKey: p.fileStem, seconds: 7.29, upscaled: p.resolution === "1080p" }; }`,
      "@/lib/elevenlabs/speech-to-text": `export async function transcribeAudioFromUrl() { const next = globalThis.__shot.heard.shift();
        if (!next || next instanceof Error) throw next ?? new Error("No speech detected in audio"); return next; }`,
      "@/lib/video-workflow/jobs": `export async function findWorkflowJob(key) { globalThis.__shot.lookups.push(key.jobKey);
        if (globalThis.__shot.ledgerThrows) throw new Error("db down");
        return globalThis.__shot.ledger.includes(key.jobKey) ? { external_id: "x", created_at: new Date().toISOString() } : null; }`,
      "@/lib/analytics/ai-observability": `export function createObservedOpenAI() { return { chat: { completions: { create: async (request) => {
        globalThis.__shot.rewrites.push(JSON.parse(request.messages[1].content));
        globalThis.__shot.systems.push(request.messages[0].content);
        const next = globalThis.__shot.rewrite(JSON.parse(request.messages[1].content));
        if (next instanceof Error) throw next;
        return { choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ prompt: next }) } }] };
      } } } }; }`,
    };
    build.onResolve({ filter: /^@\/lib\/(supabase\/admin|replicate\/run-video-model|scene-videos\/persist-scene-video|elevenlabs\/speech-to-text|video-workflow\/jobs|analytics\/ai-observability)$/ },
      (args) => ({ path: args.path, namespace: "mock" }));
    build.onLoad({ filter: /.*/, namespace: "mock" }, (args) => ({ contents: mocks[args.path], loader: "js" }));
  },
};
const shots = await loadScriptModule("lib/ai-film/shot.ts", [shotMocks]);

const REF = { id: "ref-1", role: "character", name: "Daisy", objectKey: "references/u/1.png", url: "https://cdn.test/1.png" };
const SETTINGS = { version: 1, quality: "high", sound: "dialogue", voiceStyle: "natural", references: [REF], seriesFromId: null };
const refShot = { index: 3, durationSeconds: 7, refIds: ["ref-1"], keyframePrompt: "k", motionPrompt: "Daisy sneaks toward the cookie jar.",
  camera: "low-angle push-in", dialogue: { speaker: "ref-1", line: "Cookies are mine tonight.", delivery: "sassy whisper" }, sound: "Paws on tile." };
const plainShot = { index: 4, durationSeconds: 6, refIds: [], keyframePrompt: "k", motionPrompt: "The cookie jar wobbles.",
  camera: "crane up", dialogue: null, sound: "A ceramic clink." };
const said = (text) => ({ text, words: text.split(/\s+/).filter(Boolean).map((t) => ({ text: t, type: "word", start: 0, end: 0 })) });

const reset = ({ fail = () => null, heard = [], ledger = [], rewrite = (body) => `Gentle version: ${body.prompt}`, row = {} } = {}) => {
  globalThis.__shot = {
    runs: [], stored: [], lookups: [], rewrites: [], systems: [], heard, ledger, fail, rewrite, ledgerThrows: false,
    row: { ai_film_plan: { voiceCards: { "ref-1": "sassy puppy voice" }, shots: [refShot, plainShot] },
      ai_film_settings: SETTINGS, video_style: "3d-animated", aspect: "9:16", ...row },
  };
};
const run = (shotIndex) => shots.generateAndPersistAiFilmShot({ userId: "u", generationId: "g", shotIndex, keyframeUrl: "https://k/3.png" });
const keys = () => globalThis.__shot.runs.map((r) => r.job.jobKey);
const blockKeys = (...suffixes) => (p) => suffixes.some((s) => p.job.jobKey.endsWith(s)) ? BLOCKED : null;

test("ladder shape and job keys: the planned request keeps its original key", () => {
  assert.deepEqual(shots.aiFilmShotRungs(true), ["base", "safe", "safe-pro"]);
  assert.deepEqual(shots.aiFilmShotRungs(false), ["base", "safe"]);
  assert.equal(shots.aiFilmShotJobKey("03", 0, 7, "base"), "ai-film:shot-03:r0:d7");
  assert.equal(shots.aiFilmShotJobKey("03", 1, 7, "safe-pro"), "ai-film:shot-03:r1:d7:safe-pro");
});

test("no block: exactly the old single request (same key, seed, upsampler), no rewrite", async () => {
  reset({ heard: [said("Cookies are mine tonight.")] });
  const result = await run(3);
  assert.deepEqual(keys(), ["ai-film:shot-03:r0:d7"]);
  assert.equal(globalThis.__shot.rewrites.length, 0);
  assert.equal(globalThis.__shot.runs[0].modelId, "prunaai/p-video-2-pro-reference");
  assert.equal(globalThis.__shot.runs[0].input.prompt_upsampler, "turbo");
  assert.equal(result.still, undefined);
  assert.equal(result.referenceImages, 2);
});

test("blocked once: a neutral rewrite on the same reference model, upsampler off, lines kept, new seed", async () => {
  reset({ fail: blockKeys(":d7"), heard: [said("Cookies are mine tonight.")] });
  const result = await run(3);
  assert.deepEqual(keys(), ["ai-film:shot-03:r0:d7", "ai-film:shot-03:r0:d7:safe"]);
  const [base, safe] = globalThis.__shot.runs;
  assert.equal(safe.modelId, "prunaai/p-video-2-pro-reference");
  assert.deepEqual(safe.input.image, ["https://cdn.test/1.png"]);
  assert.equal(safe.input.prompt_upsampler, "off");
  assert.notEqual(safe.input.seed, base.input.seed);
  assert.match(safe.input.prompt, /^Gentle version: /);
  assert.deepEqual(globalThis.__shot.rewrites[0].keepExactly, ["Cookies are mine tonight."]);
  assert.match(globalThis.__shot.systems[0], /prompt enhancer is off/, "the rewrite adds the vivid detail the enhancer would");
  assert.equal(result.modelId, "prunaai/p-video-2-pro-reference");
  assert.equal(result.still, undefined);
});

test("blocked twice: Pro from the keyframe alone, no reference images or reference wording", async () => {
  reset({ fail: blockKeys(":d7", ":safe"), heard: [said("Cookies are mine tonight.")] });
  const result = await run(3);
  assert.deepEqual(keys(), ["ai-film:shot-03:r0:d7", "ai-film:shot-03:r0:d7:safe", "ai-film:shot-03:r0:d7:safe-pro"]);
  const pro = globalThis.__shot.runs[2];
  assert.equal(pro.modelId, "prunaai/p-video-2-pro");
  assert.equal(pro.input.image, "https://k/3.png");
  assert.equal(pro.input.prompt_upsampler, "off");
  assert.doesNotMatch(globalThis.__shot.rewrites[1].prompt, /reference images/);
  assert.ok(globalThis.__shot.rewrites[1].prompt.endsWith(shots.AI_FILM_FIRST_FRAME_LOOK), "identity from the first frame");
  assert.doesNotMatch(globalThis.__shot.rewrites[0].prompt, /exactly as they look in the first frame/, "the reference rung is unchanged");
  assert.equal(result.modelId, "prunaai/p-video-2-pro");
  assert.equal(result.referenceImages, undefined, "Pro is not billed per reference image");
});

test("blocked on every rung: the shot becomes a keyframe still (no clip stored), not a failed film", async () => {
  reset({ fail: () => BLOCKED });
  const result = await run(3);
  assert.equal(keys().length, 3);
  assert.deepEqual(globalThis.__shot.stored, []);
  assert.equal(result.still, true);
  assert.equal(result.durationSeconds, 7);
  assert.equal(result.sceneIndex, 3);
  assert.equal(result.modelId, shots.AI_FILM_STILL_MODEL_ID);
});

test("rewrite fails: the identical safe rung is skipped and Pro gets the plain no-reference prompt", async () => {
  reset({ fail: blockKeys(":d7"), rewrite: () => new Error("refused"), heard: [said("Cookies are mine tonight.")] });
  const result = await run(3);
  assert.deepEqual(keys(), ["ai-film:shot-03:r0:d7", "ai-film:shot-03:r0:d7:safe-pro"]);
  assert.doesNotMatch(globalThis.__shot.runs[1].input.prompt, /reference images/);
  assert.match(globalThis.__shot.runs[1].input.prompt, /exactly as they look in the first frame/);
  assert.equal(result.modelId, "prunaai/p-video-2-pro");
});

test("a rewrite that changes a spoken line is not used", async () => {
  reset({ fail: blockKeys(":d7"), rewrite: (body) => body.prompt.replace("Cookies are mine tonight.", "Snacks are mine."),
    heard: [said("Cookies are mine tonight.")] });
  await run(3);
  assert.deepEqual(keys(), ["ai-film:shot-03:r0:d7", "ai-film:shot-03:r0:d7:safe-pro"]);
  assert.match(globalThis.__shot.runs[1].input.prompt, /Cookies are mine tonight\./);
});

test("no references: base then rewrite only; both blocked → still", async () => {
  reset({ fail: () => BLOCKED });
  const result = await run(4);
  assert.deepEqual(keys(), ["ai-film:shot-04:r0:d6", "ai-film:shot-04:r0:d6:safe"]);
  assert.ok(globalThis.__shot.runs.every((r) => r.modelId === "prunaai/p-video-2-pro"));
  assert.equal(result.still, true);
});

test("resume: a recorded later rung skips the rungs already blocked; a failed lookup starts from the top", async () => {
  reset({ ledger: ["ai-film:shot-03:r0:d7:safe-pro"], heard: [said("Cookies are mine tonight.")] });
  await run(3);
  assert.deepEqual(keys(), ["ai-film:shot-03:r0:d7:safe-pro"]);
  reset({ heard: [said("Cookies are mine tonight.")] });
  globalThis.__shot.ledgerThrows = true;
  await run(3);
  assert.deepEqual(keys(), ["ai-film:shot-03:r0:d7"]);
});

test("other provider errors still fail the step as before (never swallowed)", async () => {
  reset({ fail: () => "Pruna P-Video 2 Pro Reference request failed: 500 upstream" });
  await assert.rejects(run(3), /500 upstream/);
  assert.deepEqual(keys(), ["ai-film:shot-03:r0:d7"]);
});

test("audio re-roll blocked: the first take is kept", async () => {
  reset({ fail: blockKeys(":r1:d7", ":safe", ":safe-pro"), heard: [said("something else entirely")] });
  const result = await run(3);
  assert.equal(result.still, undefined);
  assert.match(result.videoUrl, /film-shot-03\.mp4/);
});

// ---------- persistence: stills and the cap ----------
globalThis.__db = { updates: [] };
const persistence = await loadScriptModule("lib/video-generations/persist.ts", [{
  name: "db",
  setup(build) {
    build.onResolve({ filter: /^@\/lib\/supabase\/admin$/ }, () => ({ path: "db", namespace: "mock" }));
    build.onLoad({ filter: /.*/, namespace: "mock" }, () => ({ contents: `export function createAdminClient() {
      const q = { update(data) { globalThis.__db.updates.push(data); return q; }, eq() { return q; },
        then(resolve) { return Promise.resolve({ error: null }).then(resolve); } }; return { from() { return q; } }; }`, loader: "js" }));
  },
}]);
const errors = await loadScriptModule("lib/video-workflow/errors.ts");
const userFacing = await loadScriptModule("lib/video-workflow/user-facing-error.ts");

const script = (count) => ({ title: "T", fullVoiceoverScript: "", scenes: Array.from({ length: count }, (_, i) => ({
  index: i + 1, voiceover: "", imagePrompt: `shot ${i + 1}` })) });
const image = (index) => ({ sceneIndex: index, imageUrl: `https://r2.test/k${index}.webp`, objectKey: `k${index}`, predictionId: "p", modelId: "m", contentType: "image/webp" });
const clip = (index) => ({ sceneIndex: index, videoUrl: `https://r2.test/v${index}.mp4`, objectKey: `v${index}`, predictionId: "p", modelId: "m",
  contentType: "video/mp4", durationSeconds: 7, resolution: "768p" });

test("persist: a still scene keeps its keyframe, has no video and carries its planned seconds", async () => {
  const scenes = await persistence.persistImagesAndStartRendering("g", script(4), [1, 2, 3, 4].map(image),
    [clip(1), clip(2), shots.aiFilmStillShotResult({ index: 3, durationSeconds: 7 }), clip(4)]);
  assert.equal(scenes[2].video, null);
  assert.equal(scenes[2].stillSeconds, 7);
  assert.equal(scenes[2].image.url, "https://r2.test/k3.webp");
  assert.ok(scenes.filter((s) => s.index !== 3).every((s) => s.video?.url && s.stillSeconds === undefined));
});

test("persist: films without stills are unchanged (no stillSeconds anywhere)", async () => {
  const scenes = await persistence.persistImagesAndStartRendering("g", script(2), [1, 2].map(image), [clip(1), clip(2)]);
  assert.ok(scenes.every((s) => !("stillSeconds" in s) && s.video));
});

test("persist: more stills than a third of the film fails it as a refunded content-filter failure", async () => {
  assert.equal(persistence.maxAiFilmStills(4), 1);
  assert.equal(persistence.maxAiFilmStills(13), 4);
  const still = (index) => shots.aiFilmStillShotResult({ index, durationSeconds: 7 });
  let failure;
  await persistence.persistImagesAndStartRendering("g", script(4), [1, 2, 3, 4].map(image), [still(1), still(2), clip(3), clip(4)])
    .catch((error) => { failure = error; });
  assert.ok(failure, "should fail");
  assert.equal(errors.stepErrorKind(failure), "permanent");
  assert.match(userFacing.userFacingFailureMessage(failure.message), /\(code: content_filtered\)/);
  failure = null;
  await persistence.persistImagesAndStartRendering("g", script(4), [1, 2, 4].map(image), [clip(1), clip(2), still(3), clip(4)])
    .catch((error) => { failure = error; });
  assert.ok(failure, "a still with no keyframe has nothing to show");
});

// ---------- render + captions ----------
const { buildMainVideoInputProps } = await loadScriptModule("lib/remotion/build-input-props.ts");
const { EMPTY_TRANSCRIPT } = await loadScriptModule("lib/ai-film/plan-helpers.ts");
const sceneRow = (index, still) => ({ index, voiceover: "", imagePrompt: "", image: { url: `https://r2.test/k${index}.webp`, objectKey: "k", predictionId: "p", modelId: "m", contentType: "image/webp" },
  video: still ? null : { url: `https://r2.test/v${index}.mp4`, objectKey: "v", predictionId: "p", modelId: "m", contentType: "video/mp4", resolution: "768p",
    durationSeconds: 7, sourceDurationSeconds: 7.3, muted: false },
  ...(still ? { stillSeconds: 7 } : {}) });
const renderInput = (extra = {}) => ({
  aspect: "9:16", title: "T", voiceAudioUrl: "", targetDurationSeconds: 30, transcript: EMPTY_TRANSCRIPT,
  scenes: [sceneRow(1, false), sceneRow(2, true), sceneRow(3, false)],
  musicTrackId: null, musicAudioUrl: null, musicSettings: null, captionStyleId: "off", captionSettings: null,
  pipelineVersion: 2, fps: 24, hookText: null, emphasisPhrases: [], transitionSound: false, grade: null,
  transitionPreset: "off", preferSceneVideo: true, sceneTimingMode: "scene_duration", sceneSound: true, aiFilm: true, ...extra,
});

for (const [label, extra, seconds] of [["v1 planned", {}, 30], ["v2 natural", { aiFilmNatural: true }, 21], ["v3 full clips", { aiFilmFullClips: true }, 21.6]]) {
  test(`render (${label}): the still shot plays its keyframe for its planned seconds; clips are untouched`, () => {
    const props = buildMainVideoInputProps(renderInput(extra));
    assert.equal(props.durationInFrames, Math.round(seconds * 24));
    const still = props.scenes.find((scene) => scene.index === 2);
    assert.equal(still.sourceType, "image");
    assert.equal(still.stillFallback, true);
    assert.equal(still.videoUrl, null);
    assert.equal(still.imageUrl, "https://r2.test/k2.webp");
    assert.equal(still.ambientVolume, undefined);
    if (label !== "v1 planned") assert.equal((still.endFrame - still.startFrame), 7 * 24);
    for (const scene of props.scenes.filter((s) => s.index !== 2)) {
      assert.equal(scene.sourceType, "video");
      assert.equal(scene.stillFallback, undefined);
    }
  });
}

test("render: a missing clip that is not a still still fails, as before; non-AI-Film renders ignore stillSeconds", () => {
  const broken = renderInput();
  broken.scenes[1] = { ...broken.scenes[1], stillSeconds: undefined };
  assert.throws(() => buildMainVideoInputProps(broken), /missing video clips for scene\(s\): 2/);
  assert.throws(() => buildMainVideoInputProps(renderInput({ aiFilm: false })), /missing video clips/);
});

const captions = await loadScriptModule("lib/captions/final-video-transcript.ts", [{
  name: "scribe",
  setup(build) {
    build.onResolve({ filter: /elevenlabs\/speech-to-text$/ }, () => ({ path: "stt", namespace: "mock" }));
    build.onLoad({ filter: /.*/, namespace: "mock" }, () => ({ contents: `export async function transcribeAudioFromUrl(p) {
      globalThis.__heard.push(p.audioUrl); return { text: "hi there", languageCode: "en", modelId: "scribe_v2",
      words: [{ text: "hi", type: "word", start: 0.5, end: 0.9 }, { text: "there", type: "word", start: 1, end: 1.4 }], audioDurationSecs: 7 }; }`, loader: "js" }));
  },
}]);

test("captions: still shots are skipped, every clip is still heard; a real missing clip still fails", async () => {
  globalThis.__heard = [];
  const props = buildMainVideoInputProps(renderInput({ aiFilmFullClips: true }));
  const transcript = await captions.transcribeFinalSceneVideos(props, "en");
  assert.deepEqual(globalThis.__heard, ["https://r2.test/v1.mp4", "https://r2.test/v3.mp4"]);
  assert.equal(transcript.words.length, 4);
  const broken = { ...props, scenes: props.scenes.map((scene) => scene.index === 2 ? { ...scene, stillFallback: undefined } : scene) };
  await assert.rejects(captions.transcribeFinalSceneVideos(broken, "en"), /missing a final MP4 clip/);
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
  console.error(`${failed} AI Film moderation test(s) failed.`);
  process.exit(1);
}
console.log("AI Film content-filter fallbacks passed.");
