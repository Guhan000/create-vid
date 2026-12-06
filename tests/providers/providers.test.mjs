// Studio provider layer (R1a · A1): catalog, request bodies, status parsing,
// and the runner's "never pay twice" rules, against fake provider APIs.
// No network, no keys, $0.
import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const P = await loadScriptModule("lib/providers/index.ts");
const A = await loadScriptModule("lib/providers/adapters/atlas.ts");
const L = await loadScriptModule("lib/providers/adapters/loopling.ts");
const R = await loadScriptModule("lib/providers/adapters/replicate.ts");

let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (err) { failed++; console.error(`FAIL ${name}\n     ${err?.stack ?? err}`); }
}

const IMG = "https://media.example.test/cast/a.png";
const flash = (over = {}) => ({ kind: "video", model: "seedance-2.5-flash", mode: "text", prompt: "A cat detective in neon rain", seconds: 10, resolution: "720p", aspect: "9:16", ...over });
const route = (model, provider) => P.VIDEO_MODELS[model].routes.find((r) => r.provider === provider);

// ------------------------------------------------------------------ catalog
await test("validateRequest refuses what no provider can run", () => {
  assert.throws(() => P.validateRequest(flash({ seconds: 3 })), /4–30 whole seconds/);
  assert.throws(() => P.validateRequest(flash({ seconds: 7.5 })), /whole seconds/);
  assert.throws(() => P.validateRequest(flash({ resolution: "1080p" })), /no 1080p/);
  assert.throws(() => P.validateRequest(flash({ mode: "frame" })), /first frame/);
  assert.throws(() => P.validateRequest(flash({ mode: "refs", refImages: ["http://x.test/a.png"] })), /HTTPS/);
  assert.throws(() => P.validateRequest(flash({ mode: "refs", refImages: Array(11).fill(IMG) })), /at most 10 images/);
  assert.throws(() => P.validateRequest({ ...flash(), model: "pruna-p-video-2-pro", resolution: "768p" }), /no text mode/);
  assert.throws(() => P.validateRequest({ kind: "image", model: "flux-2-pro-edit", prompt: "x", aspect: "9:16" }), /input image/);
  P.validateRequest(flash());
});

await test("4:5 is generated as 3:4 on Seedance; native shapes stay", () => {
  const seedance = P.VIDEO_MODELS["seedance-2.5-flash"].aspects;
  assert.equal(P.generationAspect(seedance, "4:5"), "3:4");
  assert.equal(P.generationAspect(seedance, "9:16"), "9:16");
  assert.equal(P.generationAspect(P.VIDEO_MODELS["pruna-p-video-2-pro"].aspects, "4:5"), "1:1");
});

await test("routes: Loopling first; MAGI-2 with reference clips skips Loopling", () => {
  assert.deepEqual(P.routesFor(flash()).map((r) => r.provider), ["loopling", "atlas"]);
  const magi = { kind: "video", model: "magi-2", mode: "refs", prompt: "x", seconds: 10, resolution: "1080p", aspect: "16:9", refImages: [IMG], refVideos: ["https://media.example.test/a.mp4"] };
  assert.deepEqual(P.routesFor(magi).map((r) => r.provider), ["atlas"]);
});

await test("cost: actual route price; estimate from the Atlas price", () => {
  assert.equal(P.jobCostUsd(route("seedance-2.5-flash", "loopling"), flash()), 1.3);
  assert.equal(P.estimateUsd(flash()), 1.693);
  assert.equal(P.estimateUsd({ ...flash(), model: "seedance-2.0-fast" }), 1.548);
  // Pruna reference: per-second plus $0.005 per image (first frame counts).
  const pruna = { kind: "video", model: "pruna-p-video-2-pro", mode: "refs", prompt: "x", seconds: 10, resolution: "768p", aspect: "9:16", firstFrameUrl: IMG, refImages: [IMG, IMG] };
  assert.equal(P.jobCostUsd(P.VIDEO_MODELS["pruna-p-video-2-pro"].routes[0], pruna), 0.265);
  assert.equal(P.estimateUsd({ kind: "image", model: "nano-banana-2-edit", prompt: "x", aspect: "9:16", images: [IMG] }), 0.08);
});

