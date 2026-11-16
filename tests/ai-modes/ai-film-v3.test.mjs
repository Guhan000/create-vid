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

// ---------- C1/C2 + D1/D3: the two-pass planner (scene clips) ----------
const STORY = (extra = {}) => JSON.stringify({
  title: "Live At 2 A.M.", logline: "A host takes a call. The caller is inside.", dialogueLanguage: "en-US", condensed: false,
  mood: "Suspense", score: "Low pulsing synth drone with sparse piano, slow and tense", look: "photoreal noir film still, teal and amber, 35mm, low-key light",
  hookText: "", endCardText: "Who was calling?",
  cast: [{ name: "Dana", look: "40s, curly dark hair, navy blazer, headset", voice: "warm low female voice, calm" },
    { name: "Theo", look: "20s, hoodie, pale", voice: "thin young male voice, whispering" }],
  locations: [{ id: "studio", description: "late-night radio studio, red ON AIR sign, rain on the window" }],
  props: [{ id: "phone", description: "black smartphone with a cracked screen" }],
  beats: [
    { purpose: "hook", action: "Dana answers the glowing phone line on air.", lines: [{ speaker: "Dana", line: "You're live, Theo. What kept you up tonight?", delivery: "warm" },
      { speaker: "Theo", line: "Someone keeps calling me from your studio.", delivery: "whispered, scared" }], reaction: "Dana's smile freezes.", onScreenText: "" },
    { purpose: "climax", action: "A shadow moves behind Dana's glass.", lines: [{ speaker: "Theo", line: "Then who is standing behind you?", delivery: "terrified" }],
      reaction: "Dana slowly turns.", onScreenText: "" },
    { purpose: "ending", action: "The studio door is open.", lines: [], reaction: "The lights flicker out.", onScreenText: "" },
  ], ...extra });
const KEYFRAME = { scene: "Radio studio at 2 a.m.", subjects: [{ description: "Dana, 40s", wardrobe: "navy blazer, headset", expression: "tense", pose: "hand on fader", position: "right third" }],
  background: "foam panels, ON AIR sign, coffee mug", lighting: "red practical glow, blue fill", color_palette: ["teal", "amber"], mood: "tense",
  style: "a different style the planner wrote", composition: "vertical, layered", camera: { angle: "low", distance: "medium close-up", lens_mm: 35, f_number: "f/2", iso: 800, focus: "eyes" } };
const LINE = (speaker, line, extra = {}) => ({ speaker, line, delivery: "tense", action: "", ...extra });
const CLIP = (extra = {}) => ({ durationSeconds: 10, refIds: [], keyframe: KEYFRAME, opening: "Dana leans into the mic.", lines: [], closing: "",
  camera: "slow push-in", sound: "rain, hum", onScreenText: "", castNames: ["Dana"], locationId: "studio", propIds: [], ...extra });
const CLIPS = (clips) => JSON.stringify({ voiceCards: [], clips });
const ALL_LINES = (plan) => plan.shots.flatMap((shot) => (shot.lines ?? (shot.dialogue ? [shot.dialogue] : [])).map((line) => line.line));
const HAS_CUT = (plan) => ALL_LINES(plan).some((line) => /…$/.test(line));

