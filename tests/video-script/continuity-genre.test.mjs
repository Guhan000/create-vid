import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// Pipeline v2 phases 5-6: continuity (character sheet + Pro reference) and
// genres / styles / script quality. No network, no provider calls.
let dbRow = null, dbWrites = [], imageCalls = [], requests = [], responses = [];
const completion = (value) => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(value) } }],
  usage: { prompt_tokens: 10, completion_tokens: 10, prompt_tokens_details: { cached_tokens: 0 } } });
const inputAnalysis = { sourceKind: "brief", delivery: "story", viewpoint: "third person", audience: "general",
  tone: "tense", setting: "lighthouse", chronology: "night", requiredDetails: [], recurringSubject: "an old lighthouse keeper",
  visualBible: "Same keeper, grey coat, storm light.", genre: "mystery" };
const mocks = [{ name: "continuity-doubles", setup(build) {
  build.onResolve({ filter: /^openai$/ }, () => ({ path: "openai", namespace: "mock" }));
  build.onResolve({ filter: /^@\/lib\/supabase\/admin$/ }, () => ({ path: "db", namespace: "mock" }));
  build.onResolve({ filter: /persist-scene-image$/ }, (args) => args.importer.endsWith("visual-anchor.ts")
    ? { path: "image", namespace: "mock" } : undefined);
  build.onLoad({ filter: /.*/, namespace: "mock" }, ({ path }) => ({ contents: path === "openai"
    ? "export default class OpenAI { chat = {completions: {create: (r) => globalThis.__ct.complete(r)}} }"
    : path === "db" ? "export const createAdminClient = () => globalThis.__ct.db;"
    : "export const composeStyledImagePrompt = (p) => p; export const generateAndPersistSceneImage = async (p) => { globalThis.__ct.image(p); return { sceneIndex: 1, imageUrl: 'https://e/sheet.png', objectKey: 'k', predictionId: 'p', contentType: 'image/webp' }; };" }));
} }];
globalThis.__ct = {
  complete: async (request) => {
    requests.push(request);
    if (request.response_format?.json_schema?.name === "video_input_analysis_v1") return completion(inputAnalysis);
    const next = responses.shift();
    if (!next) throw new Error("Unexpected provider call");
    return next;
  },
  image: (params) => imageCalls.push(params),
  db: { from: () => {
    let patch = null;
    const query = { select: () => query, eq: () => query, is: () => query,
      single: async () => ({ data: dbRow, error: dbRow ? null : { message: "missing" } }),
      update: (data) => { patch = data; return query; },
      then: (resolve) => { if (patch) dbWrites.push(patch); return Promise.resolve({ error: null }).then(resolve); } };
    return query;
  } },
};
const pruna = await loadScriptModule("lib/replicate/pruna-v2.ts");
const { buildFluxInput, fluxReferenceParam } = await loadScriptModule("lib/replicate/flux-schnell.ts");
const anchor = await loadScriptModule("lib/scene-images/visual-anchor.ts", mocks);
const sceneVideo = await loadScriptModule("lib/scene-videos/persist-scene-video.ts", mocks);
const { computeProviderCost } = await loadScriptModule("lib/billing/provider-costs.ts");
const genres = await loadScriptModule("lib/video-genres/catalog.ts");
const styles = await loadScriptModule("lib/video-styles/catalog.ts");
const { VISUAL_TRANSITION_PRESETS } = await loadScriptModule("lib/remotion/transitions.ts");
const { VOICE_DELIVERY_STYLES } = await loadScriptModule("lib/elevenlabs/delivery-style.ts");
const { buildRenderProfile } = await loadScriptModule("lib/video-workflow/render-options.ts");
const { textRequestOptions, workloadReasoning } = await loadScriptModule("lib/video-script/model-config.ts");
const hook = await loadScriptModule("lib/video-script/hook-pass.ts", mocks);
const generator = await loadScriptModule("lib/video-script/generate-script-pack.ts", mocks);
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error("Network is forbidden in offline tests."); };
process.env.OPENAI_API_KEY ||= "test-key";
delete process.env.VIDEO_FLUX3_CONTINUITY_ENABLED;
delete process.env.VIDEO_SCRIPT_PLANNING_ENABLED;

const cases = [];
const test = (name, run) => cases.push({ name, run });

