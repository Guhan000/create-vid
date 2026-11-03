import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// Capacity queue phases 3-5: gate mapping, the ledger (shadow + enforced),
// plan priority / caps, the coordinator Durable Object and the workflow's
// slot steps (ElevenLabs, Replicate starts, Lambda renders).
const cap = await loadScriptModule("lib/video-workflow/capacity.ts");

const cases = [];
const test = (name, run) => cases.push({ name, run });
const LIMITS = { voice: 10, transcription: 15, render: 800, media: 300 };
const MIN = 60_000;

// ---------- which steps take which gate ----------
test("gates: v3 narration and music cost 2 voice units, Turbo presenter speech 1, STT 1 transcription slot", () => {
  const voice = (payload) => cap.capacityGateFor({ action: "generate_voice", payload: { text: "t", ...payload } });
  assert.deepEqual(voice({ storySegments: [{}], narrationLocale: "en-US" }), { gate: "voice", units: 2 });
  assert.deepEqual(voice({ targetDurationSeconds: 8, narrationLocale: "en-US" }), { gate: "voice", units: 1 });
  assert.deepEqual(voice({ targetDurationSeconds: 8, narrationLocale: "ta-IN" }), { gate: "voice", units: 1 });
  // Turbo lacks Hebrew/Telugu: the timed path falls back to Eleven v3.
  assert.deepEqual(voice({ targetDurationSeconds: 8, narrationLocale: "he-IL" }), { gate: "voice", units: 2 });
  assert.deepEqual(voice({ targetDurationSeconds: 8, narrationLocale: "te-IN" }), { gate: "voice", units: 2 });
  assert.deepEqual(cap.capacityGateFor({ action: "reconcile_narration_timing", payload: {} }), { gate: "voice", units: 2 });
  assert.deepEqual(cap.capacityGateFor({ action: "generate_music", payload: { musicSettings: { source: "ai" } } }), { gate: "voice", units: 2 });
  assert.deepEqual(cap.capacityGateFor({ action: "generate_music", payload: { musicSettings: null } }), { gate: "voice", units: 2 });
  assert.equal(cap.capacityGateFor({ action: "generate_music", payload: { musicSettings: { source: "library" } } }), null);
  for (const action of ["transcribe_voice", "transcribe_presenter_take", "transcribe_final_scene_videos"]) {
    assert.deepEqual(cap.capacityGateFor({ action, payload: {} }), { gate: "transcription", units: 1 }, action);
  }
});

test("gates: Replicate starts take a media token; Lambda units follow the render length; the rest is ungated", () => {
  for (const action of ["generate_scene_image", "generate_scene_video", "generate_presenter_take", "generate_story_shot",
    "generate_ai_film_video", "generate_ai_clip_video", "generate_avatar_video", "generate_talking_character_video"]) {
    assert.deepEqual(cap.capacityGateFor({ action, payload: {} }), { gate: "media", units: 1 }, action);
  }
  assert.deepEqual(cap.capacityGateFor({ action: "prepare_ai_film", payload: {} }), { gate: "media", units: 3 });
  assert.deepEqual(cap.capacityGateFor({ action: "prepare_story_plan", payload: {} }), { gate: "media", units: 3 });
  for (const action of ["generate_script", "find_stock_video", "trigger_render", "wait_render", "persist_voice", "mark_failed", "set_queue_state"]) {
    assert.equal(cap.capacityGateFor({ action, payload: {} }), null, action);
  }
  assert.equal(cap.renderUnits(1800), 16, "60s at 30fps: 15 renderers + main");
  assert.equal(cap.renderUnits(2700), 24);
  assert.equal(cap.renderUnits(0), 24, "unknown length assumes 90s");
});

