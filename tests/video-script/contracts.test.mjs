import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";
import { fixtures } from "./fixtures.mjs";

const cases = [];
const test = (name, run) => cases.push({ name, run });
const model = await loadScriptModule("lib/video-script/model-config.ts");
const locale = await loadScriptModule("lib/video-script/locale.ts");
const plans = await loadScriptModule("lib/video-script/production-plan.ts");
const schema = await loadScriptModule("lib/video-script/schema.ts");
const parser = await loadScriptModule("lib/video-script/parse-script-pack.ts");
let requests = [], responses = [], databaseRow, saved, analysisRequests = [], analysisResponse;
const inputAnalysis = { sourceKind: "brief", delivery: "story", viewpoint: "third person", audience: "general",
  tone: "warm", setting: "workshop", chronology: "repair then ride", requiredDetails: ["red bicycle"],
  recurringSubject: "young rider with a red bicycle", visualBible: "Same rider, red bicycle, warm workshop light." };
const mocks = [{ name: "script-external-doubles", setup(build) {
  build.onResolve({ filter: /^openai$/ }, () => ({ path: "openai", namespace: "mock" }));
  build.onResolve({ filter: /^@\/lib\/supabase\/admin$/ }, () => ({ path: "db", namespace: "mock" }));
  build.onLoad({ filter: /.*/, namespace: "mock" }, ({ path }) => ({ contents: path === "openai"
    ? "export default class OpenAI { chat = {completions: {create: (request) => globalThis.__scriptTest.complete(request)}} }"
    : "export const createAdminClient = () => globalThis.__scriptTest.db;" }));
} }];
globalThis.__scriptTest = {
  complete: async (request) => {
    if (request.response_format?.json_schema?.name === "video_input_analysis_v1") {
      analysisRequests.push(request);
      return (Array.isArray(analysisResponse) ? analysisResponse.shift() : analysisResponse) ?? completion(inputAnalysis);
    }
    requests.push(request);
    const result = responses.shift();
    if (!result) throw new Error("Unexpected provider call");
    if (result instanceof Error) throw result;
    return result;
  },
  db: { from: () => {
    let patch, condition;
    const query = { select: () => query, eq: () => query, is: (key, value) => { condition = [key, value]; return query; },
      single: async () => ({ data: databaseRow, error: null }),
      update: (data) => { saved = data; patch = data; return query; },
      then: (resolve) => {
        if (patch?.script_rollout && (!condition || databaseRow[condition[0]] === condition[1])) databaseRow.script_rollout = patch.script_rollout;
        return Promise.resolve({ error: null }).then(resolve);
      } };
    return query;
  } },
};
const generator = await loadScriptModule("lib/video-script/generate-script-pack.ts", mocks);
const persisted = await loadScriptModule("lib/video-generations/generate-script.ts", mocks);
const persistence = await loadScriptModule("lib/video-generations/persist.ts", mocks);
const voice = await loadScriptModule("lib/elevenlabs/story-director.ts", mocks);
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error("Network is forbidden in offline tests."); };
const originalEnv = { ...process.env };
const params = { prompt: "A quiet story about a red bicycle", scriptMode: false, durationSeconds: 30, videoStyle: null };
// 14 words × 5 scenes = 70: inside both the standard (69-79) and directed (66-72) 30 s budgets.
const sceneText = "A young rider finds a red bicycle and carefully fixes its wheel at home.";
const script = { title: "The red bicycle", fullVoiceoverScript: Array(5).fill(sceneText).join(" "),
  scenes: Array.from({ length: 5 }, (_, i) => ({ index: i + 1, voiceover: sceneText, imagePrompt: "The same red bicycle in a warm workshop." })) };
const completion = (value, finish_reason = "stop") => ({ choices: [{ finish_reason, message: { content: JSON.stringify(value) } }],
  usage: { prompt_tokens: 100, completion_tokens: 80, prompt_tokens_details: { cached_tokens: 20 } } });

