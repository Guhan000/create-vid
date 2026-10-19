import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { PGlite } from "@electric-sql/pglite";
import { transform } from "esbuild";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const { alignNarrationSegments, narrationSourceDuration } = await loadScriptModule("lib/remotion/narration-alignment.ts");
const { buildAudioTimeline } = await loadScriptModule("lib/remotion/audio-timeline.ts");
const { buildMainVideoInputProps } = await loadScriptModule("lib/remotion/build-input-props.ts");
const { contiguousFrameWindows } = await loadScriptModule("lib/remotion/frame-windows.ts");
const cases = [];
const test = (name, run) => cases.push({ name, run });
const transcript = (texts, duration = texts.length + 1) => ({ text: texts.join(" "), languageCode: "eng", modelId: "test",
  audioDurationSecs: duration, words: texts.map((text, i) => ({ text, start: i + 0.2, end: i + 0.8, type: "word" })) });
const segments = (texts) => texts.map((text, i) => ({ index: i + 1, text }));
const scene = (index, voiceover) => ({ index, voiceover, imagePrompt: "Workshop", image: { url: `https://example.com/${index}.png` }, video: null });
const checkWindows = (result) => {
  if (!result.segments.length) return;
  assert.equal(result.segments[0].startSec, 0);
  assert.equal(result.segments.at(-1).endSec, result.sourceDurationSeconds);
  result.segments.forEach((segment, i) => {
    assert.ok(Number.isFinite(segment.startSec) && Number.isFinite(segment.endSec));
    assert.ok(segment.endSec >= segment.startSec);
    if (i) assert.equal(segment.startSec, result.segments[i - 1].endSec);
  });
};
test("matches content rather than allocating transcript word counts", () => {
  const input = transcript(["the", "rider", "carefully", "checks", "the", "red", "wheel", "then", "leaves", "home"]);
  const result = alignNarrationSegments(segments(["The rider checks the red wheel.", "Then leaves home."]), input);
  assert.equal(result.method, "matched");
  assert.equal(result.segments[1].startSec, 7.2);
  checkWindows(result);
});
test("aligns in a Worker runtime without the Node process global", async () => {
  const source = await readFile("lib/remotion/narration-alignment.ts", "utf8");
  const { code } = await transform(source, { loader: "ts", format: "cjs" });
  const testModule = { exports: {} };
  runInNewContext(code, { module: testModule, exports: testModule.exports });
  const result = testModule.exports.alignNarrationSegments(
    segments(["hello", "world"]), transcript(["hello", "world"]),
  );
  assert.equal(result.method, "matched");
});
test("preserves initial silence, internal pauses and final tail", () => {
  const input = transcript(["hello", "world"], 9);
  input.words[0] = { text: "hello", start: 1, end: 2, type: "word" };
  input.words[1] = { text: "world", start: 6, end: 7, type: "word" };
  const result = alignNarrationSegments(segments(["hello", "world"]), input);
  assert.equal(result.segments[1].startSec, 6);
  assert.equal(result.segments.at(-1).endSec, 9);
  checkWindows(result);
});
test("normalizes case, apostrophes and punctuation without rewriting narration", () => {
  const result = alignNarrationSegments(segments(["DON’T stop!", "Keep going."]), transcript(["don't", "stop", "keep", "going"]));
  assert.equal(result.method, "matched");
});
test("supports Tamil, Hindi and CJK segmentation differences", () => {
  for (const [script, words] of [
    [["வணக்கம் உலகம்", "மீண்டும் வருக"], ["வணக்கம்", "உலகம்", "மீண்டும்", "வருக"]],
    [["नमस्ते दुनिया", "फिर मिलेंगे"], ["नमस्ते", "दुनिया", "फिर", "मिलेंगे"]],
    [["你好世界", "再次见面"], ["你好", "世界", "再次", "见面"]],
  ]) {
    const result = alignNarrationSegments(segments(script), transcript(words));
    assert.equal(result.method, "matched");
    assert.equal(result.segments[1].startSec, 2.2);
  }
});
test("does not invent a precise cut inside a merged provider word", () => {
  const result = alignNarrationSegments(segments(["你好", "世界"]), transcript(["你好世界"]));
  assert.equal(result.method, "estimated");
  assert.equal(result.reason, "ambiguous_boundary");
  checkWindows(result);
});
test("repeated phrases match in sequence", () => {
  const result = alignNarrationSegments(segments(["go now", "go now", "stay here"]), transcript(["go", "now", "go", "now", "stay", "here"]));
  assert.deepEqual(result.segments.map((part) => part.startSec), [0, 2.2, 4.2]);
});
test("low confidence falls back explicitly and snaps to word starts", () => {
  const input = transcript(["something", "entirely", "different", "was", "spoken"]);
  const result = alignNarrationSegments(segments(["red bicycle", "blue sky"]), input);
  assert.equal(result.method, "estimated");
  assert.equal(result.reason, "low_coverage");
  assert.ok(input.words.some((word) => word.start === result.segments[1].startSec));
  checkWindows(result);
});
test("missing boundary words are not treated as exact matches", () => {
  const result = alignNarrationSegments(segments(["one two three four", "five six seven eight"]), transcript(["one", "two", "three", "six", "seven", "eight"]));
  assert.equal(result.reason, "ambiguous_boundary");
  checkWindows(result);
});
test("empty transcripts, fewer words than scenes and malformed timestamps remain monotonic", () => {
  const inputs = [transcript([], 30), transcript(["one"], 30), transcript(["one", "two"], 30)];
  inputs[2].words[1].start = Number.NaN;
  for (const input of inputs) {
    const result = alignNarrationSegments(segments(["one", "two", "three", "four", "five"]), input);
    assert.equal(result.method, "estimated");
    checkWindows(result);
    assert.ok(result.segments.every((segment) => segment.endSec > segment.startSec));
  }
});
test("overlapping or unordered timestamps are rejected as precise anchors", () => {
  const input = transcript(["one", "two"]);
  input.words[1].start = 0.5;
  assert.equal(alignNarrationSegments(segments(["one", "two"]), input).reason, "invalid_timestamps");
});
test("large inputs fall back without unbounded quadratic allocation", () => {
  const text = Array(1100).fill("word");
  const result = alignNarrationSegments(segments([text.join(" ")]), transcript(text));
  assert.equal(result.reason, "input_limit");
});
test("timestamps outside measured audio are estimated within the actual duration", () => {
  const result = alignNarrationSegments(segments(["one", "two"]), transcript(["one", "two"], 1));
  assert.equal(result.reason, "invalid_timestamps");
  assert.equal(result.sourceDurationSeconds, 1);
  checkWindows(result);
});
test("missing/non-finite duration uses the last valid word end", () => {
  const input = transcript(["hello", "world"]);
  input.audioDurationSecs = Number.NaN;
  assert.equal(narrationSourceDuration(input), 1.8);
  assert.equal(alignNarrationSegments([], input).segments.length, 0);
});
test("frame quantization covers every frame exactly once including tiny windows", () => {
  const windows = contiguousFrameWindows([0.001, 0.002, 0.003, 1], 30, 30);
  assert.deepEqual(windows, [{ startFrame: 0, endFrame: 1 }, { startFrame: 1, endFrame: 2 }, { startFrame: 2, endFrame: 3 }, { startFrame: 3, endFrame: 30 }]);
  assert.throws(() => contiguousFrameWindows([1, 2], 1, 30));
});
const renderInput = (input) => ({ aspect: "9:16", title: null, voiceAudioUrl: "https://example.com/voice.mp3",
  scenes: [scene(1, "one two"), scene(2, "three four")], transcript: input,
  targetDurationSeconds: 30, captionStyleId: null, musicTrackId: null, musicAudioUrl: null });