test("mode and limits: shadow/on/off; bad limits fall back to the defaults", () => {
  assert.equal(cap.parseCapacityMode(undefined), "off");
  assert.equal(cap.parseCapacityMode(" Shadow "), "shadow");
  assert.equal(cap.parseCapacityMode("ON"), "on");
  assert.equal(cap.parseCapacityMode("enforce"), "off");
  assert.deepEqual(cap.capacityLimitsFromEnv({}), LIMITS);
  assert.deepEqual(cap.capacityLimitsFromEnv({ VIDEO_CAPACITY_VOICE_UNITS: "20", VIDEO_CAPACITY_TRANSCRIPTION_SLOTS: "x",
    VIDEO_CAPACITY_RENDER_UNITS: "2400", VIDEO_CAPACITY_MEDIA_PER_MINUTE: "0" }), { voice: 20, transcription: 15, render: 2400, media: 300 });
});

// ---------- plans ----------
test("plans: priority Ultra Meter 1 > Ultra Pro > Pro > Creator > Starter/Standard > none", () => {
  const rank = (id) => cap.capacityProfileForPlan(id).rank;
  assert.ok(rank("ultra_meter_1") > rank("ultra_pro"));
  assert.ok(rank("ultra_pro") > rank("pro"));
  assert.ok(rank("pro") > rank("creator"));
  assert.ok(rank("creator") > rank("starter"));
  assert.equal(rank("standard"), rank("starter"));
  assert.ok(rank("starter") > rank(null));
  assert.equal(rank("unknown_plan"), 0);
});

test("plans: per-user voice calls Starter 1, Creator 2, Pro 3, Ultra 5 (4 on a Creator pool); other gates uncapped", () => {
  const capFor = (id, limits = LIMITS) => cap.userCallCap(cap.capacityProfileForPlan(id), "voice", limits);
  assert.equal(capFor("starter"), 1);
  assert.equal(capFor("creator"), 2);
  assert.equal(capFor("pro"), 3);
  assert.equal(capFor("ultra_pro"), 4, "one user never holds all 5 v3 slots");
  assert.equal(capFor("ultra_meter_1"), 4);
  assert.equal(capFor("ultra_meter_1", { ...LIMITS, voice: 20 }), 5, "ElevenLabs Pro pool");
  assert.equal(capFor(null), 1);
  assert.equal(cap.userCallCap(cap.capacityProfileForPlan("starter"), "transcription", LIMITS), Infinity);
});

// ---------- ledger: shadow ----------
const acq = (state, leaseId, extra = {}) => cap.acquireCapacity(state,
  { leaseId, gate: "voice", units: 2, userId: leaseId, now: 0, limits: LIMITS, ...extra });

test("shadow: grants always and flags requests that would have waited", () => {
  const state = cap.emptyCapacityLedger();
  for (let i = 1; i <= 5; i++) assert.equal(acq(state, `v3-${i}`).wouldWait, false, `v3 #${i} fits`);
  const sixth = acq(state, "v3-6");
  assert.equal(sixth.granted, true);
  assert.equal(sixth.wouldWait, true, "the 6th v3 call exceeds Creator's 5");
  assert.equal(sixth.inflightUnits, 12);
  assert.equal(state.stats.voice.wouldWait, 1);
  assert.equal(state.stats.voice.peakUnits, 12);
  assert.equal(Object.keys(state.waiters).length, 0, "shadow never queues");
});

test("ledger: repeated acquire for the same step does not double count; release averages hold time", () => {
  const state = cap.emptyCapacityLedger();
  acq(state, "a");
  acq(state, "a");
  assert.equal(cap.inflightUnits(state, "voice"), 2);
  acq(state, "b");
  assert.deepEqual(cap.releaseCapacity(state, { leaseId: "a", now: 20_000 }), { released: true, gate: "voice", heldMs: 20_000 });
  cap.releaseCapacity(state, { leaseId: "b", now: 30_000 });
  assert.equal(state.stats.voice.avgHoldMs, 22_000, "EMA weight 0.2");
  assert.deepEqual(cap.releaseCapacity(state, { leaseId: "missing", now: 1 }), { released: false, gate: null, heldMs: null });
});

test("ledger: leases a crashed step never released expire (15 min; renders 60 min)", () => {
  const state = cap.emptyCapacityLedger();
  acq(state, "crashed");
  acq(state, "render", { gate: "render", units: 16 });
  assert.equal(acq(state, "next", { now: 16 * MIN }).inflightUnits, 2, "the voice lease expired");
  assert.equal(cap.inflightUnits(state, "render"), 16, "the render lease is still held");
  assert.equal(state.stats.voice.expired, 1);
});

