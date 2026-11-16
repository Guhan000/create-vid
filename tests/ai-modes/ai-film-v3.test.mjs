import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// AI Film quality v3: V0 (versioning), C1 (story engine + exact length) and
// C2 (rich keyframes). No network: OpenAI, the database and image generation
// are mocked. v1/v2 stay covered, unchanged, by ai-film-pipeline/quality.
const cases = [];
const test = (name, run) => cases.push({ name, run });

const quality = await loadScriptModule("lib/ai-film/quality.ts");
const durationText = await loadScriptModule("lib/ai-film/duration-text.ts");
const timing = await loadScriptModule("lib/ai-film/v3-timing.ts");
const continuity = await loadScriptModule("lib/ai-film/continuity.ts");
const helpers = await loadScriptModule("lib/ai-film/plan-helpers.ts");
const flux = await loadScriptModule("lib/replicate/flux-schnell.ts");

// The v3 planner with OpenAI mocked: each call takes the next queued answer.
globalThis.__openai = { queue: [], calls: [] };
const openAiMock = {
  name: "openai-mock",
  setup(build) {
    build.onResolve({ filter: /^@\/lib\/analytics\/ai-observability$/ }, () => ({ path: "ai-observability", namespace: "mock" }));
    build.onLoad({ filter: /^ai-observability$/, namespace: "mock" }, () => ({
      contents: `export function createObservedOpenAI() { return { chat: { completions: { create: async (request) => {
        globalThis.__openai.calls.push(request);
        const next = globalThis.__openai.queue.shift();
        if (next instanceof Error) throw next;
        return { choices: [{ finish_reason: "stop", message: { content: next ?? null } }] };
      } } } }; }`,
      loader: "js",
    }));
  },
};
const v3 = await loadScriptModule("lib/ai-film/v3-plan.ts", [openAiMock]);
const estimate = await loadScriptModule("lib/video-script/estimate-duration.ts", [openAiMock]);

const SETTINGS = { sound: "dialogue", references: [], language: "en-US" };
const input = (extra = {}) => ({ prompt: "A late-night radio host gets a call from someone inside her studio.", durationSeconds: 60,
  aspect: "9:16", settings: SETTINGS, styleLabel: "Cinematic", ...extra });
const sum = (shots) => shots.reduce((total, shot) => total + shot.durationSeconds, 0);

// ---------- V0: versions ----------
test("V0: v3 is opt-in; versions are read from the stamp; v2 stays strictly v2", () => {
  assert.equal(quality.aiFilmQualityV3Enabled({}), false);
  assert.equal(quality.aiFilmQualityV3Enabled({ AI_FILM_QUALITY_V3: "true" }), true);
  assert.equal(quality.plannedQualityVersion({}), 2, "today's prod default: v2");
  assert.equal(quality.plannedQualityVersion({ AI_FILM_QUALITY_V3: "true" }), 3);
  assert.equal(quality.plannedQualityVersion({ AI_FILM_QUALITY_V2: "false" }), 1);
  assert.equal(quality.plannedQualityVersion({ AI_FILM_QUALITY_V3: "true", AI_FILM_QUALITY_V2: "false" }), 3);
  assert.equal(quality.aiFilmQualityVersion({ quality: "v3" }), 3);
  assert.equal(quality.aiFilmQualityVersion({ quality: "v2" }), 2);
  assert.equal(quality.aiFilmQualityVersion({}), 1);
  assert.equal(quality.isQualityV2Plan({ quality: "v3" }), false, "v3 never takes v2 paths by accident");
  assert.equal(quality.isQualityV3Plan({ quality: "v3" }), true);
});

// ---------- C1: length asked in the prompt ----------
test("C1 length: lengths in many languages; story time and decades ignored; longest wins; cap 90", () => {
  const tier = durationText.aiFilmExplicitDurationTier;
  assert.equal(tier("Erstelle einen etwa 60 Sekunden langen Film. In den ersten zwei Sekunden …"), 60);
  assert.equal(tier("un video de 90 segundos"), 90);
  assert.equal(tier("une minute, pas plus"), 60);
  assert.equal(tier("eine Minute"), 60);
  assert.equal(tier("30-second horror short"), 30);
  assert.equal(tier("a one minute film where 5 seconds later he runs"), 60);
  assert.equal(tier("2 minutes long"), 90);
  assert.equal(tier("In den ersten 2 Sekunden erscheint Text"), null);
  assert.equal(tier("set in the 1990s"), null);
  assert.equal(tier("no length here"), null);
});

test("C1 length: Auto uses the multilingual reader for AI Film only; other modes keep the English one", async () => {
  const result = await estimate.estimateVideoDuration({ prompt: "Ein etwa 90 Sekunden langer Film über zwei Brüder", scriptMode: false, mode: "ai_film" });
  assert.deepEqual(result, { durationSeconds: 90, source: "explicit" });
  assert.equal(estimate.explicitDurationTier("Ein etwa 90 Sekunden langer Film"), null, "shared English parser unchanged");
});

