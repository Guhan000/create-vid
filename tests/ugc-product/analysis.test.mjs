import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// UGC product reference, Phases 1–2: photo rules, analysis validation, the
// image header reader, per-video state merge, the migration, the upload
// route's product purpose, and the full analyse-upload flow with Supabase,
// R2 and OpenAI mocked. No network.
const cases = [];
const test = (name, run) => cases.push({ name, run });

const OWNER = "6f9619ff-8b86-4d11-b42d-00c04fc964ff";
const OTHER = "0b8a1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d";
const KEY = (id) => `references/${OWNER}/${id}.png`;
const MAIN = KEY("1e2d3c4b-5a69-4788-9a0b-1c2d3e4f5a6b");
const ANGLE = KEY("2e2d3c4b-5a69-4788-9a0b-1c2d3e4f5a6b");
const SMALL = KEY("3e2d3c4b-5a69-4788-9a0b-1c2d3e4f5a6b");
const MID = KEY("4e2d3c4b-5a69-4788-9a0b-1c2d3e4f5a6b");

process.env.R2_BUCKET_NAME = "bucket";
process.env.R2_PUBLIC_BASE_URL = "https://cdn.creatvid.test";
process.env.OPENAI_API_KEY = "test";

// ---------- synthetic images ----------
const be32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const ascii = (s) => [...s].map((c) => c.charCodeAt(0));
const png = (w, h) => new Uint8Array([0x89, ...ascii("PNG"), 0x0d, 0x0a, 0x1a, 0x0a, ...be32(13), ...ascii("IHDR"), ...be32(w), ...be32(h), 8, 6, 0, 0, 0, 0, 0, 0, 0, ...be32(0), ...ascii("IDAT"), ...new Array(40).fill(0)]);
// Two 60 KB APP segments (EXIF + ICC profile) push the size marker past 120 KB.
const jpegWithBigExif = (w, h) => {
  const segment = (marker) => { const body = new Array(60_000).fill(0); const len = body.length + 2; return [0xff, marker, (len >> 8) & 255, len & 255, ...body]; };
  return new Uint8Array([0xff, 0xd8, ...segment(0xe1), ...segment(0xe2),
    0xff, 0xc0, 0x00, 0x11, 0x08, (h >> 8) & 255, h & 255, (w >> 8) & 255, w & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, ...new Array(20).fill(0)]);
};

// ---------- pure modules ----------
const rules = await loadScriptModule("lib/ugc-product/photo-rules.ts");
const check = await loadScriptModule("lib/references/image-check.ts");
const generation = await loadScriptModule("lib/ugc-product/generation.ts");

const analysis = (over = {}) => ({
  isProduct: true, productCount: 1, faceInPhoto: false, anglesMatch: true, category: "skincare",
  productType: "pump bottle body lotion", suggestedName: "Glow Daily Lotion", look: "white pump bottle, mint label",
  visibleText: "GLOW DAILY · body lotion · 250 ml", sizeCm: 19, sizeClass: "handheld", material: "glossy",
  suggestedSetting: "a bright bathroom counter", mainProductBox: { x: 0.3, y: 0.1, w: 0.4, h: 0.8 },
  quality: { blurry: false, dark: false, cluttered: false, cutOff: false, watermark: false, screenshot: false, collage: false, smallInFrame: false },
  policy: { level: "ok", reason: "none" },
  ...over,
});

test("pose from size: size beats a wrong class label; vehicles and furniture stand beside", () => {
  const pose = (sizeClass, sizeCm, category = "other") => rules.suggestInteraction({ sizeClass, sizeCm, category });
  assert.equal(pose("handheld", 19), "hold");
  assert.equal(pose("two_hands", 30), "hold_two_hands");
  assert.equal(pose("handheld", 40), "hold_two_hands", "a 40 cm thing is not one-handed");
  assert.equal(pose("tabletop", 33), "table");
  assert.equal(pose("handheld", 80), "table");
  assert.equal(pose("large", 90), "beside");
  assert.equal(pose("handheld", 450), "beside");
  assert.equal(pose("tabletop", 40, "vehicle"), "beside", "e.g. a kids' ride-on car");
  assert.equal(pose("handheld", 0), "hold", "unknown size falls back to the class");
  assert.equal(rules.suggestInteraction(null), "hold");
});