test("ledger: v1 (phase 3) and unknown stored state restore safely", () => {
  assert.deepEqual(cap.restoreCapacityLedger(null), cap.emptyCapacityLedger());
  assert.deepEqual(cap.restoreCapacityLedger({ version: 9 }), cap.emptyCapacityLedger());
  const restored = cap.restoreCapacityLedger({ version: 1, stats: { voice: { granted: 4 } },
    leases: { ok: { gate: "voice", units: 2, userId: "u", grantedAt: 0, expiresAt: 10, overCapacity: false }, bad: { gate: "bogus", expiresAt: 10 } } });
  assert.equal(restored.version, 2);
  assert.equal(restored.stats.voice.granted, 4);
  assert.equal(restored.stats.render.granted, 0);
  assert.deepEqual(Object.keys(restored.leases), ["ok"]);
  assert.deepEqual(restored.waiters, {});
});

// ---------- ledger: enforced ("on") ----------
const on = (state, leaseId, extra = {}) => acq(state, leaseId, { mode: "on", ...extra });

test("on: a full gate queues the next request with its place, wait estimate and retry delay", () => {
  const state = cap.emptyCapacityLedger();
  for (let i = 1; i <= 5; i++) assert.equal(on(state, `v${i}`).granted, true);
  const sixth = on(state, "v6", { now: 1000 });
  assert.equal(sixth.granted, false);
  assert.equal(sixth.position, 1);
  assert.equal(sixth.joined, true);
  assert.ok(sixth.etaSeconds > 0);
  assert.ok(sixth.retryAfterSeconds >= 10 && sixth.retryAfterSeconds <= 60);
  assert.equal(on(state, "v6", { now: 2000 }).joined, false, "asking again keeps its place");
  assert.equal(state.stats.voice.wouldWait, 1);
  cap.releaseCapacity(state, { leaseId: "v1", now: 30_000 });
  const granted = on(state, "v6", { now: 31_000 });
  assert.equal(granted.granted, true);
  assert.equal(state.stats.voice.avgWaitMs, 30_000, "wait measured from joining the line");
  assert.equal(Object.keys(state.waiters).length, 0);
});

test("on: higher plans go first; waiting raises lower plans so nobody starves", () => {
  const state = cap.emptyCapacityLedger();
  for (let i = 1; i <= 5; i++) on(state, `held${i}`);
  on(state, "starter", { rank: 1, now: 0 });
  on(state, "pro", { rank: 3, now: 1000 });
  cap.releaseCapacity(state, { leaseId: "held1", now: 2000 });
  assert.equal(on(state, "starter", { rank: 1, now: 2000 }).granted, false, "Pro is ahead despite arriving later");
  assert.equal(on(state, "pro", { rank: 3, now: 2000 }).granted, true);
  // It keeps asking (a live workflow polls every 10-60s) while the gate stays full.
  for (const minute of [2, 4, 6, 8]) assert.equal(on(state, "starter", { rank: 1, now: minute * MIN }).granted, false);
  // Ten minutes in, the Starter request (1 + 2 boosts) outranks a fresh Pro (3) by arrival.
  on(state, "pro2", { rank: 3, now: 10 * MIN });
  cap.releaseCapacity(state, { leaseId: "held2", now: 10 * MIN });
  assert.equal(on(state, "pro2", { rank: 3, now: 10 * MIN }).granted, false);
  assert.equal(on(state, "starter", { rank: 1, now: 10 * MIN }).granted, true);
  assert.equal(cap.effectivePriority({ rank: 1, enqueuedAt: 0 }, 10 * MIN), 3);
});