// ------------------------------------------------------------------- bodies
await test("Atlas bodies: model ids, @Image1 vs 'image 1', adaptive frames, MAGI aspect", () => {
  const refs = A.atlasVideoBody(route("seedance-2.5-flash", "atlas"), flash({ mode: "refs", prompt: "{{image:1}} walks; voice {{audio:1}}", refImages: [IMG], refAudios: ["https://media.example.test/v.mp3"] }));
  assert.equal(refs.model, "bytedance/seedance-2.5-flash/reference-to-video");
  assert.equal(refs.prompt, "@Image1 walks; voice @Audio1");
  assert.deepEqual(refs.reference_images, [IMG]);
  assert.equal(refs.ratio, "9:16");
  assert.equal(refs.generate_audio, true);
  const frame = A.atlasVideoBody(route("seedance-2.0-fast", "atlas"), { ...flash({ mode: "frame", firstFrameUrl: IMG, prompt: "{{image:1}} smiles" }), model: "seedance-2.0-fast", aspect: "4:5" });
  assert.equal(frame.model, "bytedance/seedance-2.0-fast/image-to-video");
  assert.equal(frame.ratio, "adaptive");
  assert.equal(frame.image, IMG);
  assert.equal(frame.prompt, "image 1 smiles");
  const magi = A.atlasVideoBody(route("magi-2", "atlas"), { kind: "video", model: "magi-2", mode: "text", prompt: "x", seconds: 10, resolution: "1080p", aspect: "4:5" });
  assert.deepEqual(magi, { model: "sand-ai/magi-2/text-to-video", prompt: "x", duration: 10, aspect_ratio: "3:4" });
});

await test("Atlas image bodies follow each model's fields", () => {
  const r = (m) => P.IMAGE_MODELS[m].routes[0];
  const nano = A.atlasImageBody(r("nano-banana-2-edit"), { kind: "image", model: "nano-banana-2-edit", prompt: "sheet", aspect: "4:5", images: [IMG] });
  assert.deepEqual([nano.model, nano.aspect_ratio, nano.images.length], ["google/nano-banana-2/edit", "4:5", 1]);
  const flux = A.atlasImageBody(r("flux-2-pro-edit"), { kind: "image", model: "flux-2-pro-edit", prompt: "frame", aspect: "9:16", images: [IMG], seedKey: "beat-1" });
  assert.equal(flux.size, "1088*1920");
  assert.equal(typeof flux.seed, "number");
  const thumb = A.atlasImageBody(r("flux-schnell"), { kind: "image", model: "flux-schnell", prompt: "thumb", aspect: "16:9", thumbnail: true });
  assert.equal(thumb.size, "960*544");
});

await test("Loopling bodies: MAGI frame goes in as a reference, seed only where allowed", () => {
  const magi = L.looplingBody(route("magi-2", "loopling"), { kind: "video", model: "magi-2", mode: "frame", prompt: "x", seconds: 10, resolution: "1080p", aspect: "9:16", firstFrameUrl: IMG, audio: false, seedKey: "k" });
  assert.deepEqual(magi.reference_image_urls, [IMG]);
  assert.equal("first_frame_url" in magi, false);
  assert.equal("generate_audio" in magi, false);
  assert.equal("seed" in magi, false);
  const fast = L.looplingBody(route("seedance-2.0-fast", "loopling"), { ...flash({ mode: "frame", firstFrameUrl: IMG, seedKey: "k" }), model: "seedance-2.0-fast" });
  assert.deepEqual([fast.model, fast.aspect_ratio, fast.first_frame_url, typeof fast.seed], ["seedance-2.0-fast", "adaptive", IMG, "number"]);
  const fl = L.looplingBody(route("seedance-2.5-flash", "loopling"), flash({ seedKey: "k" }));
  assert.equal("seed" in fl, false);
});