test("D1 planner: one clip per beat carrying the whole exchange; lines word for word; ~1 clip per 10s; look in every frame", async () => {
  globalThis.__openai = { calls: [], queue: [STORY(), CLIPS([
    CLIP({ lines: [LINE("Dana", "You're live, Theo. What kept you up tonight?", { action: "she leans in" }), LINE("Theo", "Someone keeps calling me from your studio.")],
      closing: "Dana's smile freezes.", castNames: ["Dana", "Theo"] }),
    CLIP({ opening: "A shadow slides across the glass.", lines: [LINE("Theo", "Then who is standing behind you?")], closing: "Dana slowly turns." }),
    CLIP({ opening: "The studio door creaks open.", closing: "The lights flicker out.", propIds: ["phone"] }),
  ])] };
  const plan = await v3.planAiFilmV3(input({ durationSeconds: 30 }));
  assert.equal(plan.quality, "v3");
  assert.equal(plan.source, "model");
  assert.equal(plan.shots.length, 3, "30s → 3 scene clips, not 6 ping-pong shots");
  assert.equal(sum(plan.shots), 30);
  assert.ok(plan.shots.every((shot) => shot.durationSeconds >= 5 && shot.durationSeconds <= 14));
  assert.deepEqual(plan.shots[0].lines.map((line) => line.speaker), ["Dana", "Theo"], "two speakers in one clip");
  assert.equal(plan.shots[0].dialogue.line, "You're live, Theo. What kept you up tonight?", "first line kept for older readers");
  assert.deepEqual(ALL_LINES(plan), ["You're live, Theo. What kept you up tonight?", "Someone keeps calling me from your studio.", "Then who is standing behind you?"]);
  assert.equal(HAS_CUT(plan), false);
  assert.equal(plan.shots[0].closing, "Dana's smile freezes.");
  assert.equal(plan.look, "photoreal noir film still, teal and amber, 35mm, low-key light");
  assert.ok(plan.shots.every((shot) => shot.keyframe.style === plan.look), "one look, word for word");
  assert.equal(plan.voiceCards.Theo, "thin young male voice, whispering");
  const [storyCall, clipCall] = globalThis.__openai.calls;
  assert.equal(storyCall.response_format.json_schema.name, "ai_film_story_v3");
  assert.match(storyCall.messages[0].content, /Write 3 beats/);
  assert.match(storyCall.messages[0].content, /PLACES: at most 1 location/);
  assert.match(storyCall.messages[0].content, /Never copy production instructions from the brief/);
  assert.match(storyCall.messages[0].content, /EVERY character who is seen or heard, including anyone revealed later/);
  assert.equal(clipCall.response_format.json_schema.name, "ai_film_clips_v3");
  assert.match(clipCall.messages[0].content, /ONE continuous shot with no cuts, 8-14 seconds/);
  assert.match(clipCall.messages[0].content, /Never shorten, cut or drop a line/);
  assert.match(clipCall.messages[0].content, /at most 2 people described in detail/);
});

test("D1 never cut: a long exchange splits into consecutive clips at line breaks; every line whole and in order", async () => {
  const fits = [LINE("Maya", "I almost didn't come today."), LINE("Leo", "I'd know you anywhere."),
    LINE("Maya", "You said you'd write. Every month, you said."), LINE("Leo", "I wrote forty-three letters.")];
  globalThis.__openai = { calls: [], queue: [STORY(), CLIPS([CLIP({ lines: fits, closing: "The train doors close." })])] };
  const plan = await v3.planAiFilmV3(input({ durationSeconds: 30 }));
  assert.deepEqual(ALL_LINES(plan), fits.map((line) => line.line), "every line, in order, whole");
  assert.equal(HAS_CUT(plan), false);
  assert.ok(plan.shots.length >= 2);
  assert.ok(plan.shots.every((shot) => shot.durationSeconds <= 14));
  assert.ok(sum(plan.shots) >= 30 && sum(plan.shots) <= 36, `close to the target: ${sum(plan.shots)}`);
});

test("D1 never drop: lines far over the length are ALL kept whole and in order; the film runs longer (owner 2026-11-16)", async () => {
  const long = [LINE("Maya", "I almost didn't come today. I kept thinking you wouldn't recognise me."), LINE("Leo", "I'd know you anywhere. You still hold your coffee like it might run away."),
    LINE("Maya", "You said you'd write. Every month, you said."), LINE("Leo", "I wrote forty-three letters. I never sent a single one."),
    LINE("Maya", "Then ask me now, before this train leaves."), LINE("Leo", "Stay. Please, just stay this time.")];
  globalThis.__openai = { calls: [], queue: [STORY(), CLIPS([CLIP({ lines: long, closing: "The train doors close." })])] };
  const plan = await v3.planAiFilmV3(input({ durationSeconds: 30 }));
  assert.deepEqual(ALL_LINES(plan), long.map((line) => line.line), "every line, whole, in order");
  assert.equal(HAS_CUT(plan), false);
  assert.ok(plan.shots.every((shot) => shot.durationSeconds >= 5 && shot.durationSeconds <= 14));
  assert.ok(sum(plan.shots) > 30, `runs long rather than dropping: ${sum(plan.shots)}`);
  assert.equal(plan.story.condensed, false, "nothing was condensed");
  assert.equal(timing.allowedOverrunSeconds(30), 6);
  assert.equal(timing.allowedOverrunSeconds(90), 18);
});