test("on: a user at their cap waits but does not hold up other users", () => {
  const state = cap.emptyCapacityLedger();
  assert.equal(on(state, "u1-a", { userId: "u1", userCap: 1 }).granted, true);
  const second = on(state, "u1-b", { userId: "u1", userCap: 1, now: 1 });
  assert.equal(second.granted, false, "Starter: one voice call at a time");
  assert.equal(on(state, "u2-a", { userId: "u2", userCap: 1, now: 2 }).granted, true, "another user is not blocked");
  cap.releaseCapacity(state, { leaseId: "u1-a", now: 3 });
  assert.equal(on(state, "u1-b", { userId: "u1", userCap: 1, now: 4 }).granted, true);
});

test("on: strict order: a 1-unit call does not jump a 2-unit call waiting for room", () => {
  const state = cap.emptyCapacityLedger();
  for (let i = 1; i <= 4; i++) on(state, `held${i}`);
  on(state, "turbo-held", { units: 1 });
  assert.equal(on(state, "v3-waiting", { now: 1 }).granted, false, "9 of 10 units used");
  assert.equal(on(state, "turbo-new", { units: 1, now: 2 }).granted, false, "behind the v3 call, though it would fit");
  cap.releaseCapacity(state, { leaseId: "turbo-held", now: 3 });
  assert.equal(on(state, "v3-waiting", { now: 4 }).granted, true);
});

test("on: a waiter whose workflow stopped asking leaves the line after 5 minutes; leave removes one at once", () => {
  const state = cap.emptyCapacityLedger();
  for (let i = 1; i <= 5; i++) on(state, `held${i}`);
  on(state, "dead", { now: 0 });
  on(state, "alive", { now: 1000 });
  cap.releaseCapacity(state, { leaseId: "held1", now: 6 * MIN });
  assert.equal(on(state, "alive", { now: 6 * MIN }).granted, true, "the stale head no longer blocks");
  assert.equal(state.waiters.dead, undefined);
  on(state, "gone", { now: 6 * MIN });
  assert.deepEqual(cap.leaveCapacity(state, { leaseId: "gone" }), { left: true });
  assert.deepEqual(cap.leaveCapacity(state, { leaseId: "gone" }), { left: false });
});

test("on: Replicate starts are rate limited (burst, then refill); shadow only counts", () => {
  const state = cap.emptyCapacityLedger();
  const media = (id, now, mode = "on") => cap.acquireCapacity(state, { leaseId: id, gate: "media", units: 1, userId: "u", now, limits: LIMITS, mode });
  let granted = 0;
  for (let i = 0; i < 60; i++) if (media(`m${i}`, 0).granted) granted += 1;
  assert.equal(granted, 50, "burst = ten seconds of 300/min");
  const waiting = media("late", 0);
  assert.equal(waiting.granted, false);
  assert.ok(waiting.retryAfterSeconds >= 5 && waiting.retryAfterSeconds <= 30);
  assert.equal(Object.keys(state.leases).length, 0, "media holds no slot");
  // 1s refills 5 tokens: the line (10 earlier misses + "late") drains in order.
  for (let i = 50; i < 60; i++) media(`m${i}`, 1000);
  assert.equal(media("late", 2000).granted, true);
  const shadow = cap.emptyCapacityLedger();
  for (let i = 0; i < 51; i++) cap.acquireCapacity(shadow, { leaseId: `s${i}`, gate: "media", units: 1, userId: "u", now: 0, limits: LIMITS });
  assert.equal(shadow.stats.media.wouldWait, 1);
});

// ---------- executor: plan lookup ----------
test("executor: the plan comes from get_billing_access; any failure means lowest priority", async () => {
  let reply = { data: { planId: "pro" }, error: null };
  const plugin = { name: "db", setup(b) {
    b.onResolve({ filter: /^@\/lib\/supabase\/admin$/ }, () => ({ path: "db", namespace: "m" }));
    b.onLoad({ filter: /.*/, namespace: "m" }, () => ({ contents: "export const createAdminClient = () => ({ rpc: async (...args) => globalThis.__rpc(...args) });" }));
  } };
  globalThis.__rpc = async (name, args) => { assert.equal(name, "get_billing_access"); assert.deepEqual(args, { p_user_id: "u1" }); return reply; };
  const { readCapacityProfile } = await loadScriptModule("lib/video-workflow/capacity-profile.ts", [plugin]);
  assert.deepEqual(await readCapacityProfile("u1"), { planId: "pro", rank: 3, voiceCalls: 3 });
  reply = { data: { blocked: false }, error: null };
  assert.equal((await readCapacityProfile("u1")).rank, 0);
  const warn = console.warn;
  console.warn = () => {};
  try {
    reply = { data: null, error: { message: "down" } };
    assert.deepEqual(await readCapacityProfile("u1"), { planId: null, rank: 0, voiceCalls: 1 });
  } finally {
    console.warn = warn;
  }
});

