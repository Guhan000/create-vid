import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// Pipeline v2, phase 2: natural duration in every mode. No network.
const timing = await loadScriptModule("lib/video-workflow/natural-timing.ts");
const { buildMainVideoInputProps, fitNaturalClip } = await loadScriptModule("lib/remotion/build-input-props.ts");
const { resolveCreationRenderOptions } = await loadScriptModule("lib/video-workflow/render-options.ts");

// Script generation with OpenAI mocked (same harness as contracts.test.mjs).
let requests = [], responses = [];
const inputAnalysis = { sourceKind: "brief", delivery: "story", viewpoint: "third person", audience: "general",
  tone: "warm", setting: "workshop", chronology: "repair then ride", requiredDetails: ["red bicycle"],
  recurringSubject: "young rider with a red bicycle", visualBible: "Same rider, red bicycle, warm workshop light." };
const completion = (value) => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(value) } }],
  usage: { prompt_tokens: 100, completion_tokens: 80, prompt_tokens_details: { cached_tokens: 0 } } });
const mocks = [{ name: "natural-doubles", setup(build) {
  build.onResolve({ filter: /^openai$/ }, () => ({ path: "openai", namespace: "mock" }));
  build.onLoad({ filter: /.*/, namespace: "mock" }, () => ({ contents:
    "export default class OpenAI { chat = {completions: {create: (request) => globalThis.__naturalTest.complete(request)}} }" }));
} }];
globalThis.__naturalTest = {
  complete: async (request) => {
    if (request.response_format?.json_schema?.name === "video_input_analysis_v1") return completion(inputAnalysis);
    requests.push(request);
    const next = responses.shift();
    if (!next) throw new Error("Unexpected provider call");
    return next;
  },
};
const generator = await loadScriptModule("lib/video-script/generate-script-pack.ts", mocks);
const reconcile = await loadScriptModule("lib/video-script/reconcile-narration.ts", mocks);
const durations = await loadScriptModule("lib/video-script/estimate-duration.ts", mocks);
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error("Network is forbidden in offline tests."); };
process.env.OPENAI_API_KEY ||= "test-key";

const cases = [];
const test = (name, run) => cases.push({ name, run });

const words = (texts, step = 1, offset = 0.2) => texts.flatMap((text, i) => [
  { text, start: offset + i * step, end: offset + i * step + 0.6, type: "word" },
  ...(i < texts.length - 1 ? [{ text: " ", start: offset + i * step + 0.6, end: offset + (i + 1) * step, type: "spacing" }] : []),
]);
const transcript = (texts, audioSeconds, step = 1) => ({ text: texts.join(" "), languageCode: "eng", modelId: "test",
  audioDurationSecs: audioSeconds, words: words(texts, step) });

