import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";
import { fixtures } from "./fixtures.mjs";

const { buildEditDecisionList, scriptForEdits, fitEditedClip, narrationCutCandidates } = await loadScriptModule("lib/remotion/edit-decisions.ts");
const { buildMainVideoInputProps } = await loadScriptModule("lib/remotion/build-input-props.ts");
const { scriptRollout } = await loadScriptModule("lib/video-script/rollout.ts");
const { parseProductionPlan } = await loadScriptModule("lib/video-script/production-plan.ts");
const { evaluateBenchmark, QUALITY_DIMENSIONS } = await loadScriptModule("lib/video-quality/benchmark.ts");
const { validateVisualReview } = await loadScriptModule("lib/video-quality/visual-review.ts");
const { mp4VideoDuration, StreamingMp4Duration, assertPresenterClipCoversSpeech, assertPresenterClipPlaybackPace } = await loadScriptModule("lib/video-quality/mp4-duration.ts");
const { buildStockSearchQueries } = await loadScriptModule("lib/stock-video/query.ts");
let editRow, editWrites = 0, editReadError = false;
globalThis.__editDb = { from: () => {
  let patch, condition;
  const query = { select: () => query, eq: () => query, is: (key, value) => { condition = [key, value]; return query; },
    single: async () => ({ data: editRow, error: editReadError ? new Error("unavailable") : null }),
    update: (value) => { patch = value; return query; }, then: (done) => {
      if (patch && (!condition || editRow[condition[0]] === condition[1])) { Object.assign(editRow, patch); editWrites++; }
      return Promise.resolve({ error: null }).then(done);
    } };
  return query;
} };
const { prepareGenerationEdit } = await loadScriptModule("lib/video-generations/prepare-edit.ts", [{ name: "edit-db", setup(build) {
  build.onResolve({ filter: /^@\/lib\/supabase\/admin$/ }, () => ({ path: "db", namespace: "edit-mock" }));
  build.onLoad({ filter: /.*/, namespace: "edit-mock" }, () => ({ contents: "export const createAdminClient=()=>globalThis.__editDb" }));
} }]);
const tests = [], test = (name, fn) => tests.push({ name, fn });
const originalEnv = { ...process.env }, originalFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error("Network forbidden in offline tests"); };

function fixture() {
  const texts = Array.from({ length: 10 }, (_, i) => `Subject${i} moves forward.`);
  const scenes = Array.from({ length: 5 }, (_, i) => ({ index: i + 1, voiceover: texts.slice(i * 2, i * 2 + 2).join(" "), imagePrompt: "A cyclist" }));
  const script = { title: "Cyclist", narrationLocale: "en-US", fullVoiceoverScript: scenes.map((s) => s.voiceover).join(" "), scenes };
  const plan = { version: 2, locale: "en-US",
    story: Object.fromEntries(["audience", "objective", "hook", "payoff", "callToAction", "tone", "emotionArc", "visualBible", "narratorProfile", "musicProfile"].map((s) => [s, "Cyclist"]).concat([["factsToVerify", []]])),
    beats: scenes.map((s) => ({ sceneIndex: s.index, text: s.voiceover, purpose: "setup", emotion: "calm", emphasis: [], pauseBeforeMs: 0, pauseAfterMs: 0, introducesSubject: false, introducesLocation: false, pronunciation: [], estimatedDurationSeconds: 6 })),
    shots: texts.map((text, i) => ({ index: i + 1, beatIndex: Math.floor(i / 2) + 1, anchorPhrase: text,
      estimatedDurationSeconds: 3, estimatedStartSeconds: i * 3, estimatedEndSeconds: (i + 1) * 3,
      sourcePreference: "image", subject: "Cyclist", action: "moves", location: "street", camera: "wide", motion: "hold",
      continuity: "red coat", focalPoint: "cyclist", focalCoordinates: { x: 0.4, y: 0.45 }, motionIntensity: 0.2,
      imagePrompt: "Cyclist moves", videoPrompt: "Cyclist moves", negativePrompt: "no text", transitionIntent: i === 3 ? "dissolve" : "cut",
      stockSearchQuery: "cycling street", localizedStockSearchQuery: "cycling street" })) };
  script.productionPlan = plan;
  const words = texts.flatMap((text, i) => {
    const start = i === 0 ? 0 : 1.5 + (i - 1) * 95 / 30;
    const duration = i === 0 ? 1.5 : 95 / 30;
    return text.split(" ").map((text, j) => ({ text, start: start + j * duration / 3,
      end: start + (j + 1) * duration / 3 - 0.05, type: "word" }));
  });
  return { script, transcript: { text: script.fullVoiceoverScript, modelId: "scribe_v2", languageCode: "eng", audioDurationSecs: 30, words } };
}