// ---------- C1: exact length ----------
test("C1 timing: 5-14s shots summing to EXACTLY 30/60/90; spoken shots get what their line needs", () => {
  const words = (n) => Array.from({ length: n }, (_, i) => `w${i}`).join(" ");
  for (const target of [30, 60, 90]) {
    const { min, max, suggested } = timing.v3ShotCountRange(target);
    assert.ok(min <= suggested && suggested <= max);
    for (let count = min; count <= max; count += 1) {
      const shots = Array.from({ length: count }, (_, i) => ({ proposed: 5 + (i % 4), line: i % 2 ? words(8 + (i % 6)) : null }));
      const durations = timing.exactShotDurations(shots, target);
      assert.equal(durations.reduce((a, b) => a + b, 0), target, `${target}s / ${count} shots`);
      assert.ok(durations.every((d) => d >= 5 && d <= 14), JSON.stringify(durations));
    }
  }
  const durations = timing.exactShotDurations([{ proposed: 5, line: words(12) }, { proposed: 5, line: null }, { proposed: 5, line: words(5) }], 30);
  assert.ok(durations[0] >= timing.v3SecondsForLine(words(12)));
  assert.equal(durations[1], 14, "spare seconds go to the silent beat first, not into a line");
  assert.equal(timing.v3SecondsForLine(words(20)), 14);
  assert.equal(timing.v3SecondsForLine(words(21)), null, "longer than a 14s shot");
  assert.throws(() => timing.exactShotDurations([{ proposed: 5, line: null }], 60), /can't fill/);
});

// ---------- C1: language ----------
test("C1 language: the prompt's language wins over the picker; same base keeps the picker's region; unknown → picker", () => {
  assert.equal(v3.resolveDialogueLanguage("de-DE", "en-US"), "de-DE");
  assert.equal(v3.resolveDialogueLanguage("de", "en-US"), "de");
  assert.equal(v3.resolveDialogueLanguage("en", "en-GB"), "en-GB");
  assert.equal(v3.resolveDialogueLanguage("klingon", "ta-IN"), "ta-IN");
  assert.equal(v3.resolveDialogueLanguage("", "fr-FR"), "fr-FR");
});

// ---------- C1/C2: the two-pass planner ----------
const STORY = (extra = {}) => JSON.stringify({
  title: "Live At 2 A.M.", logline: "A host takes a call. The caller is inside.", dialogueLanguage: "en-US", condensed: false,
  mood: "Suspense", score: "Low pulsing synth drone with sparse piano, slow and tense", hookText: "", endCardText: "Who was calling?",
  cast: [{ name: "Dana", look: "40s, curly dark hair, navy blazer, headset", voice: "warm low female voice, calm" },
    { name: "Theo", look: "20s, hoodie, pale", voice: "thin young male voice, whispering" }],
  locations: [{ id: "studio", description: "late-night radio studio, red ON AIR sign, rain on the window" }],
  props: [{ id: "phone", description: "black smartphone with a cracked screen" }],
  beats: [
    { purpose: "hook", action: "Dana answers the glowing phone line on air.", lines: [{ speaker: "Dana", line: "You're live, Theo. What kept you up tonight?", delivery: "warm" }], onScreenText: "" },
    { purpose: "build", action: "Theo whispers from a dark room.", lines: [{ speaker: "Theo", line: "Someone keeps calling my phone from your studio.", delivery: "whispered, scared" }], onScreenText: "" },
    { purpose: "climax", action: "A shadow moves behind Dana's glass.", lines: [{ speaker: "Theo", line: "Then who is standing behind you?", delivery: "terrified" }], onScreenText: "" },
    { purpose: "ending", action: "Dana slowly turns; the studio door is open.", lines: [], onScreenText: "" },
  ], ...extra });
const KEYFRAME = { scene: "Radio studio at 2 a.m.", subjects: [{ description: "Dana, 40s", wardrobe: "navy blazer, headset", expression: "tense", pose: "hand on fader", position: "right third" }],
  background: "foam panels, ON AIR sign, coffee mug", lighting: "red practical glow, blue fill", color_palette: ["teal", "amber"], mood: "tense",
  style: "photoreal cinematic still", composition: "vertical, layered", camera: { angle: "low", distance: "medium close-up", lens_mm: 35, f_number: "f/2", iso: 800, focus: "eyes" } };
const SHOT = (extra = {}) => ({ durationSeconds: 7, refIds: [], keyframe: KEYFRAME, motionPrompt: "She freezes, then leans in.", camera: "slow push-in",
  speaker: "", line: "", delivery: "", sound: "rain, hum", onScreenText: "", castNames: ["Dana"], locationId: "studio", propIds: [], ...extra });
const SHOTS = (shots) => JSON.stringify({ voiceCards: [], shots });

test("C1/C2 planner: story then shots; exact length; lines word for word; rich keyframe kept; plan stamped v3", async () => {
  globalThis.__openai = { calls: [], queue: [STORY(), SHOTS([
    SHOT({ speaker: "Dana", line: "You're live, Theo. What kept you up tonight?", delivery: "warm" }),
    SHOT({ speaker: "Theo", line: "Someone keeps calling my phone from your studio.", delivery: "whispered", castNames: ["Theo"] }),
    SHOT({ durationSeconds: 6, motionPrompt: "A shadow crosses the glass." }),
    SHOT({ speaker: "Theo", line: "Then who is standing behind you?", delivery: "terrified", castNames: ["Theo"] }),
    SHOT({ durationSeconds: 8, motionPrompt: "Dana turns; the door is open.", propIds: ["phone"] }),
  ])] };
  const plan = await v3.planAiFilmV3(input());
  assert.equal(plan.quality, "v3");
  assert.equal(plan.source, "model");
  assert.equal(sum(plan.shots), 60, "exactly the picked length");
  assert.ok(plan.shots.length >= timing.v3ShotCountRange(60).min);
  assert.ok(plan.shots.every((shot) => shot.durationSeconds >= 5 && shot.durationSeconds <= 14));
  assert.deepEqual(plan.shots.filter((shot) => shot.dialogue).map((shot) => shot.dialogue.line),
    ["You're live, Theo. What kept you up tonight?", "Someone keeps calling my phone from your studio.", "Then who is standing behind you?"]);
  assert.equal(plan.shots[0].keyframe.background, "foam panels, ON AIR sign, coffee mug");
  assert.match(plan.shots[0].keyframePrompt, /Background: foam panels/);
  assert.equal(plan.language, "en-US");
  assert.equal(plan.targetSeconds, 60);
  assert.equal(plan.mood, "Suspense");
  assert.match(plan.score, /synth drone/);
  assert.equal(plan.endCardText, "Who was calling?");
  assert.deepEqual(plan.cast.map((member) => member.name), ["Dana", "Theo"]);
  assert.equal(plan.voiceCards.Dana, "warm low female voice, calm");
  assert.equal(plan.story.beats.length, 4);
  const [storyCall, shotCall] = globalThis.__openai.calls;
  assert.equal(storyCall.response_format.json_schema.name, "ai_film_story_v3");
  assert.match(storyCall.messages[0].content, /LENGTH: the finished film is 60 seconds/);
  assert.match(storyCall.messages[0].content, /A SHORT OR VAGUE BRIEF: develop it/);
  assert.match(storyCall.messages[0].content, /keep every line the user wrote, word for word/);
  assert.equal(shotCall.response_format.json_schema.name, "ai_film_shots_v3");
  assert.match(shotCall.messages[0].content, /summing to EXACTLY 60/);
  assert.match(shotCall.messages[0].content, /GRAND AND RICH, NEVER MINIMAL/);
});

test("C1 language: a German brief makes a German film; the shot planner and voice cards follow it", async () => {
  globalThis.__openai = { calls: [], queue: [STORY({ dialogueLanguage: "de-DE" }), SHOTS([SHOT({ speaker: "Dana", line: "Du bist live.", delivery: "warm" }), SHOT(), SHOT(), SHOT(), SHOT(), SHOT(), SHOT(), SHOT()])] };
  const plan = await v3.planAiFilmV3(input({ prompt: "Ein Radiofilm auf Deutsch, etwa 60 Sekunden." }));
  assert.equal(plan.language, "de-DE");
  assert.match(globalThis.__openai.calls[1].messages[0].content, /in German/);
  assert.match(plan.voiceCards.Dana, /German/);
});

test("C1 fill: too few shots are split and too many trimmed; still exactly 30/60/90", async () => {
  for (const target of [30, 60, 90]) {
    globalThis.__openai = { calls: [], queue: [STORY(), SHOTS([SHOT({ durationSeconds: 14 }), SHOT({ speaker: "Dana", line: "Hello there.", durationSeconds: 5 })])] };
    const short = await v3.planAiFilmV3(input({ durationSeconds: target }));
    assert.equal(sum(short.shots), target, `split ${target}`);
    assert.ok(short.shots.length >= timing.v3ShotCountRange(target).min);
    globalThis.__openai = { calls: [], queue: [STORY(), SHOTS(Array.from({ length: 25 }, (_, i) => SHOT({ durationSeconds: 5, ...(i % 3 ? {} : { speaker: "Dana", line: `Line ${i}.` }) })))] };
    const long = await v3.planAiFilmV3(input({ durationSeconds: target }));
    assert.equal(sum(long.shots), target, `trim ${target}`);
    assert.ok(long.shots.length <= timing.v3ShotCountRange(target).max);
  }
});

test("C1 fallbacks: the shot planner fails → a plan from the story; both fail → the basic plan; always exact and v3", async () => {
  globalThis.__openai = { calls: [], queue: [STORY(), new Error("timeout")] };
  const fromStory = await v3.planAiFilmV3(input());
  assert.equal(fromStory.source, "fallback");
  assert.equal(fromStory.quality, "v3");
  assert.equal(sum(fromStory.shots), 60);
  assert.ok(fromStory.shots.some((shot) => shot.dialogue?.line === "Then who is standing behind you?"));
  globalThis.__openai = { calls: [], queue: [new Error("down"), new Error("down"), new Error("down")] };
  const basic = await v3.planAiFilmV3(input({ durationSeconds: 90 }));
  assert.equal(basic.quality, "v3");
  assert.equal(sum(basic.shots), 90);
  assert.equal(basic.language, "en-US");
});

test("C1 sound-only films: no lines anywhere, even if the model writes some", async () => {
  globalThis.__openai = { calls: [], queue: [STORY(), SHOTS(Array.from({ length: 5 }, () => SHOT({ speaker: "Dana", line: "Should not be spoken." })))] };
  const plan = await v3.planAiFilmV3(input({ durationSeconds: 30, settings: { ...SETTINGS, sound: "ambient" } }));
  assert.ok(plan.shots.every((shot) => shot.dialogue === null));
  assert.ok(plan.story.beats.every((beat) => beat.lines.length === 0));
  assert.equal(sum(plan.shots), 30);
  assert.match(globalThis.__openai.calls[0].messages[0].content, /NO DIALOGUE/);
});

test("C1 story cleaning: unusable output gives null; lines without a speaker are dropped", () => {
  assert.equal(v3.reconcileStory({ beats: [] }, input()), null);
  const cleaned = v3.reconcileStory(JSON.parse(STORY({ beats: [{ purpose: "nonsense", action: "x", lines: [{ speaker: "", line: "orphan", delivery: "" }], onScreenText: "" }] })), input());
  assert.equal(cleaned.story.beats[0].purpose, "build");
  assert.deepEqual(cleaned.story.beats[0].lines, []);
  assert.deepEqual(v3.spokenBudget(60, "en-US"), { min: 43, max: 62 });
});

test("C2 keyframe spec: cleaned and capped; numbers clamped; a missing scene falls back to the shot's text", () => {
  const spec = v3.sanitizeKeyframe({ subjects: [{ description: "" }, { description: "A cat", pose: "sitting" }], camera: { lens_mm: 9999, iso: "x" }, color_palette: ["red", 4] }, "fallback scene");
  assert.equal(spec.scene, "fallback scene");
  assert.equal(spec.subjects.length, 1);
  assert.equal(spec.camera.lens_mm, 200);
  assert.equal(spec.camera.iso, 400);
  assert.deepEqual(spec.color_palette, ["red"]);
});

// ---------- C2: continuity + keyframe prompt ----------
const v3Plan = (extra = {}) => ({ version: 1, title: "T", synopsis: "S", voiceCards: {}, recurringSubject: null, sheet: null, source: "model", quality: "v3",
  cast: [{ name: "Dana", look: "navy blazer" }], locations: [{ id: "studio", description: "radio studio" }], props: [{ id: "phone", description: "black phone" }],
  styleDirection: "Apply visual style: Cinematic.",
  shots: [1, 2, 3].map((index) => ({ index, durationSeconds: 7, refIds: [], keyframe: KEYFRAME, keyframePrompt: "flat", motionPrompt: "m", camera: "c",
    dialogue: null, sound: "s", castNames: ["Dana"], locationId: "studio", propIds: index === 1 ? ["phone"] : [] })), ...extra });
const NO_REFS = { version: 1, quality: "high", sound: "dialogue", voiceStyle: "natural", references: [], seriesFromId: null, language: "en-US" };

test("C2 anchors: v3 draws clean single-view cutouts and rich plates; v2 keeps its original sheet prompt", () => {
  const plan = v3Plan({ shots: [...v3Plan().shots, { ...v3Plan().shots[0], index: 4 }] });
  const picked = continuity.aiFilmAnchorCandidates(plan, NO_REFS, "9:16");
  const cast = picked.find((item) => item.kind === "cast");
  assert.equal(cast.aspect, "9:16");
  assert.match(cast.prompt, /Full-body reference photo of Dana/);
  assert.match(cast.prompt, /One person only/);
  assert.doesNotMatch(cast.prompt, /twice side by side/);
  assert.match(picked.find((item) => item.kind === "location").prompt, /Rich, detailed and lived-in/);
  const v2 = continuity.aiFilmAnchorCandidates({ ...plan, quality: "v2" }, NO_REFS, "9:16");
  assert.match(v2.find((item) => item.kind === "cast").prompt, /twice side by side/, "v2 unchanged");
  assert.equal(v2.find((item) => item.kind === "cast").aspect, "16:9");
});

test("C2 keyframe images: user references first, then cast/place/object; at most 3; previous-episode frames without references", () => {
  const anchors = [{ kind: "cast", id: "Dana", imageUrl: "https://a/dana.png" }, { kind: "location", id: "studio", imageUrl: "https://a/studio.png" },
    { kind: "prop", id: "phone", imageUrl: "https://a/phone.png" }];
  const plan = v3Plan({ anchors });
  assert.deepEqual(helpers.aiFilmKeyframeReferences(plan.shots[0], plan, NO_REFS), ["https://a/dana.png", "https://a/studio.png", "https://a/phone.png"]);
  const withRef = { ...NO_REFS, references: [{ id: "ref-1", role: "character", name: "Dana", objectKey: "k", url: "https://ref/1.png" }] };
  const refs = helpers.aiFilmKeyframeReferences({ ...plan.shots[0], refIds: ["ref-1"] }, plan, withRef);
  assert.equal(refs.length, 3);
  assert.equal(refs[0], "https://ref/1.png");
  const episode = { ...plan, anchors: [], series: { fromId: "x", images: ["https://prev/1.png", "https://prev/2.png", "https://prev/3.png"] } };
  assert.deepEqual(helpers.aiFilmKeyframeReferences(plan.shots[1], episode, NO_REFS), ["https://prev/1.png", "https://prev/2.png"]);
});

test("C2 keyframe prompt: FLUX.2 JSON with the rich spec, references, style; no generic wrapper text", () => {
  const plan = v3Plan({ anchors: [{ kind: "cast", id: "Dana", imageUrl: "https://a/dana.png" }] });
  const prompt = helpers.aiFilmKeyframePrompt(plan.shots[1], plan, NO_REFS);
  const body = JSON.parse(prompt);
  assert.equal(body.scene, KEYFRAME.scene);
  assert.equal(body.camera.lens_mm, 35);
  assert.match(body.reference_images, /image 1 is Dana \(full-body reference\)/);
  assert.equal(body.style_direction, "Apply visual style: Cinematic.");
  assert.match(body.text_in_image, /no captions/);
  assert.doesNotMatch(prompt, /continuous AI-generated short-form video sequence|breathing room for captions/);
  assert.equal(helpers.AI_FILM_V3_KEYFRAME_RESOLUTION, "2 MP");
  assert.equal(helpers.aiFilmPlanLanguage({ language: "de-DE" }, NO_REFS), "de-DE");
  assert.equal(helpers.aiFilmPlanLanguage({}, NO_REFS), "en-US", "older plans: the settings' language");
});

test("C2 FLUX: a per-call resolution wins; without one the input is exactly as before", () => {
  const base = { modelId: "black-forest-labs/flux-2-pro", prompt: "p", aspectRatio: "9:16", outputFormat: "webp", env: {} };
  assert.equal(flux.buildFluxInput({ ...base, resolution: "2 MP" }).resolution, "2 MP");
  assert.equal("resolution" in flux.buildFluxInput(base), false, "unchanged default");
  assert.equal(flux.buildFluxInput({ ...base, env: { VIDEO_FLUX2_RESOLUTION: "1 MP" } }).resolution, "1 MP", "env still works");
  assert.equal("resolution" in flux.buildFluxInput({ ...base, modelId: "black-forest-labs/flux-schnell", resolution: "2 MP" }), false);
});

// ---------- prepare: v3 path behind the switch ----------
globalThis.__prep = {};
const prepMocks = {
  name: "prep-mocks",
  setup(b) {
    const mocks = {
      "@/lib/supabase/admin": `export function createAdminClient() {
        const q = { select() { return q; }, eq() { return q; }, is() { return q; },
          single: async () => ({ data: globalThis.__prep.row(), error: null }),
          maybeSingle: async () => ({ data: null, error: null }),
          update(values) { globalThis.__prep.updates.push(values);
            if (values.ai_film_plan && !globalThis.__prep.stored) globalThis.__prep.stored = values.ai_film_plan;
            return q; },
          then(resolve) { resolve({ error: null }); } };
        return { from() { return q; } }; }`,
      "@/lib/scene-images/persist-scene-image": `export const composeStyledImagePrompt = (p) => "WRAPPED:" + p;
        export async function generateAndPersistSceneImage(p) { (globalThis.__prep.images ??= []).push(p);
          return { imageUrl: "https://img.test/" + p.jobLabel + ".png", objectKey: "k", predictionId: "p", modelId: "m", contentType: "image/png" }; }`,
      "./plan": `export async function planAiFilm(input) { globalThis.__prep.called = "v2"; globalThis.__prep.planInput = input;
        return { version: 1, title: "T", synopsis: "S", voiceCards: {}, recurringSubject: null, sheet: null, source: "model",
          shots: [{ index: 1, durationSeconds: 30, refIds: [], keyframePrompt: "k", motionPrompt: "m", camera: "c", dialogue: null, sound: "s" }] }; }`,
      "./v3-plan": `export async function planAiFilmV3(input) { globalThis.__prep.called = "v3"; globalThis.__prep.planInput = input;
        return { version: 1, title: "T3", synopsis: "S", voiceCards: {}, recurringSubject: null, sheet: null, source: "model", quality: "v3",
          language: "de-DE", targetSeconds: 30, cast: [{ name: "Dana", look: "blazer" }], locations: [], props: [],
          shots: [1, 2].map((index) => ({ index, durationSeconds: 15, refIds: [], keyframePrompt: "k", motionPrompt: "m", camera: "c", dialogue: null, sound: "s", castNames: ["Dana"] })) }; }`,
    };
    b.onResolve({ filter: /^(@\/lib\/supabase\/admin|@\/lib\/scene-images\/persist-scene-image|\.\/plan|\.\/v3-plan)$/ }, (a) =>
      (a.path === "./plan" || a.path === "./v3-plan") && !a.importer.endsWith("prepare.ts") ? undefined : ({ path: a.path, namespace: "mock" }));
    b.onLoad({ filter: /.*/, namespace: "mock" }, (a) => ({ contents: mocks[a.path], loader: "js" }));
  },
};
const prep = await loadScriptModule("lib/ai-film/prepare.ts", [prepMocks]);
const prepRow = () => ({ user_id: "u", prompt: "A radio host", duration_seconds: 30, aspect: "9:16", video_style: "cinematic",
  generator_family: "ai_film", ai_film_settings: { references: [] }, ai_film_plan: globalThis.__prep.stored ?? null });

test("prepare: AI_FILM_QUALITY_V3=true plans with the v3 engine (style direction, no library score, clean anchors); off = v2 as today", async () => {
  const saved = { v3: process.env.AI_FILM_QUALITY_V3, music: process.env.MUSIC_LIBRARY_BASE_URL };
  try {
    process.env.MUSIC_LIBRARY_BASE_URL = "https://music.test";
    process.env.AI_FILM_QUALITY_V3 = "true";
    globalThis.__prep = { updates: [], images: [], row: prepRow };
    const plan = await prep.prepareAiFilmPlan({ generationId: "g" });
    assert.equal(globalThis.__prep.called, "v3");
    assert.equal(plan.quality, "v3");
    assert.equal("music" in plan, false, "v3: the model's own music, no library score");
    assert.ok(typeof plan.styleDirection === "string" && plan.styleDirection.length > 0);
    assert.equal(globalThis.__prep.updates[0].ai_film_plan.quality, "v3");
    const anchor = globalThis.__prep.images.find((image) => image.jobLabel === "ai-film-anchor-cast-dana");
    assert.ok(anchor, "cast cutout drawn");
    assert.doesNotMatch(anchor.prompt, /^WRAPPED:/, "no generic video-frame wrapper on v3 anchors");
    assert.match(anchor.prompt, /Full-body reference photo/);

    delete process.env.AI_FILM_QUALITY_V3;
    globalThis.__prep = { updates: [], images: [], row: prepRow };
    const older = await prep.prepareAiFilmPlan({ generationId: "g" });
    assert.equal(globalThis.__prep.called, "v2");
    assert.equal(older.quality, "v2");
    assert.equal(globalThis.__prep.planInput.qualityV2, true);
  } finally {
    for (const [key, value] of [["AI_FILM_QUALITY_V3", saved.v3], ["MUSIC_LIBRARY_BASE_URL", saved.music]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

// =====================================================================
// C5: mode + upsampler
// =====================================================================
const video = await loadScriptModule("lib/ai-film/v3-video.ts");
const pruna = await loadScriptModule("lib/replicate/pruna-v2.ts");
const costs = await loadScriptModule("lib/billing/provider-costs.ts");
const costRows = await loadScriptModule("lib/video-generations/provider-cost.ts", [{
  name: "cost-mocks",
  setup(b) {
    b.onResolve({ filter: /^@\/lib\/(supabase\/admin|analytics\/server-capture)$/ }, (a) => ({ path: a.path, namespace: "mock" }));
    b.onLoad({ filter: /.*/, namespace: "mock" }, () => ({ contents: "export const createAdminClient = () => ({}); export const captureServerEvents = async () => {};", loader: "js" }));
  },
}]);

test("C5 mode: High → speed; Ultra → quality on Pro, speed on Reference; AI_FILM_VIDEO_MODE overrides", () => {
  assert.equal(video.aiFilmV3VideoMode("high", "pro", {}), "speed");
  assert.equal(video.aiFilmV3VideoMode("high", "reference", {}), "speed");
  assert.equal(video.aiFilmV3VideoMode("ultra_high", "pro", {}), "quality");
  assert.equal(video.aiFilmV3VideoMode("ultra_high", "reference", {}), "speed", "no quality mode on the reference model");
  assert.equal(video.aiFilmV3VideoMode("high", "pro", { AI_FILM_VIDEO_MODE: "cost" }), "cost");
  assert.equal(video.aiFilmV3VideoMode("high", "pro", { AI_FILM_VIDEO_MODE: "quality" }), "quality");
  assert.equal(video.aiFilmV3VideoMode("high", "reference", { AI_FILM_VIDEO_MODE: "quality" }), "speed");
  assert.equal(video.aiFilmV3VideoMode("ultra_high", "pro", { AI_FILM_VIDEO_MODE: "nonsense" }), "quality");
});

test("C5 builders: mode defaults to cost (every other mode unchanged); speed/quality only when asked", () => {
  const pro = { prompt: "p", imageUrl: "https://k", durationSeconds: 7, aspect: "9:16", env: {} };
  assert.equal(pruna.buildPVideo2ProInput(pro).mode, "cost");
  assert.equal(pruna.buildPVideo2ProInput({ ...pro, mode: "speed" }).mode, "speed");
  assert.equal(pruna.buildPVideo2ProInput({ ...pro, mode: "quality" }).mode, "quality");
  const ref = { prompt: "p", firstFrameUrl: "https://k", referenceImageUrls: ["https://r"], durationSeconds: 7, aspect: "9:16", env: {} };
  assert.equal(pruna.buildPVideo2ProReferenceInput(ref).mode, "cost");
  assert.equal(pruna.buildPVideo2ProReferenceInput({ ...ref, mode: "speed" }).mode, "speed");
});

test("C5 cost tracking: speed/quality clips price at their mode; reference images split cost vs speed (reporting only)", () => {
  const scene = (index, video) => ({ index, voiceover: "", imagePrompt: "", image: null, video });
  const row = { scenes: [
    scene(1, { modelId: "prunaai/p-video-2-pro", resolution: "768p", durationSeconds: 7, sourceDurationSeconds: 7.29, providerMode: "quality" }),
    scene(2, { modelId: "prunaai/p-video-2-pro-reference", resolution: "768p", durationSeconds: 5, sourceDurationSeconds: 5.17, providerMode: "speed", referenceImages: 2 }),
    scene(3, { modelId: "prunaai/p-video-2-pro-reference", resolution: "768p", durationSeconds: 5, sourceDurationSeconds: 5.17, referenceImages: 2 }),
  ], transcript: null, video_duration_secs: 17 };
  const input = costRows.providerCostInputFromRow(row, []);
  assert.deepEqual(input.videoClips.map((clip) => clip.resolution), ["768p-quality", "768p-speed", "768p"]);
  assert.equal(input.referenceImages, 2);
  assert.equal(input.referenceImagesSpeed, 2);
  const report = costs.computeProviderCost(input);
  assert.deepEqual(report.unpricedModels, []);
  const refs = report.lines.find((line) => line.key === "reference_images");
  assert.equal(refs.quantity, 4);
  assert.equal(refs.costUsd, 0.03, "2 × $0.005 + 2 × $0.01");
  const cheap = costs.computeProviderCost({ ...input, referenceImagesSpeed: 0 });
  assert.equal(cheap.lines.find((line) => line.key === "reference_images").unitPrice, 0.005, "cost-only reporting unchanged");
});

// =====================================================================
// C4: Pruna-native clip prompts with the film's own music
// =====================================================================
const C4_SETTINGS = { references: [], language: "en-US", voiceStyle: "natural", sound: "dialogue" };
const c4Shot = (extra = {}) => ({ index: 2, durationSeconds: 7, refIds: [], keyframePrompt: "k", motionPrompt: "Dana freezes, then slowly turns toward the dark glass",
  camera: "slow push-in", dialogue: { speaker: "Dana", line: "That's impossible. I'm alone here.", delivery: "whispered, frightened" }, sound: "Rain on the window, a faint knock", ...extra });
const c4Prompt = (extra = {}) => video.buildAiFilmV3ShotPrompt({ shot: c4Shot(), plan: { voiceCards: { Dana: "warm low female voice" }, score: "Low synth drone with sparse piano" },
  settings: C4_SETTINGS, styleLabel: "Cinematic", referenceIds: [], speakerName: (speaker) => speaker, ...extra });

test("C4 prompt: Pruna's format: first frame, action, <d>[Language] line</d>, one continuous shot, sound design, the film's score", () => {
  const prompt = c4Prompt();
  assert.ok(prompt.startsWith("Use the provided image as the exact first frame."));
  assert.match(prompt, /Dana freezes, then slowly turns toward the dark glass\./);
  assert.match(prompt, /Dana, warm low female voice, says, whispered, frightened: <d>\[English\] That's impossible\. I'm alone here\.<\/d>/);
  assert.match(prompt, /Shoot it as one continuous slow push-in shot, in a Cinematic style\./);
  assert.match(prompt, /Sound design: Rain on the window, a faint knock\./);
  assert.match(prompt, /Music: Low synth drone with sparse piano\./);
  for (const old of [/No background music/, /Keep every character/, /mouth moves in exact sync/, /says nothing else/, /first second/]) assert.doesNotMatch(prompt, old);
});

test("C4 prompt: music off, Expressive delivery, German tag, sound-only and crowd shots, references by position", () => {
  assert.match(c4Prompt({ settings: { ...C4_SETTINGS, music: false } }), /No music, just the natural sound of the scene\./);
  assert.match(c4Prompt({ plan: { voiceCards: {}, score: "" } }), /No music, just/, "no score written: no music");
  assert.match(c4Prompt({ settings: { ...C4_SETTINGS, voiceStyle: "expressive" } }), /whispered, frightened, with heightened, emotional, expressive delivery: <d>/);
  assert.match(c4Prompt({ settings: { ...C4_SETTINGS, language: "de-DE" } }), /<d>\[German\] /);
  assert.match(c4Prompt({ shot: c4Shot({ dialogue: null }) }), /Nobody speaks\./);
  assert.doesNotMatch(c4Prompt({ shot: c4Shot({ dialogue: null, sound: "Ten skeletons screaming together" }) }), /Nobody speaks/);
  assert.doesNotMatch(c4Prompt({ settings: { ...C4_SETTINGS, sound: "ambient" } }), /<d>/, "sound-only films never speak");
  const refs = [{ id: "ref-1", role: "character", name: "Dana", url: "https://r/1" }, { id: "ref-2", role: "place", name: "", url: "https://r/2" }];
  assert.match(c4Prompt({ settings: { ...C4_SETTINGS, references: refs }, referenceIds: ["ref-1", "ref-2"] }),
    /Dana is the character from the first image; the place is the place from the second image; keep each one's exact look\./);
});

// =====================================================================
// C3: full clips, end-card overlay
// =====================================================================
const renderProps = await loadScriptModule("lib/remotion/build-input-props.ts");
const fullScene = (index, seconds, extra = {}) => ({ index, voiceover: "", imagePrompt: "", image: { url: `https://img/${index}.png` },
  video: { url: `https://clip/${index}.mp4`, durationSeconds: seconds, sourceDurationSeconds: seconds + 0.29, muted: false, ...extra } });
const fullRender = (extra = {}) => ({ aspect: "9:16", title: "T", voiceAudioUrl: "", targetDurationSeconds: 30, transcript: helpers.EMPTY_TRANSCRIPT,
  scenes: [fullScene(1, 7, { playWindow: { startSec: 1.8, endSec: 5.3, speechStartSec: 2.1, speechEndSec: 4.6 } }), fullScene(2, 6), fullScene(3, 5)],
  musicTrackId: null, musicAudioUrl: null, musicSettings: null, captionStyleId: "off", captionSettings: null, pipelineVersion: 2, fps: 24,
  hookText: null, emphasisPhrases: [], transitionSound: false, grade: null, transitionPreset: "off", preferSceneVideo: true,
  sceneTimingMode: "scene_duration", sceneSound: true, aiFilm: true, ...extra });

test("C3 render: every clip plays in full (no trims, no freeze); length = sum of returned clips; short audio fades", () => {
  const out = renderProps.buildMainVideoInputProps(fullRender({ aiFilmFullClips: true }));
  assert.equal(out.durationInFrames, Math.round((7.29 + 6.29 + 5.29) * 24));
  assert.ok(out.scenes.every((scene) => !("videoTrimStartFrames" in scene)), "a leftover play window never trims a v3 clip");
  assert.ok(out.scenes.every((scene) => !("videoHoldFrames" in scene)));
  assert.ok(out.scenes.every((scene) => scene.videoPlaybackRate >= 0.99 && scene.audioFadeFrames === 3 && !scene.transitionIn));
  assert.equal(out.backgroundMusic, null, "the clips carry the model's own music");
  assert.equal(renderProps.aiFilmFullClipSeconds({ video: { durationSeconds: 7 } }), 7, "unknown clip length: planned seconds");
});

test("C3 cards: end card overlays the final clip's last 2.5s (nothing added); message card over its shot; hook card", () => {
  const out = renderProps.buildMainVideoInputProps(fullRender({ aiFilmFullClips: true, hookText: "One call changed everything",
    aiFilmText: { endCard: "Who was calling?", messages: [{ shotIndex: 2, text: "Unknown: I see you" }] } }));
  const total = Math.round((7.29 + 6.29 + 5.29) * 24);
  assert.equal(out.durationInFrames, total, "the end card adds no time");
  const second = out.scenes[1];
  assert.deepEqual(out.textCards, [
    { kind: "message", text: "Unknown: I see you", startFrame: second.startFrame + 6, endFrame: second.endFrame },
    { kind: "endOverlay", text: "Who was calling?", startFrame: total - 60, endFrame: total },
  ]);
  assert.equal(out.hook.text, "One call changed everything");
});

test("C3 guards: v2 natural and v1 exact renders are untouched by the new flag's absence", () => {
  const v1 = renderProps.buildMainVideoInputProps(fullRender({ aiFilmText: { endCard: "x", messages: [] } }));
  assert.equal(v1.durationInFrames, 30 * 24);
  assert.equal("textCards" in v1, false);
  const v2 = renderProps.buildMainVideoInputProps(fullRender({ aiFilmNatural: true, aiFilmText: { endCard: "End", messages: [] } }));
  assert.equal(v2.scenes[0].videoTrimStartFrames, 43, "v2 still trims to its play window");
  assert.equal(v2.textCards.at(-1).kind, "end", "v2 keeps its frozen end card");
  assert.equal(helpers.aiFilmRenderExtras({ quality: "v3", shots: [], hookText: null, endCardText: null }).aiFilmFullClips, true);
  assert.equal("musicTrackId" in helpers.aiFilmRenderExtras({ quality: "v3", shots: [], music: { trackId: "t", url: "https://m", volume: 0.2 } }), false);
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
  console.error(`${failed} AI Film v3 test(s) failed.`);
  process.exit(1);
}
console.log(`${cases.length} AI Film v3 tests passed.`);