test("D3/D4 production notes: subtitle, duration, camera and sound notes leave the action; timecodes leave, the story stays", () => {
  assert.equal(v3.stripProductionNotes("Ethan hears crying. Smartphone-safe English subtitles at the bottom. Duration: 7 seconds."), "Ethan hears crying.");
  assert.equal(v3.stripProductionNotes("0-7 seconds: Ethan opens the closet. Camera: slow push-in. Sound: creak."), "Ethan opens the closet.");
  assert.equal(v3.stripProductionNotes("(7–14s) The cat bangs the gavel!"), "The cat bangs the gavel!");
  assert.equal(v3.stripProductionNotes("She reads the soundtrack list aloud, laughing."), "She reads the soundtrack list aloud, laughing.", "story text is kept");
  const story = v3.reconcileStory(JSON.parse(STORY({ beats: [{ purpose: "hook", action: "Dana answers. In premium anime style: crisp lines. Duration: 7 seconds.",
    lines: [], reaction: "Dana gasps. Camera: whip pan.", onScreenText: "" }] })), input());
  assert.equal(story.story.beats[0].reaction, "Dana gasps.");
  assert.doesNotMatch(story.story.beats[0].action, /Duration/);
});

test("D6 frames: at most 2 detailed subjects (others folded into the background); the quality line on every v3 frame", async () => {
  const subject = (name) => ({ description: `${name}, 30s, short hair`, wardrobe: "w", expression: "e", pose: "p", position: "x" });
  const spec = v3.focusSubjects(v3.sanitizeKeyframe({ ...KEYFRAME, subjects: [subject("Ethan"), subject("Sarah"), subject("Daniel"), subject("Emma")] }, "s"));
  assert.deepEqual(spec.subjects.map((item) => item.description.split(",")[0]), ["Ethan", "Sarah"]);
  assert.match(spec.background, /also present, further back: Daniel; Emma/);
  globalThis.__openai = { calls: [], queue: [STORY(), CLIPS([CLIP({ keyframe: { ...KEYFRAME, subjects: [subject("A"), subject("B"), subject("C")] } }), CLIP(), CLIP()])] };
  const plan = await v3.planAiFilmV3(input({ durationSeconds: 30 }));
  assert.equal(plan.shots[0].keyframe.subjects.length, 2);
  const body = JSON.parse(helpers.aiFilmKeyframePrompt(plan.shots[0], plan, NO_REFS));
  assert.equal(body.image_quality, helpers.AI_FILM_V3_IMAGE_QUALITY);
  assert.match(body.image_quality, /razor sharp/);
});

test("D1 count: too many clips merge in the same place (lines kept); too few gain a reaction clip; 30/60/90", async () => {
  for (const target of [30, 60, 90]) {
    const { min, max } = timing.clipCountRange(target);
    globalThis.__openai = { calls: [], queue: [STORY(), CLIPS(Array.from({ length: 16 }, (_, i) => CLIP({ durationSeconds: 5, lines: i % 2 ? [] : [LINE("Dana", `Line ${i}.`)] })))] };
    const many = await v3.planAiFilmV3(input({ durationSeconds: target }));
    assert.ok(many.shots.length <= max, `${target}: ${many.shots.length} ≤ ${max}`);
    assert.deepEqual(ALL_LINES(many), Array.from({ length: 8 }, (_, i) => `Line ${i * 2}.`), "merged, never dropped");
    assert.ok(Math.abs(sum(many.shots) - target) <= 5);
    globalThis.__openai = { calls: [], queue: [STORY(), CLIPS([CLIP({ durationSeconds: 14 })])] };
    const few = await v3.planAiFilmV3(input({ durationSeconds: target }));
    assert.ok(few.shots.length >= min);
    assert.equal(sum(few.shots), target);
  }
});