test("baseline covers omitted genres and hard pronunciation without losing modes/locales", () => {
  for (const genre of ["finance", "motivation", "horror", "product", "news"]) assert.ok(fixtures.some((f) => f.genre === genre));
  assert.ok(fixtures.some((f) => f.id.includes("pronunciation")));
  assert.ok(new Set(fixtures.map((f) => f.narrationLocale)).size >= 5);
});
test("v2 complete contract validates and rejects invalid coordinates, pauses and windows", () => {
  const { script } = fixture();
  assert.equal(parseProductionPlan(script.productionPlan, script, 30, "en-US").version, 2);
  for (const mutate of [(p) => p.beats[0].pauseBeforeMs = -1, (p) => p.shots[0].focalCoordinates.x = 2,
    (p) => p.shots[0].estimatedEndSeconds = 9, (p) => delete p.beats[0].introducesLocation]) {
    const plan = structuredClone(script.productionPlan); mutate(plan);
    assert.throws(() => parseProductionPlan(plan, script, 30, "en-US"));
  }
});
test("edit list uses meaningful word-safe cuts, natural runtime and planned shot assets", () => {
  const { script, transcript } = fixture();
  const edl = buildEditDecisionList(script, transcript, 30);
  assert.equal(edl.shots.length, 10); assert.equal(edl.durationInFrames, 900);
  assert.ok(edl.shots[0].endFrame <= 60);
  for (let i = 1; i < edl.shots.length; i++) {
    const shot = edl.shots[i];
    assert.equal(shot.startFrame, edl.shots[i - 1].endFrame);
    assert.ok(shot.endFrame - shot.startFrame >= 75 && shot.endFrame - shot.startFrame <= 120);
    assert.ok(!transcript.words.some((w) => w.start < shot.startFrame / 30 - 1e-7 && w.end > shot.startFrame / 30 + 1e-7));
  }
  assert.ok(edl.shots.slice(1).filter((s) => s.transition.kind === "cut").length >= 7);
  assert.ok(edl.shots.every((s) => s.transition.frames <= 8));
  const expanded = scriptForEdits(script, edl);
  assert.equal(expanded.fullVoiceoverScript, script.fullVoiceoverScript);
  assert.equal(expanded.scenes.length, 10);
  assert.equal(expanded.scenes.map((s) => s.voiceover).join(" "), script.fullVoiceoverScript);
});
test("unreliable timestamps, wrong runtime and impossible pacing fail closed", () => {
  const { script, transcript } = fixture();
  assert.throws(() => buildEditDecisionList(script, { ...transcript, words: [] }, 30), /confident/);
  assert.throws(() => buildEditDecisionList(script, { ...transcript, audioDurationSecs: 80 }, 30), /tolerance/);
  const slowHook = structuredClone(transcript);
  slowHook.words.forEach((w) => { if (w.start >= 1.5) { w.start += 3; w.end += 3; } });
  slowHook.audioDurationSecs = 33;
  assert.throws(() => buildEditDecisionList(script, slowHook, 30), /pacing/);
});
test("frame rounding never creates mid-word boundaries and labels explicit breaths", () => {
  const { script, transcript } = fixture();
  transcript.words[2].end = 1.501; transcript.words[3].start = 1.51;
  assert.ok(!narrationCutCandidates(transcript, script.productionPlan, [1.51]).some((c) => c.frame === 45));
  transcript.words[2].end = 1.1; transcript.words[3].start = 1.5;
  transcript.words.push({ text: "breathing", start: 1.15, end: 1.4, type: "audio_event" });
  assert.ok(narrationCutCandidates(transcript, script.productionPlan, [1.5]).some((c) => c.reason === "breath"));
});
test("clip policy trims, gently slows, holds short tails and rejects large mismatch", () => {
  assert.deepEqual(fitEditedClip(9, 90), { rate: 1, playFrames: 90, holdFrames: 0 });
  assert.ok(fitEditedClip(2.9, 90).rate >= 0.95);
  assert.ok(fitEditedClip(2.6, 90).holdFrames <= 12);
  assert.throws(() => fitEditedClip(1, 90), /replace/);
  assert.throws(() => fitEditedClip(NaN, 90));
});
test("renderer consumes edits, keeps voice/captions natural and validates assets", () => {
  const { script, transcript } = fixture(), edl = buildEditDecisionList(script, transcript, 30);
  const scenes = scriptForEdits(script, edl).scenes.map((s) => ({ ...s, image: { url: "https://example.com/image.webp" }, video: { url: "https://example.com/clip.mp4", sourceDurationSeconds: 5 } }));
  const input = { aspect: "9:16", title: "Test", voiceAudioUrl: "https://example.com/voice.mp3", scenes, transcript, editDecisionList: edl,
    targetDurationSeconds: 30, captionStyleId: "tiktok", musicTrackId: null, musicAudioUrl: null };
  const props = buildMainVideoInputProps(input);
  assert.equal(props.voicePlaybackRate, 1); assert.equal(props.scenes.length, 10);
  assert.equal(props.scenes[0].directedMotion.kind, "hold");
  assert.deepEqual(props.scenes[0].directedMotion.focalPoint, { x: 0.4, y: 0.45 });
  const video = buildMainVideoInputProps({ ...input, preferSceneVideo: true });
  assert.ok(video.scenes.every((s) => s.videoPlaybackRate === 1));
  assert.throws(() => buildMainVideoInputProps({ ...input, scenes: scenes.slice(1) }), /do not match/);
  const localized = buildMainVideoInputProps({ ...input, narrationLocale: "ar-SA" });
  assert.equal(localized.captions.locale, "ar-SA");
  assert.equal(props.captions.locale, undefined);
});
test("shot-edited faceless renders honor selected duration after small TTS drift", () => {
  const { script, transcript } = fixture();
  transcript.audioDurationSecs = 31.2;
  transcript.words = transcript.words.map((word) => ({ ...word, start: word.start * 1.04, end: word.end * 1.04 }));
  const edl = buildEditDecisionList(script, transcript, 30);
  const scenes = scriptForEdits(script, edl).scenes.map((shot) => ({
    ...shot, image: { url: "https://example.com/image.webp" }, video: null,
  }));
  const props = buildMainVideoInputProps({ aspect: "9:16", title: "Test",
    voiceAudioUrl: "https://example.com/voice.mp3", scenes, transcript, editDecisionList: edl,
    targetDurationSeconds: 30, captionStyleId: "tiktok", musicTrackId: null, musicAudioUrl: null });
  assert.equal(props.durationInFrames, 900);
  assert.equal(props.voicePlaybackRate, 1.04);
  assert.equal(props.scenes.at(-1).endFrame, 900);
  assert.ok(props.captions.chunks.flatMap((chunk) => chunk.words).every((word) => word.endFrame <= 900));
});
test("canary allocation is deterministic, independent and strictly validated", () => {
  process.env.OPENAI_SCRIPT_CONTROL_MODEL = "gpt-4.1-mini";
  process.env.OPENAI_VIDEO_SCRIPT_MODEL = "gpt-6-luna";
  process.env.VIDEO_SCRIPT_CANARY_PERCENT = "10"; process.env.VIDEO_SCRIPT_SHADOW_PERCENT = "5";
  const cohorts = new Set(Array.from({ length: 1000 }, (_, i) => scriptRollout(String(i)).cohort));
  assert.equal(cohorts.size, 3); assert.deepEqual(scriptRollout("stable"), scriptRollout("stable"));
  process.env.VIDEO_SCRIPT_CANARY_PERCENT = "100"; process.env.VIDEO_SCRIPT_SHADOW_PERCENT = "0";
  assert.equal(scriptRollout("stable").primaryModel, "gpt-6-luna");
  process.env.VIDEO_SCRIPT_SHADOW_PERCENT = "5"; assert.throws(() => scriptRollout("stable"));
});
test("localized stock queries retain non-Latin script", () => {
  assert.ok(buildStockSearchQueries({ scene: { stockSearchQuery: "train", localizedStockSearchQuery: "சென்னை ரயில்", imagePrompt: "train", voiceover: "train" }, title: "train", originalPrompt: "train" }).includes("சென்னை ரயில்"));
});
test("visual review shape cannot invent an approval or unbounded focal point", () => {
  const report = { scores: Object.fromEntries(["identity", "anatomy", "artifacts", "composition", "relevance", "temporalConsistency"].map((s) => [s, 4])), reasons: [], focalPoint: { x: 0.5, y: 0.5 } };
  assert.deepEqual(validateVisualReview(report), report);
  assert.throws(() => validateVisualReview({ ...report, focalPoint: { x: 9, y: 0 } }));
  assert.throws(() => validateVisualReview({ ...report, scores: {} }));
});
test("benchmarks require all evidence and reject quality/cost regressions", () => {
  const scores = Object.fromEntries(QUALITY_DIMENSIONS.map((s) => [s, 4]));
  const runs = ["control", "candidate"].map((variant) => ({ caseId: "a", runId: variant, variant, success: true, humanReviewed: true, costUsd: variant === "control" ? 1 : 0.8, latencyMs: 100, retries: 0, usableSeconds: 30, scores }));
  assert.equal(evaluateBenchmark(runs, ["a"], 1).status, "passed");
  assert.equal(evaluateBenchmark(runs, ["a"]).status, "incomplete");
  assert.equal(evaluateBenchmark(runs, ["a", "b"], 1).status, "incomplete");
  assert.equal(evaluateBenchmark([{ ...runs[0], costUsd: null }, runs[1]], ["a"], 1).status, "incomplete");
  assert.equal(evaluateBenchmark([runs[0], { ...runs[1], costUsd: 2 }], ["a"], 1).status, "failed");
  assert.equal(evaluateBenchmark([runs[0], { ...runs[1], scores: { ...scores, continuity: 2 } }], ["a"], 1).status, "failed");
  assert.equal(evaluateBenchmark([runs[0], { ...runs[1], costUsd: 1 }], ["a"], 1).status, "failed");
  assert.throws(() => evaluateBenchmark([runs[0], runs[0]], ["a"]));
});
test("MP4 duration comes from video media clock; malformed boxes are rejected", () => {
  const box = (type, ...parts) => { const body = Buffer.concat(parts), header = Buffer.alloc(8); header.writeUInt32BE(body.length + 8); header.write(type, 4); return Buffer.concat([header, body]); };
  const handler = Buffer.alloc(12); handler.write("vide", 8);
  const mdhd = Buffer.alloc(24); mdhd.writeUInt32BE(1000, 12); mdhd.writeUInt32BE(6250, 16);
  const video = box("moov", box("trak", box("mdia", box("hdlr", handler), box("mdhd", mdhd))));
  assert.equal(mp4VideoDuration(video), 6.25);
  const mdat = box("mdat", Buffer.alloc(2000));
  const streamed = Buffer.concat([mdat, video]);
  const probe = new StreamingMp4Duration();
  for (let offset = 0; offset < streamed.length; offset += 3) probe.push(streamed.subarray(offset, offset + 3));
  assert.equal(probe.finish(), 6.25, "MP4 metadata can be found after streamed video payload");
  const incomplete = new StreamingMp4Duration();
  incomplete.push(streamed.subarray(0, mdat.length + 4));
  assert.throws(() => incomplete.finish(), /missing or truncated/);
  assert.doesNotThrow(() => assertPresenterClipCoversSpeech(6.25, 6.8));
  assert.throws(() => assertPresenterClipCoversSpeech(6.25, 7.2), /truncates narration/);
  assert.doesNotThrow(() => assertPresenterClipPlaybackPace(9.2, 10));
  assert.throws(() => assertPresenterClipPlaybackPace(6, 10), /excessive playback retiming/);
  assert.throws(() => mp4VideoDuration(video.subarray(0, 20)));
  assert.throws(() => mp4VideoDuration(new Uint8Array([1, 2, 3])));
});
test("both orchestrators persist edits before images and pass edits to the renderer", async () => {
  for (const file of ["inngest/generateVideo.ts", "workers/video-generation-workflow.ts"]) {
    const source = await readFile(file, "utf8");
    assert.match(source, /prepare-shot-edit/); assert.match(source, /editDecisionList: script/);
    assert.match(source, /params\.script\.editDecisionList\.shots/);
    assert.match(source, /narrationLocale/);
    assert.match(source, /musicSettings/);
  }
});
test("talking-character scene voice generation stays sequential in both orchestrators", async () => {
  const inngestSource = await readFile("inngest/generateVideo.ts", "utf8");
  const workflowSource = await readFile("workers/video-generation-workflow.ts", "utf8");
  for (const source of [inngestSource, workflowSource]) {
    const sequentialStart = source.indexOf("Each scene performs its own ElevenLabs TTS request");
    const sequentialEnd = source.indexOf("return talkingCharacterVideos;", sequentialStart);
    assert.ok(sequentialStart >= 0 && sequentialEnd > sequentialStart);
    const sequentialBlock = source.slice(sequentialStart, sequentialEnd);
    assert.match(sequentialBlock, /for \(const scene of (?:scriptResult|script)\.scenes\)/);
    assert.match(sequentialBlock, /talkingCharacterVideos\.push\(sceneVideo\)/);
    assert.doesNotMatch(sequentialBlock, /Promise\.all/);
  }
});
test("shared edit barrier atomically persists shot assets and reuses frozen decisions", async () => {
  const { script, transcript } = fixture();
  process.env.VIDEO_SHOT_EDITING_ENABLED = "true";
  editRow = { generator_family: "faceless", duration_seconds: 30, transcript, edit_decision_list: null };
  const expanded = await prepareGenerationEdit("generation", script);
  assert.equal(editWrites, 1); assert.equal(editRow.scenes.length, 10);
  assert.deepEqual(expanded.editDecisionList, editRow.edit_decision_list);
  process.env.VIDEO_SHOT_EDITING_ENABLED = "false";
  assert.deepEqual(await prepareGenerationEdit("generation", script), expanded);
  assert.equal(editWrites, 1);
  editReadError = true;
  await assert.rejects(prepareGenerationEdit("generation", script), /load edit/);
  assert.equal(editWrites, 1); editReadError = false;
});
test("edit barrier leaves legacy and presenter scenes unchanged", async () => {
  const { script, transcript } = fixture();
  editRow = { generator_family: "faceless", duration_seconds: 30, transcript, edit_decision_list: null };
  process.env.VIDEO_SHOT_EDITING_ENABLED = "false";
  assert.equal(await prepareGenerationEdit("generation", script), script);
  process.env.VIDEO_SHOT_EDITING_ENABLED = "true"; editRow.generator_family = "avatar";
  assert.equal(await prepareGenerationEdit("generation", script), script);
  assert.equal(editWrites, 1); delete process.env.VIDEO_SHOT_EDITING_ENABLED;
});
test("migration preserves old rows, allows v2, enforces approval and scopes review reads", async () => {
  const db = await PGlite.create();
  try {
    await db.exec("create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; create table video_generations(id uuid primary key, user_id uuid); insert into video_generations values('00000000-0000-0000-0000-000000000001',null)");
    for (const file of ["20261015120000_add_script_planning.sql", "20261016120000_add_visual_anchor.sql", "20261016140000_complete_video_quality_pipeline.sql"]) await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"));
    const row = (await db.query("select edit_decision_list, script_rollout from video_generations")).rows[0];
    assert.equal(row.edit_decision_list, null); assert.equal(row.script_rollout, null);
    await assert.rejects(db.exec("update video_generations set visual_anchor='{\"version\":1,\"image\":{},\"reviewStatus\":\"approved\"}'"));
    const { script, transcript } = fixture();
    await db.query("update video_generations set production_plan=$1, planning_status='completed', edit_decision_list=$2", [JSON.stringify(script.productionPlan), JSON.stringify(buildEditDecisionList(script, transcript, 30))]);
    await assert.rejects(db.exec("update video_generations set edit_decision_list='{}'"));
    assert.equal((await db.query("select relrowsecurity from pg_class where relname='video_asset_reviews'")).rows[0].relrowsecurity, true);
    await db.exec(`
      insert into auth.users values ('10000000-0000-0000-0000-000000000001'),('10000000-0000-0000-0000-000000000002');
      update video_generations set user_id='10000000-0000-0000-0000-000000000001';
      insert into video_generations(id,user_id) values ('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002');
      insert into video_asset_reviews(generation_id,user_id,asset_id,scene_index,asset_url,review) values
        ('00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','own',1,'https://example.com/own','{"version":1,"status":"approved"}'),
        ('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','other',1,'https://example.com/other','{"version":1,"status":"approved"}'),
        ('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001','wrong-owner',1,'https://example.com/wrong','{"version":1,"status":"approved"}');
      grant usage on schema auth to authenticated;
      grant select on video_generations to authenticated;
      set role authenticated;
      set request.jwt.claim.sub='10000000-0000-0000-0000-000000000001';
    `);
    assert.deepEqual((await db.query("select asset_id from video_asset_reviews")).rows.map((r) => r.asset_id), ["own"]);
    await assert.rejects(db.exec("delete from video_asset_reviews"));
    await db.exec("reset role");
  } finally { await db.close(); }
});

try {
  for (const { name, fn } of tests) { await fn(); console.log(`PASS ${name}`); }
  console.log(`${tests.length} quality pipeline tests passed (no network).`);
} finally {
  globalThis.fetch = originalFetch;
  delete globalThis.__editDb;
  for (const key of Object.keys(process.env)) if (!(key in originalEnv)) delete process.env[key];
  Object.assign(process.env, originalEnv);
}