function planFixture() {
  return { version: 1, locale: "en-US",
    story: Object.fromEntries(["audience", "objective", "hook", "payoff", "callToAction", "tone", "emotionArc", "visualBible", "narratorProfile", "musicProfile"].map((key) => [key, "Grounded story"]).concat([["factsToVerify", []]])),
    beats: script.scenes.map((scene) => ({ sceneIndex: scene.index, text: scene.voiceover, purpose: "Progress", emotion: "curious", emphasis: ["red bicycle"], pauseAfterMs: 0, pronunciation: [], estimatedDurationSeconds: 6 })),
    shots: script.scenes.flatMap((scene, i) => ["A young rider", "carefully fixes"].map((anchorPhrase, j) => ({ index: i * 2 + j + 1, beatIndex: scene.index,
      anchorPhrase, estimatedDurationSeconds: 3, sourcePreference: "image", subject: "Rider", action: "Repairing", location: "Workshop", camera: "Close-up", motion: "Gentle pan", continuity: "Same red bicycle", focalPoint: "Wheel", imagePrompt: "Red bicycle wheel", videoPrompt: "Rider repairs wheel", transitionIntent: "cut", negativePrompt: "No text" }))) };
}

test("fixture coverage includes all modes, durations, aspects and seven languages", () => {
  assert.equal(new Set(fixtures.map((item) => item.narrationLocale.split("-")[0])).size, 7);
  for (const key of ["mediaMode", "durationSeconds", "aspect"]) assert.equal(new Set(fixtures.map((item) => item[key])).size, 3);
});
test("Luna is default; workload and legacy rollback overrides remain independent", () => {
  assert.equal(model.textModel("video_script"), "gpt-6-luna");
  process.env.OPENAI_SCRIPT_MODEL = "gpt-4.1-mini";
  process.env.OPENAI_VIDEO_SCRIPT_MODEL = "gpt-6-luna";
  assert.equal(model.textModel("video_script"), "gpt-6-luna");
  assert.equal(model.textModel("hooks"), "gpt-4.1-mini");
  assert.equal(model.textRequestOptions("gpt-6-luna", 100).reasoning_effort, "none");
  assert.ok(!("reasoning_effort" in model.textRequestOptions("gpt-4.1-mini", 100)));
});
test("locale validation and segmentation support Tamil, Hindi and no-space scripts", () => {
  assert.equal(locale.narrationProfile().locale, "en-US");
  assert.equal(locale.narrationProfile("ta").locale, "ta-IN");
  assert.equal(locale.narrationProfile("es-mx").locale, "es-MX");
  for (const invalid of ["", "bad_locale", "xx-ZZ", 123]) assert.throws(() => locale.narrationProfile(invalid));
  for (const [tag, text] of [["ta-IN", "வணக்கம் உலகம்"], ["hi-IN", "नमस्ते दुनिया"], ["ja-JP", "自転車を修理します"], ["zh-CN", "自行车链条传递力量"]]) {
    assert.ok(locale.countNarrationUnits(text, tag) > 0);
    assert.ok(locale.estimateNarrationSeconds(text, tag) > 0);
  }
});
test("strict script schema preserves the legacy stock/non-stock contracts", () => {
  for (const stock of [false, true]) {
    const format = schema.scriptResponseFormat(stock);
    assert.equal(format.json_schema.strict, true);
    const item = format.json_schema.schema.properties.scenes.items;
    assert.equal(item.required.includes("stockSearchQuery"), stock);
    assert.equal(item.additionalProperties, false);
  }
  assert.equal(parser.parseVideoScriptPack(script, 5).scenes.length, 5);
  assert.throws(() => parser.parseVideoScriptPack({ ...script, scenes: [...script.scenes.slice(1), script.scenes[1]] }, 5));
});
test("valid plan preserves narration, sequential anchors and duration coverage", () => {
  const plan = planFixture();
  assert.deepEqual(plans.parseProductionPlan(plan, script, 30, "en-US"), plan);
});
test("rejects malformed, rewritten, unanchored, unordered and incomplete plans", () => {
  const mutations = [
    (p) => { p.version = 2; }, (p) => { p.extra = true; },
    (p) => { p.locale = "ta-IN"; }, (p) => { p.beats[0].text = "rewritten"; },
    (p) => { p.shots[0].anchorPhrase = "not in narration"; },
    (p) => { p.shots[1].anchorPhrase = p.shots[0].anchorPhrase; },
    (p) => { p.shots[0].beatIndex = 99; }, (p) => { p.shots[0].index = 2; },
    (p) => { p.shots[0].estimatedDurationSeconds = -1; },
    (p) => { p.beats.at(-1).pauseAfterMs = 100; }, (p) => { p.shots.pop(); },
    (p) => { p.beats[0].emphasis = ["invented"]; },
  ];
  for (const mutate of mutations) { const plan = planFixture(); mutate(plan); assert.throws(() => plans.parseProductionPlan(plan, script, 30, "en-US")); }
});
test("generation uses Luna none, strict JSON, bounded output and no planning by default", async () => {
  responses = [completion(script)];
  const observations = [];
  const result = await generator.generateVideoScriptPack({ ...params, observe: (event) => observations.push(event) });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].reasoning_effort, "none");
  assert.equal(requests[0].max_completion_tokens, 4096);
  assert.equal(requests[0].response_format.type, "json_schema");
  assert.ok(!("max_tokens" in requests[0]));
  assert.equal(result.productionPlan, undefined);
  assert.deepEqual(result.scenes.map((s) => s.voiceover), script.scenes.map((s) => s.voiceover));
  assert.equal(observations[0].cachedInputTokens, 20);
});
test("input analysis preserves direct supplied narration without inventing a story", async () => {
  analysisResponse = completion({ ...inputAnalysis, sourceKind: "narration", delivery: "direct", viewpoint: "first person" });
  responses = [completion(script)];
  await generator.generateVideoScriptPack({ ...params, prompt: "I repair a bicycle, then explain how it works." });
  assert.equal(analysisRequests.length, 1);
  assert.equal(analysisRequests[0].response_format.json_schema.strict, true);
  assert.match(requests[0].messages[1].content, /user provided source narration/);
  assert.match(requests[0].messages[1].content, /direct format/);
  assert.doesNotMatch(requests[0].messages[1].content, /Write a chronological story/);
});
test("explicit source-script setting overrides a brief classification", async () => {
  analysisResponse = completion(inputAnalysis);
  responses = [completion(script)];
  await generator.generateVideoScriptPack({ ...params, scriptMode: true });
  assert.match(requests[0].messages[1].content, /source narration/);
});
test("blank optional analysis fields do not fail a valid brief", async () => {
  analysisResponse = completion({ ...inputAnalysis, audience: "  ", visualBible: "", requiredDetails: ["red bicycle", "", "red bicycle"] });
  responses = [completion(script)];
  await generator.generateVideoScriptPack(params);
  assert.equal(analysisRequests.length, 1);
  assert.equal(requests.length, 1);
  assert.match(requests[0].messages[1].content, /none specified/);
});
test("malformed input analysis is repaired before Workflow retries", async () => {
  analysisResponse = [completion({ sourceKind: "brief" }), completion(inputAnalysis)];
  responses = [completion(script)];
  await generator.generateVideoScriptPack(params);
  assert.equal(analysisRequests.length, 2);
  assert.equal(analysisRequests[1].max_completion_tokens, 2400);
  assert.match(analysisRequests[1].messages[1].content, /Previous analysis was unusable/);
  assert.equal(requests.length, 1);
});
test("incomplete input analysis gets one bounded internal retry", async () => {
  analysisResponse = [completion(inputAnalysis, "length"), completion(inputAnalysis)];
  responses = [completion(script)];
  await generator.generateVideoScriptPack(params);
  assert.equal(analysisRequests.length, 2);
  assert.equal(requests.length, 1);
});
test("persistently invalid input analysis fails once without blaming the brief", async () => {
  analysisResponse = completion({ sourceKind: "brief" });
  await assert.rejects(generator.generateVideoScriptPack(params), /could not produce a valid input analysis after 2 attempts/);
  assert.equal(analysisRequests.length, 2);
  assert.equal(requests.length, 0);
});
test("rollback requests omit reasoning and preserve schemas", async () => {
  process.env.OPENAI_SCRIPT_MODEL = "gpt-4.1-mini";
  responses = [completion(script)];
  await generator.generateVideoScriptPack(params);
  assert.equal(requests[0].model, "gpt-4.1-mini");
  assert.ok(!("reasoning_effort" in requests[0]));
});
test("structural errors and truncated output retry without leaking partial scripts", async () => {
  responses = [completion({ title: "broken" }), completion(script, "length"), completion(script)];
  const result = await generator.generateVideoScriptPack(params);
  assert.equal(requests.length, 3);
  assert.equal(result.scenes.length, 5);
});
test("refusals fail without using earlier content", async () => {
  responses = [{ choices: [{ finish_reason: "stop", message: { refusal: "declined", content: null } }] }];
  await assert.rejects(generator.generateVideoScriptPack(params), /declined/);
  assert.equal(requests.length, 1);
});
test("optional valid plan never replaces renderer scenes", async () => {
  process.env.VIDEO_SCRIPT_PLANNING_ENABLED = "true";
  responses = [completion(planFixture().story), completion(script), completion(planFixture())];
  const result = await generator.generateVideoScriptPack(params);
  assert.equal(result.planningStatus, "completed");
  assert.equal(result.productionPlan.shots.length, 10);
  assert.equal(result.scenes.length, 5);
});
test("planner provider failure safely preserves script and records failed status", async () => {
  process.env.VIDEO_SCRIPT_PLANNING_ENABLED = "true";
  responses = [completion(planFixture().story), completion(script), new Error("Provider unavailable")];
  const result = await generator.generateVideoScriptPack(params);
  assert.equal(result.planningStatus, "failed");
  assert.equal(result.productionPlan, null);
  assert.equal(result.fullVoiceoverScript, script.fullVoiceoverScript);
});
test("outline failure skips shot planning but preserves the legacy narration path", async () => {
  process.env.VIDEO_SCRIPT_PLANNING_ENABLED = "true";
  responses = [new Error("Outline unavailable"), completion(script)];
  const result = await generator.generateVideoScriptPack(params);
  assert.equal(result.planningStatus, "failed");
  assert.equal(requests.length, 2);
  assert.equal(result.fullVoiceoverScript, script.fullVoiceoverScript);
});
test("shot planner cannot silently replace the story outline", async () => {
  process.env.VIDEO_SCRIPT_PLANNING_ENABLED = "true";
  const changed = planFixture(); changed.story.hook = "A different story";
  responses = [completion(planFixture().story), completion(script), completion(changed)];
  const result = await generator.generateVideoScriptPack(params);
  assert.equal(result.planningStatus, "failed");
  assert.equal(result.productionPlan, null);
});
test("planner whitespace drift in copied text keeps the plan and stores trusted copies", async () => {
  process.env.VIDEO_SCRIPT_PLANNING_ENABLED = "true";
  const drifted = planFixture();
  drifted.story.hook = `  ${drifted.story.hook.replace(/ /g, "  ")} `;
  drifted.beats[0].text = `${drifted.beats[0].text} `;
  responses = [completion(planFixture().story), completion(script), completion(drifted)];
  const result = await generator.generateVideoScriptPack(params);
  assert.equal(result.planningStatus, "completed");
  assert.equal(result.productionPlan.story.hook, planFixture().story.hook);
  assert.equal(result.productionPlan.beats[0].text, script.scenes[0].voiceover);
});
test("non-faceless callers can disable planning even when the flag is enabled", async () => {
  process.env.VIDEO_SCRIPT_PLANNING_ENABLED = "true";
  responses = [completion(script)];
  const result = await generator.generateVideoScriptPack({ ...params, planningEligible: false });
  assert.equal(requests.length, 1);
  assert.equal(result.planningStatus, undefined);
});
test("Tamil avatar and talking-character drafts recover from overlong scene narration", async () => {
  for (const visualMode of ["presenter", "talking_character"]) {
    requests = [];
    const sceneVoice = Array(16).fill("வணக்கம்").join(" ");
    const draft = { ...script, scenes: script.scenes.map((scene) => ({ ...scene, voiceover: sceneVoice })) };
    responses = Array(3).fill(completion(draft));
    const result = await generator.generateVideoScriptPack({ ...params, visualMode, narrationLocale: "ta-IN" });
    assert.equal(requests.length, 3);
    assert.equal(result.narrationLocale, "ta-IN");
    assert.equal(result.fullVoiceoverScript, result.scenes.map((scene) => scene.voiceover).join(" "));
    assert.ok(locale.countNarrationUnits(result.fullVoiceoverScript, "ta-IN") <= 63);
    assert.ok(result.scenes.every((scene) => locale.countNarrationUnits(scene.voiceover, "ta-IN") <= 13));
  }
});
test("Tamil presenter accepts a modest natural pacing shortfall but rejects a severe one", async () => {
  const draftWith = (count) => ({ ...script, scenes: script.scenes.map((scene) => ({
    ...scene, voiceover: Array(count).fill("வணக்கம்").join(" "),
  })) });
  responses = Array(3).fill(completion(draftWith(8)));
  const result = await generator.generateVideoScriptPack({ ...params, visualMode: "presenter", narrationLocale: "ta-IN" });
  assert.equal(result.scenes.length, 5);
  responses = Array(3).fill(completion(draftWith(1)));
  await assert.rejects(
    generator.generateVideoScriptPack({ ...params, visualMode: "presenter", narrationLocale: "ta-IN" }),
    /could not fit the selected locale's duration budget/,
  );
});
test("all six video modes fit representative non-Latin, RTL, CJK and European scripts", async () => {
  const modes = ["generated", "generated", "stock", "generated", "presenter", "talking_character"];
  const samples = [
    ["ta-IN", "வணக்கம்"], ["hi-IN", "नमस्ते"], ["ar-SA", "مرحبا"],
    ["he-IL", "שלום"], ["ja-JP", "こんにちは"], ["zh-CN", "你好"],
    ["th", "สวัสดี"], ["el", "γεια"],
  ];
  for (const [narrationLocale, word] of samples) {
    for (const visualMode of modes) {
      const sceneVoice = Array(28).fill(word).join(" ");
      const draft = { ...script, scenes: script.scenes.map((scene) => ({
        ...scene, voiceover: sceneVoice,
        ...(visualMode === "stock" ? { stockSearchQuery: "person speaking" } : {}),
      })) };
      responses = Array(3).fill(completion(draft));
      const result = await generator.generateVideoScriptPack({ ...params, visualMode, narrationLocale });
      const budgetMax = Math.ceil(Math.round(30 * locale.narrationProfile(narrationLocale).unitsPerSecond) * 1.1);
      assert.ok(locale.countNarrationUnits(result.fullVoiceoverScript, narrationLocale) <= budgetMax, `${visualMode}/${narrationLocale}`);
      assert.ok(result.scenes.every((scene) => scene.voiceover.trim()), `${visualMode}/${narrationLocale} has empty scene`);
      assert.equal(result.fullVoiceoverScript, result.scenes.map((scene) => scene.voiceover).join(" "));
    }
  }
});
test("a repairable earlier multilingual draft survives a severely short final revision", async () => {
  const long = Array(16).fill("வணக்கம்").join(" ");
  const short = "வணக்கம்";
  const draftWith = (voiceover) => ({ ...script, scenes: script.scenes.map((scene) => ({ ...scene, voiceover })) });
  responses = [completion(draftWith(long)), completion(draftWith(long)), completion(draftWith(short))];
  const result = await generator.generateVideoScriptPack({ ...params, visualMode: "presenter", narrationLocale: "ta-IN" });
  assert.ok(locale.countNarrationUnits(result.fullVoiceoverScript, "ta-IN") > 40);
  assert.equal(requests.length, 3);
});
test("persisted locale reaches both orchestrators' shared script generator", async () => {
  // Faceless Tamil uses the directed budget: round(29.2 s × 1.6 × 0.955) = 45 units.
  const text = Array(9).fill("வணக்கம்").join(" ");
  const localized = { ...script, scenes: script.scenes.map((scene) => ({ ...scene, voiceover: text })) };
  databaseRow = { narration_locale: "ta-IN", generator_family: "faceless", video_type: "moving", aspect: "9:16" };
  responses = [completion(localized)];
  const result = await persisted.generateVideoScriptForGeneration({ ...params, generationId: "test-generation" });
  assert.equal(result.narrationLocale, "ta-IN");
  assert.match(requests[0].messages[0].content, /ta-IN/);
  assert.match(requests[0].messages[0].content, /42-48 spoken words total/);
  for (const path of ["inngest/generateVideo.ts", "lib/video-workflow/executor.ts"]) {
    assert.match(await readFile(path, "utf8"), /generateVideoScriptForGeneration/);
  }
});
test("narration budgets follow measured pace: directed faceless, standard gameplay, scaled non-English presenters", async () => {
  const systemPromptFor = async (input) => {
    requests = [];
    responses = Array(3).fill(completion(script));
    await generator.generateVideoScriptPack({ ...params, ...input }).catch(() => undefined);
    return requests[0].messages[0].content;
  };
  // English: directed (voice director, ~2.36 w/s) vs standard (~2.47+ w/s).
  assert.match(await systemPromptFor({ narrationPace: "directed" }), /66-72 spoken words total/);
  assert.match(await systemPromptFor({ narrationPace: "standard" }), /69-79 spoken words total/);
  assert.match(await systemPromptFor({}), /69-79 spoken words total/);
  // Presenter budgets ignore pace: lip-sync clips have their own tail buffer.
  assert.match(await systemPromptFor({ visualMode: "talking_character", narrationPace: "directed" }), /55-70 spoken words total/);
  // Non-English talking characters get the same ~16% reduction English does:
  // round(30 s × 1.6 units/s × 62/74) = 40 → 38-42 (it used to be the full 57).
  assert.match(await systemPromptFor({ visualMode: "talking_character", narrationLocale: "ta-IN" }), /38-42 spoken words total/);
  // Telugu has a measured candidate rate (1.3), not the English 2.47 default.
  assert.equal(locale.narrationProfile("te").unitsPerSecond, 1.3);
});
test("missing persisted generation fails before any paid request", async () => {
  databaseRow = null;
  await assert.rejects(persisted.generateVideoScriptForGeneration({ ...params, generationId: "missing" }));
  assert.equal(requests.length, 0);
});
test("legacy and planned packs persist without changing scene JSON", async () => {
  await persistence.persistScriptResult("generation", script);
  assert.equal(saved.production_plan, null);
  assert.equal(saved.planning_status, null);
  const scenes = saved.scenes;
  await persistence.persistScriptResult("generation", { ...script, scriptModel: "gpt-6-luna", planningStatus: "completed", productionPlan: planFixture() });
  assert.equal(saved.script_model, "gpt-6-luna");
  assert.deepEqual(saved.scenes, scenes);
});
test("voice director migrates without rewriting spoken narration", async () => {
  responses = [completion({ directions: [{ index: 1, tone: "neutral", pauseAfter: "none" }] })];
  const result = await voice.directStoryForSpeech({ fullText: sceneText, segments: [{ index: 1, text: sceneText }] });
  assert.equal(result, sceneText);
  assert.equal(requests[0].model, "gpt-6-luna");
  assert.equal(requests[0].response_format.type, "json_schema");
});
test("migration preserves legacy rows and rejects inconsistent planning metadata", async () => {
  const db = await PGlite.create();
  try {
    await db.exec("create table public.video_generations(id integer primary key); insert into public.video_generations values(1);");
    await db.exec(await readFile("supabase/migrations/20261015120000_add_script_planning.sql", "utf8"));
    const { rows } = await db.query("select narration_locale, production_plan, planning_status from video_generations where id=1");
    assert.deepEqual(rows[0], { narration_locale: "en-US", production_plan: null, planning_status: null });
    await assert.rejects(db.exec("update video_generations set planning_status='completed' where id=1"));
    await assert.rejects(db.exec("update video_generations set production_plan='[]'::jsonb where id=1"));
    await assert.rejects(db.query("update video_generations set production_plan=$1 where id=1", [JSON.stringify(planFixture())]));
    await db.query("update video_generations set planning_status='completed', production_plan=$1 where id=1", [JSON.stringify(planFixture())]);
  } finally { await db.close(); }
});

