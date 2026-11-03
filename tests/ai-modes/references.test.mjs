import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// Phase 3: image upload checks for AI Film / AI Clip. Pure byte checks, key
// ownership, the R2 HEAD gate and the upload route, with Supabase and R2
// mocked. No network.
const cases = [];
const test = (name, run) => cases.push({ name, run });

const OWNER = "6f9619ff-8b86-4d11-b42d-00c04fc964ff";
const OTHER = "0b8a1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d";
const KEY_ID = "1e2d3c4b-5a69-4788-9a0b-1c2d3e4f5a6b";

// ---------- synthetic image headers ----------
const be32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const le16 = (n) => [n & 255, (n >>> 8) & 255];
const le24 = (n) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255];
const ascii = (s) => [...s].map((c) => c.charCodeAt(0));
const pad = (bytes, length = 64) => new Uint8Array([...bytes, ...new Array(Math.max(0, length - bytes.length)).fill(0)]);

const png = (w, h, { animated = false } = {}) => pad([
  0x89, ...ascii("PNG"), 0x0d, 0x0a, 0x1a, 0x0a,
  ...be32(13), ...ascii("IHDR"), ...be32(w), ...be32(h), 8, 6, 0, 0, 0, 0, 0, 0, 0,
  ...(animated ? [...be32(8), ...ascii("acTL"), 0, 0, 0, 1, 0, 0, 0, 0] : []),
  ...be32(0), ...ascii("IDAT"),
], 96);
const jpeg = (w, h) => pad([
  0xff, 0xd8,
  0xff, 0xe0, 0x00, 0x10, ...ascii("JFIF"), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, // APP0 (16 bytes)
  0xff, 0xdb, 0x00, 0x04, 0x00, 0x00, // DQT stub
  0xff, 0xc0, 0x00, 0x11, 0x08, (h >> 8) & 255, h & 255, (w >> 8) & 255, w & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1,
], 96);
const riff = (chunk, body) => pad([...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WEBP"), ...ascii(chunk), 0, 0, 0, 0, ...body], 64);
const webpLossy = (w, h) => riff("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, ...le16(w), ...le16(h)]);
const webpLossless = (w, h) => {
  const bits = (w - 1) | ((h - 1) << 14);
  return riff("VP8L", [0x2f, bits & 255, (bits >>> 8) & 255, (bits >>> 16) & 255, (bits >>> 24) & 255]);
};
const webpExtended = (w, h, { animated = false } = {}) => riff("VP8X", [animated ? 0x02 : 0x00, 0, 0, 0, ...le24(w - 1), ...le24(h - 1)]);

const check = await loadScriptModule("lib/references/image-check.ts");
const keys = await loadScriptModule("lib/references/keys.ts");

test("detects PNG, JPEG and all three WebP forms with their real size", () => {
  for (const [bytes, type, ext] of [
    [png(1024, 1536), "image/png", "png"],
    [jpeg(1080, 1920), "image/jpeg", "jpg"],
    [webpLossy(800, 600), "image/webp", "webp"],
    [webpLossless(1000, 1000), "image/webp", "webp"],
    [webpExtended(2048, 1152), "image/webp", "webp"],
  ]) {
    const result = check.checkReferenceImage(bytes);
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.info.contentType, type);
    assert.equal(result.info.extension, ext);
  }
  assert.deepEqual(
    [png(1024, 1536), jpeg(1080, 1920), webpLossy(800, 600), webpLossless(1000, 1000), webpExtended(2048, 1152)]
      .map((b) => { const r = check.checkReferenceImage(b); return [r.info.width, r.info.height]; }),
    [[1024, 1536], [1080, 1920], [800, 600], [1000, 1000], [2048, 1152]],
  );
});

test("rejects other formats, damaged headers, animation, and out-of-range sizes or shapes", () => {
  const cases = [
    [new Uint8Array(0), /empty/],
    [pad(ascii("GIF89a")), /JPG, PNG or WebP/],
    [pad([0xff, 0xd8, 0xff, 0xd9]), /damaged/],
    [png(1000, 1000, { animated: true }), /Animated/],
    [webpExtended(1000, 1000, { animated: true }), /Animated/],
    [png(200, 1000), /at least 300/],
    [jpeg(5000, 3000), /at most 4096/],
    [webpLossy(3000, 1000), /too wide or too tall/],
    [png(1000, 2600), /too wide or too tall/],
  ];
  for (const [bytes, message] of cases) {
    const result = check.checkReferenceImage(bytes);
    assert.equal(result.ok, false, String(message));
    assert.match(result.error, message);
  }
  const big = new Uint8Array(check.REFERENCE_MAX_BYTES + 1);
  big.set(png(1000, 1000));
  assert.match(check.checkReferenceImage(big).error, /10 MB/);
  // 5:2 and 2:5 exactly are allowed.
  assert.equal(check.checkReferenceImage(png(2500, 1000)).ok, true);
  assert.equal(check.checkReferenceImage(png(400, 1000)).ok, true);
});

test("keys: built under the owner's prefix and only accepted back from the owner", () => {
  const key = keys.buildReferenceKey(OWNER, KEY_ID, "png");
  assert.equal(key, `references/${OWNER}/${KEY_ID}.png`);
  assert.equal(keys.isOwnReferenceKey(OWNER, key), true);
  assert.equal(keys.isOwnReferenceKey(OTHER, key), false);
  for (const bad of [
    `references/${OWNER}/../${OTHER}/${KEY_ID}.png`,
    `references/${OWNER}/${KEY_ID}.gif`,
    `references/${OWNER}/${KEY_ID}.png.exe`,
    `generations/${OWNER}/${KEY_ID}.png`,
    `references/${OWNER}/not-a-uuid.png`,
    `references/${OWNER}/${KEY_ID}/x.png`,
  ]) assert.equal(keys.isOwnReferenceKey(OWNER, bad), false, bad);
  assert.equal(keys.isOwnReferenceKey("not-a-uuid", `references/not-a-uuid/${KEY_ID}.png`), false);
});

// ---------- R2 HEAD gate ----------
globalThis.__heads = new Map();
const r2Mock = {
  name: "r2-mock",
  setup(build) {
    build.onResolve({ filter: /^@\/lib\/r2\/client$/ }, () => ({ path: "r2-client", namespace: "mock" }));
    build.onLoad({ filter: /^r2-client$/, namespace: "mock" }, () => ({
      contents: `export function getR2S3Client() { return { send: async (command) => {
        const head = globalThis.__heads.get(command.input.Key);
        if (!head) { const e = new Error("NotFound"); e.name = "NotFound"; throw e; }
        return head;
      } }; }`,
      loader: "js",
    }));
  },
};
const validate = await loadScriptModule("lib/references/validate.ts", [r2Mock]);
process.env.R2_BUCKET_NAME = "bucket";
process.env.R2_PUBLIC_BASE_URL = "https://cdn.creatvid.test/";

test("validator: own, stored images pass and get server-built URLs", async () => {
  const key = keys.buildReferenceKey(OWNER, KEY_ID, "webp");
  globalThis.__heads.set(key, { ContentType: "image/webp", ContentLength: 1234 });
  const result = await validate.resolveUserImages(OWNER, [{ objectKey: key, url: "https://evil.example/x.webp", role: "place", name: "Library" }]);
  assert.equal(result.ok, true);
  assert.deepEqual(result.images, [{ objectKey: key, url: `https://cdn.creatvid.test/${key}`, role: "place", name: "Library" }]);
  assert.deepEqual(await validate.resolveUserImages(OWNER, []), { ok: true, images: [] });
});

test("validator: someone else's key, a missing object or a non-image object fail before charging", async () => {
  const foreign = keys.buildReferenceKey(OTHER, KEY_ID, "png");
  globalThis.__heads.set(foreign, { ContentType: "image/png", ContentLength: 10 });
  assert.equal((await validate.resolveUserImages(OWNER, [{ objectKey: foreign, url: "https://x" }])).ok, false);
  const missing = keys.buildReferenceKey(OWNER, "2e2d3c4b-5a69-4788-9a0b-1c2d3e4f5a6b", "png");
  assert.match((await validate.resolveUserImages(OWNER, [{ objectKey: missing, url: "https://x" }])).error, /missing or expired/);
  const html = keys.buildReferenceKey(OWNER, "3e2d3c4b-5a69-4788-9a0b-1c2d3e4f5a6b", "png");
  globalThis.__heads.set(html, { ContentType: "text/html", ContentLength: 10 });
  assert.equal((await validate.resolveUserImages(OWNER, [{ objectKey: html, url: "https://x" }])).ok, false);
});

// ---------- upload route ----------
globalThis.__route = { user: { id: OWNER }, allowed: true, rpcCalls: 0, uploads: [] };
const routeMocks = {
  name: "route-mocks",
  setup(build) {
    const mocks = {
      "@/lib/supabase/server": `export async function createClient() { return { auth: { getUser: async () => ({ data: { user: globalThis.__route.user } }) } }; }`,
      "@/lib/supabase/admin": `export function createAdminClient() { return { rpc: async (name, args) => {
        globalThis.__route.rpcCalls += 1; globalThis.__route.lastBuckets = args.p_buckets;
        return { data: { allowed: globalThis.__route.allowed, retry_after_seconds: 42, remaining: 0 }, error: null };
      } }; }`,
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
const post = (bytes, { origin = "https://creatvid.test", name = "x.png", type = "image/png" } = {}) => {
  const form = new FormData();
  if (bytes) form.append("file", new File([bytes], name, { type }));
  return route.POST(new NextRequest("https://creatvid.test/api/references", {
    method: "POST", body: form, headers: origin ? { origin } : {},
  }));
};
const reset = (patch = {}) => Object.assign(globalThis.__route, { user: { id: OWNER }, allowed: true, rpcCalls: 0, uploads: [], flag: true, ...patch });

test("route: stores a valid image under the user's prefix and returns its size", async () => {
  reset();
  const response = await post(jpeg(1080, 1920), { name: "photo.png", type: "image/png" });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.match(body.objectKey, new RegExp(`^references/${OWNER}/[0-9a-f-]{36}\\.jpg$`));
  assert.equal(keys.isOwnReferenceKey(OWNER, body.objectKey), true);
  assert.deepEqual([body.width, body.height, body.contentType], [1080, 1920, "image/jpeg"]);
  assert.equal(globalThis.__route.uploads[0].contentType, "image/jpeg", "type comes from bytes, not the file name");
  assert.deepEqual(globalThis.__route.lastBuckets.map((b) => b.key), [`references:burst:${OWNER}`, `references:day:${OWNER}`]);
});

test("route: signed-out, flag off, cross-site and missing file are refused without counting", async () => {
  reset({ user: null });
  assert.equal((await post(png(1000, 1000))).status, 401);
  reset({ flag: false });
  assert.equal((await post(png(1000, 1000))).status, 403);
  reset();
  assert.equal((await post(png(1000, 1000), { origin: "https://evil.example" })).status, 403);
  assert.equal((await post(null)).status, 400);
  assert.equal(globalThis.__route.rpcCalls, 0);
  assert.equal(globalThis.__route.uploads.length, 0);
});

test("route: a bad file is rejected before the rate limit; a full limit returns 429 with Retry-After", async () => {
  reset();
  const bad = await post(pad(ascii("GIF89a")), { name: "a.gif", type: "image/gif" });
  assert.equal(bad.status, 415);
  assert.match((await bad.json()).error, /JPG, PNG or WebP/);
  assert.equal(globalThis.__route.rpcCalls, 0, "bad files don't use up uploads");
  reset({ allowed: false });
  const limited = await post(png(1000, 1000));
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("retry-after"), "42");
  assert.equal(globalThis.__route.uploads.length, 0);
});

// ---------- ReferenceSlots server markup ----------
const { build } = await import("esbuild");
const { createRequire } = await import("node:module");
const React = (await import("react")).default;
const { renderToStaticMarkup } = await import("react-dom/server");
const bundled = await build({ stdin: { contents: "export * from './app/dashboard/components/create/ReferenceSlots';", resolveDir: process.cwd(), loader: "ts" },
  bundle: true, write: false, platform: "node", format: "cjs", jsx: "automatic",
  external: ["react", "react-dom", "react/jsx-runtime", "lucide-react", "clsx", "tailwind-merge"] });
const slotsModule = { exports: {} };
new Function("module", "exports", "require", bundled.outputFiles[0].text)(slotsModule, slotsModule.exports, createRequire(import.meta.url));
const { ReferenceSlots, FrameSlot, RIGHTS_NOTE } = slotsModule.exports;
const image = (n, extra = {}) => ({ objectKey: `references/${OWNER}/${n}.png`, url: `https://cdn.creatvid.test/${n}.png`, width: 1000, height: 1000, ...extra });
const render = (el, props) => renderToStaticMarkup(React.createElement(el, props));

test("slots markup: empty, partly filled and full states, roles, names and the rights note", () => {
  const empty = render(ReferenceSlots, { value: [], onChange() {} });
  assert.match(empty, /Add up to 3 images/);
  assert.match(empty, /Drop, paste or browse/);
  assert.match(empty, /accept="image\/png,image\/jpeg,image\/webp"/);
  assert.ok(empty.includes(RIGHTS_NOTE.replace(/'/g, "&#x27;")));
  const two = render(ReferenceSlots, { value: [image(1, { role: "place", name: "Old library" }), image(2, { role: "character", name: "" })], onChange() {} });
  assert.match(two, /Add another \(2\/3\)/);
  assert.match(two, /aria-label="Remove reference 1"/);
  assert.match(two, /value="Old library"/);
  assert.match(two, /aria-pressed="true"[^>]*>Place</);
  assert.match(two, /placeholder="Name, e.g. Bones the skeleton"/);
  const full = render(ReferenceSlots, { value: [image(1, { role: "character", name: "" }), image(2, { role: "object", name: "" }), image(3, { role: "place", name: "" })], onChange() {} });
  assert.doesNotMatch(full, /Add another|Add up to/);
  const plain = render(ReferenceSlots, { value: [image(1, { role: "character", name: "" })], onChange() {}, withDetails: false, max: 2 });
  assert.doesNotMatch(plain, /aria-pressed/);
  assert.match(plain, /Add another \(1\/2\)/);
});

test("frame slot markup: empty with hint, disabled with reason, filled with remove", () => {
  assert.match(render(FrameSlot, { label: "Start frame", hint: "The clip opens on this image", value: null, onChange() {} }), /Add start frame[\s\S]*The clip opens on this image/);
  const disabled = render(FrameSlot, { label: "End frame", hint: "x", value: null, onChange() {}, disabled: true, disabledReason: "Remove references to use frames" });
  assert.match(disabled, /disabled=""/);
  assert.match(disabled, /Remove references to use frames/);
  assert.match(render(FrameSlot, { label: "Start frame", hint: "x", value: image(9), onChange() {} }), /aria-label="Remove start frame"/);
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
  console.error(`${failed} reference upload test(s) failed.`);
  process.exit(1);
}
console.log(`${cases.length} reference upload tests passed.`);
