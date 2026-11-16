import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// UGC product reference, Phases 7–8: product-aware reframes, cutaway
// placement and splicing, render props with and without a product (the
// no-product props must be byte-identical), the end card, the executor's
// product loader and provider-cost counting of product shots. No network.
const cases = [];
const test = (name, run) => cases.push({ name, run });

const edit = await loadScriptModule("lib/remotion/product-edit.ts");
const { buildMainVideoInputProps, PRODUCT_END_CARD_SECONDS } = await loadScriptModule("lib/remotion/build-input-props.ts");
const renderInput = await loadScriptModule("lib/ugc-product/render-input.ts", [{
  name: "admin-mock",
  setup(build) {
    build.onResolve({ filter: /^@\/lib\/supabase\/admin$/ }, () => ({ path: "admin", namespace: "mock" }));
    build.onLoad({ filter: /.*/, namespace: "mock" }, () => ({ contents: `export function createAdminClient() { const api = { select() { return api; }, eq() { return api; },
      async single() { return globalThis.__row; } }; return { from: () => api }; }`, loader: "js" }));
  },
}]);
const { providerCostInputFromRow, productShotClipsFromJobs } = await loadScriptModule("lib/video-generations/provider-cost.ts");

const FPS = 24;
const words = (count, step = 0.45) => Array.from({ length: count }, (_, i) => ({
  text: (i + 1) % 9 === 0 ? `word${i}.` : `word${i}`, start: 0.2 + i * step, end: 0.2 + i * step + 0.35, type: "word" }));
const takeWords = words(60);
const totalSec = 28;
const shot = (sceneIndex, textStart, over = {}) => ({ sceneIndex, videoUrl: `https://cdn/shot-${sceneIndex}.mp4`, fallback: null, durationSeconds: 5,
  textStart, textLength: 60, textTotal: 360, ...over });
const product = (over = {}) => ({ imageUrl: "https://cdn/p.png", name: "Glow Daily", endCard: false,
  faceBox: { x: 0.35, y: 0.08, w: 0.3, h: 0.22 }, productBox: { x: 0.55, y: 0.38, w: 0.2, h: 0.3 },
  shots: [shot(2, 60), shot(4, 180)], warpedSeconds: [], ...over });

// ---------- reframes ----------
test("reframe keeps the face + product box inside the picture at any crop", () => {
  const box = edit.keepInFrameBox(product());
  assert.deepEqual(box, { x: 0.35, y: 0.08, w: 0.4, h: 0.6 });
  for (const wanted of [1, 1.08, 1.14, 1.26, 2]) {
    const r = edit.reframeKeeping(box, wanted);
    assert.ok(r.scale <= wanted + 1e-9 && r.scale >= 1);
    const map = (p, f) => f + r.scale * (p - f);
    for (const [p, f] of [[box.x, r.focalX], [box.x + box.w, r.focalX], [box.y, r.focalY], [box.y + box.h, r.focalY]]) {
      const v = map(p, f);
      assert.ok(v >= 0.039 && v <= 0.961, `corner ${p} at crop ${wanted} lands at ${v}`);
    }
  }
  // A big product (car beside the creator) fills the frame: no crop.
  assert.equal(edit.reframeKeeping({ x: 0.02, y: 0.05, w: 0.96, h: 0.9 }, 1.26).scale, 1);
  assert.equal(edit.keepInFrameBox({ faceBox: null, productBox: { x: 0, y: 0, w: 1, h: 1 } }), null);
});

// ---------- cutaway placement ----------
const plan = (p, total = totalSec) => edit.planProductCutaways({ product: p, words: takeWords, totalFrames: total * FPS, fps: FPS });

