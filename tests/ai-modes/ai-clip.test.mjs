import assert from "node:assert/strict";
import { build } from "esbuild";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// Phase 6: AI Clip. Model builders (real Replicate inputs), image rules,
// create (validation, charge, dispatch), generation + persistence, the
// workflow (direct vs trim), the trim render, and the form markup.
const cases = [];
const test = (name, run) => cases.push({ name, run });

const USER = "6f9619ff-8b86-4d11-b42d-00c04fc964ff";
const key = (n) => `references/${USER}/1e2d3c4b-5a69-4788-9a0b-1c2d3e4f5a6${n}.png`;
const img = (n) => ({ objectKey: key(n), url: "https://browser.example/x.png" });

const models = await loadScriptModule("lib/ai-clip/models.ts");
const prices = await loadScriptModule("lib/billing/provider-prices.ts");
const P = { prompt: "A cat surfs", seconds: 5, resolution: "720p", aspect: "9:16", startUrl: null, endUrl: null, referenceUrls: [], seed: 7 };
const build_ = (id, extra = {}) => models.getAiClipModel(id).buildInput({ ...P, ...extra });

// ---------- models ----------
test("lineup: exactly the owner's 6 models, each priced at every resolution it offers, 720p default", () => {
  assert.deepEqual(models.AI_CLIP_MODELS.map((m) => m.id), ["bytedance/seedance-2.0", "bytedance/seedance-2.0-fast",
    "kwaivgi/kling-v4.0", "alibaba/wan-3", "xai/grok-imagine-video", "prunaai/p-video-2"]);
  for (const model of models.AI_CLIP_MODELS) {
    for (const res of model.resolutions) assert.ok(prices.VIDEO_PRICE_PER_SECOND[model.id]?.[res] > 0, `${model.id}@${res}`);
    assert.equal(models.defaultAiClipResolution(model), "720p");
    assert.ok(model.minSeconds >= 1 && model.maxSeconds === 15);
  }
  assert.deepEqual(models.AI_CLIP_MODELS.map((m) => m.minSeconds), [4, 4, 3, 2, 1, 1]);
});

test("Seedance: text, frames (adaptive aspect) or references ([Image1] hint); audio on; never both frames and refs", () => {
  assert.deepEqual(build_("bytedance/seedance-2.0"), { prompt: "A cat surfs", duration: 5, resolution: "720p", aspect_ratio: "9:16", generate_audio: true, seed: 7 });
  const frames = build_("bytedance/seedance-2.0", { startUrl: "https://s", endUrl: "https://e", referenceUrls: ["https://r"] });
  assert.equal(frames.image, "https://s");
  assert.equal(frames.last_frame_image, "https://e");
  assert.equal(frames.aspect_ratio, "adaptive");
  assert.equal(frames.reference_images, undefined, "references dropped when frames are used");
  const refs = build_("bytedance/seedance-2.0-fast", { referenceUrls: ["https://a", "https://b"] });
  assert.deepEqual(refs.reference_images, ["https://a", "https://b"]);
  assert.match(refs.prompt, /Reference images: \[Image1\], \[Image2\]/);
  assert.equal(build_("bytedance/seedance-2.0", { prompt: "Use [Image1] as the hero", referenceUrls: ["https://a"] }).prompt, "Use [Image1] as the hero");
  assert.equal(build_("bytedance/seedance-2.0", { endUrl: "https://e" }).last_frame_image, undefined, "no end frame without a start");
});

test("Kling: start/end frames + references numbered after the frames (@image_N); aspect only without frames; no audio switch", () => {
  const plain = build_("kwaivgi/kling-v4.0");
  assert.deepEqual(plain, { prompt: "A cat surfs", duration: 5, resolution: "720p", aspect_ratio: "9:16" });
  const all = build_("kwaivgi/kling-v4.0", { startUrl: "https://s", endUrl: "https://e", referenceUrls: ["https://r1", "https://r2"] });
  assert.equal(all.start_image, "https://s");
  assert.equal(all.end_image, "https://e");
  assert.deepEqual(all.reference_images, ["https://r1", "https://r2"]);
  assert.equal(all.aspect_ratio, undefined);
  assert.match(all.prompt, /@image_3, @image_4/);
  assert.match(build_("kwaivgi/kling-v4.0", { referenceUrls: ["https://r1"] }).prompt, /@image_1/);
});