// ---------- coordinator Durable Object + workflow (platform faked) ----------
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

function fakeDurableObjectState() {
  const data = new Map();
  let ready = Promise.resolve();
  return {
    storage: { get: async (key) => structuredClone(data.get(key)), put: async (key, value) => { data.set(key, structuredClone(value)); } },
    blockConcurrencyWhile(fn) { ready = fn(); return ready; },
    get ready() { return ready; },
  };
}

function coordinatorNamespace(env = {}) {
  const state = fakeDurableObjectState();
  const coordinator = new workflowModule.VideoCapacityCoordinator(state, env);
  const calls = [];
  return {
    calls, state, coordinator,
    idFromName: (name) => `id:${name}`,
    get: (id) => ({ fetch: async (_url, init) => {
      await state.ready;
      calls.push({ id, ...JSON.parse(init.body) });
      return coordinator.fetch(new Request("https://video-capacity/op", { method: "POST", body: init.body }));
    } }),
  };
}

/** Scripted coordinator: answers each acquire from `decide`, records everything. */
function scriptedNamespace(decide) {
  const calls = [];
  return {
    calls,
    idFromName: () => "id",
    get: () => ({ fetch: async (_url, init) => {
      const body = JSON.parse(init.body);
      calls.push(body);
      const reply = body.op === "acquire" ? decide(body, calls.filter((c) => c.op === "acquire" && c.leaseId === body.leaseId).length)
        : { released: true, left: true };
      return Response.json({ ok: true, ...reply });
    } }),
  };
}

test("coordinator: acquire (shadow + on), queue, leave, snapshot and release over fetch; state survives a restart", async () => {
  const namespace = coordinatorNamespace({ VIDEO_CAPACITY_VOICE_UNITS: "2" });
  const stub = namespace.get(namespace.idFromName("global"));
  const send = async (body) => (await stub.fetch("https://video-capacity/op", { method: "POST", body: JSON.stringify(body) })).json();
  assert.equal((await send({ op: "acquire", leaseId: "a", gate: "voice", units: 2, userId: "u" })).wouldWait, false);
  assert.equal((await send({ op: "acquire", leaseId: "b", gate: "voice", units: 2, userId: "u" })).wouldWait, true, "shadow by default");
  const queued = await send({ op: "acquire", leaseId: "c", gate: "voice", units: 2, userId: "u2", mode: "on", rank: 3, voiceCalls: 3 });
  assert.equal(queued.granted, false);
  assert.equal(queued.position, 1);
  let snapshot = await send({ op: "snapshot" });
  assert.equal(snapshot.gates.voice.limit, 2);
  assert.equal(snapshot.gates.voice.waiting, 1);
  assert.equal(snapshot.gates.render.limit, 800);
  assert.equal((await send({ op: "leave", leaseId: "c" })).left, true);
  assert.equal((await send({ op: "release", leaseId: "a" })).released, true);
  const revived = new workflowModule.VideoCapacityCoordinator(namespace.state, {});
  await namespace.state.ready;
  snapshot = await (await revived.fetch(new Request("https://x", { method: "POST", body: JSON.stringify({ op: "snapshot" }) }))).json();
  assert.equal(snapshot.gates.voice.inflightUnits, 2);
  assert.equal(snapshot.gates.voice.waiting, 0);
  assert.equal((await send({ op: "acquire", leaseId: "x", gate: "bogus", units: 1, userId: "u" })).ok, false);
  assert.equal((await send({ op: "nope" })).ok, false);
});