test("cutaways: inside their line, 1.5–3s, after the hook, before the CTA, no overlap", () => {
  const cuts = plan(product());
  assert.equal(cuts.length, 2);
  for (const cut of cuts) {
    const seconds = (cut.endFrame - cut.startFrame) / FPS;
    assert.ok(seconds >= 1.5 - 1e-9 && seconds <= 3 + 1e-9, `${seconds}s`);
    assert.ok(cut.startFrame >= 2.5 * FPS);
    assert.ok(cut.endFrame <= (totalSec - 2) * FPS);
  }
  assert.ok(cuts[1].startFrame >= cuts[0].endFrame + FPS, "≥1s gap");
  // Scene 2's line starts ~1/6 into the words: the cut starts 0.3s after it.
  const window = edit.lineWindowSeconds({ textStart: 60, textLength: 60, textTotal: 360 },
    takeWords.map((w) => ({ start: w.start, end: w.end, chars: w.text.length + 1 })));
  assert.ok(Math.abs(cuts[0].startFrame / FPS - (window.start + 0.3)) < 0.05);
});

test("cutaways: a shot whose line sits in the hook or the CTA is skipped; the 30% budget caps the total", () => {
  assert.equal(plan(product({ shots: [shot(1, 0, { textLength: 20 })] })).length, 0, "hook stays on the creator");
  assert.equal(plan(product({ shots: [shot(9, 340, { textLength: 20 })] })).length, 0, "CTA stays on the creator");
  const many = product({ shots: Array.from({ length: 8 }, (_, i) => shot(i + 2, 40 + i * 38, { textLength: 38 })) });
  const cuts = plan(many);
  const share = cuts.reduce((sum, c) => sum + (c.endFrame - c.startFrame), 0) / (totalSec * FPS);
  assert.ok(share <= 0.3 + 1e-9, `share ${share}`);
});

test("cutaways: centred over a warped moment; cards run 2.2s; failed shots without a card are skipped", () => {
  const plain = plan(product({ shots: [shot(4, 180, { textLength: 90 })] }))[0];
  const warped = plan(product({ shots: [shot(4, 180, { textLength: 90 })], warpedSeconds: [plain.startFrame / FPS + 2.5] }))[0];
  assert.ok(warped.startFrame > plain.startFrame, "moved toward the warp");
  const card = plan(product({ shots: [shot(4, 180, { videoUrl: null, fallback: "card", durationSeconds: null })] }))[0];
  assert.equal(card.card, true);
  assert.ok(Math.abs((card.endFrame - card.startFrame) / FPS - 2.2) <= 1 / FPS, "2.2s within a frame");
  assert.equal(plan(product({ shots: [shot(4, 180, { videoUrl: null, fallback: null })] })).length, 0);
});

test("splice: contiguous coverage, cutaways in place, no slivers", () => {
  const shots = [{ startFrame: 0, endFrame: 120, reframe: { scale: 1, focalX: 0.5, focalY: 0.36 } },
    { startFrame: 120, endFrame: 300, reframe: { scale: 1.14, focalX: 0.5, focalY: 0.36 } }];
  const cuts = [{ startFrame: 110, endFrame: 170, sceneIndex: 2, videoUrl: "v", card: false, clipSeconds: 5 },
    { startFrame: 180, endFrame: 240, sceneIndex: 3, videoUrl: "w", card: false, clipSeconds: 5 }];
  const pieces = edit.spliceCutaways(shots, cuts, 12);
  assert.equal(pieces[0].startFrame, 0);
  assert.equal(pieces.at(-1).endFrame, 300);
  for (let i = 1; i < pieces.length; i++) assert.equal(pieces[i].startFrame, pieces[i - 1].endFrame, `gap at ${i}`);
  assert.ok(pieces.every((p) => p.endFrame - p.startFrame >= 12), "no slivers");
  assert.equal(pieces.filter((p) => p.kind === "cutaway").length, 2);
  // The 10-frame take sliver between the two cutaways went to the first one.
  assert.equal(pieces.find((p) => p.sceneIndex === 2).endFrame, 180);
  assert.deepEqual(edit.spliceCutaways(shots, [], 12).map((p) => [p.startFrame, p.endFrame]), [[0, 120], [120, 300]]);
});

// ---------- render props ----------
const take = { url: "https://e/take.mp4", objectKey: "k", predictionId: "p", modelId: "prunaai/p-video-2-pro-avatar",
  contentType: "video/mp4", durationSeconds: 28, sourceDurationSeconds: 28, resolution: "768p", muted: false };