await test("Replicate input reuses the Classic Pruna builders", () => {
  const input = R.replicateInput(P.VIDEO_MODELS["pruna-p-video-2-pro"].routes[0], { kind: "video", model: "pruna-p-video-2-pro", mode: "frame", prompt: "x", seconds: 8, resolution: "768p", aspect: "9:16", firstFrameUrl: IMG });
  assert.deepEqual([input.image, input.duration, input.resolution, input.mode, input.aspect_ratio], [IMG, 8, "768p", "cost", "9:16"]);
});

// ------------------------------------------------------------------- status
await test("status parsing: Atlas 1039 and wrapper shapes, Loopling and Replicate refusals", () => {
  assert.deepEqual(A.atlasStatus({ code: 200, data: { status: "processing" } }, "video"), { kind: "running" });
  assert.equal(A.atlasStatus({ status: "completed", outputs: ["https://a.test/last.png", "https://a.test/v.mp4"] }, "video").url, "https://a.test/v.mp4");
  assert.equal(A.atlasStatus({ data: { status: "failed", error_code: 1039, error: "rejected" } }, "video").reason, "refused");
  assert.equal(A.atlasStatus({ data: { status: "timeout", error: "slow" } }, "video").reason, "transient");
  assert.equal(L.looplingStatus({ status: "failed", error: { code: "provider_rejected", message: "no" } }).reason, "refused");
  assert.equal(L.looplingStatus({ status: "failed", error: { code: "timeout" } }).reason, "transient");
  assert.equal(L.looplingStatus({ status: "succeeded", video: { url: "https://l.test/v.mp4", duration_seconds: 10 } }).billedSeconds, 10);
  assert.equal(R.replicateStatus({ status: "failed", error: "NSFW content detected" }).reason, "refused");
});

// ------------------------------------------------------------------- runner
/** Fake Loopling + Atlas + output host. `script` decides each reply. */
function world(script = {}) {
  const calls = [];
  const jobs = new Map();
  let n = 0;
  const json = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
  const fetchImpl = async (url, init = {}) => {
    const method = init.method ?? "GET";
    calls.push({ url, method, headers: init.headers ?? {}, body: init.body ? JSON.parse(init.body) : null });
    if (url.startsWith("https://out.test/")) {
      if (url.includes("expired")) return new Response("gone", { status: 403 });
      return new Response("video-bytes", { status: 200, headers: { "content-length": "11" } });
    }
    if (url === "https://loopling.ai/v1/video/generations" && method === "POST") {
      const reply = script.looplingSubmit?.(calls.filter((c) => c.url === url).length);
      if (reply) return reply;
      const id = `vgen_${++n}`;
      jobs.set(id, { provider: "loopling", polls: 0 });
      return json(202, { id, status: "queued" });
    }
    const lgen = url.match(/^https:\/\/loopling\.ai\/v1\/video\/generations\/([^/]+)(\/cancel|\/content)?$/);
    if (lgen) {
      if (lgen[2] === "/cancel") return json(200, { status: "cancelled" });
      if (lgen[2] === "/content") return new Response(null, { status: 302, headers: { location: "https://out.test/fresh.mp4" } });
      const job = jobs.get(lgen[1]);
      job.polls++;
      return json(200, script.looplingStatus?.(job) ?? (job.polls < 2 ? { status: "running" } : { status: "succeeded", video: { url: "https://out.test/l.mp4", duration_seconds: 10 } }));
    }
    if (url === "https://api.atlascloud.ai/api/v1/model/generateVideo" || url === "https://api.atlascloud.ai/api/v1/model/generateImage") {
      const reply = script.atlasSubmit?.();
      if (reply) return reply;
      const id = `pred_${++n}`;
      jobs.set(id, { provider: "atlas", polls: 0 });
      return json(200, { code: 200, data: { id, status: "processing" } });
    }
    const apred = url.match(/prediction\/([^/]+)$/);
    if (apred) {
      const job = jobs.get(apred[1]);
      job.polls++;
      return json(200, { code: 200, data: script.atlasStatus?.(job) ?? (job.polls < 2 ? { status: "processing" } : { status: "completed", outputs: ["https://out.test/a.mp4"] }) });
    }
    throw new Error(`unexpected fetch ${method} ${url}`);
  };
  const setup = P.providerSetup({ PROVIDER_MODE: "live", ATLAS_API_KEY: "apikey-test", LOOPLING_API_KEY: "lpl_test" }, fetchImpl);
  const store = P.memoryJobStore();
  const gate = P.memoryGate(script.limits ?? setup.limits);
  const copied = [];
  const copy = P.r2Copier({
    async put(key, body) { copied.push(key); await new Response(body).arrayBuffer(); },
    async createMultipartUpload() { throw new Error("no multipart here"); },
  }, fetchImpl);
  const deps = { adapters: setup.adapters, store, gate, copy };
  const submits = (host) => calls.filter((c) => c.method === "POST" && c.url.includes(host) && !/cancel/.test(c.url)).length;
  return { deps, calls, store, gate, copied, submits };
}