const REF = { id: "ref-1", role: "character", name: "Bones", objectKey: "references/u/1.png", url: "https://cdn.test/1.png" };
const filmPlan = { version: 1, title: "T", synopsis: "s", voiceCards: {}, recurringSubject: null, sheet: null, source: "model",
  shots: [{ index: 1, durationSeconds: 15, refIds: [], keyframePrompt: "k", motionPrompt: "m", camera: "c", dialogue: null, sound: "s" },
    { index: 2, durationSeconds: 15, refIds: [], keyframePrompt: "k", motionPrompt: "m", camera: "c", dialogue: null, sound: "s" }] };
const filmPayload = (extra = {}) => ({ generationId: "g1", userId: "u1", generationMode: "ai_film", prompt: "skeletons", durationSeconds: 30,
  aspect: "9:16", pipelineVersion: 2, videoStyle: "3d-animated", captionStyleId: "spotlight", captionSettings: null,
  aiFilm: { version: 1, quality: "high", sound: "dialogue", voiceStyle: "natural", references: [REF], seriesFromId: null }, ...extra });
const responder = (request) => {
  switch (request.action) {
    case "get_capacity_profile": return { planId: "pro", rank: 3, voiceCalls: 3 };
    case "prepare_ai_film": return filmPlan;
    case "generate_scene_image": return { sceneIndex: request.payload.sceneIndex, imageUrl: "https://img/1.png", objectKey: "k", predictionId: "p", modelId: "m", contentType: "image/png" };
    case "generate_ai_film_video": return { sceneIndex: request.payload.shotIndex, videoUrl: `https://clip/${request.payload.shotIndex}.mp4`, objectKey: "k",
      predictionId: "p", modelId: "prunaai/p-video-2-pro", contentType: "video/mp4", durationSeconds: 15, resolution: "768p", muted: false };
    case "persist_images_start_videoing": return [];
    case "persist_images_start_rendering": return request.payload.script.scenes.map((scene) => ({ ...scene, image: { url: "https://img" },
      video: { url: `https://clip/${scene.index}.mp4`, durationSeconds: 15, sourceDurationSeconds: 15.2, muted: false } }));
    case "build_remotion_input": return { durationInFrames: 720, fps: 24, scenes: [] };
    case "transcribe_final_scene_videos": return { text: "hi", languageCode: "en", modelId: "scribe_v2", words: [], audioDurationSecs: null };
    case "trigger_render": return { renderId: "r", bucketName: "b", functionName: "f", region: "us" };
    case "wait_render": return { outputUrl: "https://out/g1.mp4", outKey: "g1.mp4", outputSizeInBytes: 10 };
    default: return { ok: true };
  }
};

function runFilm({ envExtra = {}, payloadExtra = {}, namespace = coordinatorNamespace(), respond = responder } = {}) {
  const steps = [];
  const sleeps = [];
  const requests = [];
  const env = {
    VIDEO_WORKFLOW_TRIGGER_SECRET: "s",
    VIDEO_CAPACITY: namespace,
    VIDEO_CAPACITY_MODE: "shadow",
    VIDEO_EXECUTOR: { fetch: async (_url, init) => {
      const request = JSON.parse(init.body);
      requests.push(request);
      const reply = respond(request);
      if (reply instanceof Error) return new Response(JSON.stringify({ ok: false, message: reply.message, retriable: false }), { status: 200 });
      return new Response(JSON.stringify({ ok: true, data: reply ?? null }), { status: 200 });
    } },
    ...envExtra,
  };
  const step = { do: async (name, _config, fn) => { steps.push(name); return fn(); }, sleep: async (name, duration) => { sleeps.push([name, duration]); } };
  const workflow = new workflowModule.VideoGenerationWorkflow({}, env);
  const actions = () => requests.map((r) => r.action);
  return { run: () => workflow.run({ payload: filmPayload({ capacityGates: true, ...payloadExtra }) }, step), steps, sleeps, requests, actions, namespace };
}

