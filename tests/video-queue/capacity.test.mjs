import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// Capacity queue phase 3: gate mapping, the shadow-mode ledger, the
// coordinator Durable Object and the workflow's acquire/release steps.
const cap = await loadScriptModule("lib/video-workflow/capacity.ts");

const cases = [];
const test = (name, run) => cases.push({ name, run });
const LIMITS = { voice: 10, transcription: 15 };

// ---------- which steps take which slot ----------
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
  for (const action of ["generate_script", "generate_scene_image", "generate_ai_film_video", "trigger_render", "persist_voice", "mark_failed"]) {
    assert.equal(cap.capacityGateFor({ action, payload: {} }), null, action);
  }
});

test("mode and limits: only 'shadow' turns gates on; bad limits fall back to Creator defaults", () => {
  assert.equal(cap.parseCapacityMode(undefined), "off");
  assert.equal(cap.parseCapacityMode(" Shadow "), "shadow");
  assert.equal(cap.parseCapacityMode("on"), "off", "enforcement is not built yet");
  assert.deepEqual(cap.capacityLimitsFromEnv({}), LIMITS);
  assert.deepEqual(cap.capacityLimitsFromEnv({ VIDEO_CAPACITY_VOICE_UNITS: "20", VIDEO_CAPACITY_TRANSCRIPTION_SLOTS: "x" }), { voice: 20, transcription: 15 });
  assert.deepEqual(cap.capacityLimitsFromEnv({ VIDEO_CAPACITY_VOICE_UNITS: "0" }), LIMITS);
});

// ---------- ledger ----------
test("ledger: grants always (shadow) and flags requests that would have waited", () => {
  const state = cap.emptyCapacityLedger();
  const acquire = (leaseId, units, now = 1000) => cap.acquireCapacity(state, { leaseId, gate: "voice", units, userId: "u", now, limits: LIMITS });
  for (let i = 1; i <= 5; i++) assert.equal(acquire(`v3-${i}`, 2).wouldWait, false, `v3 #${i} fits`);
  const sixth = acquire("v3-6", 2);
  assert.equal(sixth.granted, true);
  assert.equal(sixth.wouldWait, true, "the 6th v3 call exceeds Creator's 5");
  assert.equal(sixth.inflightUnits, 12);
  assert.equal(cap.inflightUnits(state, "voice"), 12);
  assert.equal(state.stats.voice.wouldWait, 1);
  assert.equal(state.stats.voice.peakUnits, 12);
  // Transcription is a separate pool.
  assert.equal(cap.acquireCapacity(state, { leaseId: "stt", gate: "transcription", units: 1, userId: "u", now: 1000, limits: LIMITS }).wouldWait, false);
});

test("ledger: a repeated acquire for the same step does not double count", () => {
  const state = cap.emptyCapacityLedger();
  const params = { leaseId: "g1:generate-voice", gate: "voice", units: 2, userId: "u", now: 0, limits: LIMITS };
  cap.acquireCapacity(state, params);
  cap.acquireCapacity(state, params);
  assert.equal(cap.inflightUnits(state, "voice"), 2);
  assert.equal(state.stats.voice.granted, 1);
});

test("ledger: release folds hold time into the average; unknown leases are ignored", () => {
  const state = cap.emptyCapacityLedger();
  cap.acquireCapacity(state, { leaseId: "a", gate: "voice", units: 2, userId: "u", now: 0, limits: LIMITS });
  cap.acquireCapacity(state, { leaseId: "b", gate: "voice", units: 2, userId: "u", now: 0, limits: LIMITS });
  assert.deepEqual(cap.releaseCapacity(state, { leaseId: "a", now: 20_000 }), { released: true, gate: "voice", heldMs: 20_000 });
  assert.equal(state.stats.voice.avgHoldMs, 20_000);
  cap.releaseCapacity(state, { leaseId: "b", now: 30_000 });
  assert.equal(state.stats.voice.avgHoldMs, 22_000, "EMA weight 0.2");
  assert.equal(state.stats.voice.maxHoldMs, 30_000);
  assert.deepEqual(cap.releaseCapacity(state, { leaseId: "missing", now: 1 }), { released: false, gate: null, heldMs: null });
  assert.equal(cap.inflightUnits(state, "voice"), 0);
});