test("photo size: under 512 px blocks, under 1024 px warns", () => {
  assert.equal(rules.photoSizeIssues({ width: 400, height: 2000 })[0].code, "too_small");
  assert.equal(rules.photoSizeIssues({ width: 400, height: 2000 })[0].severity, "blocking");
  assert.equal(rules.photoSizeIssues({ width: 800, height: 1200 })[0].code, "low_resolution");
  assert.equal(rules.photoSizeIssues({ width: 800, height: 1200 })[0].severity, "warning");
  assert.deepEqual(rules.photoSizeIssues({ width: 1024, height: 1536 }), []);
});

test("analysis issues: blocking findings first, warnings after, collage reported once", () => {
  const codes = (a) => rules.analysisIssues(a).map((i) => i.code);
  assert.deepEqual(codes(analysis()), []);
  assert.deepEqual(codes(analysis({ isProduct: false })), ["not_product"]);
  assert.deepEqual(codes(analysis({ productCount: 3 })), ["multiple_products"]);
  assert.deepEqual(codes(analysis({ productCount: 3, quality: { ...analysis().quality, collage: true } })), ["collage"]);
  assert.deepEqual(codes(analysis({ faceInPhoto: true })), ["face_in_photo"]);
  assert.deepEqual(codes(analysis({ anglesMatch: false })), ["angles_mismatch"]);
  assert.deepEqual(codes(analysis({ policy: { level: "blocked", reason: "tobacco_vape" } })), ["blocked_category"]);
  assert.deepEqual(codes(analysis({ policy: { level: "sensitive", reason: "alcohol" } })), ["sensitive_category"]);
  assert.deepEqual(codes(analysis({ quality: { ...analysis().quality, blurry: true, watermark: true, smallInFrame: true } })), ["blurry", "watermark", "small_in_frame"]);
  assert.deepEqual(codes(null), ["not_checked"]);
  assert.equal(rules.analysisIssues(null)[0].severity, "warning", "our outage never blocks the user");
  const merged = rules.mergeIssues([rules.productIssue("low_resolution")], rules.analysisIssues(analysis({ faceInPhoto: true })), [rules.productIssue("low_resolution")]);
  assert.deepEqual(merged.map((i) => i.code), ["face_in_photo", "low_resolution"]);
  assert.equal(rules.hasBlockingIssue(merged), true);
  for (const issue of merged) assert.ok(issue.message.length > 20 && !/undefined/.test(issue.message));
});

test("image header reader: PNG, JPEG with 120 KB of EXIF/ICC, partial bytes, junk", () => {
  assert.deepEqual(check.readImageHeader(png(1200, 1800)), { contentType: "image/png", extension: "png", width: 1200, height: 1800 });
  assert.deepEqual(check.readImageHeader(jpegWithBigExif(3000, 4000)), { contentType: "image/jpeg", extension: "jpg", width: 3000, height: 4000 });
  assert.equal(check.readImageHeader(jpegWithBigExif(3000, 4000).subarray(0, 1000)), null, "SOF beyond the bytes read");
  assert.equal(check.readImageHeader(new Uint8Array([1, 2, 3])), null);
  // The upload check itself is unchanged.
  assert.equal(check.checkReferenceImage(png(1200, 1800)).ok, true);
});