test("shadow rollout persists assignment and preserves primary output on shadow failure", async () => {
  process.env.VIDEO_SCRIPT_ROLLOUT_ENABLED = "true";
  process.env.VIDEO_SCRIPT_SHADOW_PERCENT = "100";
  process.env.OPENAI_SCRIPT_CONTROL_MODEL = "gpt-4.1-mini";
  databaseRow = { narration_locale: "en-US", generator_family: "faceless", video_type: "moving", aspect: "9:16", script_rollout: null };
  responses = [completion(script), new Error("Shadow unavailable")];
  const result = await persisted.generateVideoScriptForGeneration({ ...params, generationId: "shadow" });
  assert.equal(result.scriptModel, "gpt-4.1-mini");
  assert.deepEqual(requests.map((r) => r.model), ["gpt-4.1-mini", "gpt-6-luna"]);
  assert.deepEqual(requests[0].messages, requests[1].messages);
  assert.equal(databaseRow.script_rollout.shadow.valid, false);
  assert.equal(databaseRow.script_rollout.primary.valid, true);
});
test("rollout assignment survives env changes and records primary failures", async () => {
  process.env.VIDEO_SCRIPT_ROLLOUT_ENABLED = "true";
  databaseRow = { narration_locale: "en-US", generator_family: "faceless", video_type: "moving", aspect: "9:16",
    script_rollout: { version: 1, cohort: "control", primaryModel: "gpt-4.1-mini", shadowModel: null } };
  process.env.OPENAI_VIDEO_SCRIPT_MODEL = "different-model";
  responses = [new Error("Primary unavailable")];
  await assert.rejects(persisted.generateVideoScriptForGeneration({ ...params, generationId: "stable" }));
  assert.equal(requests[0].model, "gpt-4.1-mini");
  assert.equal(databaseRow.script_rollout.primary.valid, false);
});
test("parity rollout cannot accidentally run the redesigned editor", async () => {
  process.env.VIDEO_SCRIPT_ROLLOUT_ENABLED = "true"; process.env.VIDEO_SHOT_EDITING_ENABLED = "true";
  process.env.VIDEO_SCRIPT_PLANNING_ENABLED = "true";
  databaseRow = { narration_locale: "en-US", generator_family: "faceless", video_type: "moving", aspect: "9:16", script_rollout: null };
  await assert.rejects(persisted.generateVideoScriptForGeneration({ ...params, generationId: "bad-combination" }), /separate stages/);
  assert.equal(requests.length, 0);
});

try {
  for (const { name, run } of cases) {
    requests = []; responses = []; analysisRequests = []; analysisResponse = undefined; saved = undefined;
    for (const key of Object.keys(process.env)) if (key.startsWith("OPENAI_") || key.startsWith("VIDEO_SCRIPT_") || key === "VIDEO_SHOT_EDITING_ENABLED") delete process.env[key];
    process.env.OPENAI_API_KEY = "offline-test-key";
    await run();
    console.log(`PASS ${name}`);
  }
  console.log(`${cases.length} video-script contract tests passed (no network).`);
} finally {
  globalThis.fetch = originalFetch;
  delete globalThis.__scriptTest;
  for (const key of Object.keys(process.env)) if (!(key in originalEnv)) delete process.env[key];
  Object.assign(process.env, originalEnv);
}