test("ledger: leases a crashed step never released expire after the TTL", () => {
  const state = cap.emptyCapacityLedger();
  cap.acquireCapacity(state, { leaseId: "crashed", gate: "voice", units: 2, userId: "u", now: 0, limits: LIMITS, ttlMs: 60_000 });
  assert.equal(cap.inflightUnits(state, "voice"), 2);
  const later = cap.acquireCapacity(state, { leaseId: "next", gate: "voice", units: 2, userId: "u", now: 61_000, limits: LIMITS });
  assert.equal(later.inflightUnits, 2, "the expired lease no longer counts");
  assert.equal(state.stats.voice.expired, 1);
});

test("ledger: wait estimate uses measured hold times once there are some", () => {
  const state = cap.emptyCapacityLedger();
  state.stats.voice.avgHoldMs = 30_000;
  for (let i = 0; i < 5; i++) cap.acquireCapacity(state, { leaseId: `x${i}`, gate: "voice", units: 2, userId: "u", now: 0, limits: LIMITS });
  const overflow = cap.acquireCapacity(state, { leaseId: "y", gate: "voice", units: 2, userId: "u", now: 0, limits: LIMITS });
  assert.equal(overflow.etaSeconds, 6, "2 units over a 10-unit gate x 30s");
});

test("ledger: stored state from another deploy is restored defensively", () => {
  assert.deepEqual(cap.restoreCapacityLedger(null), cap.emptyCapacityLedger());
  assert.deepEqual(cap.restoreCapacityLedger({ version: 9 }), cap.emptyCapacityLedger());
  const restored = cap.restoreCapacityLedger({ version: 1, stats: { voice: { granted: 4 } },
    leases: { ok: { gate: "voice", units: 2, userId: "u", grantedAt: 0, expiresAt: 10, overCapacity: false }, bad: { gate: "render", expiresAt: 10 } } });
  assert.equal(restored.stats.voice.granted, 4);
  assert.equal(restored.stats.voice.wouldWait, 0);
  assert.deepEqual(Object.keys(restored.leases), ["ok"]);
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
    puts: 0,
    storage: { get: async (key) => structuredClone(data.get(key)), put: async function (key, value) { data.set(key, structuredClone(value)); } },
    blockConcurrencyWhile(fn) { ready = fn(); return ready; },
    get ready() { return ready; },
  };
}

function coordinatorNamespace(env = {}) {
  const state = fakeDurableObjectState();
  const coordinator = new workflowModule.VideoCapacityCoordinator(state, env);
  const calls = [];
  return {
    calls,
    state,
    coordinator,
    idFromName: (name) => `id:${name}`,
    get: (id) => ({ fetch: async (_url, init) => {
      await state.ready;
      calls.push({ id, ...JSON.parse(init.body) });
      return coordinator.fetch(new Request("https://video-capacity/op", { method: "POST", body: init.body }));
    } }),
  };
}