test("per-video state: fallbacks only grow, shots upsert by scene, identity fields are fixed", () => {
  const start = generation.initialGenerationProduct({
    row: { id: "p1", name: null, analysis: analysis() }, imageUrl: "https://cdn/x.png", angleUrls: [], interaction: "hold",
  });
  assert.equal(start.name, "Glow Daily Lotion");
  assert.equal(start.endCard, false);
  const shot = (sceneIndex, kind) => ({ sceneIndex, beat: "hero", kind, stillUrl: null, videoUrl: null, predictionId: null, fallback: null });
  let next = generation.mergeGenerationProduct(start, { addFallbacks: [{ stage: "judge", reason: "a", at: "t" }], upsertShots: [shot(3, "orbit"), shot(1, "macro")] });
  next = generation.mergeGenerationProduct(next, { addFallbacks: [{ stage: "shot", reason: "b", at: "t" }], upsertShots: [shot(3, "push_in")], productId: "hijack" });
  assert.deepEqual(next.fallbacks.map((f) => f.reason), ["a", "b"]);
  assert.deepEqual(next.shots.map((s) => `${s.sceneIndex}:${s.kind}`), ["1:macro", "3:push_in"]);
  assert.equal(next.productId, "p1");
  assert.equal(next.version, 1);
  assert.equal(start.shots.length, 0, "inputs are not mutated");
});

test("migration: additive, idempotent, service-role only, constraints match the code", () => {
  const sql = readFileSync("supabase/migrations/20261116120000_ugc_product_reference.sql", "utf8");
  assert.match(sql, /create table if not exists public\.product_references/);
  assert.match(sql, /add column if not exists product_reference jsonb/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on public\.product_references from anon, authenticated/);
  assert.match(sql, /create unique index if not exists product_references_user_object_key_idx/);
  assert.match(sql, /'hold', 'hold_two_hands', 'table', 'beside'/);
  assert.match(sql, /<= 2\)/, "angle cap matches PRODUCT_MAX_ANGLES");
  assert.match(sql, /char_length\(name\) <= 60/, "name cap matches PRODUCT_NAME_MAX");
  assert.equal(rules.PRODUCT_MAX_ANGLES, 2);
  assert.equal(rules.PRODUCT_NAME_MAX, 60);
  assert.doesNotMatch(sql, /\bdrop\b|\balter table public\.video_generations\s+(drop|alter)/i, "nothing existing is dropped or altered");
});

// ---------- analysis validation ----------
const analysisModule = await loadScriptModule("lib/ugc-product/analysis.ts");

