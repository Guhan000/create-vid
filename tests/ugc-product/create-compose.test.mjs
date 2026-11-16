import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { PGlite } from "@electric-sql/pglite";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// UGC product reference, Phases 3–4: the credit line, the create-action gate,
// the composite first frame (FLUX 2 Max × 2 + judge + fallback ladder), the
// form markup, and the credit RPC storing product_reference. Providers,
// Supabase and R2 are mocked. No network.
const cases = [];
const test = (name, run) => cases.push({ name, run });

const OWNER = "6f9619ff-8b86-4d11-b42d-00c04fc964ff";
const GEN = "9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const PRESET = "avatars/Sofia Creator.jpg";
process.env.R2_BUCKET_NAME = "bucket";
process.env.R2_PUBLIC_BASE_URL = "https://cdn.creatvid.test";
process.env.OPENAI_API_KEY = "test";

const analysis = (over = {}) => ({
  version: 1, isProduct: true, productCount: 1, faceInPhoto: false, anglesMatch: true, category: "skincare",
  productType: "pump bottle body lotion", suggestedName: "Glow Daily Lotion", look: "white pump bottle, mint label",
  visibleText: "GLOW DAILY", sizeCm: 19, sizeClass: "handheld", material: "glossy", suggestedSetting: "a bright bathroom counter",
  mainProductBox: { x: 0.3, y: 0.1, w: 0.4, h: 0.8 },
  quality: { blurry: false, dark: false, cluttered: false, cutOff: false, watermark: false, screenshot: false, collage: false, smallInFrame: false },
  policy: { level: "ok", reason: "none" }, ...over,
});

// ---------- credits ----------
const credits = await loadScriptModule("lib/billing/credits.ts");
const base = { family: "avatar", durationSeconds: 30, aspect: "9:16", avatarQuality: "high", hasVoiceover: false, hasMusic: true, hasCaptions: true, pipelineVersion: 2, musicSource: "library" };

test("credits: the product line is added only on v2 UGC with a product; nothing else changes", () => {
  const plain = credits.estimateVideoCredits(base);
  assert.deepEqual(credits.estimateVideoCredits({ ...base, hasProduct: false }), plain, "regression guard");
  for (const [quality, duration, add] of [["high", 30, 200], ["high", 60, 300], ["high", 90, 400], ["ultra_high", 30, 275], ["ultra_high", 60, 400], ["ultra_high", 90, 525]]) {
    const input = { ...base, avatarQuality: quality, durationSeconds: duration };
    const withProduct = credits.estimateVideoCredits({ ...input, hasProduct: true });
    assert.equal(withProduct.total - credits.estimateVideoCredits(input).total, add, `${quality} ${duration}s`);
    assert.equal(withProduct.lines.find((l) => l.key === "ugc_product").credits, add);
  }
  assert.equal(credits.estimateVideoCredits({ ...base, pipelineVersion: 1, hasProduct: true }).lines.some((l) => l.key === "ugc_product"), false, "v1 never charges it");
  for (const [quality, duration] of [["high", 30], ["high", 90], ["ultra_high", 60]]) {
    const input = { ...base, avatarQuality: quality, durationSeconds: duration };
    const frameOnly = credits.estimateVideoCredits({ ...input, hasProduct: true, productShots: false });
    const line = frameOnly.lines.find((l) => l.key === "ugc_product");
    assert.equal(line.credits, credits.UGC_PRODUCT_FRAME_ONLY_CREDITS, `${quality} ${duration}s frame only`);
    assert.equal(line.label, "Product placement");
  }
  assert.ok(1 - 0.30 / (credits.UGC_PRODUCT_FRAME_ONLY_CREDITS * 0.0083) >= 0.55, "frame-only margin");
});

test("credits: product add-on keeps ≥ 55% margin at the lowest credit value", () => {
  const cost = { high: { 30: 0.73, 60: 0.98, 90: 1.23 }, ultra_high: { 30: 0.93, 60: 1.28, 90: 1.63 } };
  for (const quality of ["high", "ultra_high"]) for (const d of [30, 60, 90]) {
    const revenue = credits.UGC_PRODUCT_CREDITS[quality][d] * 0.0083;
    assert.ok(1 - cost[quality][d] / revenue >= 0.55, `${quality} ${d}s margin ${(1 - cost[quality][d] / revenue).toFixed(2)}`);
  }
});