const spec = (over = {}) => ({ key: "beat-1", outputKey: "studio/u/beat-1.mp4", request: flash(), ...over });
async function runToEnd(deps, s, max = 10) {
  let p;
  for (let i = 0; i < max; i++) {
    p = await P.advanceJob(deps, s);
    if (p.state !== "running" && p.state !== "waiting") return p;
  }
  return p;
}

await test("happy path: Loopling runs it, output copied to R2, Loopling price, gate released", async () => {
  const w = world();
  const p = await runToEnd(w.deps, spec());
  assert.equal(p.state, "succeeded");
  assert.equal(p.provider, "loopling");
  assert.equal(p.costUsd, 1.3);
  assert.equal(p.generatedAspect, "9:16");
  assert.deepEqual(w.copied, ["studio/u/beat-1.mp4"]);
  assert.equal(w.gate.inFlight("loopling"), 0);
  const sent = w.calls.find((c) => c.url.endsWith("/video/generations"));
  assert.equal(sent.headers["Idempotency-Key"], "beat-1-1");
  // A replayed step after success does nothing new.
  const again = await P.advanceJob(w.deps, spec());
  assert.equal(again.state, "succeeded");
  assert.equal(w.submits("loopling"), 1);
});

await test("resume: a fresh runner on the same store polls, never resubmits", async () => {
  const w = world();
  assert.equal((await P.advanceJob(w.deps, spec())).state, "running");
  const fresh = { ...w.deps, gate: w.gate };
  const p = await runToEnd(fresh, spec());
  assert.equal(p.state, "succeeded");
  assert.equal(w.submits("loopling") + w.submits("atlascloud"), 1);
});

await test("Loopling at its 10-job limit (429) → same model on Atlas", async () => {
  const w = world({ looplingSubmit: () => new Response(JSON.stringify({ error: { code: "concurrency_limit", message: "busy" } }), { status: 429, headers: { "retry-after": "15" } }) });
  const p = await runToEnd(w.deps, spec());
  assert.equal(p.provider, "atlas");
  assert.equal(p.costUsd, 1.693);
  const statuses = w.store.all().map((a) => `${a.provider}:${a.status}`);
  assert.deepEqual(statuses, ["loopling:skipped", "atlas:succeeded"]);
});