// ── Phase 5: continuity ────────────────────────────────────────────────
test("pro reference input: sheet as reference, scene image opens, next image closes, ≤9 images", () => {
  const input = pruna.buildPVideo2ProReferenceInput({ prompt: "p", firstFrameUrl: "https://e/1.png", lastFrameUrl: "https://e/2.png",
    referenceImageUrls: ["https://e/sheet.png"], durationSeconds: 6.2, aspect: "9:16", seed: 7, env: {} });
  assert.deepEqual(input, { prompt: "p", image: ["https://e/sheet.png"], first_frame_image: "https://e/1.png",
    last_frame_image: "https://e/2.png", duration: 6, resolution: "768p", mode: "cost", aspect_ratio: "9:16",
    prompt_upsampler: "turbo", seed: 7, enable_safety_filter: true });
  assert.equal(pruna.referenceImageCount(input), 3);
  const many = pruna.buildPVideo2ProReferenceInput({ prompt: "p", firstFrameUrl: "https://e/1.png", lastFrameUrl: "https://e/2.png",
    referenceImageUrls: Array.from({ length: 12 }, (_, i) => `https://e/r${i}.png`), durationSeconds: 5, aspect: "1:1" });
  assert.equal(many.image.length, 7, "first + last + 7 references = 9");
  assert.throws(() => pruna.buildPVideo2ProReferenceInput({ prompt: "p", firstFrameUrl: "https://e/1.png", referenceImageUrls: [],
    durationSeconds: 5, aspect: "9:16" }), /at least one reference/);
  assert.throws(() => pruna.buildPVideo2ProReferenceInput({ prompt: "p", firstFrameUrl: "http://e/1.png", referenceImageUrls: ["https://e/s.png"],
    durationSeconds: 5, aspect: "9:16" }), /HTTPS/);
});
test("FLUX 2 references default to input_images (live schema); off routes to Flux 3", () => {
  const params = { prompt: "x", aspectRatio: "9:16", outputFormat: "webp", referenceImages: ["https://e/s.png"] };
  assert.deepEqual(buildFluxInput({ ...params, modelId: "black-forest-labs/flux-2-pro", env: {} }).input_images, ["https://e/s.png"]);
  assert.throws(() => buildFluxInput({ ...params, modelId: "black-forest-labs/flux-2-pro", env: { VIDEO_FLUX2_REFERENCE_PARAM: "off" } }), /Flux 3/);
  assert.equal(fluxReferenceParam("black-forest-labs/flux-2-max", {}), "input_images");
  assert.deepEqual(buildFluxInput({ ...params, modelId: "black-forest-labs/flux-2-max", env: { VIDEO_FLUX2_REFERENCE_PARAM: "input_images" } }),
    { prompt: "x", aspect_ratio: "9:16", output_format: "webp", input_images: ["https://e/s.png"] });
  assert.equal(fluxReferenceParam("black-forest-labs/flux-2-pro", { VIDEO_FLUX2_REFERENCE_PARAM: "bad name!" }), null);
  assert.equal(fluxReferenceParam("black-forest-labs/flux-schnell", { VIDEO_FLUX2_REFERENCE_PARAM: "input_images" }), null);
  assert.deepEqual(buildFluxInput({ ...params, modelId: "black-forest-labs/flux-3-image" }).images, ["https://e/s.png"]);
});
const faceless = (extra) => ({ user_id: "u", generator_family: "faceless", video_type: "full_ai", aspect: "9:16", video_style: null,
  scenes: [{ index: 1, imagePrompt: "The keeper climbs the stairs." }], production_plan: null, edit_decision_list: null,
  visual_anchor: null, pipeline_version: 2, recurring_subject: "an old lighthouse keeper", ...extra });
test("v2 character sheet: FLUX 2 Max identity reference, never reused as scene 1", async () => {
  dbRow = faceless(); dbWrites = []; imageCalls = [];
  await anchor.prepareVisualAnchor("g");
  assert.equal(imageCalls.length, 1);
  assert.equal(imageCalls[0].imageModelId, "black-forest-labs/flux-2-max");
  assert.equal(imageCalls[0].assetRole, "continuity_anchor");
  assert.match(imageCalls[0].prompt, /Character reference sheet of the recurring subject: an old lighthouse keeper/);
  assert.match(imageCalls[0].prompt, /No text/);
  assert.equal(dbWrites[0].visual_anchor.reuseAsFirstScene, false);
  assert.equal(dbWrites[0].visual_anchor.referenceSubject, "an old lighthouse keeper");
});
test("no recurring subject, v1 rows and non-faceless modes get no sheet (no cost)", async () => {
  for (const row of [faceless({ recurring_subject: null }), faceless({ pipeline_version: 1 }),
    faceless({ generator_family: "avatar" }), faceless({ video_type: "stock" })]) {
    dbRow = row; imageCalls = [];
    await anchor.prepareVisualAnchor("g");
    assert.equal(imageCalls.length, 0, JSON.stringify(row).slice(0, 80));
  }
});
const anchored = { version: 1, image: { imageUrl: "https://e/sheet.png" }, visualBible: "b", referenceSubject: "Keeper",
  reuseAsFirstScene: false, reviewStatus: "approved" };