// ---------- create gate ----------
globalThis.__store = { row: null, touches: [], touchFails: false, analyzeCalls: [], images: { ok: true } };
const createMocks = {
  name: "create-mocks",
  setup(build) {
    const mocks = {
      "./store": `
        import * as rules from "./lib/ugc-product/photo-rules.ts";
        export const productImageUrl = (k) => "https://cdn.creatvid.test/" + k;
        export async function getOwnProductReference(userId, id) { const r = globalThis.__store.row; return r && r.user_id === userId && r.id === id ? { ...r } : null; }
        export async function touchProductReference(userId, id, patch) { if (globalThis.__store.touchFails) throw new Error("db down"); globalThis.__store.touches.push(patch); }
        export function productReferenceView(row, extra = []) {
          const issues = rules.mergeIssues(extra, rules.analysisIssues(row.analysis));
          const suggested = rules.suggestInteraction(row.analysis);
          return { id: row.id, name: row.name?.trim() || row.analysis?.suggestedName || "Your product", status: row.status,
            interaction: row.interaction ?? suggested, suggestedInteraction: suggested, issues,
            blocked: row.status === "blocked" || rules.hasBlockingIssue(issues) };
        }`,
      "./analyze-upload": `export async function analyzeUploadedProduct(p) { globalThis.__store.analyzeCalls.push(p);
        if (globalThis.__store.reanalysis) globalThis.__store.row = { ...globalThis.__store.row, ...globalThis.__store.reanalysis };
        return { ok: true }; }`,
      "@/lib/references/validate": `export async function resolveUserImages() { return globalThis.__store.images; }`,
    };
    build.onResolve({ filter: /^(\.\/store|\.\/analyze-upload|@\/lib\/references\/validate)$/ }, (args) => ({ path: args.path, namespace: "mock" }));
    build.onLoad({ filter: /.*/, namespace: "mock" }, (args) => ({ contents: mocks[args.path], loader: "ts", resolveDir: process.cwd() }));
  },
};
const create = await loadScriptModule("lib/ugc-product/create.ts", [createMocks]);
const productRow = (over = {}) => ({ id: "11111111-2222-4333-8444-555555555555", user_id: OWNER, object_key: `references/${OWNER}/a.png`,
  angle_object_keys: [`references/${OWNER}/b.png`], name: null, interaction: null, analysis: analysis(), status: "ready", ...over });
const resetStore = (row, patch = {}) => Object.assign(globalThis.__store, { row, touches: [], touchFails: false, analyzeCalls: [], images: { ok: true }, reanalysis: null, ...patch });

test("create gate: Auto uses the detected pose; payload carries server-built URLs only", async () => {
  resetStore(productRow({ analysis: analysis({ sizeClass: "large", sizeCm: 450, category: "vehicle" }) }));
  const result = await create.prepareGenerationProduct(OWNER, { productId: productRow().id, interaction: null, name: "  My SUV ", endCard: true });
  assert.equal(result.ok, true, result.error);
  assert.deepEqual(result.payload, { productId: productRow().id, name: "My SUV", interaction: "beside",
    imageUrl: `https://cdn.creatvid.test/references/${OWNER}/a.png`, angleUrls: [`https://cdn.creatvid.test/references/${OWNER}/b.png`], endCard: true, shots: true });
  assert.equal(result.generationProduct.shotsEnabled, true);
  const off = await create.prepareGenerationProduct(OWNER, { productId: productRow().id, shots: false });
  assert.equal(off.payload.shots, false);
  assert.equal(off.generationProduct.shotsEnabled, false);
  assert.equal(result.generationProduct.version, 1);
  assert.equal(result.generationProduct.composite, null);
  assert.equal(result.generationProduct.analysis.category, "vehicle");
  assert.deepEqual(globalThis.__store.touches[0], { name: "My SUV", interaction: null });
});

test("create gate: a chosen pose wins; a bad pose value falls back to Auto; endCard must be true", async () => {
  resetStore(productRow());
  const chosen = await create.prepareGenerationProduct(OWNER, { productId: productRow().id, interaction: "table" });
  assert.equal(chosen.payload.interaction, "table");
  assert.equal(chosen.payload.endCard, false);
  assert.equal(chosen.payload.name, "Glow Daily Lotion");
  const bogus = await create.prepareGenerationProduct(OWNER, { productId: productRow().id, interaction: "juggle", endCard: "yes" });
  assert.equal(bogus.payload.interaction, "hold");
  assert.equal(bogus.payload.endCard, false);
});