await test("our own gate full for Loopling → Atlas; every gate full → waiting", async () => {
  const w = world({ limits: { loopling: 0, atlas: 5 } });
  assert.equal((await runToEnd(w.deps, spec())).provider, "atlas");
  const z = world({ limits: { loopling: 0, atlas: 0 } });
  assert.deepEqual(await P.advanceJob(z.deps, spec()), { state: "waiting", retryAfterS: 15 });
  assert.equal(z.store.all().length, 0);
});

await test("Loopling refusal falls back to Atlas; an Atlas 1039 refusal is final", async () => {
  const w = world({
    looplingStatus: () => ({ status: "failed", error: { code: "provider_rejected", message: "refused" } }),
    atlasStatus: () => ({ status: "failed", error_code: 1039, error: "input was rejected by content moderation" }),
  });
  const p = await runToEnd(w.deps, spec());
  assert.equal(p.state, "refused");
  assert.equal(p.provider, "atlas");
  assert.equal(w.submits("loopling"), 1);
  assert.equal(w.submits("atlascloud"), 1);
  assert.equal(w.copied.length, 0);
  assert.equal((await P.advanceJob(w.deps, spec())).state, "refused");
});

await test("transient failure: one fallback, then failed (each provider once)", async () => {
  const w = world({
    looplingStatus: () => ({ status: "failed", error: { code: "provider_failed", message: "boom" } }),
    atlasStatus: () => ({ status: "failed", error: "gpu lost" }),
  });
  const p = await runToEnd(w.deps, spec());
  assert.equal(p.state, "failed");
  assert.match(p.message, /gpu lost/);
  assert.equal(w.submits("loopling") + w.submits("atlascloud"), 2);
});

await test("Atlas 500 on submit is ambiguous: never re-sent, no fallback", async () => {
  const w = world({ limits: { loopling: 0, atlas: 5 }, atlasSubmit: () => new Response("{}", { status: 500 }) });
  const p = await runToEnd(w.deps, spec());
  assert.equal(p.state, "failed");
  assert.equal(p.ambiguous, true);
  assert.equal((await P.advanceJob(w.deps, spec())).state, "failed");
  assert.equal(w.submits("atlascloud"), 1);
  assert.equal(w.gate.inFlight("atlas"), 0);
});

await test("interrupted submit: Atlas is marked ambiguous, Loopling re-sends the same key", async () => {
  const w = world();
  const base = { routeModelId: "x", externalId: null, gateHeld: true, costUsd: 0, error: null, startedAt: "t", updatedAt: "t", finishedAt: null };
  await w.store.save({ ...base, jobKey: "a", attempt: 1, provider: "atlas", status: "submitting", idempotencyKey: "a-1" });
  const a = await P.advanceJob(w.deps, spec({ key: "a" }));
  assert.equal(a.ambiguous, true);
  assert.equal(w.submits("atlascloud"), 0);
  await w.store.save({ ...base, jobKey: "l", attempt: 1, provider: "loopling", status: "submitting", idempotencyKey: "l-1" });
  assert.equal((await P.advanceJob(w.deps, spec({ key: "l" }))).state, "running");
  const resent = w.calls.filter((c) => c.url.endsWith("/video/generations"));
  assert.equal(resent.length, 1);
  assert.equal(resent[0].headers["Idempotency-Key"], "l-1");
});

await test("sensitive beats never go to Loopling", async () => {
  const w = world();
  const p = await runToEnd(w.deps, spec({ request: flash({ sensitive: true }) }));
  assert.equal(p.provider, "atlas");
  assert.equal(w.submits("loopling"), 0);
});

await test("overdue: Atlas can't cancel so it keeps waiting; Loopling cancels then falls back", async () => {
  const w = world({ limits: { loopling: 0, atlas: 5 }, atlasStatus: () => ({ status: "processing" }) });
  await P.advanceJob(w.deps, spec());
  assert.deepEqual(await P.overdueJob(w.deps, spec()), { state: "running", provider: "atlas", cannotCancel: true });
  const v = world({ looplingStatus: () => ({ status: "running" }) });
  await P.advanceJob(v.deps, spec());
  const p = await P.overdueJob(v.deps, spec());
  assert.deepEqual([p.state, p.provider], ["running", "atlas"]);
  assert.deepEqual(v.store.all().map((a) => a.status), ["cancelled", "running"]);
});