test("render windows scale once alongside voice playback and retain final runtime", () => {
  const result = buildMainVideoInputProps(renderInput(transcript(["one", "two", "three", "four"], 10)));
  assert.equal(result.voicePlaybackRate, 10 / 30);
  assert.equal(result.scenes[0].endFrame, 198);
  assert.equal(result.scenes[1].startFrame, 198);
  assert.equal(result.scenes[1].endFrame, 900);
});
test("scene cuts and caption highlights use the same scaled audio timebase", () => {
  const result = buildMainVideoInputProps({ ...renderInput(transcript(["one", "two", "three", "four"], 10)), captionStyleId: "tiktok" });
  const boundaryWord = result.captions.chunks.flatMap((chunk) => chunk.words).find((word) => word.text === "three");
  assert.equal(boundaryWord.startFrame, result.scenes[1].startFrame);
});
test("31.2-second narration renders in exactly 30 seconds with aligned captions", () => {
  const input = transcript(["one", "two", "three", "four"], 31.2);
  input.words[3] = { text: "four", start: 30.1, end: 30.7, type: "word" };
  const result = buildMainVideoInputProps({ ...renderInput(input), captionStyleId: "tiktok" });
  assert.equal(result.durationInFrames, 900);
  assert.equal(result.voicePlaybackRate, 1.04);
  assert.equal(result.scenes.at(-1).endFrame, 900);
  const lastCaptionWord = result.captions.chunks.flatMap((chunk) => chunk.words).at(-1);
  assert.equal(lastCaptionWord.endFrame, Math.round(30.7 / 1.04 * 30));
  assert.ok(lastCaptionWord.endFrame < result.durationInFrames);
});
test("fixed presenter timing is unchanged and absent transcript still covers the runtime", () => {
  const fixed = buildMainVideoInputProps({ ...renderInput(transcript(["one", "two"], 10)), sceneTimingMode: "equal" });
  assert.equal(fixed.scenes[0].endFrame, 450);
  assert.equal(fixed.voicePlaybackRate, 1);
  const silent = buildMainVideoInputProps({ ...renderInput(transcript([], 0)), voiceAudioUrl: "" });
  assert.equal(silent.scenes[0].endFrame, 450);
  assert.equal(silent.scenes.at(-1).endFrame, 900);
});
test("single presenter clip retimes embedded audio and mouth motion together", () => {
  const clipScene = { ...scene(1, "Hello there."), video: {
    url: "https://example.com/presenter.mp4", sourceDurationSeconds: 27,
    durationSeconds: 30, muted: false,
  } };
  const result = buildMainVideoInputProps({ ...renderInput(transcript([], 0)),
    scenes: [clipScene], voiceAudioUrl: "", preferSceneVideo: true,
    sceneTimingMode: "equal" });
  assert.equal(result.scenes[0].videoPlaybackRate, 0.9);
  assert.equal(result.scenes[0].endFrame, 900);
  assert.equal(result.voiceAudioUrl, "");
});