test("analysis validation: sanitizes strings, clamps size and box, fixes a missing policy reason", () => {
  const raw = analysis({ suggestedName: 'Glow <b>"Daily"</b> {lotion} '.repeat(10), sizeCm: 99999,
    mainProductBox: { x: -1, y: 0.2, w: 3, h: 0.5 }, policy: { level: "sensitive", reason: "none" } });
  const parsed = analysisModule.validateProductAnalysis(raw);
  assert.doesNotMatch(parsed.suggestedName, /[<>{}"]/);
  assert.ok(parsed.suggestedName.length <= 60);
  assert.equal(parsed.sizeCm, 3000);
  assert.deepEqual(parsed.mainProductBox, { x: 0, y: 0.2, w: 1, h: 0.5 });
  assert.deepEqual(parsed.policy, { level: "sensitive", reason: "other" });
  assert.equal(parsed.version, 1);
  const degenerate = analysisModule.validateProductAnalysis(analysis({ mainProductBox: { x: 0.5, y: 0.5, w: 0, h: 0 } }));
  assert.deepEqual(degenerate.mainProductBox, { x: 0, y: 0, w: 1, h: 1 });
});

test("analysis validation: wrong enums or types throw (the gate stays closed)", () => {
  for (const bad of [{ category: "weapons" }, { sizeClass: "huge" }, { material: "wood" }, { isProduct: "yes" },
    { productCount: 1.5 }, { sizeCm: "big" }, { quality: { blurry: true } }, { policy: { level: "maybe", reason: "none" } }, { mainProductBox: null }]) {
    assert.throws(() => analysisModule.validateProductAnalysis(analysis(bad)), /Invalid product analysis/, JSON.stringify(bad));
  }
  const schema = analysisModule.PRODUCT_ANALYSIS_SCHEMA;
  assert.deepEqual([...schema.required].sort(), Object.keys(schema.properties).sort(), "strict schema: every property required");
});

// ---------- upload route: product purpose ----------
globalThis.__route = { user: { id: OWNER }, allowed: true, rpcCalls: 0, uploads: [], flag: false };
const routeMocks = {
  name: "route-mocks",
  setup(build) {
    const mocks = {
      "@/lib/supabase/server": `export async function createClient() { return { auth: { getUser: async () => ({ data: { user: globalThis.__route.user } }) } }; }`,
      "@/lib/supabase/admin": `export function createAdminClient() { return { rpc: async () => { globalThis.__route.rpcCalls += 1;
        return { data: { allowed: globalThis.__route.allowed, retry_after_seconds: 42, remaining: 0 }, error: null }; } }; }`,
      "@/lib/r2/upload-public-image": `export async function uploadPublicImage(p) { globalThis.__route.uploads.push(p); return "https://cdn.creatvid.test/" + p.objectKey; }`,
      "@/lib/video-workflow/ai-modes": `export function aiModesEnabledFor(id) { return globalThis.__route.flag !== false && !!id; }`,
    };
    build.onResolve({ filter: /^@\/lib\/(supabase\/server|supabase\/admin|r2\/upload-public-image|video-workflow\/ai-modes)$/ },
      (args) => ({ path: args.path, namespace: "mock" }));
    build.onLoad({ filter: /.*/, namespace: "mock" }, (args) => ({ contents: mocks[args.path], loader: "js" }));
  },
};
const route = await loadScriptModule("app/api/references/route.ts", [routeMocks]);
const { NextRequest } = await import("next/server.js");
const upload = (bytes, query = "") => {
  const form = new FormData();
  form.append("file", new File([bytes], "p.png", { type: "image/png" }));
  return route.POST(new NextRequest(`https://creatvid.test/api/references${query}`, { method: "POST", body: form, headers: { origin: "https://creatvid.test" } }));
};
const resetRoute = (patch = {}) => Object.assign(globalThis.__route, { user: { id: OWNER }, allowed: true, rpcCalls: 0, uploads: [], flag: false, ...patch });

test("route: product photos upload for every signed-in user, even with AI modes off", async () => {
  resetRoute();
  const ok = await upload(png(1200, 1600), "?purpose=product");
  assert.equal(ok.status, 200);
  assert.match((await ok.json()).objectKey, new RegExp(`^references/${OWNER}/`));
  assert.equal(globalThis.__route.rpcCalls, 1, "still rate limited");
  resetRoute();
  assert.equal((await upload(png(1200, 1600))).status, 403, "other uploads keep the AI modes gate");
  resetRoute({ user: null });
  assert.equal((await upload(png(1200, 1600), "?purpose=product")).status, 401);
});

test("route: product photos under 512 px are refused before counting; AI uploads keep the 300 px floor", async () => {
  resetRoute();
  const small = await upload(png(400, 900), "?purpose=product");
  assert.equal(small.status, 415);
  assert.match((await small.json()).error, /512 px/);
  assert.equal(globalThis.__route.rpcCalls, 0);
  resetRoute({ flag: true });
  assert.equal((await upload(png(400, 900))).status, 200, "AI Film/Clip behaviour unchanged");
});

// ---------- analyse-upload flow ----------
globalThis.__db = { rows: [], rpc: [], allowed: true, rpcDown: false };
globalThis.__r2 = new Map([[MAIN, png(1600, 2000)], [ANGLE, png(1600, 2000)], [SMALL, png(400, 600)], [MID, png(800, 1000)]]);
globalThis.__ai = { calls: [], reply: analysis(), fail: false };
const flowMocks = {
  name: "flow-mocks",
  setup(build) {
    const mocks = {
      "@/lib/r2/client": `
        export function getR2S3Client() { return { send: async (command) => {
          const bytes = globalThis.__r2.get(command.input.Key);
          if (!bytes) { const e = new Error("NotFound"); e.name = "NotFound"; throw e; }
          if (command.constructor.name === "HeadObjectCommand") return { ContentType: "image/png", ContentLength: bytes.length };
          const m = /^bytes=0-(\\d+)$/.exec(command.input.Range || "");
          if (!m) throw new Error("product code must range-read, never fetch the whole file");
          const part = bytes.subarray(0, Number(m[1]) + 1);
          return { Body: { transformToByteArray: async () => part } };
        } }; }`,
      "@/lib/analytics/ai-observability": `
        export function createObservedOpenAI() { return { chat: { completions: { create: async (req) => {
          globalThis.__ai.calls.push(req);
          if (globalThis.__ai.fail) throw new Error("openai down");
          return { choices: [{ finish_reason: "stop", message: { content: JSON.stringify(globalThis.__ai.reply), refusal: null } }] };
        } } } }; }`,
      "@/lib/supabase/admin": `
        let seq = 0;
        const db = () => globalThis.__db;
        function query(table) {
          const state = { table, op: "select", filters: [], payload: null };
          const rows = () => db().rows.filter((r) => state.filters.every(([k, v]) => r[k] === v));
          const run = () => {
            if (state.op === "upsert") {
              const p = state.payload;
              let row = db().rows.find((r) => r.user_id === p.user_id && r.object_key === p.object_key);
              if (row) Object.assign(row, p);
              else { row = { id: "00000000-0000-4000-8000-00000000000" + (++seq), interaction: null, created_at: "now", ...p }; db().rows.push(row); }
              return [row];
            }
            if (state.op === "update") { const hit = rows(); hit.forEach((r) => Object.assign(r, state.payload)); return hit; }
            return rows();
          };
          const api = {
            select() { return api; },
            eq(k, v) { state.filters.push([k, v]); return api; },
            order() { return api; }, limit() { return api; },
            upsert(p) { state.op = "upsert"; state.payload = p; return api; },
            update(p) { state.op = "update"; state.payload = p; return api; },
            async maybeSingle() { return { data: run()[0] ?? null, error: null }; },
            async single() { const r = run()[0]; return r ? { data: r, error: null } : { data: null, error: { message: "no row" } }; },
            then(resolve, reject) { try { resolve({ data: run(), error: null }); } catch (e) { reject(e); } },
          };
          return api;
        }
        export function createAdminClient() { return {
          from: query,
          rpc: async (name, args) => { db().rpc.push(args.p_buckets.map((b) => b.key));
            return db().rpcDown ? { data: null, error: { message: "down" } } : { data: { allowed: db().allowed, retry_after_seconds: 30, remaining: 0 }, error: null }; },
        }; }`,
    };
    build.onResolve({ filter: /^@\/lib\/(r2\/client|analytics\/ai-observability|supabase\/admin)$/ }, (args) => ({ path: args.path, namespace: "mock" }));
    build.onLoad({ filter: /.*/, namespace: "mock" }, (args) => ({ contents: mocks[args.path], loader: "js" }));
  },
};
const flow = await loadScriptModule("lib/ugc-product/analyze-upload.ts", [flowMocks]);
const resetFlow = (patch = {}) => {
  Object.assign(globalThis.__db, { rows: [], rpc: [], allowed: true, rpcDown: false });
  Object.assign(globalThis.__ai, { calls: [], reply: analysis(), fail: false, ...patch });
};

test("flow: analyses a good photo once, saves it, and returns a ready view with the suggested pose", async () => {
  resetFlow();
  const result = await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: MAIN, name: "  Glow   Daily  " });
  assert.equal(result.ok, true, result.error);
  assert.equal(result.product.status, "ready");
  assert.equal(result.product.name, "Glow Daily");
  assert.equal(result.product.interaction, "hold");
  assert.equal(result.product.blocked, false);
  assert.equal(result.product.imageUrl, `https://cdn.creatvid.test/${MAIN}`);
  assert.deepEqual(globalThis.__db.rpc, [[`ugc-product:analyze:burst:${OWNER}`, `ugc-product:analyze:day:${OWNER}`]]);
  const call = globalThis.__ai.calls[0];
  assert.equal(call.response_format.json_schema.strict, true);
  assert.equal(call.messages[1].content.filter((p) => p.type === "image_url")[0].image_url.url, `https://cdn.creatvid.test/${MAIN}`, "server-built URL");
  assert.equal(globalThis.__db.rows.length, 1);
  assert.equal(globalThis.__db.rows[0].analysis_model.length > 0, true);
});