test("D1/C1 language and fallbacks: German film; clip planner fails → one clip per beat from the story; both fail → basic plan", async () => {
  globalThis.__openai = { calls: [], queue: [STORY({ dialogueLanguage: "de-DE" }), CLIPS([CLIP({ lines: [LINE("Dana", "Du bist live.")] }), CLIP(), CLIP()])] };
  const german = await v3.planAiFilmV3(input({ prompt: "Ein Radiofilm auf Deutsch, etwa 30 Sekunden.", durationSeconds: 30 }));
  assert.equal(german.language, "de-DE");
  assert.match(globalThis.__openai.calls[1].messages[0].content, /in German/);
  assert.match(german.voiceCards.Dana, /German/);
  globalThis.__openai = { calls: [], queue: [STORY(), new Error("timeout")] };
  const fromStory = await v3.planAiFilmV3(input({ durationSeconds: 30 }));
  assert.equal(fromStory.source, "fallback");
  assert.equal(fromStory.shots.length, 3, "one clip per beat");
  assert.deepEqual(fromStory.shots[0].lines.map((line) => line.speaker), ["Dana", "Theo"]);
  assert.equal(fromStory.shots[1].closing, "Dana slowly turns.");
  assert.equal(sum(fromStory.shots), 30);
  globalThis.__openai = { calls: [], queue: [new Error("down"), new Error("down"), new Error("down")] };
  const basic = await v3.planAiFilmV3(input({ durationSeconds: 90 }));
  assert.equal(basic.quality, "v3");
  assert.equal(sum(basic.shots), 90);
});

test("D1 sound-only films: no lines anywhere, even if the model writes some", async () => {
  globalThis.__openai = { calls: [], queue: [STORY(), CLIPS(Array.from({ length: 3 }, () => CLIP({ lines: [LINE("Dana", "Should not be spoken.")] })))] };
  const plan = await v3.planAiFilmV3(input({ durationSeconds: 30, settings: { ...SETTINGS, sound: "ambient" } }));
  assert.ok(plan.shots.every((shot) => shot.dialogue === null && !shot.lines));
  assert.equal(sum(plan.shots), 30);
  assert.match(globalThis.__openai.calls[0].messages[0].content, /NO DIALOGUE/);
});

test("Scene count: read only when the user asks (phrase, labels, timed sections); story numbers and shots-of are ignored", () => {
  assert.equal(v3.requestedSceneCount("Make it 6 scenes: a heist gone wrong."), 6);
  assert.equal(v3.requestedSceneCount("A heist story in six clips."), 6);
  assert.equal(v3.requestedSceneCount("a 3-scene comedy about a dog"), 3);
  assert.equal(v3.requestedSceneCount("Eine Geschichte in 4 Szenen."), 4);
  assert.equal(v3.requestedSceneCount("Scene 1: the kitchen. Scene 2: the hall. Scene 3: the roof."), 3);
  assert.equal(v3.requestedSceneCount("A 40-second horror short.\n0-10 seconds: a call.\n10-20 seconds: a whisper.\n20-30 seconds: lights.\n30-40 seconds: he turns."), 4);
  for (const none of ["A grumpy cat becomes mayor.", "Ten skeletons dance.", "He takes two shots of whiskey.", "Three shots fired in the night.",
    "Part 2 of the story.", "In the first 2 seconds, a hook.", "The 1990s scene was wild."]) {
    assert.equal(v3.requestedSceneCount(none), null, none);
  }
  assert.equal(v3.sceneCountFor(6, 30), 6);
  assert.equal(v3.sceneCountFor(10, 30), 6, "30s holds at most 6 scenes of 5s");
  assert.equal(v3.sceneCountFor(2, 30), 3, "two 14s clips can't fill 30s");
  assert.equal(v3.sceneCountFor(12, 60), 12);
  assert.equal(v3.sceneCountFor(null, 60), null);
});