test("clip continuity: sheet for the subject's shots, closing frame only for connected shots", async () => {
  const shot = (index, subject, location = "tower") => ({ index, subject, location });
  dbRow = { visual_anchor: anchored, edit_decision_list: { shots: [] },
    production_plan: { shots: [shot(1, "keeper"), shot(2, "keeper"), shot(3, "storm sea", "coast")] },
    scenes: [1, 2, 3].map((index) => ({ index, image: { url: `https://e/${index}.png` } })) };
  assert.deepEqual(await sceneVideo.loadClipContinuity({ userId: "u", generationId: "g", sceneIndex: 1, lastPart: true }),
    { anchorUrl: "https://e/sheet.png", lastFrameUrl: "https://e/2.png" });
  assert.deepEqual(await sceneVideo.loadClipContinuity({ userId: "u", generationId: "g", sceneIndex: 2, lastPart: true }),
    { anchorUrl: "https://e/sheet.png", lastFrameUrl: null }, "scene 3 is a different subject: no closing frame");
  assert.deepEqual(await sceneVideo.loadClipContinuity({ userId: "u", generationId: "g", sceneIndex: 3, lastPart: true }),
    { anchorUrl: null, lastFrameUrl: null }, "the sea shot does not use the keeper's sheet");
  assert.equal((await sceneVideo.loadClipContinuity({ userId: "u", generationId: "g", sceneIndex: 1, lastPart: false })).lastFrameUrl, null);
  dbRow = { visual_anchor: anchored, edit_decision_list: null, production_plan: null, scenes: [] };
  assert.equal((await sceneVideo.loadClipContinuity({ userId: "u", generationId: "g", sceneIndex: 4, lastPart: true })).anchorUrl,
    "https://e/sheet.png", "without an edit list every story beat may show the subject");
  dbRow = { visual_anchor: null, edit_decision_list: null, production_plan: null, scenes: [] };
  assert.deepEqual(await sceneVideo.loadClipContinuity({ userId: "u", generationId: "g", sceneIndex: 1, lastPart: true }),
    { anchorUrl: null, lastFrameUrl: null });
});
test("provider cost includes reference images", () => {
  const report = computeProviderCost({ videoClips: [{ modelId: "prunaai/p-video-2-pro-reference", resolution: "768p", billedSeconds: 6 }],
    images: [], voice: null, transcribedSeconds: 0, musicSeconds: 0, outputSeconds: 0, referenceImages: 3 });
  assert.deepEqual(report.lines.map((l) => [l.key, l.costUsd]), [["video", 0.15], ["reference_images", 0.015]]);
});