test("workflow (shadow): Replicate starts, the caption STT and the render each take their gate; held slots are released", async () => {
  const film = runFilm();
  assert.equal((await film.run()).ok, true);
  const acquires = film.namespace.calls.filter((c) => c.op === "acquire");
  const gates = acquires.map((c) => c.gate);
  assert.deepEqual(gates.filter((g) => g === "media").length, 5, "plan sheets + 2 keyframes + 2 shots");
  assert.deepEqual(gates.filter((g) => g === "transcription").length, 1);
  assert.deepEqual(gates.filter((g) => g === "render").length, 1);
  assert.equal(acquires.find((c) => c.gate === "render").units, 7, "720 frames / 120 + main");
  const releases = film.namespace.calls.filter((c) => c.op === "release").map((c) => c.leaseId);
  assert.equal(releases.length, 2, "media holds nothing; transcription and render are released");
  assert.ok(acquires.every((c) => c.mode === "shadow" && c.rank === undefined), "shadow never looks up the plan");
  assert.ok(!film.actions().includes("get_capacity_profile"));
  // The render slot spans trigger, persist and wait.
  const at = (name) => film.steps.indexOf(name);
  assert.ok(at("remotion-render-slot") < at("trigger-remotion-render"));
  assert.ok(at("wait-for-remotion-render") < at("remotion-render-slot-release"));
  const snapshot = cap.capacitySnapshot(film.namespace.coordinator["ledger"], LIMITS, Date.now());
  assert.equal(snapshot.transcription.released, 1);
  assert.equal(snapshot.render.inflightUnits, 0);
});

test("workflow (on): a full gate waits, shows its place on the row, then runs; the plan is read once", async () => {
  // The caption STT is denied twice (position 3, then 1), then granted.
  const namespace = scriptedNamespace((body, attempt) => body.gate !== "transcription" || attempt > 2
    ? { granted: true, now: attempt * 30_000 }
    : { granted: false, now: attempt * 30_000, position: attempt === 1 ? 3 : 1, etaSeconds: attempt === 1 ? 90 : 20, retryAfterSeconds: attempt === 1 ? 45 : 10 });
  const film = runFilm({ namespace, envExtra: { VIDEO_CAPACITY_MODE: "on" } });
  assert.equal((await film.run()).ok, true);
  assert.equal(film.actions().filter((a) => a === "get_capacity_profile").length, 1);
  assert.ok(namespace.calls.filter((c) => c.op === "acquire").every((c) => c.mode === "on" && c.rank === 3 && c.voiceCalls === 3));
  const queueWrites = film.requests.filter((r) => r.action === "set_queue_state").map((r) => r.payload);
  assert.equal(queueWrites.length, 2, "rewritten only when the shown place changes");
  assert.deepEqual(queueWrites.map((w) => [w.state.gate, w.state.position, w.state.etaSeconds]), [["transcription", 3, 90], ["transcription", 1, 30]]);
  assert.equal(queueWrites[0].queuedAt, queueWrites[1].queuedAt, "the wait start is kept");
  assert.deepEqual(film.sleeps.filter(([name]) => name.includes("-slot-wait-")).map(([, d]) => d), ["45 seconds", "10 seconds"]);
  const order = film.actions();
  assert.ok(order.indexOf("clear_queue_state") < order.indexOf("transcribe_final_scene_videos"));
  assert.ok(order.indexOf("set_queue_state") < order.indexOf("clear_queue_state"));
});

test("workflow (on): past 60 minutes in line the video fails with queue_timeout (refunded) and leaves the line", async () => {
  const namespace = scriptedNamespace((body, attempt) => body.gate !== "transcription"
    ? { granted: true, now: 0 }
    : { granted: false, now: (attempt - 1) * 20 * MIN, position: 4, etaSeconds: 600, retryAfterSeconds: 60 });
  const film = runFilm({ namespace, envExtra: { VIDEO_CAPACITY_MODE: "on" } });
  await assert.rejects(film.run(), /queue_timeout/);
  const failed = film.requests.find((r) => r.action === "mark_failed");
  assert.match(failed.payload.errorMessage, /queue_timeout: waited 60 min at the transcription gate/);
  assert.ok(namespace.calls.some((c) => c.op === "leave"));
  assert.ok(!film.actions().includes("transcribe_final_scene_videos"));
  assert.ok(!film.actions().includes("trigger_render"));
});