// ── Natural timing primitives ──────────────────────────────────────────
test("window is target ± 7s and output follows the last spoken word plus a hold", () => {
  assert.deepEqual(timing.naturalDurationWindow(30), { min: 23, max: 37 });
  // Last word ends at 33.8s; 2s of trailing silence is not part of the video.
  const long = transcript(Array.from({ length: 34 }, (_, i) => `w${i}`), 35.8);
  assert.ok(Math.abs(timing.spokenEndSeconds(long) - 33.8) < 1e-9);
  assert.equal(timing.naturalOutputSeconds(long, 30), 34.6);
  assert.equal(timing.naturalOutputSeconds({ words: [], audioDurationSecs: 12 }, 30), 30, "no speech: target");
  // A word timestamp past the measured audio is clamped to the audio.
  assert.equal(timing.naturalOutputSeconds({ words: [{ text: "x", start: 1, end: 9, type: "word" }], audioDurationSecs: 8 }, 30), 8.8);
});
test("clip plans cover the window plus margin in whole seconds within the model limit", () => {
  assert.deepEqual(timing.planClipParts(6.2), [7]);
  assert.deepEqual(timing.planClipParts(9.25), [10]);
  assert.deepEqual(timing.planClipParts(9.5), [6, 6]);
  assert.deepEqual(timing.planClipParts(14), [8, 8]);
  assert.deepEqual(timing.planClipParts(25, 10), [9, 9, 9]);
  assert.deepEqual(timing.planClipParts(0.1), [1]);
  assert.deepEqual(timing.planClipParts(14, 15), [15]);
});
test("scene windows: transcript-aligned, last scene runs to the natural end; edit lists use frames", () => {
  const script = { scenes: [
    { index: 1, voiceover: "one two three", imagePrompt: "a" },
    { index: 2, voiceover: "four five six", imagePrompt: "b" },
  ] };
  const windows = timing.naturalSceneWindows({ script, transcript: transcript(["one", "two", "three", "four", "five", "six"], 9, 1.5), targetSeconds: 30 });
  const [first, second] = [windows.get(1), windows.get(2)];
  // Last word ends at 0.2 + 5×1.5 + 0.6 = 8.3s → 9.1s natural length.
  assert.ok(Math.abs(first + second - 9.1) < 0.01, `windows sum to the natural length: ${first}+${second}`);
  assert.ok(first > 4 && second > 3);
  const edl = { ...script, editDecisionList: { version: 1, fps: 30, durationInFrames: 300, sourceDurationSeconds: 10,
    shots: [{ index: 1, startFrame: 0, endFrame: 120 }, { index: 2, startFrame: 120, endFrame: 300 }] } };
  const edlWindows = timing.naturalSceneWindows({ script: edl, transcript: transcript(["a"], 10), targetSeconds: 30 });
  assert.deepEqual([...edlWindows.values()], [4, 6]);
  assert.deepEqual([...timing.naturalClipPlan({ script: edl, transcript: transcript(["a"], 10), targetSeconds: 30 }).values()], [[5], [7]]);
});
test("gameplay chains clips of the same game from the chosen one, wrapping around", () => {
  const clips = [1, 2, 3, 4, 5].map((n) => ({ id: `g-${n}`, durationSeconds: 30 }));
  assert.deepEqual(timing.gameplayClipChain({ clips, startClipId: "g-2", neededSeconds: 25 }).map((c) => c.id), ["g-2"]);
  assert.deepEqual(timing.gameplayClipChain({ clips, startClipId: "g-4", neededSeconds: 67 }).map((c) => c.id), ["g-4", "g-5", "g-1"]);
  assert.equal(timing.gameplayClipChain({ clips, startClipId: "g-1", neededSeconds: 999 }).length, 5);
  assert.deepEqual(timing.gameplayClipChain({ clips, startClipId: "missing", neededSeconds: 40 }).map((c) => c.id), ["g-1", "g-2"]);
});