const baseInput = () => ({ aspect: "9:16", title: null, voiceAudioUrl: "",
  scenes: [{ index: 1, voiceover: "all", imagePrompt: "p", image: null, video: take }],
  transcript: { text: "", languageCode: "eng", modelId: "scribe", audioDurationSecs: 28, words: takeWords },
  targetDurationSeconds: 30, captionStyleId: "tiktok", musicTrackId: null, musicAudioUrl: null,
  transitionPreset: "cross_zoom", preferSceneVideo: true, sceneTimingMode: "scene_duration",
  presenterTake: true, pipelineVersion: 2, fps: FPS });

test("props: without a product the presenter render is byte-identical (null and absent alike)", () => {
  const plain = JSON.stringify(buildMainVideoInputProps(baseInput()));
  assert.equal(JSON.stringify(buildMainVideoInputProps({ ...baseInput(), product: null })), plain);
  assert.doesNotMatch(plain, /productShot|productCard|productEndCard/);
});

test("props: product shots cut in as muted hard cuts; the take's voice and timeline are unchanged", () => {
  const plain = buildMainVideoInputProps(baseInput());
  const props = buildMainVideoInputProps({ ...baseInput(), product: product() });
  assert.equal(props.durationInFrames, plain.durationInFrames);
  assert.equal(props.voiceAudioUrl, plain.voiceAudioUrl, "the take still carries the voice");
  assert.equal(props.voiceAudioUrl, "https://e/take.mp4");
  assert.deepEqual(props.captions.chunks, plain.captions.chunks, "captions follow the same speech");
  const cuts = props.scenes.filter((s) => s.productShot);
  assert.equal(cuts.length, 2);
  for (const cut of cuts) {
    assert.match(cut.videoUrl, /shot-\d\.mp4/);
    assert.equal(cut.videoMuted, true);
    assert.equal(cut.transitionIn ?? null, null, "hard cut in");
    assert.equal(cut.continuousTake, undefined);
    assert.equal(cut.emphasisFrames, undefined);
    const next = props.scenes[props.scenes.indexOf(cut) + 1];
    assert.equal(next.transitionIn ?? null, null, "hard cut out");
    assert.equal(next.continuousTake, true);
  }
  assert.equal(props.scenes[0].startFrame, 0);
  assert.equal(props.scenes.at(-1).endFrame, props.durationInFrames);
  for (let i = 1; i < props.scenes.length; i++) assert.equal(props.scenes[i].startFrame, props.scenes[i - 1].endFrame);
  const takes = props.scenes.filter((s) => s.continuousTake);
  const box = edit.keepInFrameBox(product());
  assert.ok(takes.every((s) => s.reframe.focalY === Math.round((box.y + box.h / 2) * 1000) / 1000), "crops centre on face + product");
});

test("props: a card fallback renders the product photo as a 2.5D card; the end card is optional", () => {
  const props = buildMainVideoInputProps({ ...baseInput(), product: product({ endCard: true,
    shots: [shot(2, 60, { videoUrl: null, fallback: "card", durationSeconds: null })] }) });
  const card = props.scenes.find((s) => s.productCard);
  assert.equal(card.sourceType, "image");
  assert.equal(card.imageUrl, "https://cdn/p.png");
  assert.deepEqual(card.productCard, { name: "Glow Daily" });
  assert.deepEqual(props.productEndCard, { imageUrl: "https://cdn/p.png", name: "Glow Daily",
    startFrame: props.durationInFrames - Math.round(PRODUCT_END_CARD_SECONDS * FPS), endFrame: props.durationInFrames });
  assert.equal(buildMainVideoInputProps({ ...baseInput(), product: product() }).productEndCard, undefined);
});

test("props: no composite boxes → default crops; no usable shots → only reframes change nothing", () => {
  const plain = buildMainVideoInputProps(baseInput());
  const props = buildMainVideoInputProps({ ...baseInput(), product: product({ faceBox: null, productBox: null, shots: [] }) });
  assert.deepEqual(props.scenes.map((s) => [s.startFrame, s.endFrame, s.reframe]), plain.scenes.map((s) => [s.startFrame, s.endFrame, s.reframe]));
});