function plannedFixture() {
  const scenes = ["one", "two", "three", "four", "five"].map((word, i) => scene(i + 1, `rider checks wheel ${word}`));
  const plan = { version: 1, locale: "en-US", story: Object.fromEntries(["audience", "objective", "hook", "payoff", "callToAction", "tone", "emotionArc", "visualBible", "narratorProfile", "musicProfile"].map((key) => [key, "Grounded"]).concat([["factsToVerify", []]])),
    beats: scenes.map((s) => ({ sceneIndex: s.index, text: s.voiceover, purpose: "Progress", emotion: "curious", emphasis: [], pauseAfterMs: 0, pronunciation: [], estimatedDurationSeconds: 6 })),
    shots: scenes.flatMap((s, i) => ["rider checks", s.voiceover.split(" ").slice(2).join(" ")].map((anchorPhrase, j) => ({ index: i * 2 + j + 1, beatIndex: s.index, anchorPhrase, estimatedDurationSeconds: 3, sourcePreference: "image", subject: "Rider", action: "Repairing", location: "Workshop", camera: "Close-up", motion: "Pan", continuity: "Same bicycle", focalPoint: "Wheel", imagePrompt: "Wheel", videoPrompt: "Repairs wheel", transitionIntent: "cut", negativePrompt: "No text" }))) };
  return { scenes, plan, transcript: transcript(scenes.flatMap((s) => s.voiceover.split(" ")), 30), durationSeconds: 30, locale: "en-US" };
}
test("resolves planned shot anchors against audio, not estimated shot durations", () => {
  const result = buildAudioTimeline(plannedFixture());
  assert.equal(result.shotStatus, "matched");
  assert.equal(result.shots.segments.length, 10);
  assert.equal(result.shots.segments[1].startSec, 2.2);
  assert.notEqual(result.shots.segments[1].startSec, 3);
  checkWindows(result.shots);
});
test("invalid plans cannot supply trusted shot boundaries; old rows need no plan", () => {
  const fixture = plannedFixture(); fixture.plan.shots[1].anchorPhrase = "invented";
  assert.equal(buildAudioTimeline(fixture).shotStatus, "invalid_plan");
  assert.equal(buildAudioTimeline({ ...fixture, plan: null }).shotStatus, "unavailable");
});
test("phase-3 migration is additive and rejects malformed timeline versions", async () => {
  const db = await PGlite.create();
  try {
    await db.exec("create table public.video_generations(id integer primary key); insert into video_generations values(1)");
    await db.exec(await readFile("supabase/migrations/20261015130000_add_audio_timeline.sql", "utf8"));
    assert.equal((await db.query("select audio_timeline from video_generations")).rows[0].audio_timeline, null);
    await assert.rejects(db.exec("update video_generations set audio_timeline='{}'"));
    await db.query("update video_generations set audio_timeline=$1", [JSON.stringify(buildAudioTimeline(plannedFixture()))]);
  } finally { await db.close(); }
});
test("shared persistence stores transcript and timeline atomically; read failure does not overwrite", async () => {
  const fixture = plannedFixture();
  let saved, readError = false;
  globalThis.__timingDb = { from: () => {
    const query = { select: () => query, eq: () => query,
      single: async () => ({ error: readError ? new Error("read failed") : null, data: {
        scenes: fixture.scenes, production_plan: fixture.plan, duration_seconds: 30,
        narration_locale: "en-US", generator_family: "faceless",
      } }),
      update: (value) => { saved = value; return query; },
      then: (resolve) => Promise.resolve({ error: null }).then(resolve) };
    return query;
  } };
  try {
    const persistence = await loadScriptModule("lib/video-generations/persist.ts", [{ name: "timing-db", setup(build) {
      build.onResolve({ filter: /^@\/lib\/supabase\/admin$/ }, () => ({ path: "db", namespace: "mock" }));
      build.onLoad({ filter: /.*/, namespace: "mock" }, () => ({ contents: "export const createAdminClient = () => globalThis.__timingDb;" }));
    } }]);
    await persistence.persistTranscriptResult("test", fixture.transcript, "music");
    assert.equal(saved.audio_timeline.shotStatus, "matched");
    assert.deepEqual(saved.transcript.words, fixture.transcript.words);
    assert.equal(saved.current_step, "music");
    saved = undefined; readError = true;
    await assert.rejects(persistence.persistTranscriptResult("test", fixture.transcript));
    assert.equal(saved, undefined);
  } finally { delete globalThis.__timingDb; }
});

const originalFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error("No network in timing tests"); };
try {
  for (const { name, run } of cases) { await run(); console.log(`PASS ${name}`); }
  console.log(`${cases.length} audio-alignment tests passed (no network).`);
} finally { globalThis.fetch = originalFetch; }