test("Scene count kept exactly: 6 scenes at 30s → 6 clips of 5s; nothing merged or dropped; prompts say EXACTLY", async () => {
  globalThis.__openai = { calls: [], queue: [STORY(), CLIPS(Array.from({ length: 6 }, (_, i) => CLIP({ durationSeconds: 10, lines: i % 2 ? [] : [LINE("Dana", `Go ${i}.`)] })))] };
  const plan = await v3.planAiFilmV3(input({ prompt: "A radio horror in 6 scenes.", durationSeconds: 30 }));
  assert.equal(plan.shots.length, 6, "the default would merge to ≤ 4");
  assert.deepEqual(plan.shots.map((shot) => shot.durationSeconds), [5, 5, 5, 5, 5, 5]);
  assert.deepEqual(ALL_LINES(plan), ["Go 0.", "Go 2.", "Go 4."]);
  assert.match(globalThis.__openai.calls[0].messages[0].content, /write EXACTLY 6 beats/);
  assert.match(globalThis.__openai.calls[1].messages[0].content, /EXACTLY 6 clips/);
  assert.deepEqual(JSON.parse(globalThis.__openai.calls[0].messages[1].content).mustKeepExactly, [], "\"6 scenes\" is structure, not six things to draw");
  // The planner returned too few: a multi-line clip is split at a line break, then a reaction clip fills in.
  globalThis.__openai = { calls: [], queue: [STORY(), CLIPS([CLIP({ lines: [LINE("Dana", "One."), LINE("Theo", "Two."), LINE("Dana", "Three."), LINE("Theo", "Four.")] }), CLIP()])] };
  const few = await v3.planAiFilmV3(input({ prompt: "Scene 1: call. Scene 2: whisper. Scene 3: shadow. Scene 4: turn.", durationSeconds: 40 }));
  assert.equal(few.shots.length, 4);
  assert.deepEqual(ALL_LINES(few), ["One.", "Two.", "Three.", "Four."]);
  assert.equal(sum(few.shots), 40);
});

test("Scene count default unchanged: without a count in the brief, the same clips still merge to about one per 10s", async () => {
  globalThis.__openai = { calls: [], queue: [STORY(), CLIPS(Array.from({ length: 6 }, (_, i) => CLIP({ durationSeconds: 5, lines: i % 2 ? [] : [LINE("Dana", `Go ${i}.`)] })))] };
  const plan = await v3.planAiFilmV3(input({ prompt: "A radio horror.", durationSeconds: 30 }));
  assert.ok(plan.shots.length <= 4);
  assert.deepEqual(ALL_LINES(plan), ["Go 0.", "Go 2.", "Go 4."]);
  assert.match(globalThis.__openai.calls[0].messages[0].content, /Write 3 beats/);
});

test("D1 timing: ~1 clip per 10s; a clip's need covers every line, pauses, opening and reaction; never past +5s", () => {
  assert.deepEqual(timing.clipCountRange(30), { min: 3, max: 4, suggested: 3 });
  assert.deepEqual(timing.clipCountRange(60), { min: 5, max: 9, suggested: 6 });
  assert.deepEqual(timing.clipCountRange(90), { min: 7, max: 13, suggested: 9 });
  const two = [{ line: "You are live, Theo. What kept you up tonight?" }, { line: "Someone keeps calling me." }];
  assert.equal(timing.clipNeedSeconds({ lines: two, opening: "", closing: "" }), Math.ceil((9 + 4) / 1.6 + 0.6 + 1.5));
  assert.equal(timing.clipNeedSeconds({ lines: [], opening: "x", closing: "" }), 5, "a silent clip still runs 5s");
  assert.deepEqual(timing.exactClipDurations([{ proposed: 9, need: 12, spoken: true }, { proposed: 8, need: 9, spoken: true }, { proposed: 8, need: 5, spoken: false }], 30), [12, 9, 9]);
  assert.deepEqual(timing.exactClipDurations([{ proposed: 14, need: 13, spoken: true }, { proposed: 14, need: 13, spoken: true }], 24), [13, 13], "lines win: +2s");
  assert.throws(() => timing.exactClipDurations([{ proposed: 14, need: 14, spoken: true }, { proposed: 14, need: 14, spoken: true }], 20), /more than/);
  assert.throws(() => timing.exactClipDurations([{ proposed: 5, need: 15, spoken: true }], 30), /split it first/);
});