test("Wan 3, Grok, P-Video 2: start frames, explicit resolution, auto aspect with an image, Pruna keeps its sound", () => {
  assert.deepEqual(build_("alibaba/wan-3"), { prompt: "A cat surfs", duration: 5, resolution: "720p", aspect_ratio: "9:16", seed: 7 });
  assert.deepEqual(build_("alibaba/wan-3", { startUrl: "https://s" }), { prompt: "A cat surfs", duration: 5, resolution: "720p", image: "https://s", seed: 7 });
  assert.deepEqual(build_("xai/grok-imagine-video", { seconds: 1, resolution: "480p" }), { prompt: "A cat surfs", duration: 1, resolution: "480p", aspect_ratio: "9:16" });
  assert.equal(build_("xai/grok-imagine-video", { startUrl: "https://s" }).aspect_ratio, "auto");
  const pv = build_("prunaai/p-video-2", { startUrl: "https://s", endUrl: "https://e", resolution: "1080p" });
  assert.deepEqual(pv, { prompt: "A cat surfs", duration: 5, resolution: "1080p", image: "https://s", last_frame_image: "https://e",
    fps: 24, save_audio: true, prompt_upsampling: true, disable_safety_filter: false, seed: 7 });
});

test("lengths below a model's minimum are generated at the minimum; image rules per model", () => {
  const m = (id) => models.getAiClipModel(id);
  assert.equal(models.aiClipGeneratedSeconds(m("bytedance/seedance-2.0"), 2), 4);
  assert.equal(models.aiClipGeneratedSeconds(m("kwaivgi/kling-v4.0"), 1), 3);
  assert.equal(models.aiClipGeneratedSeconds(m("xai/grok-imagine-video"), 1), 1);
  assert.equal(models.aiClipGeneratedSeconds(m("alibaba/wan-3"), 15), 15);
  const problem = (id, images) => models.aiClipImageProblem(m(id), { start: false, end: false, references: 0, ...images });
  assert.equal(problem("bytedance/seedance-2.0", { start: true, end: true }), null);
  assert.match(problem("bytedance/seedance-2.0", { start: true, references: 1 }), /either start\/end frames or reference images/);
  assert.equal(problem("kwaivgi/kling-v4.0", { start: true, end: true, references: 3 }), null);
  assert.match(problem("kwaivgi/kling-v4.0", { references: 4 }), /up to 3/);
  assert.match(problem("alibaba/wan-3", { references: 1 }), /doesn't take reference images/);
  assert.match(problem("alibaba/wan-3", { start: true, end: true }), /end frame/);
  assert.match(problem("prunaai/p-video-2", { end: true }), /Add a start frame/);
});

// ---------- create ----------
globalThis.__clip = {};
const createMocks = {
  name: "clip-create-mocks",
  setup(b) {
    const mocks = {
      "@/lib/video-workflow/ai-modes": "export function aiModesEnabledFor() { return globalThis.__clip.flag; }",
      "@/lib/references/validate": `export async function resolveUserImages(userId, images) { globalThis.__clip.validated = images;
        if (globalThis.__clip.imagesFail) return { ok: false, error: "One of your images is missing or expired." };
        return { ok: true, images: images.map((i) => ({ ...i, url: "https://cdn.creatvid.test/" + i.objectKey })) }; }`,
      "@/lib/billing/server": `export async function createGenerationWithCredits(p) { globalThis.__clip.charge = p; return { ok: true, transactionId: "t", balance: 1 }; }`,
      "@/lib/video-workflow/dispatch": `export async function dispatchVideoGenerationWorkflow(p) { globalThis.__clip.dispatched = p;
        if (globalThis.__clip.dispatchFails) throw new Error("down"); return { provider: "cloudflare" }; }`,
      "@/lib/video-generations/persist": `export async function markGenerationFailed(id, m) { globalThis.__clip.failed = { id, m }; }`,
    };
    b.onResolve({ filter: /^@\/lib\/(video-workflow\/ai-modes|references\/validate|billing\/server|video-workflow\/dispatch|video-generations\/persist)$/ },
      (a) => ({ path: a.path, namespace: "mock" }));
    b.onLoad({ filter: /.*/, namespace: "mock" }, (a) => ({ contents: mocks[a.path], loader: "js" }));
  },
};
const { createAiClipGeneration } = await loadScriptModule("lib/ai-clip/create.ts", [createMocks]);
const reset = (extra = {}) => { globalThis.__clip = { flag: true, ...extra }; };
const req = (extra = {}) => ({ prompt: "A cat surfs a huge wave", modelId: "bytedance/seedance-2.0", durationSeconds: 5, resolution: "720p",
  aspect: "9:16", startFrame: null, endFrame: null, references: [], ...extra });

test("create: charges the model's price, stores settings and a 1-15s row, dispatches an ai_clip payload", async () => {
  reset();
  assert.equal((await createAiClipGeneration(USER, req())).ok, true);
  const { charge, dispatched } = globalThis.__clip;
  assert.equal(charge.amount, 360);
  assert.equal(charge.rateVersion, "2026-11-02-ai");
  const g = charge.generation;
  assert.equal(g.generator_family, "ai_clip");
  assert.equal(g.duration_seconds, 5);
  assert.equal(g.pipeline_version, 2);
  assert.equal(g.caption_style_id, "off");
  assert.deepEqual(g.ai_clip_settings, { version: 1, modelId: "bytedance/seedance-2.0", durationSeconds: 5, generatedSeconds: 5,
    resolution: "720p", aspect: "9:16", startFrame: null, endFrame: null, references: [], usdPerSecond: 0.18 });
  assert.equal(dispatched.generationMode, "ai_clip");
  assert.deepEqual(dispatched.aiClip, g.ai_clip_settings);
});

test("create: short picks are billed at the model minimum plus the trim; images keep their order with server URLs", async () => {
  reset();
  await createAiClipGeneration(USER, req({ durationSeconds: 2 }));
  assert.equal(globalThis.__clip.charge.amount, 290 + 10);
  assert.equal(globalThis.__clip.charge.generation.ai_clip_settings.generatedSeconds, 4);
  assert.equal(globalThis.__clip.charge.generation.duration_seconds, 2);
  reset();
  await createAiClipGeneration(USER, req({ modelId: "kwaivgi/kling-v4.0", resolution: "1080p", startFrame: img(1), endFrame: img(2), references: [img(3), img(4)] }));
  const s = globalThis.__clip.charge.generation.ai_clip_settings;
  assert.equal(s.startFrame.objectKey, key(1));
  assert.equal(s.endFrame.objectKey, key(2));
  assert.deepEqual(s.references.map((r) => r.objectKey), [key(3), key(4)]);
  assert.ok([s.startFrame, s.endFrame, ...s.references].every((r) => r.url.startsWith("https://cdn.creatvid.test/")));
});

test("create: invalid requests never charge", async () => {
  const bad = [
    [{ flag: false }, req(), /isn't available/],
    [{}, req({ prompt: "a" }), /Describe your clip/],
    [{}, req({ modelId: "openai/sora-2" }), /Choose a video model/],
    [{}, req({ durationSeconds: 0 }), /1 to 15/],
    [{}, req({ durationSeconds: 16 }), /1 to 15/],
    [{}, req({ durationSeconds: 2.5 }), /1 to 15/],
    [{}, req({ modelId: "bytedance/seedance-2.0-fast", resolution: "1080p" }), /offers 480p, 720p/],
    [{}, req({ aspect: "4:3" }), /aspect ratio/],
    [{}, req({ startFrame: img(1), references: [img(2)] }), /either start\/end frames or reference images/],
    [{}, req({ modelId: "alibaba/wan-3", references: [img(1)] }), /doesn't take reference images/],
    [{}, req({ endFrame: img(1) }), /Add a start frame/],
    [{}, req({ references: [img(1), img(1)] }), /used once/],
    [{}, req({ startFrame: { objectKey: "../x", url: "https://a" } }), /couldn't be verified/],
    [{ imagesFail: true }, req({ startFrame: img(1) }), /missing or expired/],
  ];
  for (const [state, input, message] of bad) {
    reset(state);
    const result = await createAiClipGeneration(USER, input);
    assert.equal(result.ok, false, String(message));
    assert.match(result.error, message);
    assert.equal(globalThis.__clip.charge, undefined, `no charge: ${message}`);
  }
});

test("create: a dispatch failure marks the clip failed (refund)", async () => {
  reset({ dispatchFails: true });
  const result = await createAiClipGeneration(USER, req());
  assert.match(result.error, /refunded/);
  assert.equal(globalThis.__clip.failed.id, globalThis.__clip.charge.generationId);
});

// ---------- generate + persist ----------
globalThis.__gen = {};
const genMocks = {
  name: "clip-gen-mocks",
  setup(b) {
    const mocks = {
      "@/lib/supabase/admin": `export function createAdminClient() {
        const q = { select() { return q; }, eq() { return q; }, single: async () => ({ data: globalThis.__gen.row, error: null }),
          update(values) { globalThis.__gen.updates.push(values); return { eq() { return { eq: async () => ({ error: null }), then: (r) => r({ error: null }) }; } }; } };
        return { from() { return q; } }; }`,
      "@/lib/replicate/run-video-model": `export async function runReplicateVideoModel(p) { globalThis.__gen.run = p;
        return { videoUrl: "https://replicate.test/out.mp4", predictionId: "pred-1", modelId: p.modelId, input: p.input }; }`,
      "@/lib/r2/upload-public-video": `export async function uploadPublicVideoStream(p) { const reader = p.body.getReader();
        for (;;) { const { done, value } = await reader.read(); if (done) break; p.onChunk?.(value); }
        return "https://r2.test/" + p.objectKey; }`,
      "@/lib/video-generations/provider-cost": `export async function recordGenerationProviderCost(id) { globalThis.__gen.costed = id; }`,
    };
    b.onResolve({ filter: /^@\/lib\/(supabase\/admin|replicate\/run-video-model|r2\/upload-public-video|video-generations\/provider-cost)$/ },
      (a) => ({ path: a.path, namespace: "mock" }));
    b.onLoad({ filter: /.*/, namespace: "mock" }, (a) => ({ contents: mocks[a.path], loader: "js" }));
  },
};
const gen = await loadScriptModule("lib/ai-clip/generate.ts", [genMocks]);
const settings = (extra = {}) => ({ version: 1, modelId: "kwaivgi/kling-v4.0", durationSeconds: 2, generatedSeconds: 3, resolution: "1080p",
  aspect: "16:9", startFrame: { objectKey: "s", url: "https://cdn/s.png" }, endFrame: null, references: [], usdPerSecond: 0.235, ...extra });
const realFetch = globalThis.fetch;

test("generate: builds the model's input, resumable job key, streams to R2 counting bytes, flags the trim", async () => {
  globalThis.__gen = { updates: [], row: { user_id: USER, prompt: "Knight whispers", aspect: "16:9", generator_family: "ai_clip", ai_clip_settings: settings() } };
  globalThis.fetch = async () => new Response(new Uint8Array(1234));
  try {
    const clip = await gen.generateAndStoreAiClip({ userId: USER, generationId: "g1" });
    const { run } = globalThis.__gen;
    assert.equal(run.modelId, "kwaivgi/kling-v4.0");
    assert.equal(run.job.jobKey, "ai-clip:kwaivgi/kling-v4.0:1080p:d3");
    assert.deepEqual(run.input, { prompt: "Knight whispers", duration: 3, resolution: "1080p", start_image: "https://cdn/s.png" });
    assert.equal(clip.sizeBytes, 1234);
    assert.equal(clip.needsTrim, true);
    assert.equal(clip.generatedSeconds, 3);
    assert.match(clip.objectKey, new RegExp(`^generations/${USER}/g1/clip-pred-1\\.mp4$`));
    assert.deepEqual(globalThis.__gen.updates[0], { current_step: "videoing" });
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("persist: a clip at or above the minimum completes the row (and records cost); a trim moves it to rendering", async () => {
  const clip = { videoUrl: "https://r2/clip.mp4", objectKey: "k", sizeBytes: 99, seconds: 5.04, predictionId: "p", modelId: "alibaba/wan-3",
    resolution: "480p", generatedSeconds: 5, needsTrim: false };
  globalThis.__gen = { updates: [], row: { user_id: USER, prompt: "p", aspect: "9:16", generator_family: "ai_clip", ai_clip_settings: settings({ modelId: "alibaba/wan-3" }) } };
  const scenes = await gen.persistAiClip({ generationId: "g2", clip });
  const done = globalThis.__gen.updates[0];
  assert.equal(done.status, "completed");
  assert.equal(done.video_url, "https://r2/clip.mp4");
  assert.equal(done.video_size_bytes, 99);
  assert.equal(done.video_duration_secs, 5.04);
  assert.equal(globalThis.__gen.costed, "g2");
  assert.equal(scenes[0].video.modelId, "alibaba/wan-3");
  assert.equal(scenes[0].video.resolution, "480p");
  assert.equal(scenes[0].video.muted, false);
  assert.equal(scenes[0].video.thumbnailUrl, "https://cdn/s.png");
  globalThis.__gen = { updates: [], row: globalThis.__gen.row };
  await gen.persistAiClip({ generationId: "g3", clip: { ...clip, needsTrim: true } });
  assert.deepEqual(Object.keys(globalThis.__gen.updates[0]).sort(), ["current_step", "scenes"]);
  assert.equal(globalThis.__gen.updates[0].current_step, "rendering");
  assert.equal(globalThis.__gen.costed, undefined, "cost is recorded when the trim render completes");
});

// ---------- provider cost counts non-Pruna clips ----------
const cost = await loadScriptModule("lib/video-generations/provider-cost.ts", [{ name: "pc", setup(b) {
  b.onResolve({ filter: /^@\/lib\/(supabase\/admin|analytics\/server-capture)$/ }, (a) => ({ path: a.path, namespace: "mock" }));
  b.onLoad({ filter: /.*/, namespace: "mock" }, () => ({ contents: "export const createAdminClient = () => ({}); export const captureServerEvent = () => {};", loader: "js" }));
} }]);
test("provider cost: AI Clip models are billed; stock footage still isn't", () => {
  const input = cost.providerCostInputFromRow({ scenes: [
    { index: 1, video: { modelId: "bytedance/seedance-2.0", resolution: "720p", durationSeconds: 4, sourceDurationSeconds: 4.04 } },
    { index: 2, video: { modelId: "pexels", provider: "pexels", resolution: "720p", durationSeconds: 5 } },
  ], voice_character_count: 0, transcript: null, music_audio_url: null, video_duration_secs: 2 }, []);
  assert.deepEqual(input.videoClips, [{ modelId: "bytedance/seedance-2.0", resolution: "720p", billedSeconds: 4.04 }]);
});

// ---------- trim render ----------
const props = await loadScriptModule("lib/remotion/build-input-props.ts");
test("trim render: exactly the picked seconds at 1×, clip sound on", () => {
  const out = props.buildMainVideoInputProps({ aspect: "16:9", title: null, voiceAudioUrl: "",
    scenes: [{ index: 1, voiceover: "", imagePrompt: "", image: null, video: { url: "https://clip.mp4", durationSeconds: 3, sourceDurationSeconds: 3.04, muted: false } }],
    targetDurationSeconds: 30, exactSeconds: 2, transcript: { text: "", languageCode: "und", modelId: "none", words: [], audioDurationSecs: null },
    musicTrackId: null, musicAudioUrl: null, musicSettings: null, captionStyleId: "off", captionSettings: null, pipelineVersion: 2, fps: 30,
    hookText: null, emphasisPhrases: [], transitionSound: false, grade: null, transitionPreset: "off", preferSceneVideo: true,
    sceneTimingMode: "scene_duration", sceneSound: true, aiFilm: true });
  assert.equal(out.durationInFrames, 60);
  assert.equal(out.scenes.length, 1);
  assert.equal(out.scenes[0].videoPlaybackRate, 1);
  assert.equal(out.scenes[0].videoMuted, false);
});

// ---------- workflow ----------
const workflowModule = await (async () => {
  const result = await build({ entryPoints: ["workers/video-generation-workflow.ts"], bundle: true, write: false,
    platform: "node", format: "cjs", packages: "external", plugins: [{ name: "cf", setup(b) {
      b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: "cf", namespace: "mock" }));
      b.onLoad({ filter: /^cf$/, namespace: "mock" }, () => ({ contents: "export class WorkflowEntrypoint { constructor(ctx, env) { this.env = env; } }", loader: "js" }));
    } }] });
  const loaded = { exports: {} };
  new Function("module", "exports", "require", result.outputFiles[0].text)(loaded, loaded.exports, createRequire(import.meta.url));
  return loaded.exports;
})();
function runWorkflow(payload, respond) {
  const actions = [];
  const env = { VIDEO_WORKFLOW_TRIGGER_SECRET: "s", VIDEO_EXECUTOR: { fetch: async (_u, init) => {
    const request = JSON.parse(init.body);
    actions.push(request);
    const reply = respond(request);
    if (reply instanceof Error) return new Response(JSON.stringify({ ok: false, message: reply.message, retriable: false }));
    return new Response(JSON.stringify({ ok: true, data: reply ?? null }));
  } } };
  const workflow = new workflowModule.VideoGenerationWorkflow({}, env);
  return { promise: workflow.run({ payload }, { do: async (_n, _c, fn) => fn(), sleep: async () => {} }), actions };
}
const clipPayload = (extra = {}) => ({ generationId: "c1", userId: USER, generationMode: "ai_clip", prompt: "A cat surfs", aspect: "9:16",
  pipelineVersion: 2, aiClip: settings({ modelId: "alibaba/wan-3", durationSeconds: 5, generatedSeconds: 5, resolution: "720p" }), ...extra });
const clipReply = (needsTrim) => (request) => {
  switch (request.action) {
    case "generate_ai_clip_video": return { videoUrl: "https://r2/clip.mp4", objectKey: "k", sizeBytes: 9, seconds: 5, predictionId: "p",
      modelId: "alibaba/wan-3", resolution: "720p", generatedSeconds: needsTrim ? 3 : 5, needsTrim };
    case "persist_ai_clip": return [{ index: 1, voiceover: "", imagePrompt: "", image: null, video: { url: "https://r2/clip.mp4", durationSeconds: 3 } }];
    case "build_remotion_input": return { durationInFrames: 60, fps: 30, scenes: [] };
    case "trigger_render": return { renderId: "r" };
    case "wait_render": return { outputUrl: "https://out/c1.mp4" };
    default: return { ok: true };
  }
};

test("workflow: a full-length clip is generated, stored and done (no render, no narrated steps)", async () => {
  const { promise, actions } = runWorkflow(clipPayload(), clipReply(false));
  assert.deepEqual(await promise, { ok: true, generationId: "c1", videoUrl: "https://r2/clip.mp4" });
  assert.deepEqual(actions.map((a) => a.action), ["generate_ai_clip_video", "persist_ai_clip"]);
});

test("workflow: a trimmed clip renders at exactly the picked length, then completes", async () => {
  const { promise, actions } = runWorkflow(clipPayload({ aiClip: settings({ durationSeconds: 2, generatedSeconds: 3 }) }), clipReply(true));
  assert.equal((await promise).videoUrl, "https://out/c1.mp4");
  assert.deepEqual(actions.map((a) => a.action), ["generate_ai_clip_video", "persist_ai_clip", "build_remotion_input",
    "trigger_render", "persist_render_handle", "wait_render", "persist_complete"]);
  const render = actions.find((a) => a.action === "build_remotion_input").payload;
  assert.equal(render.exactSeconds, 2);
  assert.equal(render.aiFilm, true);
  assert.equal(render.transitionPreset, "off");
});

test("workflow: a failed model run marks the clip failed (refund)", async () => {
  const { promise, actions } = runWorkflow(clipPayload(), (r) => r.action === "generate_ai_clip_video" ? new Error("Content flagged") : clipReply(false)(r));
  await assert.rejects(promise, /flagged/);
  assert.equal(actions.at(-1).action, "mark_failed");
});

// ---------- UI markup ----------
const uiMocks = {
  "next/navigation": "export const useRouter = () => ({ push() {}, replace() {} }); export const usePathname = () => globalThis.__path ?? '/dashboard/create/ai-clip';",
  "@/app/dashboard/create/ai-clip/actions": "export async function requestAiClipGeneration() { return { ok: true, generationId: 'g' }; }",
  "@/lib/analytics/track": "export function captureEvent() {}",
};
const bundled = await build({
  stdin: { contents: [
    "export { AiClipForm } from './app/dashboard/components/ai-clip/AiClipForm';",
    "export { CreateVideoTabs } from './app/dashboard/components/CreateVideoTabs';",
    "export { AiModesProvider } from './app/dashboard/components/create/useAiModes';",
    "export { ModeGrid } from './app/dashboard/components/shared/ModeCard';",
    "export { stageLabelFor } from './app/dashboard/components/shared/PipelineSteps';",
  ].join("\n"), resolveDir: process.cwd(), loader: "ts" },
  bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic",
  external: ["react", "react-dom", "react/jsx-runtime"],
  plugins: [{ name: "ui", setup(b) {
    b.onResolve({ filter: /^(next\/navigation|@\/app\/dashboard\/create\/ai-clip\/actions|@\/lib\/analytics\/track)$/ }, (a) => ({ path: a.path, namespace: "mock" }));
    b.onLoad({ filter: /.*/, namespace: "mock" }, (a) => ({ contents: uiMocks[a.path], loader: "js" }));
  } }],
});
const ui = { exports: {} };
new Function("module", "exports", "require", bundled.outputFiles[0].text)(ui, ui.exports, createRequire(import.meta.url));
const withFlag = (enabled, el) => renderToStaticMarkup(React.createElement(ui.exports.AiModesProvider, { enabled }, el));

test("UI: AI Clip tab after AI Film, six home cards with the flag, clip stage labels", () => {
  globalThis.__path = "/dashboard/create/ai-clip";
  const tabs = withFlag(true, React.createElement(ui.exports.CreateVideoTabs));
  assert.deepEqual([...tabs.matchAll(/href="\/dashboard\/create\/([a-z0-9-]+)"/g)].map((m) => m[1]).slice(0, 3), ["faceless", "ai-film", "ai-clip"]);
  assert.match(tabs, /aria-current="page"[^>]*>AI Clip/);
  assert.doesNotMatch(withFlag(false, React.createElement(ui.exports.CreateVideoTabs)), /AI Clip/);
  const grid = withFlag(true, React.createElement(ui.exports.ModeGrid));
  assert.equal((grid.match(/href="\/dashboard\/create\//g) ?? []).length, 6);
  assert.match(grid, /xl:grid-cols-6/);
  assert.equal(ui.exports.stageLabelFor("running", "videoing", "ai_clip"), "Generating");
  assert.equal(ui.exports.stageLabelFor("running", "rendering", "ai_clip"), "Finishing");
});

test("UI: the form defaults to Seedance 2.0, 5s, 720p, 360 credits; a Kling 2s prefill shows the trim and locked aspect", () => {
  const html = withFlag(true, React.createElement(ui.exports.AiClipForm, { prefill: null }));
  for (const section of ["Your clip", "Model", "Length &amp; format", "Images"]) assert.match(html, new RegExp(`>${section}<`));
  assert.match(html, /Seedance 2\.0/);
  assert.match(html, /360 credits/);
  assert.match(html, /type="range"[^>]*min="1"[^>]*max="15"|max="15"[^>]*min="1"/);
  assert.match(html, /Describe your clip to continue/);
  assert.match(html, /Generate clip/);
  const kling = withFlag(true, React.createElement(ui.exports.AiClipForm, { prefill: { mode: "next", sourceId: "x", prompt: "Knight", modelId: "kwaivgi/kling-v4.0",
    durationSeconds: 2, resolution: "1080p", aspect: "16:9", startFrame: { objectKey: "s", url: "https://cdn/s.png" }, endFrame: null, references: [] } }));
  assert.match(kling, /Another clip from the same setup/);
  assert.match(kling, /made at 3s and trimmed to 2s/);
  // The right rail is a sample video, as on the other create forms.
  assert.match(html, />Sample</);
  assert.match(html, /sample-video\/ai-clip\.mp4/);
  assert.doesNotMatch(html, /Prompt tips/);
  assert.match(kling, /295 credits/);
  assert.match(kling, /Follows your start frame/);
  const wan = withFlag(true, React.createElement(ui.exports.AiClipForm, { prefill: { mode: "retry", sourceId: "x", prompt: "Bones dances", modelId: "alibaba/wan-3",
    durationSeconds: 8, resolution: "720p", aspect: "9:16", startFrame: null, endFrame: null, references: [{ objectKey: "r", url: "https://cdn/r.png" }] } }));
  assert.match(wan, /Wan 3 doesn(&#x27;|')t take reference images/);
  assert.match(wan, /Remove what Wan 3 can/);
});

// ---------- Projects: download + poster ----------
const download = await loadScriptModule("lib/video-generations/download.ts");
globalThis.__dl = {};
const downloadRoute = await loadScriptModule("app/api/videos/[id]/download/route.ts", [{
  name: "download-mocks",
  setup(b) {
    b.onResolve({ filter: /^(@\/lib\/supabase\/server|next\/server)$/ }, (a) => ({ path: a.path, namespace: "mock" }));
    b.onLoad({ filter: /.*/, namespace: "mock" }, (a) => ({ loader: "js", contents: a.path === "next/server" ? "export {};" : `
      export async function createClient() {
        const q = { select() { return q; }, eq(column, value) { globalThis.__dl.filters.push([column, value]); return q; },
          maybeSingle: async () => ({ data: globalThis.__dl.row ?? null, error: null }) };
        return { auth: { getUser: async () => ({ data: { user: globalThis.__dl.user ?? null } }) }, from() { return q; } };
      }` }));
  },
}]);
const VIDEO_ID = "6f9619ff-8b86-4d11-b42d-00c04fc964ff";
const callDownload = async (state, id = VIDEO_ID) => {
  globalThis.__dl = { filters: [], fetched: [], ...state };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    globalThis.__dl.fetched.push(String(url));
    return globalThis.__dl.upstream ?? new Response(new Uint8Array([1, 2, 3]), { headers: { "content-length": "3", "content-type": "video/mp4" } });
  };
  const previousBase = process.env.R2_PUBLIC_BASE_URL;
  process.env.R2_PUBLIC_BASE_URL = "https://media.creatvid.test/";
  try {
    return await downloadRoute.GET(new Request("https://app.test/x"), { params: Promise.resolve({ id }) });
  } finally {
    globalThis.fetch = realFetch;
    if (previousBase === undefined) delete process.env.R2_PUBLIC_BASE_URL; else process.env.R2_PUBLIC_BASE_URL = previousBase;
  }
};

test("download: a same-origin route streams the owner's video as an attachment (browsers ignore cross-origin download links)", async () => {
  assert.equal(download.videoDownloadPath(VIDEO_ID), `/api/videos/${VIDEO_ID}/download`);
  assert.equal(download.downloadFilename("Ten Skeletons: Part 2!", VIDEO_ID), "ten-skeletons-part-2-6f9619ff.mp4");
  assert.equal(download.downloadFilename("யாரும்", VIDEO_ID), "creatvid-6f9619ff.mp4", "non-ASCII titles get a safe name");
  const row = { id: VIDEO_ID, title: "Cat Surfer", status: "completed", video_url: "https://media.creatvid.test/old.mp4", video_object_key: "generations/u/g/final.mp4" };
  const ok = await callDownload({ user: { id: "user-1" }, row });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("content-disposition"), `attachment; filename="cat-surfer-6f9619ff.mp4"`);
  assert.equal(ok.headers.get("content-type"), "video/mp4");
  assert.equal(ok.headers.get("content-length"), "3");
  assert.deepEqual(globalThis.__dl.fetched, ["https://media.creatvid.test/generations/u/g/final.mp4"], "URL rebuilt from the object key");
  assert.ok(globalThis.__dl.filters.some(([column, value]) => column === "user_id" && value === "user-1"), "only the owner's row");
  assert.deepEqual([...new Uint8Array(await ok.arrayBuffer())], [1, 2, 3]);

  assert.equal((await callDownload({ user: null, row })).status, 401);
  assert.equal((await callDownload({ user: { id: "user-1" }, row: null })).status, 404, "someone else's video is not found");
  assert.equal((await callDownload({ user: { id: "user-1" }, row: { ...row, status: "running" } })).status, 404);
  assert.equal((await callDownload({ user: { id: "user-1" }, row }, "../etc")).status, 404);
  const foreign = await callDownload({ user: { id: "user-1" }, row: { ...row, video_object_key: null, video_url: "https://evil.test/x.mp4" } });
  assert.equal(foreign.status, 404, "never fetches a URL outside the media domain");
  assert.deepEqual(globalThis.__dl.fetched, []);
  const missing = await callDownload({ user: { id: "user-1" }, row, upstream: new Response("no", { status: 404 }) });
  assert.equal(missing.status, 404);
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
  console.error(`${failed} AI Clip test(s) failed.`);
  process.exit(1);
}
console.log(`${cases.length} AI Clip tests passed.`);