// ── Phase 6: genres, styles, script quality ────────────────────────────
test("genre catalog: 13 genres with valid presets, deliveries and suggested styles", () => {
  assert.equal(genres.VIDEO_GENRES.length, 13);
  assert.deepEqual(genres.VIDEO_GENRE_CHOICES.slice(0, 2), ["auto", "mystery"]);
  const presets = new Set(VISUAL_TRANSITION_PRESETS.map((p) => p.id));
  const deliveries = new Set(VOICE_DELIVERY_STYLES.map((d) => d.id));
  for (const genre of genres.VIDEO_GENRES) {
    assert.ok(presets.has(genre.transition) && genre.transition !== "off", genre.id);
    assert.ok(deliveries.has(genre.delivery), genre.id);
    assert.ok(genre.suggestedStyles.every((id) => styles.normalizeVideoStyleId(id) === id), `${genre.id} styles`);
    for (const key of ["contrast", "saturation", "brightness"]) assert.ok(genre.grade[key] > 0.6 && genre.grade[key] < 1.3);
    assert.ok(genre.script.hook && genre.script.beats && genre.script.ending && genre.script.rules);
  }
});
test("genre resolution, delivery and prompt direction", () => {
  assert.equal(genres.resolveVideoGenre("horror", "comedy"), "horror");
  assert.equal(genres.resolveVideoGenre("auto", "comedy"), "comedy");
  assert.equal(genres.resolveVideoGenre("auto", "nonsense"), "general");
  assert.equal(genres.resolveVideoGenre(null, undefined), "general");
  assert.equal(genres.genreDeliveryStyle("auto", "bedtime"), "calm");
  assert.equal(genres.genreDeliveryStyle("energetic", "bedtime"), "energetic", "an explicit choice wins");
  assert.equal(genres.genreDeliveryStyle("auto", undefined), "auto", "v1 scripts carry no genre");
  assert.deepEqual(genres.genreScriptDirection("general"), []);
  assert.match(genres.genreScriptDirection("mystery").join("\n"), /Hook \(first sentence\)/);
  assert.equal(genres.isVideoGenreChoice("travel"), true);
  assert.equal(genres.isVideoGenreChoice("general"), false);
});
test("20 visual styles: the 10 new ones resolve and moved aliases point to them", () => {
  assert.equal(styles.VIDEO_STYLE_OPTIONS.length, 20);
  for (const id of ["3d-animated", "watercolor", "comic-book", "dark-fantasy", "documentary", "film-noir",
    "paper-cutout", "oil-painting", "pencil-sketch", "retro-vhs"]) assert.equal(styles.normalizeVideoStyleId(id), id);
  assert.equal(styles.normalizeVideoStyleId("vhs"), "retro-vhs");
  assert.equal(styles.normalizeVideoStyleId("watercolor storybook"), "watercolor");
  assert.equal(styles.normalizeVideoStyleId("warm documentary"), "realistic", "legacy alias kept");
  assert.equal(styles.normalizeVideoStyleId("retro"), "vintage-film", "legacy alias kept");
});
test("render profile: genre transition and grade for Moving/Full AI on Auto only", () => {
  const script = { title: "T", productionPlan: null, genre: "horror" };
  const auto = buildRenderProfile({ generationMode: "full_ai", pipelineVersion: 2, transitionPreset: "auto" }, script);
  assert.equal(auto.transitionPreset, "ripple_warp");
  assert.equal(auto.grade.saturation, 0.7);
  assert.equal(buildRenderProfile({ generationMode: "full_ai", pipelineVersion: 2, transitionPreset: "film_burn" }, script).transitionPreset, "film_burn");
  const stock = buildRenderProfile({ generationMode: "stock", pipelineVersion: 2, transitionPreset: "auto" }, script);
  assert.equal(stock.transitionPreset, "cinematic_wipe");
  assert.equal(stock.grade, null);
  assert.equal(buildRenderProfile({ generationMode: "full_ai", transitionPreset: null }, script).grade, undefined, "v1 unchanged");
});
test("reasoning: v2 script + planner reason low; budget leaves room; overrides", () => {
  assert.equal(workloadReasoning("video_script", {}), "low");
  assert.equal(workloadReasoning("shot_planner", {}), "low");
  assert.equal(workloadReasoning("hooks", {}), "none");
  assert.equal(workloadReasoning("video_script", { OPENAI_VIDEO_SCRIPT_REASONING: "medium" }), "medium");
  assert.deepEqual(textRequestOptions("gpt-6-luna", 4096), { model: "gpt-6-luna", max_completion_tokens: 4096, reasoning_effort: "none" });
  assert.deepEqual(textRequestOptions("gpt-6-luna", 4096, "low"), { model: "gpt-6-luna", max_completion_tokens: 8192, reasoning_effort: "low" });
  assert.equal("reasoning_effort" in textRequestOptions("gpt-4.1", 100, "low"), false);
  // OpenAI rejects a custom temperature while reasoning is on (only the default 1).
  assert.equal(textRequestOptions("gpt-6-luna", 4096, "low", 0.62).temperature, undefined);
  assert.equal(textRequestOptions("gpt-6-luna", 4096, "none", 0.62).temperature, 0.62);
  assert.equal(textRequestOptions("gpt-4.1", 100, "low", 0.62).temperature, 0.62, "non-reasoning model keeps it");
});
// Five scenes of ~14 words = 70 words: inside the 30s natural budget.
const scriptWith = (opening) => {
  const scenes = [opening,
    "The lamp went dark that night and nobody in the village came to check on him.",
    "Two days later the supply boat arrived and the crew found the heavy door wide open.",
    "Inside, the table was set for two and the clock on the wall had stopped at nine.",
    "His coat still hung by the stairs, but the keeper himself was never seen again."].map((voiceover, i) => ({ index: i + 1, voiceover, imagePrompt: "lighthouse" }));
  return { title: "The keeper", fullVoiceoverScript: scenes.map((s) => s.voiceover).join(" "), scenes };
};
test("hook check accepts only real, length-safe improvements", () => {
  const script = scriptWith("This is a story about a lighthouse keeper who lived alone.");
  const better = hook.acceptHookRevision(script, { score: 4, revisedOpening: "In 1900 three lighthouse keepers vanished and dinner was still warm." }, "en-US");
  assert.equal(better.scenes[0].voiceover, "In 1900 three lighthouse keepers vanished and dinner was still warm.");
  assert.ok(better.fullVoiceoverScript.startsWith("In 1900"));
  assert.equal(hook.acceptHookRevision(script, { score: 8, revisedOpening: "Anything." }, "en-US"), null, "good hooks stay");
  assert.equal(hook.acceptHookRevision(script, { score: 3, revisedOpening: "" }, "en-US"), null);
  assert.equal(hook.acceptHookRevision(script, { score: 3, revisedOpening: "Way too long ".repeat(10) }, "en-US"), null, "length guard");
});
test("v2 script: genre detection + direction, low reasoning, hook check; v1 untouched", async () => {
  const draft = scriptWith(`${Array(13).fill("keeper").join(" ")} home.`);
  requests = [];
  responses = [completion(draft), completion({ score: 9, revisedOpening: "" })];
  const result = await generator.generateVideoScriptPack({ prompt: "The lighthouse keepers who vanished", scriptMode: false,
    durationSeconds: 30, videoStyle: null, narrationPace: "directed", naturalDuration: true, pipelineVersion: 2, genre: "auto" });
  const analysis = requests.find((r) => r.response_format.json_schema.name === "video_input_analysis_v1");
  assert.ok(analysis.response_format.json_schema.schema.required.includes("genre"));
  const scriptRequest = requests.find((r) => r.response_format.json_schema.name !== "video_input_analysis_v1" && r.response_format.json_schema.name !== "hook_review_v1");
  assert.equal(scriptRequest.reasoning_effort, "low");
  assert.match(scriptRequest.messages[1].content, /GENRE DIRECTION/);
  assert.match(scriptRequest.messages[1].content, /Genre: Mystery/);
  assert.ok(requests.some((r) => r.response_format.json_schema.name === "hook_review_v1"));
  assert.equal(result.genre, "mystery");
  assert.equal(result.recurringSubject, "an old lighthouse keeper");

  requests = [];
  // 78 words is over v1's strict 30s range, so v1 revises (and then trims).
  responses = [completion(draft), completion(draft), completion(draft)];
  const legacy = await generator.generateVideoScriptPack({ prompt: "The lighthouse keepers who vanished", scriptMode: false,
    durationSeconds: 30, videoStyle: null, narrationPace: "directed" });
  const legacyAnalysis = requests.find((r) => r.response_format.json_schema.name === "video_input_analysis_v1");
  assert.equal(legacyAnalysis.response_format.json_schema.schema.required.includes("genre"), false);
  assert.ok(requests.every((r) => r.reasoning_effort === "none"));
  assert.equal(requests.some((r) => r.response_format.json_schema.name === "hook_review_v1"), false);
  assert.equal(legacy.genre, undefined);
  assert.equal(legacy.recurringSubject, undefined);
});
test("an explicit genre wins over detection", async () => {
  requests = [];
  responses = [completion(scriptWith(`${Array(13).fill("keeper").join(" ")} home.`)), completion({ score: 9, revisedOpening: "" })];
  const result = await generator.generateVideoScriptPack({ prompt: "The lighthouse keepers", scriptMode: false, durationSeconds: 30,
    videoStyle: null, naturalDuration: true, pipelineVersion: 2, genre: "bedtime" });
  assert.equal(result.genre, "bedtime");
});
test("phase 5-6 migration is additive with checked genre values", async () => {
  const sql = await readFile("supabase/migrations/20261101150000_genre_and_continuity.sql", "utf8");
  for (const id of genres.VIDEO_GENRE_CHOICES) assert.ok(sql.includes(`'${id}'`), id);
  assert.ok(sql.includes("genre text not null default 'auto'"));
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
  console.error(`${failed} continuity/genre test(s) failed.`);
  process.exit(1);
}
console.log(`${cases.length} continuity/genre phase-5-6 tests passed (no network).`);