// ---------- executor loader ----------
const stored = { version: 1, productId: "p1", name: "Glow Daily", interaction: "hold", imageUrl: "https://cdn/p.png", angleUrls: [],
  analysis: null, endCard: true, composite: { faceBox: product().faceBox, productBox: product().productBox, interaction: "hold" },
  takeCheck: { frames: 8, warped: [3, 9], badHands: [], minConsistency: 3 },
  shots: [{ ...shot(2, 60), beat: "hero", kind: "push_in", voiceover: "x", stillUrl: null, predictionId: "v", resolution: "768p", attempt: 1, qa: null },
    { ...shot(3, 120, { videoUrl: null, fallback: null }), beat: "detail", kind: "macro", voiceover: "y", stillUrl: null, predictionId: null, resolution: null, attempt: 2, qa: null }],
  fallbacks: [] };

test("loader: render input from the stored product; warped samples mapped to take seconds", async () => {
  assert.deepEqual(renderInput.warpedSecondsFor([0, 7, 3, 12], 28.1), [0, 28, 12]);
  globalThis.__row = { data: { product_reference: stored }, error: null };
  const payload = await renderInput.withProductRender({ productGenerationId: "g1", scenes: [{ index: 1, video: take }], aspect: "9:16" });
  assert.equal("productGenerationId" in payload, false);
  assert.equal(payload.product.shots.length, 1, "a failed shot without a card is left out");
  assert.deepEqual(payload.product.warpedSeconds, [11.96]);
  assert.equal(payload.product.endCard, true);
  const untouched = await renderInput.withProductRender({ scenes: [], aspect: "9:16" });
  assert.equal("product" in untouched, false);
  globalThis.__row = { data: { product_reference: null }, error: null };
  assert.equal("product" in (await renderInput.withProductRender({ productGenerationId: "g1", scenes: [] })), false);
});

// ---------- provider cost ----------
test("provider cost: product shot clips counted from jobs (1080p when upscaled); product images at 2 MP", () => {
  const jobs = [
    { job_key: "product:composite:a1:c0", model_id: "black-forest-labs/flux-2-max", provider: "replicate" },
    { job_key: "product:shot:s03:a1:still", model_id: "black-forest-labs/flux-2-max", provider: "replicate" },
    { job_key: "product:shot:s03:a1:video", model_id: "prunaai/p-video-2-pro-reference", provider: "replicate" },
    { job_key: "product:shot:s05:a1:video", model_id: "prunaai/p-video-2-pro-reference", provider: "replicate" },
    { job_key: "upscale:product-shot:s05:a1", model_id: "prunaai/p-video-upscale", provider: "replicate" },
  ];
  assert.deepEqual(productShotClipsFromJobs(jobs).clips, [
    { modelId: "prunaai/p-video-2-pro-reference", resolution: "768p", billedSeconds: 5 },
    { modelId: "prunaai/p-video-2-pro-reference", resolution: "1080p", billedSeconds: 5 },
  ]);
  const input = providerCostInputFromRow({ scenes: [{ index: 1, video: take }], transcript: null, voice_character_count: 0,
    music_audio_url: null, video_duration_secs: 28 }, jobs);
  assert.equal(input.videoClips.length, 3, "take + 2 product shots");
  assert.equal(input.referenceImages, 6);
  assert.ok(input.images.filter((i) => i.modelId.includes("flux-2-max")).every((i) => i.megapixels === 2));
  assert.deepEqual(productShotClipsFromJobs([{ job_key: "image:scene-01:q0", model_id: "black-forest-labs/flux-2-pro", provider: "replicate" }]),
    { clips: [], referenceImages: 0 }, "other videos unaffected");
});

let failed = 0;
for (const { name, run } of cases) {
  try {
    await run();
    console.log(`✓ ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`✘ ${name}\n  ${error.stack ?? error}`);
  }
}
console.log(`\n${cases.length - failed}/${cases.length} UGC product render tests passed.`);
if (failed) process.exit(1);