// ── Auto length ────────────────────────────────────────────────────────
test("auto length honours explicit lengths, sizes narration by word count, picks nearest tiers", () => {
  const cases = [["Make a 45 second video about owls", 60], ["a one-minute story", 60], ["1 min explainer", 60],
    ["quick 20s tip", 30], ["one and a half minutes on Rome", 90], ["90s deep dive", 90], ["3 minute read", 90],
    ["the 1990s music scene", null], ["top 5 secrets of sleep", null], ["five steps to focus", null]];
  for (const [prompt, expected] of cases) assert.equal(durations.explicitDurationTier(prompt), expected, prompt);
  assert.equal(durations.narrationLengthTier(Array(60).fill("word").join(" ")), 30);
  assert.equal(durations.narrationLengthTier(Array(150).fill("word").join(" ")), 60);
  assert.equal(durations.narrationLengthTier(Array(230).fill("word").join(" ")), 90);
  assert.equal(durations.nearestDurationTier(44), 30);
  assert.equal(durations.nearestDurationTier(45), 60, "ties round up");
  assert.equal(durations.nearestDurationTier(46), 60);
});
test("auto length uses the model only when needed and falls back to 60s on failure", async () => {
  requests = [];
  responses = [completion({ durationSeconds: 90, isNarration: false })];
  assert.deepEqual(await durations.estimateVideoDuration({ prompt: "The rise and fall of the Roman Republic", scriptMode: false, mode: "moving" }),
    { durationSeconds: 90, source: "model" });
  assert.equal(requests[0].response_format.json_schema.name, "video_duration_estimate_v1");
  assert.deepEqual(await durations.estimateVideoDuration({ prompt: "a 30 second fact about otters", scriptMode: false, mode: "moving" }),
    { durationSeconds: 30, source: "explicit" });
  responses = [];
  const fallback = await durations.estimateVideoDuration({ prompt: "Something with no provider", scriptMode: false, mode: "stock" });
  assert.deepEqual(fallback, { durationSeconds: 60, source: "fallback" });
});
test("duration mode is stored only for v2 and validated", () => {
  assert.equal(resolveCreationRenderOptions({ userId: "u", mode: "moving_ai", durationMode: "auto", pipelineVersion: 2 }).options.durationMode, "auto");
  assert.equal(resolveCreationRenderOptions({ userId: "u", mode: "moving_ai", durationMode: "auto", pipelineVersion: 1 }).options.durationMode, "fixed");
  assert.equal(resolveCreationRenderOptions({ userId: "u", mode: "moving_ai", pipelineVersion: 2 }).options.durationMode, "fixed");
  assert.deepEqual(resolveCreationRenderOptions({ userId: "u", mode: "moving_ai", durationMode: "long", pipelineVersion: 2 }),
    { ok: false, error: "Invalid duration mode." });
});

// ── Script budget ──────────────────────────────────────────────────────
const sceneOf = (text) => Array.from({ length: 5 }, (_, i) => ({ index: i + 1, voiceover: text, imagePrompt: "The red bicycle in a warm workshop." }));
const scriptWith = (wordsPerScene) => {
  const text = `${Array(wordsPerScene - 1).fill("rider").join(" ")} home.`;
  const scenes = sceneOf(text);
  return { title: "The red bicycle", fullVoiceoverScript: scenes.map((s) => s.voiceover).join(" "), scenes };
};
const scriptParams = { prompt: "A quiet story about a red bicycle", scriptMode: false, durationSeconds: 30, videoStyle: null, narrationPace: "directed" };
test("natural scripts accept a complete story inside ±6s of speech without a rewrite", async () => {
  requests = [];
  responses = [completion(scriptWith(16))]; // 80 words: over the fixed 66-72 range, inside natural 55-83
  const natural = await generator.generateVideoScriptPack({ ...scriptParams, naturalDuration: true });
  assert.equal(requests.length, 1);
  assert.equal(natural.scenes[0].voiceover.split(" ").length, 16);
  const system = requests[0].messages[0].content;
  assert.match(system, /Target runtime: about 30 seconds/);
  assert.match(system, /anywhere from 23 to 37 seconds/);
  assert.doesNotMatch(system, /non-negotiable/);
  assert.match(requests[0].messages[1].content, /for an about 30-second/);
});
test("fixed scripts keep the strict budget (v1 unchanged)", async () => {
  requests = [];
  responses = [completion(scriptWith(16)), completion(scriptWith(14)), completion(scriptWith(14))];
  await generator.generateVideoScriptPack(scriptParams);
  assert.equal(requests.length, 2, "an 80-word draft is revised under the fixed budget");
  assert.match(requests[0].messages[0].content, /non-negotiable: 30 seconds/);
});
test("natural scripts still bound a runaway draft", async () => {
  requests = [];
  responses = [completion(scriptWith(24)), completion(scriptWith(24)), completion(scriptWith(24))];
  const trimmed = await generator.generateVideoScriptPack({ ...scriptParams, naturalDuration: true });
  const total = trimmed.fullVoiceoverScript.split(/\s+/).length;
  assert.ok(total <= 83, `trimmed to the natural ceiling, got ${total}`);
});