test("coordinator: acquire, snapshot and release over fetch, with state saved between calls", async () => {
  const namespace = coordinatorNamespace({ VIDEO_CAPACITY_VOICE_UNITS: "2" });
  const stub = namespace.get(namespace.idFromName("global"));
  const send = async (body) => (await stub.fetch("https://video-capacity/op", { method: "POST", body: JSON.stringify(body) })).json();
  assert.equal((await send({ op: "acquire", leaseId: "a", gate: "voice", units: 2, userId: "u" })).wouldWait, false);
  assert.equal((await send({ op: "acquire", leaseId: "b", gate: "voice", units: 2, userId: "u" })).wouldWait, true);
  const snapshot = await send({ op: "snapshot" });
  assert.equal(snapshot.gates.voice.limit, 2);
  assert.equal(snapshot.gates.voice.inflightUnits, 4);
  assert.equal(snapshot.gates.voice.wouldWait, 1);
  assert.equal((await send({ op: "release", leaseId: "a" })).released, true);
  // A fresh object over the same storage (eviction/redeploy) keeps the ledger.
  const revived = new workflowModule.VideoCapacityCoordinator(namespace.state, {});
  await namespace.state.ready;
  const after = await (await revived.fetch(new Request("https://x", { method: "POST", body: JSON.stringify({ op: "snapshot" }) }))).json();
  assert.equal(after.gates.voice.inflightUnits, 2);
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

function runFilm({ envExtra = {}, payloadExtra = {}, namespace = coordinatorNamespace() } = {}) {
  const steps = [];
  const actions = [];
  const env = {
    VIDEO_WORKFLOW_TRIGGER_SECRET: "s",
    VIDEO_CAPACITY: namespace,
    VIDEO_CAPACITY_MODE: "shadow",
    VIDEO_EXECUTOR: { fetch: async (_url, init) => {
      const request = JSON.parse(init.body);
      actions.push(request.action);
      return new Response(JSON.stringify({ ok: true, data: responder(request) ?? null }), { status: 200 });
    } },
    ...envExtra,
  };
  const step = { do: async (name, _config, fn) => { steps.push(name); return fn(); }, sleep: async () => {} };
  const workflow = new workflowModule.VideoGenerationWorkflow({}, env);
  return { run: () => workflow.run({ payload: filmPayload({ capacityGates: true, ...payloadExtra }) }, step), steps, actions, namespace };
}

test("workflow (shadow): the caption transcription takes and returns a transcription slot; nothing else is gated", async () => {
  const film = runFilm();
  const result = await film.run();
  assert.equal(result.ok, true);
  const slotSteps = film.steps.filter((name) => name.includes("-slot"));
  assert.equal(slotSteps.length, 2);
  assert.ok(slotSteps[0].endsWith("-slot") && slotSteps[1].endsWith("-slot-release"));
  const acquireAt = film.steps.indexOf(slotSteps[0]);
  const releaseAt = film.steps.indexOf(slotSteps[1]);
  const transcribeStep = film.steps.slice(acquireAt + 1, releaseAt);
  assert.equal(transcribeStep.length, 1, "exactly the transcription step runs inside the slot");
  assert.deepEqual(film.namespace.calls.map((c) => [c.op, c.gate ?? null, c.id]), [["acquire", "transcription", "id:global"], ["release", null, "id:global"]]);
  assert.equal(film.namespace.calls[0].leaseId, `g1:${transcribeStep[0]}`);
  assert.equal(film.namespace.calls[0].userId, "u1");
  const snapshot = cap.capacitySnapshot(film.namespace.coordinator["ledger"], LIMITS, Date.now());
  assert.equal(snapshot.transcription.released, 1);
  assert.equal(snapshot.transcription.inflightUnits, 0);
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

test("workflow: a broken coordinator never fails the video (fail open)", async () => {
  const broken = { idFromName: () => "id", get: () => ({ fetch: async () => { throw new Error("DO unavailable"); } }) };
  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (line) => warnings.push(String(line));
  try {
    const film = runFilm({ namespace: broken });
    assert.equal((await film.run()).ok, true);
    assert.ok(film.actions.includes("transcribe_final_scene_videos"));
    assert.equal(warnings.filter((w) => w.includes("video_capacity_fail_open")).length, 2);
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
    VIDEO_CAPACITY_MODE: "shadow",
    VIDEO_GENERATION_WORKFLOW: { create: async (options) => { created.push(options); return { id: options.id }; } },
  };
  const headers = { Authorization: "Bearer s", "Content-Type": "application/json" };
  const start = await workflowModule.default.fetch(new Request("https://wf/start", { method: "POST", headers, body: JSON.stringify(filmPayload()) }), env);
  assert.equal((await start.json()).ok, true);
  assert.equal(created[0].params.capacityGates, true);
  assert.equal(created[0].params.generationId, "g1");
  const capacity = await (await workflowModule.default.fetch(new Request("https://wf/capacity", { headers }), env)).json();
  assert.equal(capacity.mode, "shadow");
  assert.equal(capacity.gates.voice.limit, 10);
  const unauthorized = await workflowModule.default.fetch(new Request("https://wf/capacity"), env);
  assert.equal(unauthorized.status, 401);
});

let failed = 0;
for (const { name, run } of cases) {
  try { await run(); console.log("PASS", name); }
  catch (error) { failed++; console.error("FAIL", name, error); }
}
console.log("Video capacity (phase 3) scenarios:", cases.length, "Failures:", failed);
process.exitCode = failed ? 1 : 0;