test("D1 split + count helpers (pure): a single over-long line splits into same-speaker parts; merges respect places", () => {
  const draft = (extra = {}) => ({ proposed: 10, refIds: [], keyframe: {}, opening: "", lines: [], closing: "", camera: "c", sound: "s", onScreenText: "",
    castNames: [], locationId: "a", propIds: [], ...extra });
  const speech = "I waited for that first letter for a whole year and every single morning I checked the mailbox before work, hoping, and then I stopped hoping.";
  const split = v3.splitLongClips([draft({ lines: [{ speaker: "Maya", line: speech, delivery: "hurt" }] })], "en-US");
  assert.ok(split.length >= 2);
  assert.equal(split.flatMap((clip) => clip.lines.map((line) => line.line)).join(" "), speech);
  assert.ok(split.every((clip) => clip.lines.every((line) => line.speaker === "Maya")));
  const merged = v3.fitClipCount(Array.from({ length: 6 }, (_, i) => draft({ lines: [{ speaker: "A", line: `Hi ${i}.`, delivery: "d" }], locationId: i < 3 ? "a" : "b" })), 30, "en-US");
  assert.ok(merged.length <= 4);
  assert.ok(merged.every((clip) => clip.lines.length >= 1));
  assert.equal(merged.flatMap((clip) => clip.lines).length, 6, "every line survives the merge");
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

test("C2 keyframe images: user references first, then cast/place/object; at most 4; previous-episode frames without references", () => {
  const anchors = [{ kind: "cast", id: "Dana", imageUrl: "https://a/dana.png" }, { kind: "location", id: "studio", imageUrl: "https://a/studio.png" },
    { kind: "prop", id: "phone", imageUrl: "https://a/phone.png" }];
  const plan = v3Plan({ anchors });
  assert.deepEqual(helpers.aiFilmKeyframeReferences(plan.shots[0], plan, NO_REFS), ["https://a/dana.png", "https://a/studio.png", "https://a/phone.png"]);
  const withRef = { ...NO_REFS, references: [{ id: "ref-1", role: "character", name: "Dana", objectKey: "k", url: "https://ref/1.png" }] };
  const refs = helpers.aiFilmKeyframeReferences({ ...plan.shots[0], refIds: ["ref-1"] }, plan, withRef);
  assert.equal(refs.length, 4);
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

test("C5 mode: High → speed; Ultra → quality on Pro, speed on Reference (no env override)", () => {
  assert.equal(video.aiFilmV3VideoMode("high", "pro", {}), "speed");
  assert.equal(video.aiFilmV3VideoMode("high", "reference", {}), "speed");
  assert.equal(video.aiFilmV3VideoMode("ultra_high", "pro", {}), "quality");
  assert.equal(video.aiFilmV3VideoMode("ultra_high", "reference", {}), "speed", "no quality mode on the reference model");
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

test("C4 prompt: Pruna's directed format for a one-line shot: first frame, timed action + <d>[Language] line</d>, camera, sound, score", () => {
  const prompt = c4Prompt();
  assert.ok(prompt.startsWith("Use the provided image as the exact first frame."));
  assert.match(prompt, /Dana freezes, then slowly turns toward the dark glass\./);
  assert.match(prompt, /Dana, warm low female voice, says, whispered, frightened: <d>\[English\] That's impossible\. I'm alone here\.<\/d>/);
  assert.match(prompt, /^0\.0-0\.8 seconds: Dana freezes/m);
  assert.match(prompt, /Camera: one continuous slow push-in shot, in a Cinematic style\./);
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

// =====================================================================
// D2: identity and look lock
// =====================================================================
test("D2 chain: same place → edit the previous frame; new place → the first frame as a style reference; clip 1 → none", () => {
  const shots = [{ locationId: "kitchen" }, { locationId: "kitchen" }, { locationId: "hall" }, {}];
  const made = ["https://k/1.png", "https://k/2.png", "https://k/3.png"];
  assert.deepEqual(continuity.aiFilmKeyframeChain(shots, 0, []), {});
  assert.deepEqual(continuity.aiFilmKeyframeChain(shots, 1, made), { previousKeyframeUrl: "https://k/1.png" });
  assert.deepEqual(continuity.aiFilmKeyframeChain(shots, 2, made), { styleReferenceUrl: "https://k/1.png" });
  assert.deepEqual(continuity.aiFilmKeyframeChain(shots, 3, made), { previousKeyframeUrl: "https://k/3.png" }, "no place given: keep chaining");
  assert.deepEqual(continuity.aiFilmKeyframeChain(shots, 1, [null]), {}, "a missing frame never breaks the film");
});

test("D2 chained keyframe: image 1 is the previous shot with an edit instruction; no place plate; the film look replaces the shot's style", () => {
  const anchors = [{ kind: "cast", id: "Dana", imageUrl: "https://a/dana.png" }, { kind: "location", id: "studio", imageUrl: "https://a/studio.png" }];
  const plan = v3Plan({ anchors, look: "photoreal noir, teal and amber" });
  const chain = { previousKeyframeUrl: "https://k/1.png" };
  const refs = helpers.aiFilmKeyframeReferences(plan.shots[1], plan, NO_REFS, chain);
  assert.deepEqual(refs, ["https://k/1.png", "https://a/dana.png"], "previous frame first, cast cutout, no place plate");
  const body = JSON.parse(helpers.aiFilmKeyframePrompt(plan.shots[1], plan, NO_REFS, chain));
  assert.match(body.edit_from_image_1, /previous shot of this same scene/);
  assert.match(body.reference_images, /^image 1 is the previous shot/);
  assert.equal(body.style, "photoreal noir, teal and amber");
  const fresh = JSON.parse(helpers.aiFilmKeyframePrompt(plan.shots[1], plan, NO_REFS, { styleReferenceUrl: "https://k/1.png" }));
  assert.equal("edit_from_image_1" in fresh, false);
  assert.match(fresh.reference_images, /the studio location/);
  assert.match(fresh.reference_images, /the film's look/);
  assert.equal(helpers.aiFilmKeyframeModel({ quality: "v3" }, "high"), "black-forest-labs/flux-2-max");
  assert.equal(helpers.aiFilmKeyframeModel({ quality: "v2" }, "high"), "black-forest-labs/flux-2-pro", "older plans unchanged");
});

test("D2 anchors: every recurring character gets one (no cap of 3), before places and objects; up to 8", () => {
  const cast = ["Ethan", "Sarah", "Daniel", "Emma"].map((name) => ({ name, look: `${name} look` }));
  const shots = [1, 2, 3].map((index) => ({ index, durationSeconds: 10, refIds: [], keyframePrompt: "k", motionPrompt: "m", camera: "c", dialogue: null, sound: "s",
    castNames: ["Ethan", "Sarah", "Daniel", "Emma"], locationId: "home", propIds: ["photo"] }));
  const plan = { ...v3Plan(), cast, locations: [{ id: "home", description: "family home" }], props: [{ id: "photo", description: "old photo" }], shots };
  const picked = continuity.aiFilmAnchorCandidates(plan, NO_REFS, "9:16");
  assert.deepEqual(picked.map((item) => `${item.kind}:${item.id}`), ["cast:Ethan", "cast:Sarah", "cast:Daniel", "cast:Emma", "location:home", "prop:photo"]);
  assert.equal(continuity.MAX_V3_ANCHORS, 8);
  const v2 = continuity.aiFilmAnchorCandidates({ ...plan, quality: "v2" }, NO_REFS, "9:16");
  assert.equal(v2.length, 4, "v2 keeps its cap of 4");
});

test("D3 story: cast up to 6 is kept (late reveals included); the look and each beat's reaction are read", () => {
  const story = v3.reconcileStory(JSON.parse(STORY({ cast: ["A", "B", "C", "D", "E"].map((name) => ({ name, look: `${name} look`, voice: "v" })) })), input());
  assert.deepEqual(story.bible.cast.map((member) => member.name), ["A", "B", "C", "D", "E"]);
  assert.equal(story.look, "photoreal noir film still, teal and amber, 35mm, low-key light");
  assert.equal(story.story.beats[0].reaction, "Dana's smile freezes.");
  assert.equal(v3.placesFor(30), 1);
  assert.equal(v3.placesFor(60), 2);
  assert.equal(v3.placesFor(90), 3);
});

// =====================================================================
// D1: clip prompts (timed vs short, owner A/B)
// =====================================================================
const clipShot = (extra = {}) => ({ index: 1, durationSeconds: 10, refIds: [], keyframePrompt: "k", motionPrompt: "summary", camera: "slow push-in",
  opening: "The detective leans toward the parrot", closing: "The detective sighs and rubs his eyes",
  lines: [{ speaker: "Sam", line: "Where were you on the night of the robbery?", delivery: "tired, gravelly", action: "he squints" },
    { speaker: "Polly", line: "Robbery! Robbery!", delivery: "squawking", action: "the parrot flaps its wings" }],
  dialogue: { speaker: "Sam", line: "Where were you on the night of the robbery?", delivery: "tired, gravelly" }, sound: "Rain on the window", ...extra });
const clipPrompt = (extra = {}) => video.buildAiFilmV3ShotPrompt({ shot: clipShot(), plan: { voiceCards: { Sam: "gravelly male voice" }, score: "Noir jazz, muted trumpet" },
  settings: C4_SETTINGS, styleLabel: "Cinematic", referenceIds: [], speakerName: (speaker) => speaker, ...extra });

test("D1 style: every v3 clip is directed with the turbo upsampler; silent clips too", () => {
  assert.equal(video.AI_FILM_V3_UPSAMPLER, "turbo");
  const silent = clipPrompt({ shot: clipShot({ lines: undefined, dialogue: null }) });
  assert.ok(silent.split("\n").includes("One continuous shot, no cuts."));
  assert.match(silent, /Nobody speaks\./);
  assert.match(silent, /seconds: The detective sighs and rubs his eyes\.$/m);
});

test("D1 timed prompt: a timeline of the one continuous shot with every line tagged in order, then camera, consistency, sound, music", () => {
  const prompt = clipPrompt();
  const rows = prompt.split("\n");
  assert.equal(rows[0], "Use the provided image as the exact first frame.");
  assert.ok(rows.includes("One continuous shot, no cuts."));
  const timeline = rows.filter((row) => /^\d+\.\d-\d+\.\d seconds: /.test(row));
  assert.equal(timeline.length, 4, "opening, two lines, the reaction");
  assert.match(timeline[0], /^0\.0-0\.8 seconds: The detective leans toward the parrot\./);
  assert.match(timeline[1], /Sam, gravelly male voice, says, tired, gravelly: <d>\[English\] Where were you on the night of the robbery\?<\/d> he squints\./);
  assert.match(timeline[2], /Polly says, squawking: <d>\[English\] Robbery! Robbery!<\/d> the parrot flaps its wings\./);
  assert.match(timeline[3], /seconds: The detective sighs and rubs his eyes\.$/);
  assert.match(timeline[3], /-10\.0 seconds/, "the timeline ends at the clip's length");
  assert.ok(rows.includes("Camera: one continuous slow push-in shot, in a Cinematic style."));
  assert.ok(rows.some((row) => row.startsWith("Visual consistency: keep every person")));
  assert.ok(rows.includes("Music: Noir jazz, muted trumpet."));
});

test("D4 motion + no repeats: the motion line once; camera/sound sentences in an older motionPrompt are not repeated", () => {
  const directed = clipPrompt();
  assert.equal(directed.split(video.AI_FILM_V3_MOTION).length, 2);
  assert.ok(directed.split("\n").includes(`Motion priority: ${video.AI_FILM_V3_MOTION}`));
  const old = video.buildAiFilmV3ShotPrompt({ shot: { ...clipShot(), lines: undefined, opening: undefined, closing: undefined,
    motionPrompt: "She drops the cup. Camera: slow push-in. Sound: glass shatters." }, plan: { voiceCards: {}, score: "" },
    settings: C4_SETTINGS, styleLabel: null, referenceIds: [], speakerName: (speaker) => speaker });
  assert.equal((old.match(/Camera:/g) ?? []).length, 1, "camera stated once, by the builder");
  assert.equal((old.match(/Sound design:/g) ?? []).length, 1);
  assert.doesNotMatch(old, /Sound: glass/);
  assert.match(old, /She drops the cup\./);
});

test("D1 script pack: a clip's voiceover is its whole exchange (captions reconcile against it)", () => {
  const pack = helpers.aiFilmScriptPack({ title: "T", shots: [clipShot(), { ...clipShot(), index: 2, lines: undefined }] });
  assert.equal(pack.scenes[0].voiceover, "Where were you on the night of the robbery? Robbery! Robbery!");
  assert.equal(pack.scenes[1].voiceover, "Where were you on the night of the robbery?", "older one-line shots unchanged");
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