// ── Narration reconciliation ───────────────────────────────────────────
test("natural narration check accepts target ± 7s and ignores trailing silence", () => {
  const spoken = (seconds, audio) => ({ ...transcript(["start"], audio), words: [{ text: "start", start: 0.2, end: 0.5, type: "word" },
    { text: "end", start: seconds - 0.4, end: seconds, type: "word" }] });
  assert.equal(reconcile.naturalNarrationIssue(spoken(33.5, 40), 30), null, "34.3s output with 6.5s trailing silence");
  assert.equal(reconcile.naturalNarrationIssue(spoken(22.5, 22.5), 30), null, "23.3s output");
  assert.match(reconcile.naturalNarrationIssue(spoken(36.5, 36.5), 30), /allows up to 37s/);
  assert.match(reconcile.naturalNarrationIssue(spoken(21, 21), 30), /needs at least 23s/);
  assert.match(reconcile.naturalNarrationIssue({ words: [], audioDurationSecs: 3 }, 30), /could not be measured/);
});
test("v2 reconciliation does not touch narration already inside the window", async () => {
  const input = transcript(Array.from({ length: 33 }, (_, i) => `w${i}`), 34);
  const result = await reconcile.reconcileNarrationTiming({ script: scriptWith(14), transcript: input,
    voice: { elevenLabsVoiceId: "voice", audioUrl: "https://example.com/v.mp3" }, targetSeconds: 30,
    userId: "u", generationId: "g", narrationLocale: "en-US", voiceDeliveryStyle: "auto", generationMode: "moving_ai",
    videoStyle: null, aspect: "9:16", pipelineVersion: 2 });
  assert.equal(result.revised, false);
  assert.equal(result.transcript, input);
});

// ── Render ─────────────────────────────────────────────────────────────
const image = (index, voiceover) => ({ index, voiceover, imagePrompt: "Workshop", image: { url: `https://example.com/${index}.png` }, video: null });
const clip = (seconds, extra = {}) => ({ url: `https://example.com/${seconds}-${Math.random()}.mp4`, objectKey: "k", predictionId: "p",
  modelId: "prunaai/p-video", contentType: "video/mp4", durationSeconds: Math.ceil(seconds), sourceDurationSeconds: seconds,
  resolution: "720p", muted: true, ...extra });
const baseInput = (extra = {}) => ({ aspect: "9:16", title: null, voiceAudioUrl: "https://example.com/voice.mp3",
  scenes: [image(1, "one two three"), image(2, "four five six")],
  transcript: transcript(["one", "two", "three", "four", "five", "six"], 34, 5.5),
  targetDurationSeconds: 30, captionStyleId: "tiktok", musicTrackId: null, musicAudioUrl: null,
  transitionPreset: "whip_slide", pipelineVersion: 2, fps: 30, ...extra });