test("workflow: no coordinator calls when the mode is off, the instance predates the gates, or there is no binding", async () => {
  for (const setup of [{ envExtra: { VIDEO_CAPACITY_MODE: "off" } }, { payloadExtra: { capacityGates: false } },
    { envExtra: { VIDEO_CAPACITY: undefined } }, { envExtra: { VIDEO_CAPACITY_MODE: undefined } }]) {
    const film = runFilm(setup);
    assert.equal((await film.run()).ok, true);
    assert.ok(!film.steps.some((name) => name.includes("-slot")), JSON.stringify(setup));
    assert.equal(film.namespace.calls.length, 0);
  }
});

test("workflow: a broken coordinator or failed queue bookkeeping never fails the video (fail open)", async () => {
  const broken = { idFromName: () => "id", get: () => ({ fetch: async () => { throw new Error("DO unavailable"); } }) };
  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (line) => warnings.push(String(line));
  try {
    for (const mode of ["shadow", "on"]) {
      const film = runFilm({ namespace: broken, envExtra: { VIDEO_CAPACITY_MODE: mode } });
      assert.equal((await film.run()).ok, true, mode);
      assert.ok(film.actions().includes("transcribe_final_scene_videos"));
    }
    assert.ok(warnings.some((w) => w.includes("video_capacity_fail_open")));
    // An executor older than the workflow rejects the queue actions: the video still waits its turn and finishes.
    const namespace = scriptedNamespace((body, attempt) => body.gate === "transcription" && attempt === 1
      ? { granted: false, now: 0, position: 1, etaSeconds: 10, retryAfterSeconds: 10 } : { granted: true, now: 1 });
    const oldExecutor = (request) => ["get_capacity_profile", "set_queue_state", "clear_queue_state"].includes(request.action)
      ? new Error(`Unknown executor action "${request.action}"`) : responder(request);
    const film = runFilm({ namespace, envExtra: { VIDEO_CAPACITY_MODE: "on" }, respond: oldExecutor });
    assert.equal((await film.run()).ok, true);
    assert.ok(film.actions().includes("set_queue_state"));
    assert.ok(warnings.some((w) => w.includes("video_capacity_bookkeeping_failed")));
    // Without a profile the video ranks lowest but is not blocked.
    assert.ok(namespace.calls.filter((c) => c.op === "acquire").every((c) => c.rank === 0 && c.voiceCalls === 1));
  } finally {
    console.warn = originalWarn;
  }
});

test("/start opts new instances in; /capacity reports the ledger", async () => {
  const created = [];
  const namespace = coordinatorNamespace();
  const env = {
    VIDEO_WORKFLOW_TRIGGER_SECRET: "s",
    VIDEO_CAPACITY: namespace,
    VIDEO_CAPACITY_MODE: "on",
    VIDEO_GENERATION_WORKFLOW: { create: async (options) => { created.push(options); return { id: options.id }; } },
  };
  const headers = { Authorization: "Bearer s", "Content-Type": "application/json" };
  const start = await workflowModule.default.fetch(new Request("https://wf/start", { method: "POST", headers, body: JSON.stringify(filmPayload()) }), env);
  assert.equal((await start.json()).ok, true);
  assert.equal(created[0].params.capacityGates, true);
  assert.equal(created[0].params.generationId, "g1");
  const capacity = await (await workflowModule.default.fetch(new Request("https://wf/capacity", { headers }), env)).json();
  assert.equal(capacity.mode, "on");
  assert.equal(capacity.gates.voice.limit, 10);
  assert.equal(capacity.gates.media.limit, 300);
  const unauthorized = await workflowModule.default.fetch(new Request("https://wf/capacity"), env);
  assert.equal(unauthorized.status, 401);
});

let failed = 0;
for (const { name, run } of cases) {
  try { await run(); console.log("PASS", name); }
  catch (error) { failed++; console.error("FAIL", name, error); }
}
console.log("Video capacity (phases 3-5) scenarios:", cases.length, "Failures:", failed);
process.exitCode = failed ? 1 : 0;