test("create gate: blocked, someone else's, missing or expired products are refused before charging", async () => {
  resetStore(productRow({ status: "blocked", analysis: analysis({ policy: { level: "blocked", reason: "weapon" } }) }));
  assert.match((await create.prepareGenerationProduct(OWNER, { productId: productRow().id })).error, /can't be promoted/);
  resetStore(productRow({ analysis: analysis({ faceInPhoto: true }) }));
  assert.match((await create.prepareGenerationProduct(OWNER, { productId: productRow().id })).error, /face/);
  resetStore(productRow({ user_id: "someone-else" }));
  assert.match((await create.prepareGenerationProduct(OWNER, { productId: productRow().id })).error, /no longer available/);
  resetStore(productRow(), { images: { ok: false, error: "x" } });
  assert.match((await create.prepareGenerationProduct(OWNER, { productId: productRow().id })).error, /missing or expired/);
  assert.equal((await create.prepareGenerationProduct(OWNER, { productId: "" })).ok, false);
});

test("create gate: an unchecked product is analysed again; a touch failure never blocks the video", async () => {
  resetStore(productRow({ analysis: null, status: "pending" }), { reanalysis: { analysis: analysis(), status: "ready" }, touchFails: true });
  const result = await create.prepareGenerationProduct(OWNER, { productId: productRow().id });
  assert.equal(result.ok, true);
  assert.equal(globalThis.__store.analyzeCalls.length, 1);
  assert.equal(result.generationProduct.analysis.category, "skincare");
  resetStore(productRow({ analysis: null, status: "pending" }));
  const stillPending = await create.prepareGenerationProduct(OWNER, { productId: productRow().id });
  assert.equal(stillPending.ok, true, "our outage: the workflow re-checks before any paid image call");
  assert.equal(stillPending.generationProduct.analysis, null);
});

// ---------- composite (pure) ----------
const compositeMocks = {
  name: "composite-mocks",
  setup(build) {
    const mocks = {
      "@/lib/replicate/flux-schnell": `export async function generateFluxImageUrl(p) { globalThis.__flux.calls.push(p); return globalThis.__flux.run(p); }`,
      "@/lib/supabase/admin": `export function createAdminClient() { const api = { select() { return api; }, eq() { return api; },
        async single() { return { data: { product_reference: globalThis.__gen.product }, error: null }; } }; return { from: () => api }; }`,
      "@/lib/video-generations/persist": `import { mergeGenerationProduct } from "./lib/ugc-product/generation.ts";
        export async function saveGenerationProduct(id, patch) { globalThis.__gen.saves.push(patch);
          globalThis.__gen.product = mergeGenerationProduct(globalThis.__gen.product, patch); return globalThis.__gen.product; }`,
      "@/lib/r2/upload-public-image": `export async function uploadPublicImage(p) { globalThis.__gen.uploads.push(p); return "https://cdn.creatvid.test/" + p.objectKey; }`,
      "@/lib/analytics/ai-observability": `export function createObservedOpenAI() { return { chat: { completions: { create: async (req) => {
        const name = req.response_format.json_schema.name; globalThis.__ai.calls.push(name);
        const reply = await globalThis.__ai[name](req);
        return { choices: [{ finish_reason: "stop", message: { content: JSON.stringify(reply), refusal: null } }] }; } } } }; }`,
    };
    build.onResolve({ filter: /^@\/lib\/(replicate\/flux-schnell|supabase\/admin|video-generations\/persist|r2\/upload-public-image|analytics\/ai-observability)$/ },
      (args) => ({ path: args.path, namespace: "mock" }));
    build.onLoad({ filter: /.*/, namespace: "mock" }, (args) => ({ contents: mocks[args.path], loader: "ts", resolveDir: process.cwd() }));
  },
};
const composite = await loadScriptModule("lib/ugc-product/composite.ts", [compositeMocks]);
globalThis.fetch = async () => new Response(new Uint8Array([82, 73, 70, 70]), { headers: { "content-length": "4" } });

const judgeReply = (over = {}, defects = []) => ({ scores: { identity: 5, productFidelity: 5, labelFidelity: 5, hands: 5, anatomy: 5, scale: 4, mouthClear: 5, realism: 5, ...over },
  defects, faceBox: { x: 0.35, y: 0.08, w: 0.3, h: 0.22 }, productBox: { x: 0.55, y: 0.4, w: 0.18, h: 0.3 } });
const freshProduct = (over = {}) => ({ version: 1, productId: "p1", name: "Glow Daily", interaction: "hold",
  imageUrl: "https://cdn.creatvid.test/references/p.png", angleUrls: ["https://cdn.creatvid.test/references/side.png"],
  analysis: analysis(), endCard: false, composite: null, takeCheck: null, shots: [], fallbacks: [], ...over });
let fluxSeq = 0;
const resetCompose = ({ product = freshProduct(), judge = () => judgeReply(), flux, analysisReply } = {}) => {
  fluxSeq = 0;
  globalThis.__gen = { product, saves: [], uploads: [] };
  globalThis.__flux = { calls: [], run: flux ?? (async () => ({ imageUrl: `https://replicate.delivery/c${++fluxSeq}.webp`, predictionId: `pred${fluxSeq}`, modelId: "black-forest-labs/flux-2-max" })) };
  globalThis.__ai = { calls: [], ugc_product_composite_v1: judge, ugc_product_analysis_v1: analysisReply ?? (() => analysis()) };
};
const compose = () => composite.composeProductFrame({ userId: OWNER, generationId: GEN, avatarPresetId: PRESET, aspect: "9:16" });

test("compose: pure ladder (never switches pose, ≤ 3 images) and fix lines", () => {
  for (const pose of ["hold", "hold_two_hands", "table", "beside"]) {
    const plan = composite.compositeAttemptPlan(pose);
    assert.deepEqual(plan.map((s) => `${s.attempt}:${s.interaction}:${s.withFixes}:${s.candidates}`), [`1:${pose}:false:2`, `2:${pose}:true:1`]);
  }
  assert.equal(composite.fixesLine([]), "");
  assert.match(composite.fixesLine(["six fingers <b>", "label garbled"]), /^Fix these problems from the previous attempt: six fingers b; label garbled\.$/);
  assert.deepEqual(composite.productBrief({ name: "X", angleUrls: ["a"] }, analysis({ material: "mixed" })).material, null);
});

test("compose: two seeded FLUX 2 Max candidates; the best approved one becomes frame 0", async () => {
  let n = 0;
  resetCompose({ judge: () => (++n === 1 ? judgeReply({ realism: 4 }) : judgeReply({ scale: 5 })) });
  const result = await compose();
  assert.equal(globalThis.__flux.calls.length, 2);
  for (const call of globalThis.__flux.calls) {
    assert.equal(call.modelId, "black-forest-labs/flux-2-max");
    assert.equal(call.resolution, "2 MP");
    assert.equal(call.aspectRatio, "9:16");
    assert.deepEqual(call.referenceImages, ["https://cdn.creatvid.test/avatars/Sofia%20Creator.jpg",
      "https://cdn.creatvid.test/references/p.png", "https://cdn.creatvid.test/references/side.png"], "creator, product, angles");
    assert.match(call.prompt, /Image 3 shows the same product from another angle/);
    assert.match(call.prompt, /about 19 cm/);
  }
  assert.notEqual(globalThis.__flux.calls[0].seed, globalThis.__flux.calls[1].seed);
  assert.deepEqual(globalThis.__flux.calls.map((c) => c.job.jobKey).sort(), ["product:composite:a1:c0", "product:composite:a1:c1"]);
  assert.equal(result.usedComposite, true);
  assert.equal(result.interaction, "hold");
  assert.match(result.imageUrl, /^https:\/\/cdn\.creatvid\.test\/generations\/.*product-frame-a1/);
  assert.match(result.takeClause, /Glow Daily from the first frame/);
  assert.deepEqual(result.faceBox, judgeReply().faceBox);
  const stored = globalThis.__gen.product.composite;
  assert.equal(stored.attempt, 1);
  assert.equal(stored.predictionId, "pred2", "higher score wins");
  assert.deepEqual(globalThis.__gen.product.fallbacks, []);
});

test("compose: a retried step returns the stored frame without new paid calls", async () => {
  resetCompose();
  await compose();
  const calls = globalThis.__flux.calls.length;
  const again = await compose();
  assert.equal(globalThis.__flux.calls.length, calls);
  assert.equal(again.usedComposite, true);
});

test("compose: rejected attempt 1 → one retry candidate with the judge's defects as fixes", async () => {
  let n = 0;
  resetCompose({ judge: () => (++n <= 2 ? judgeReply({ hands: 2 }, ["extra finger on the right hand"]) : judgeReply()) });
  const result = await compose();
  assert.equal(result.usedComposite, true);
  assert.equal(result.interaction, "hold");
  const attempt2 = globalThis.__flux.calls.filter((c) => c.job.jobKey.includes(":a2:"));
  assert.equal(attempt2.length, 1, "one retry image");
  assert.match(attempt2[0].prompt, /Fix these problems from the previous attempt: extra finger on the right hand; hands too low\./);
  assert.equal(globalThis.__flux.calls.length, 3);
  assert.equal(globalThis.__gen.product.composite.attempt, 2);
  assert.match(globalThis.__gen.product.fallbacks[0].reason, /accepted_attempt_2/);
});

test("compose: the pose is never switched; a garbled label alone never rejects", async () => {
  resetCompose({ judge: () => judgeReply({ labelFidelity: 1 }, ["label text garbled"]) });
  const result = await compose();
  assert.equal(result.usedComposite, true);
  assert.equal(result.interaction, "hold");
  assert.equal(globalThis.__flux.calls.length, 2);
  assert.ok(globalThis.__flux.calls.every((c) => !/on a table/.test(c.prompt)));
  assert.equal(globalThis.__gen.product.interaction, "hold");
});

test("compose: nothing approved → soft accept keeps a frame with the right face, clear mouth and recognisable product", async () => {
  resetCompose({ judge: () => judgeReply({ hands: 2, scale: 2 }, ["can oversized", "fingers blurry"]) });
  const result = await compose();
  assert.equal(result.usedComposite, true);
  assert.equal(globalThis.__flux.calls.length, 3, "2 + 1, never more");
  assert.match(globalThis.__gen.product.fallbacks.at(-1).reason, /^soft_accept:hands,scale/);
});

test("compose: a missing arm is rejected and never soft-accepted; the retry asks to fix it", async () => {
  let n = 0;
  resetCompose({ judge: () => (++n <= 2 ? judgeReply({ anatomy: 2 }, ["left arm and hand missing"]) : judgeReply()) });
  const result = await compose();
  assert.equal(result.usedComposite, true);
  assert.equal(globalThis.__gen.product.composite.attempt, 2);
  assert.match(globalThis.__flux.calls.at(-1).prompt, /left arm and hand missing; anatomy too low/);
  resetCompose({ judge: () => judgeReply({ anatomy: 2, hands: 2 }, ["left arm missing"]) });
  assert.equal((await compose()).usedComposite, false, "no frame with a missing arm is used");
  assert.match(globalThis.__gen.product.fallbacks.at(-1).reason, /^ladder_exhausted/);
});

test("compose: wrong face on every image → unchanged creator, no take clause, recorded once", async () => {
  resetCompose({ judge: () => judgeReply({ identity: 2 }, ["different person"]) });
  const result = await compose();
  assert.equal(result.usedComposite, false);
  assert.equal(result.imageUrl, "https://cdn.creatvid.test/avatars/Sofia%20Creator.jpg");
  assert.equal(result.takeClause, null);
  assert.equal(globalThis.__flux.calls.length, 3);
  assert.equal(globalThis.__gen.uploads.length, 0);
  assert.match(globalThis.__gen.product.fallbacks.at(-1).reason, /^ladder_exhausted:different person/);
  const before = globalThis.__flux.calls.length;
  assert.equal((await compose()).usedComposite, false, "retry keeps the decision");
  assert.equal(globalThis.__flux.calls.length, before);
});

test("compose: a slow candidate doesn't discard the other; an approved one is used, else the step retries", async () => {
  let calls = 0;
  resetCompose({ flux: async (p) => {
    calls += 1;
    if (p.job.jobKey.endsWith(":c1")) { const e = new Error("prediction timed out after 240s"); e.stepErrorKind = "retriable"; throw e; }
    return { imageUrl: `https://replicate.delivery/ok${calls}.webp`, predictionId: `ok${calls}` };
  } });
  const ok = await compose();
  assert.equal(ok.usedComposite, true, "candidate 0 approved; no retry needed");
  for (const call of globalThis.__flux.calls) {
    assert.equal(call.maxWaitMs, 240_000);
    assert.equal(call.resumeReserveMs, 60_000);
  }
  resetCompose({ judge: () => judgeReply({ hands: 2 }), flux: async (p) => {
    if (p.job.jobKey.endsWith(":c1")) { const e = new Error("timed out"); e.stepErrorKind = "retriable"; throw e; }
    return { imageUrl: "https://replicate.delivery/x.webp", predictionId: "x" };
  } });
  await assert.rejects(compose(), /timed out/, "rejected + one still owed → step retries (finished jobs resume)");
});

test("compose: judge down → first frame accepted and logged; safety-flagged candidates are skipped", async () => {
  resetCompose({ judge: () => { throw new Error("openai down"); } });
  const result = await compose();
  assert.equal(result.usedComposite, true);
  assert.equal(globalThis.__gen.product.composite.verdict, null);
  assert.equal(globalThis.__gen.product.fallbacks.at(-1).reason, "composite_judge_unavailable");
  let calls = 0;
  resetCompose({ flux: async () => {
    calls += 1;
    if (calls <= 2) throw new Error("Prediction failed: NSFW content detected (E005)");
    return { imageUrl: `https://replicate.delivery/ok${calls}.webp`, predictionId: `ok${calls}` };
  } });
  const flagged = await compose();
  assert.equal(flagged.usedComposite, true);
  assert.equal(globalThis.__gen.product.composite.attempt, 2);
});

test("compose: a retriable provider error retries the step instead of falling back", async () => {
  resetCompose({ flux: async () => { const e = new Error("Replicate 429"); e.stepErrorKind = "retriable"; throw e; } });
  await assert.rejects(compose(), /429/);
  assert.equal(globalThis.__gen.product.composite, null);
});

test("compose: unchecked product is analysed first; blocked at generate fails permanently (refund)", async () => {
  resetCompose({ product: freshProduct({ analysis: null }) });
  await compose();
  assert.equal(globalThis.__ai.calls[0], "ugc_product_analysis_v1");
  assert.equal(globalThis.__gen.product.analysis.category, "skincare");
  resetCompose({ product: freshProduct({ analysis: null }), analysisReply: () => analysis({ policy: { level: "blocked", reason: "tobacco_vape" } }) });
  await assert.rejects(compose(), (error) => error.stepErrorKind === "permanent" && /can't be promoted/.test(error.message));
  assert.equal(globalThis.__flux.calls.length, 0, "nothing paid for a blocked product");
  resetCompose({ product: freshProduct({ analysis: null }), analysisReply: () => { throw new Error("down"); } });
  assert.equal((await compose()).usedComposite, true, "outage again: continue with the name only");
  assert.equal(globalThis.__gen.product.fallbacks[0].reason, "unavailable_at_generate");
});

test("compose: an unknown preset is a permanent error", async () => {
  resetCompose();
  await assert.rejects(composite.composeProductFrame({ userId: OWNER, generationId: GEN, avatarPresetId: "../etc/passwd", aspect: "9:16" }),
    (error) => error.stepErrorKind === "permanent");
});

// ---------- form markup ----------
const { build } = await import("esbuild");
const React = (await import("react")).default;
const { renderToStaticMarkup } = await import("react-dom/server");
const bundled = await build({
  stdin: { contents: "export * from './app/dashboard/components/avatar/ProductFields';", resolveDir: process.cwd(), loader: "ts" },
  bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic",
  external: ["react", "react-dom", "react/jsx-runtime", "lucide-react", "clsx", "tailwind-merge"],
  plugins: [{ name: "actions", setup(b) {
    b.onResolve({ filter: /create\/ugc\/product-actions$/ }, () => ({ path: "actions", namespace: "mock" }));
    b.onLoad({ filter: /.*/, namespace: "mock" }, () => ({ contents: "export async function analyzeProductPhoto() { return { ok: false, error: 'x' }; } export async function listRecentProducts() { return { ok: true, products: [] }; }", loader: "js" }));
  } }],
});
const formModule = { exports: {} };
new Function("module", "exports", "require", bundled.outputFiles[0].text)(formModule, formModule.exports, createRequire(import.meta.url));
const { ProductFields, resolvedPose, POSE_LABEL } = formModule.exports;
const view = (over = {}) => ({ id: "p1", name: "Glow Daily", objectKey: "k", angleObjectKeys: [], imageUrl: "https://cdn/p.png", angleUrls: [],
  status: "ready", interaction: "hold", suggestedInteraction: "hold", category: "skincare", productType: "pump bottle body lotion", sizeCm: 19,
  issues: [], blocked: false, ...over });
const renderForm = (value) => renderToStaticMarkup(React.createElement(ProductFields, { value, onChange() {} }));

test("form: empty state shows the three upload slots and the rights note", () => {
  const html = renderForm(null);
  assert.match(html, /Product photo/);
  assert.match(html, /Back or side/);
  assert.match(html, /Another angle/);
  assert.match(html, /Only upload images you own/);
  assert.doesNotMatch(html, /How the creator shows it/);
});

test("form: a checked product shows name, detection, pose chips (Auto names the detected pose), warnings and the end card", () => {
  const html = renderForm({ product: view({ suggestedInteraction: "beside", sizeCm: 450, productType: "electric SUV",
    issues: [{ code: "low_resolution", severity: "warning", message: "This photo is a bit small." }] }), pose: "auto", name: "My SUV", endCard: false, shots: true });
  assert.match(html, /value="My SUV"/);
  assert.match(html, /Detected: electric SUV · ~4\.5 m/);
  assert.match(html, /Auto · Next to it/);
  for (const label of Object.values(POSE_LABEL)) assert.match(html, new RegExp(label));
  assert.match(html, /role="radio" aria-checked="true"[^>]*>Auto/);
  assert.match(html, /This photo is a bit small/);
  assert.match(html, /End card/);
  assert.match(html, /3D product shots/);
  assert.match(html, /role="switch" aria-checked="true"[\s\S]*3D product shots/, "shots on by default");
  assert.equal(resolvedPose({ product: view({ suggestedInteraction: "table" }), pose: "auto" }), "table");
  assert.equal(resolvedPose({ product: view(), pose: "beside" }), "beside");
});

test("form: blocking issues replace the pose and end-card controls", () => {
  const html = renderForm({ product: view({ blocked: true, issues: [{ code: "face_in_photo", severity: "blocking", message: "There's a person's face in this photo." }] }),
    pose: "auto", name: "x", endCard: false });
  assert.match(html, /There&#x27;s a person&#x27;s face/);
  assert.doesNotMatch(html, /How the creator shows it/);
  assert.doesNotMatch(html, /End card/);
});

// ---------- credit RPC stores product_reference (PGlite) ----------
test("db: create_generation_with_credits stores product_reference; rows without it stay null", async () => {
  const db = await PGlite.create();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema public, auth to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`);
  for (const file of (await readdir("supabase/migrations")).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"));
  }
  const buyer = randomUUID();
  await db.query("insert into auth.users(id) values($1)", [buyer]);
  await db.query("insert into credit_accounts(user_id,balance) values($1,0) on conflict (user_id) do update set balance=0", [buyer]);
  await db.query(`select record_paid_credit_term($1,'test',$2,'creator','monthly', date_trunc('day', now()), date_trunc('day', now()) + interval '1 month')`, [buyer, randomUUID()]);
  const row = { prompt: "Show my lotion", duration_seconds: 30, aspect: "9:16", generator_family: "avatar", video_type: null, pipeline_version: 2 };
  const withId = randomUUID(), withoutId = randomUUID();
  const reference = freshProduct();
  const a = await db.query("select create_generation_with_credits($1,$2,$3,$4,$5,$6) as r", [buyer, withId, 800, [], { ...row, product_reference: reference }, "2026-11-01-v2"]);
  assert.equal(a.rows[0].r.ok, true, JSON.stringify(a.rows[0].r));
  const b = await db.query("select create_generation_with_credits($1,$2,$3,$4,$5,$6) as r", [buyer, withoutId, 600, [], row, "2026-11-01-v2"]);
  assert.equal(b.rows[0].r.ok, true);
  const { rows } = await db.query("select id, product_reference from video_generations where id = any($1)", [[withId, withoutId]]);
  const byId = Object.fromEntries(rows.map((r) => [r.id, r.product_reference]));
  assert.deepEqual(byId[withId], reference);
  assert.equal(byId[withoutId], null);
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
console.log(`\n${cases.length - failed}/${cases.length} UGC product create + compose tests passed.`);
if (failed) process.exit(1);