test("v2 narrated renders follow the narration: no voice stretch, captions on source time", () => {
  const props = buildMainVideoInputProps(baseInput());
  // Last word ends at 0.2 + 5×5.5 + 0.6 = 28.3s → 29.1s with the hold.
  assert.equal(props.durationInFrames, Math.round(29.1 * 30));
  assert.equal(props.voicePlaybackRate, 1);
  const lastWord = props.captions.chunks.flatMap((c) => c.words).at(-1);
  assert.equal(lastWord.startFrame, Math.round(27.7 * 30), "caption frames are unscaled source time");
  assert.equal(props.scenes.at(-1).endFrame, props.durationInFrames);
  const legacy = buildMainVideoInputProps(baseInput({ pipelineVersion: 1 }));
  assert.equal(legacy.durationInFrames, 900, "v1 still renders exactly the tier");
  assert.notEqual(legacy.voicePlaybackRate, 1);
});
test("v2 presenter renders run for their clips' real length at 1×", () => {
  const scenes = [1, 2, 3].map((index) => ({ ...image(index, "line"), video: clip(10.4, { muted: false, modelId: "prunaai/p-video-avatar" }) }));
  const props = buildMainVideoInputProps(baseInput({ scenes, voiceAudioUrl: "", preferSceneVideo: true, sceneTimingMode: "equal", fps: 24,
    transcript: transcript([], 0) }));
  assert.equal(props.durationInFrames, Math.round(31.2 * 24));
  assert.ok(props.scenes.every((scene) => scene.videoPlaybackRate === 1), "presenter clips are never retimed");
  assert.deepEqual(props.scenes.map((s) => s.endFrame - s.startFrame), [250, 249, 250]);
});
test("v2 clip fit: real time, gentle slow-down to 0.9×, then a short hold — never slow motion", () => {
  assert.deepEqual(fitNaturalClip(8, 210, 30), { rate: 1 });
  assert.deepEqual(fitNaturalClip(6.6, 210, 30), { rate: 0.9429 });
  assert.deepEqual(fitNaturalClip(3, 210, 30), { rate: 0.9, playFrames: 100, holdFrames: 110 });
  assert.deepEqual(fitNaturalClip(null, 210, 30), { rate: 1 });
});
test("v2 splits a scene across its clips: contiguous windows, hard cut between shots", () => {
  const scenes = [
    // Scene 1's window is ~16.7s: a 4s shot then a 13s shot cover it at 1×.
    { ...image(1, "one two three"), video: clip(4), videoParts: [clip(13)] },
    { ...image(2, "four five six"), video: clip(20) },
  ];
  const props = buildMainVideoInputProps(baseInput({ scenes, preferSceneVideo: true }));
  assert.equal(props.scenes.length, 3);
  assert.deepEqual(props.scenes.map((s) => s.index), [1, 1, 2]);
  assert.equal(props.scenes[0].startFrame, 0);
  assert.equal(props.scenes[1].startFrame, props.scenes[0].endFrame);
  assert.equal(props.scenes[0].endFrame, 120, "first shot plays its whole 4s clip");
  assert.equal(props.scenes[1].transitionIn, null, "a second shot of the same scene is a hard cut");
  assert.equal(props.scenes[2].transitionIn?.preset, "whip_slide", "scene changes keep the transition");
  assert.ok(props.scenes.every((s) => s.videoPlaybackRate === 1));
  assert.equal(props.scenes.at(-1).endFrame, props.durationInFrames);
});
test("v2 gameplay chains clips with a transition at each join and never loops", () => {
  const gameplay = [{ ...image(1, "the whole narration"), image: null,
    video: clip(30, { modelId: "r2:gameplay" }), videoParts: [clip(30, { modelId: "r2:gameplay" })] }];
  const input = baseInput({ scenes: gameplay, preferSceneVideo: true, transitionPreset: "flash_zoom",
    transitionBetweenParts: true, transcript: transcript(Array.from({ length: 45 }, (_, i) => `w${i}`), 46) });
  const props = buildMainVideoInputProps(input);
  assert.equal(props.scenes.length, 2);
  assert.equal(props.scenes[1].startFrame, 894, "the join ends half a transition early so clip 1 stays at 1×");
  assert.equal(props.scenes[1].transitionIn?.preset, "flash_zoom");
  assert.ok(props.scenes.every((s) => !s.videoShouldLoop && s.videoPlaybackRate === 1));
});

// ── Persistence & migration ────────────────────────────────────────────
test("scene persistence groups clip parts under one scene", async () => {
  const source = await readFile("lib/video-generations/persist.ts", "utf8");
  assert.match(source, /groupSceneVideos\(videos\)/);
  assert.match(source, /videoParts: parts\.map\(toSceneVideo\)/);
});
test("duration mode migration is additive with a checked default", async () => {
  const sql = await readFile("supabase/migrations/20261101130000_duration_mode.sql", "utf8");
  assert.ok(sql.includes("add column if not exists duration_mode text not null default 'fixed'"));
  assert.ok(sql.includes("check (duration_mode in ('fixed', 'auto'))"));
  assert.ok(!/drop column|drop table/i.test(sql));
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
globalThis.fetch = originalFetch;
if (failed) {
  console.error(`${failed} natural-duration test(s) failed.`);
  process.exit(1);
}
console.log(`${cases.length} natural-duration phase-2 tests passed (no network).`);