test("flow: the same photo + angles is served from cache (no paid call, no limit used)", async () => {
  resetFlow();
  await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: MAIN, angleKeys: [ANGLE] });
  const again = await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: MAIN, angleKeys: [ANGLE] });
  assert.equal(again.ok, true);
  assert.equal(globalThis.__ai.calls.length, 1);
  assert.equal(globalThis.__db.rpc.length, 1);
  // Different angles → re-analysed, same row updated.
  await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: MAIN });
  assert.equal(globalThis.__ai.calls.length, 2);
  assert.equal(globalThis.__db.rows.length, 1);
  assert.deepEqual(globalThis.__db.rows[0].angle_object_keys, []);
});

test("flow: blocked category is saved as blocked; a face in the photo is a blocking issue", async () => {
  resetFlow({ reply: analysis({ category: "other", policy: { level: "blocked", reason: "tobacco_vape" } }) });
  const vape = await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: MAIN });
  assert.equal(vape.product.status, "blocked");
  assert.equal(vape.product.blocked, true);
  assert.equal(vape.product.issues[0].code, "blocked_category");
  resetFlow({ reply: analysis({ faceInPhoto: true }) });
  const face = await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: MAIN });
  assert.equal(face.product.status, "ready");
  assert.equal(face.product.blocked, true);
  assert.deepEqual(face.product.issues.map((i) => i.code), ["face_in_photo"]);
});