await test("an expired Loopling link is fetched again through /content", async () => {
  const w = world({ looplingStatus: () => ({ status: "succeeded", video: { url: "https://out.test/expired.mp4" } }) });
  await P.advanceJob(w.deps, spec());
  const p = await P.advanceJob(w.deps, spec());
  assert.equal(p.state, "succeeded");
  assert.ok(w.calls.some((c) => c.url.endsWith("/content")));
  assert.ok(w.calls.some((c) => c.url === "https://out.test/fresh.mp4"));
});

await test("mock mode is the default and costs nothing to run", async () => {
  const setup = P.providerSetup({});
  assert.equal(setup.mock, true);
  const copied = [];
  const deps = { adapters: setup.adapters, store: P.memoryJobStore(), gate: P.memoryGate(), mock: true, copy: async ({ key }) => { copied.push(key); return { bytes: 1 }; } };
  const ok = await runToEnd(deps, spec());
  assert.deepEqual([ok.state, ok.provider, ok.costUsd], ["succeeded", "mock", 0]);
  const refused = await runToEnd(deps, spec({ key: "b2", request: flash({ prompt: "x [mock:refuse]" }) }));
  assert.equal(refused.state, "refused");
  const img = await runToEnd(deps, { key: "i1", outputKey: "studio/u/i1.png", request: { kind: "image", model: "nano-banana-2-edit", prompt: "sheet", aspect: "9:16", images: [IMG] } });
  assert.equal(img.costUsd, 0, "mock images cost nothing too");
  assert.equal(P.providerSetup({ PROVIDER_MODE: "live" }).mock, false);
});

// --------------------------------------------------------------------- copy
await test("R2 copy: streams with a length, else multipart in equal 10 MiB parts", async () => {
  const MiB = 1024 * 1024;
  const put = [];
  const parts = [];
  let completed = null;
  const bucket = {
    async put(key, body, opts) { put.push({ key, size: (await new Response(body).arrayBuffer()).byteLength, type: opts.httpMetadata.contentType }); },
    async createMultipartUpload() {
      return {
        async uploadPart(n, bytes) { parts.push(bytes.byteLength); return { partNumber: n, etag: `e${n}` }; },
        async complete(list) { completed = list.length; },
        async abort() {},
      };
    },
  };
  const sized = P.r2Copier(bucket, async () => new Response("abc", { headers: { "content-length": "3" } }));
  assert.deepEqual(await sized({ url: "https://x.test/a", key: "k1", contentType: "video/mp4" }), { bytes: 3 });
  assert.deepEqual(put, [{ key: "k1", size: 3, type: "video/mp4" }]);
  const stream = () => new ReadableStream({
    pull(c) { if (this.sent >= 25 * MiB) return c.close(); const n = 3 * MiB; this.sent = (this.sent ?? 0) + n; c.enqueue(new Uint8Array(Math.min(n, 25 * MiB - (this.sent - n)))); },
  });
  const chunked = P.r2Copier(bucket, async () => new Response(stream()));
  const out = await chunked({ url: "https://x.test/b", key: "k2", contentType: "video/mp4" });
  assert.equal(out.bytes, 25 * MiB);
  assert.deepEqual(parts, [10 * MiB, 10 * MiB, 5 * MiB]);
  assert.equal(completed, 3);
  await assert.rejects(P.r2Copier(bucket, async () => new Response("no", { status: 404 }))({ url: "https://x.test/c", key: "k3", contentType: "video/mp4" }), /HTTP 404/);
});

if (failed) {
  console.error(`\n${failed} provider test(s) failed`);
  process.exit(1);
}
console.log("\nprovider tests passed");