test("flow: size is re-measured from storage: < 512 px refused, < 1024 px warned", async () => {
  resetFlow();
  const small = await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: SMALL });
  assert.equal(small.ok, false);
  assert.match(small.error, /512 px/);
  assert.equal(globalThis.__ai.calls.length, 0, "nothing paid for a refused photo");
  const angleSmall = await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: MAIN, angleKeys: [SMALL] });
  assert.match(angleSmall.error, /extra angle photo is too small/);
  const mid = await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: MID });
  assert.equal(mid.ok, true);
  assert.deepEqual(mid.product.issues.map((i) => i.code), ["low_resolution"]);
});

test("flow: someone else's key, a missing file, too many angles and empty input fail before any paid call", async () => {
  resetFlow();
  const foreign = `references/${OTHER}/1e2d3c4b-5a69-4788-9a0b-1c2d3e4f5a6b.png`;
  assert.equal((await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: foreign })).ok, false);
  assert.equal((await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: KEY("5e2d3c4b-5a69-4788-9a0b-1c2d3e4f5a6b") })).ok, false);
  assert.match((await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: MAIN, angleKeys: [ANGLE, MID, SMALL] })).error, /at most 2/);
  assert.equal((await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: "" })).ok, false);
  assert.equal(globalThis.__ai.calls.length, 0);
  assert.equal(globalThis.__db.rpc.length, 0);
});

test("flow: limiter full or down refuses; OpenAI down saves a pending row with a not_checked warning", async () => {
  resetFlow();
  globalThis.__db.allowed = false;
  assert.match((await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: MAIN })).error, /a lot of product photos/);
  resetFlow();
  globalThis.__db.rpcDown = true;
  assert.match((await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: MAIN })).error, /busy/);
  assert.equal(globalThis.__ai.calls.length, 0);
  resetFlow({ fail: true });
  const pending = await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: MAIN });
  assert.equal(pending.ok, true);
  assert.equal(pending.product.status, "pending");
  assert.equal(pending.product.blocked, false);
  assert.deepEqual(pending.product.issues.map((i) => i.code), ["not_checked"]);
  // Pending rows are re-analysed next time (not served from cache).
  globalThis.__ai.fail = false;
  const retried = await flow.analyzeUploadedProduct({ userId: OWNER, objectKey: MAIN });
  assert.equal(retried.product.status, "ready");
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
console.log(`\n${cases.length - failed}/${cases.length} UGC product analysis tests passed.`);
if (failed) process.exit(1);
