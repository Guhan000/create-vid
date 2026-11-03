import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const errors = await loadScriptModule("lib/video-workflow/errors.ts");
const { pickBestStockCandidate, stockAspectFits } = await loadScriptModule("lib/stock-video/scoring.ts");
const { captionLanguage } = await loadScriptModule("lib/captions/locale.ts");
const { mapFinalClipTranscript } = await loadScriptModule("lib/captions/final-video-transcript.ts");
const { alignNarrationSegments } = await loadScriptModule("lib/remotion/narration-alignment.ts");
const { buildMainVideoInputProps } = await loadScriptModule("lib/remotion/build-input-props.ts");
const { StreamingMp4Duration } = await loadScriptModule("lib/video-quality/mp4-duration.ts");
const { SPOKEN_WORD_BUDGETS } = await loadScriptModule("lib/video-script/generate-script-pack.ts");
const ledgerMock = [{ name: "jobs-ledger", setup(build) {
  build.onResolve({ filter: /^@\/lib\/supabase\/admin$/ }, () => ({ path: "db", namespace: "ledger-mock" }));
  build.onLoad({ filter: /.*/, namespace: "ledger-mock" }, () => ({ contents: "export const createAdminClient = () => globalThis.__ledgerTest;" }));
} }];
const { pollPrediction, predictionFailure, startOrResumePrediction } = await loadScriptModule("lib/replicate/poll.ts", ledgerMock);
const { runWithStepDeadline, isStepPending } = await loadScriptModule("lib/video-workflow/step-deadline.ts");
const { versionedFilename, contentVersion } = await loadScriptModule("lib/r2/object-keys.ts");
const { validateQualityEnvironment } = await loadScriptModule("lib/video-quality/rollout-config.ts");
const { SHOT_RANGES } = await loadScriptModule("lib/video-script/production-plan.ts");
const { userFacingFailureMessage } = await loadScriptModule("lib/video-workflow/user-facing-error.ts");
const { subsetsForText, parseUnicodeRanges } = await loadScriptModule("remotion/caption-font.ts");

// In-memory video_generation_jobs table shared by the ledger tests.
const ledgerRows = new Map();
globalThis.__ledgerTest = { from: () => {
  const filters = {};
  const q = {
    select: () => q,
    eq: (column, value) => { filters[column] = value; return q; },
    maybeSingle: async () => ({ data: ledgerRows.get(`${filters.generation_id}/${filters.job_key}`) ?? null, error: null }),
    upsert: async (row) => { ledgerRows.set(`${row.generation_id}/${row.job_key}`, row); return { error: null }; },
    delete: () => ({ eq: (c1, v1) => ({ eq: async (c2, v2) => {
      ledgerRows.delete(`${c1 === "generation_id" ? v1 : v2}/${c1 === "job_key" ? v1 : v2}`); return { error: null }; } }) }),
  };
  return q;
} };

function test(name, fn) {
  return Promise.resolve().then(fn).then(() => console.log(`PASS ${name}`));
}

await test("provider HTTP errors are classified by status, rate limits stay retriable", () => {
  const status = (code) => errors.stepErrorKind(errors.providerHttpError({ provider: "pexels", status: code, message: `failed: ${code}` }));
  assert.equal(status(429), "retriable");
  assert.equal(status(503), "retriable");
  assert.equal(status(401), "permanent");
  assert.equal(status(422), "permanent");
  const headers = new Headers({ "retry-after": "7" });
  assert.equal(errors.providerHttpError({ provider: "x", status: 429, headers, message: "m" }).retryAfterSeconds, 7);
  assert.equal(errors.stepErrorKind(new Error("plain")), null);
});

await test("content moderation verdicts are permanent; other prediction failures retry", () => {
  const prediction = (error) => ({ id: "p", status: "failed", output: null, error, urls: { get: "", cancel: "" } });
  assert.equal(errors.stepErrorKind(predictionFailure("Replicate", prediction("NSFW content detected"))), "permanent");
  assert.equal(errors.stepErrorKind(predictionFailure("Replicate", prediction("The input was flagged as sensitive (E005)"))), "permanent");
  assert.equal(errors.stepErrorKind(predictionFailure("Replicate", prediction("CUDA out of memory"))), "retriable");
});

await test("a transient poll error does not abandon a running prediction; timeouts cancel it", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  const isPrediction = (value) => typeof value?.id === "string";
  const running = { id: "p", status: "processing", output: null, error: null, urls: { get: "https://r/get", cancel: "https://r/cancel" } };
  try {
    let polls = 0;
    globalThis.fetch = async (url, init) => {
      calls.push([url, init?.method ?? "GET"]);
      polls += 1;
      if (polls === 1) return new Response("bad gateway", { status: 502 });
      return Response.json({ ...running, status: "succeeded", output: "https://out" });
    };
    const done = await pollPrediction({ prediction: running, token: "t", label: "Test", maxWaitMs: 5_000, intervalMs: 1, isPrediction });
    assert.equal(done.status, "succeeded");

    calls.length = 0;
    globalThis.fetch = async (url, init) => {
      calls.push([url, init?.method ?? "GET"]);
      return Response.json(running);
    };
    await assert.rejects(
      pollPrediction({ prediction: running, token: "t", label: "Test", maxWaitMs: 5, intervalMs: 2, isPrediction }),
      (error) => errors.stepErrorKind(error) === "retriable" && /timed out/.test(error.message),
    );
    assert.ok(calls.some(([url, method]) => url === "https://r/cancel" && method === "POST"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

await test("stock picking skips short and reused clips and prefers a fitting aspect", () => {
  const clip = (sourceId, width, height, durationSeconds) => ({ provider: "pexels", sourceId, sourceUrl: "", downloadUrl: "",
    thumbnailUrl: null, durationSeconds, width, height, fps: null, authorName: null, authorUrl: null, searchQuery: "q" });
  const input = { query: "q", aspect: "9:16", targetDurationSeconds: 6, minimumDurationSeconds: 5, excludeSourceIds: new Set(["used"]) };
  const landscape = clip("wide", 1920, 1080, 8);
  const portrait = clip("tall", 1080, 1920, 7);
  assert.equal(stockAspectFits(landscape, input), false);
  assert.equal(pickBestStockCandidate([landscape, clip("short", 1080, 1920, 3), clip("used", 1080, 1920, 8), portrait], input).sourceId, "tall");
  // When nothing fits the aspect, the best cropped clip is still returned.
  assert.equal(pickBestStockCandidate([landscape], input).sourceId, "wide");
});

await test("stock clips play at natural speed instead of fast-forwarding", () => {
  const props = buildMainVideoInputProps({
    aspect: "9:16", title: null, voiceAudioUrl: "", targetDurationSeconds: 30,
    transcript: { text: "a", languageCode: "en", modelId: "t", audioDurationSecs: 30, words: [] },
    scenes: [1, 2].map((index) => ({ index, voiceover: "a", imagePrompt: "a", image: null,
      video: { url: `https://v/${index}.mp4`, provider: "pexels", sourceDurationSeconds: index === 1 ? 45 : 10, durationSeconds: 15 } })),
    musicTrackId: null, musicAudioUrl: null, captionStyleId: "off", preferSceneVideo: true, sceneTimingMode: "equal",
  });
  assert.equal(props.scenes[0].videoPlaybackRate, 1);
  assert.ok(props.scenes[1].videoPlaybackRate < 1);
});

await test("ISO-639-3 transcript languages map to caption languages", () => {
  for (const [input, expected] of [["deu", "de"], ["kor", "ko"], ["por", "pt"], ["cmn", "zh"], ["ja-JP", "ja"], ["fil", "fil"], [undefined, "en"]]) {
    assert.equal(captionLanguage(input), expected);
  }
});

await test("one silent presenter scene loses captions without failing the video", () => {
  const scene = (index, startFrame, endFrame) => ({ index, startFrame, endFrame, videoPlaybackRate: 1 });
  const word = (text, start, end) => ({ text, start, end, type: "word" });
  const transcript = (words) => ({ text: "", languageCode: "en", modelId: "scribe_v2", words, audioDurationSecs: null });
  const mapped = mapFinalClipTranscript([
    { scene: scene(1, 0, 90), transcript: transcript([word("hello", 0.2, 0.6)]) },
    { scene: scene(2, 90, 180), transcript: transcript([]) },
  ], 30, 180);
  assert.deepEqual(mapped.words.map((w) => w.text), ["hello"]);
  assert.throws(() => mapFinalClipTranscript([{ scene: scene(1, 0, 90), transcript: transcript([]) }], 30, 90), /No usable spoken-word/);
});

await test("alignment tolerates STT jitter but still rejects real disorder", () => {
  const segments = [{ index: 1, text: "one two" }, { index: 2, text: "three four" }];
  const words = [["one", 0.1, 0.5], ["two", 0.48, 0.9], ["three", 1.0, 1.4], ["four", 1.4, 2.05]]
    .map(([text, start, end]) => ({ text, start, end, type: "word" }));
  const jitter = alignNarrationSegments(segments, { text: "", languageCode: "en", modelId: "t", audioDurationSecs: 2, words });
  assert.equal(jitter.method, "matched");
  const disorder = words.map((w, i) => i === 2 ? { ...w, start: 0.3 } : w);
  assert.equal(alignNarrationSegments(segments, { text: "", languageCode: "en", modelId: "t", audioDurationSecs: 2, words: disorder }).reason, "invalid_timestamps");
});

await test("English word budgets stay inside the natural-speed narration window", () => {
  for (const [seconds, budget] of Object.entries(SPOKEN_WORD_BUDGETS)) {
    assert.ok(budget.min / budget.target >= 0.92, `${seconds}s min`);
    assert.ok(budget.max / budget.target <= 1.08, `${seconds}s max`);
  }
});

await test("streaming MP4 parser accepts a trailing size-0 box and stops after moov", () => {
  const box = (type, payload) => {
    const out = new Uint8Array(8 + payload.length);
    new DataView(out.buffer).setUint32(0, 8 + payload.length);
    out.set(new TextEncoder().encode(type), 4);
    out.set(payload, 8);
    return out;
  };
  const concat = (...parts) => {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let offset = 0;
    for (const part of parts) { out.set(part, offset); offset += part.length; }
    return out;
  };
  const hdlr = box("hdlr", concat(new Uint8Array(8), new TextEncoder().encode("vide"), new Uint8Array(12)));
  const mdhdPayload = new Uint8Array(24);
  new DataView(mdhdPayload.buffer).setUint32(12, 1000);
  new DataView(mdhdPayload.buffer).setUint32(16, 6500);
  const moov = box("moov", box("trak", box("mdia", concat(hdlr, box("mdhd", mdhdPayload)))));
  const openEnded = new Uint8Array(16);
  new DataView(openEnded.buffer).setUint32(0, 0);
  openEnded.set(new TextEncoder().encode("mdat"), 4);
  const probe = new StreamingMp4Duration();
  probe.push(concat(box("ftyp", new Uint8Array(8)), openEnded));
  // A size-0 mdat before moov means the rest is media; nothing more to measure.
  assert.throws(() => probe.finish(), /Cannot measure/);
  const ordered = new StreamingMp4Duration();
  ordered.push(concat(box("ftyp", new Uint8Array(8)), moov, openEnded));
  assert.equal(ordered.finish(), 6.5);
});

await test("a retried step resumes its recorded prediction instead of paying again", async () => {
  const originalFetch = globalThis.fetch;
  const job = { generationId: "gen", jobKey: "image:scene-01:q0" };
  const isPrediction = (value) => typeof value?.id === "string";
  let creates = 0;
  const create = async () => { creates += 1; return { id: `pred-${creates}`, status: "processing", output: null, error: null, urls: { get: "g", cancel: "c" } }; };
  try {
    ledgerRows.clear();
    globalThis.fetch = async () => { throw new Error("no lookup expected"); };
    const first = await startOrResumePrediction({ job, token: "t", modelId: "m", maxWaitMs: 60_000, isPrediction, create });
    assert.equal(first.id, "pred-1");
    assert.equal(ledgerRows.get("gen/image:scene-01:q0").external_id, "pred-1");

    globalThis.fetch = async (url) => {
      assert.match(String(url), /predictions\/pred-1$/);
      return Response.json({ id: "pred-1", status: "processing", output: null, error: null, urls: { get: "g", cancel: "c" } });
    };
    const resumed = await startOrResumePrediction({ job, token: "t", modelId: "m", maxWaitMs: 60_000, isPrediction, create });
    assert.equal(resumed.id, "pred-1");
    assert.equal(creates, 1);

    globalThis.fetch = async () => Response.json({ id: "pred-1", status: "failed", output: null, error: "boom", urls: { get: "g", cancel: "c" } });
    const replaced = await startOrResumePrediction({ job, token: "t", modelId: "m", maxWaitMs: 60_000, isPrediction, create });
    assert.equal(replaced.id, "pred-2");
    assert.equal(ledgerRows.get("gen/image:scene-01:q0").external_id, "pred-2");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

await test("a video take whose output expired before it was stored fails instead of paying again", async () => {
  const originalFetch = globalThis.fetch;
  const job = { generationId: "gen", jobKey: "presenter:take" };
  const isPrediction = (value) => typeof value?.id === "string";
  let creates = 0;
  const create = async () => { creates += 1; return { id: `take-${creates}`, status: "processing", output: null, error: null, urls: { get: "g", cancel: "c" } }; };
  const recordAged = (minutes) => ledgerRows.set("gen/presenter:take", { external_id: "take-0", model_id: "prunaai/p-video-2-pro-avatar",
    data: null, created_at: new Date(Date.now() - minutes * 60_000).toISOString() });
  try {
    globalThis.fetch = async () => Response.json({ id: "take-0", status: "succeeded", output: "https://replicate.delivery/x.mp4", error: null, urls: { get: "g", cancel: "c" } });
    // Inside the 50 min reuse window: the paid output is reused.
    ledgerRows.clear(); recordAged(30);
    assert.equal((await startOrResumePrediction({ job, token: "t", modelId: "prunaai/p-video-2-pro-avatar", maxWaitMs: 1_200_000, isPrediction, create, failOnExpiredOutput: true })).id, "take-0");
    // Past it (same run still failing to store it): fail clearly, never re-pay.
    ledgerRows.clear(); recordAged(55);
    await assert.rejects(startOrResumePrediction({ job, token: "t", modelId: "prunaai/p-video-2-pro-avatar", maxWaitMs: 1_200_000, isPrediction, create, failOnExpiredOutput: true }),
      /could not be stored before Replicate's output expired/);
    assert.equal(creates, 0);
    // Cheap images keep the old behaviour: regenerate.
    ledgerRows.clear(); recordAged(55);
    assert.equal((await startOrResumePrediction({ job, token: "t", modelId: "flux", maxWaitMs: 60_000, isPrediction, create })).id, "take-1");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

await test("a slow media transfer finishes; a stalled one fails with a readable reason", async () => {
  const { withTransferWatchdog } = await loadScriptModule("lib/video-workflow/transfer-watchdog.ts");
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const moving = await withTransferWatchdog({ label: "take transfer", idleMs: 60, maxMs: 2000 }, async ({ touch }) => {
    for (let i = 0; i < 6; i++) { await wait(30); touch(); }
    return "stored";
  });
  assert.equal(moving, "stored", "180ms total, but bytes kept moving");
  await assert.rejects(withTransferWatchdog({ label: "take transfer", idleMs: 50, maxMs: 2000 }, async ({ signal }) => {
    await new Promise((_, reject) => signal.addEventListener("abort", () => reject(new DOMException("The operation was aborted due to timeout", "TimeoutError"))));
  }), /take transfer stalled \(no data for/);
});

await test("a long wait pauses near the executor deadline instead of hitting the step timeout", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("should pause before polling"); };
  try {
    const running = { id: "p", status: "processing", output: null, error: null, urls: { get: "g", cancel: "c" } };
    await assert.rejects(
      runWithStepDeadline(Date.now() + 1_000, () => pollPrediction({
        prediction: running, token: "t", label: "Avatar", maxWaitMs: 900_000, intervalMs: 1,
        isPrediction: (v) => Boolean(v), job: { generationId: "gen", jobKey: "avatar:full" }, resumeReserveMs: 5_000,
      })),
      (error) => isStepPending(error),
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

await test("retried uploads get a new versioned key instead of overwriting cached media", async () => {
  assert.equal(versionedFilename("scene-01.webp", "abc/123"), "scene-01-abc123.webp");
  assert.equal(versionedFilename("voiceover.mp3", ""), "voiceover.mp3");
  const a = await contentVersion(new Uint8Array([1, 2, 3]));
  assert.equal(a, await contentVersion(new Uint8Array([1, 2, 3])));
  assert.notEqual(a, await contentVersion(new Uint8Array([1, 2, 4])));
});

await test("creators see a plain reason and a support code, never provider JSON", () => {
  const cases = [
    ["generate-image-scene-03 (generate_scene_image) failed: Replicate prediction failed: NSFW content detected", "content_filtered"],
    ["find-and-persist-stock-video-scene-02 failed: No stock video match found for this scene.", "stock_no_match"],
    ["wait-for-remotion-render failed: Lambda render failed: delayRender() timed out", "render_failed"],
    ['Replicate P-Video request failed: 500 {"detail":"internal"}', "provider_unavailable"],
    ["something unexpected", "generation_failed"],
  ];
  for (const [raw, code] of cases) {
    const message = userFacingFailureMessage(raw);
    assert.match(message, new RegExp(`\\(code: ${code}\\)$`));
    assert.doesNotMatch(message, /\{|generate_scene_image|remotion/i);
    assert.match(message, /credits have been refunded/);
  }
});

await test("caption fonts load only the unicode slices the captions use", () => {
  assert.deepEqual(parseUnicodeRanges("U+0B82-0BFA, U+20B9"), [[0x0b82, 0x0bfa], [0x20b9, 0x20b9]]);
  const info = { unicodeRanges: { tamil: "U+0B82-0BFA", latin: "U+0000-00FF", cjk: "U+4E00-9FFF" } };
  assert.deepEqual(subsetsForText(info, ["tamil", "latin", "cjk"], "கதை"), ["tamil"]);
  assert.deepEqual(subsetsForText(info, ["tamil", "latin", "cjk"], "Hi 物語"), ["latin", "cjk"]);
  assert.deepEqual(subsetsForText(info, ["tamil", "latin", "cjk"], "   "), []);
});

await test("render props reject impossible durations and keep every caption word visible", () => {
  const base = {
    aspect: "9:16", title: null, voiceAudioUrl: "", musicTrackId: null, musicAudioUrl: null,
    transcript: { text: "a b", languageCode: "en", modelId: "t", audioDurationSecs: 30,
      words: [{ text: "a", start: 1, end: 1.001, type: "word" }, { text: "b", start: 1.002, end: 2, type: "word" }] },
    scenes: [{ index: 1, voiceover: "a b", imagePrompt: "x", image: { url: "https://i/1.webp" }, video: null }],
    captionStyleId: "subtitle", targetDurationSeconds: 30,
  };
  const props = buildMainVideoInputProps(base);
  for (const word of props.captions.chunks.flatMap((chunk) => chunk.words)) {
    assert.ok(word.endFrame > word.startFrame, `${word.text} has no frame`);
  }
  assert.throws(() => buildMainVideoInputProps({ ...base, targetDurationSeconds: undefined }), /Invalid render duration/);
  assert.throws(() => buildMainVideoInputProps({ ...base, scenes: [{ ...base.scenes[0], image: null }] }), /No scene has a rendered/);
});

await test("every action the Cloudflare workflow sends is handled by the executor", async () => {
  const { readFile } = await import("node:fs/promises");
  const workflow = await readFile("workers/video-generation-workflow.ts", "utf8");
  const executor = await readFile("lib/video-workflow/executor.ts", "utf8");
  const sent = new Set([...workflow.matchAll(/action: "([a-z_]+)"/g)].map((m) => m[1]));
  const handled = new Set([...executor.matchAll(/case "([a-z_]+)":/g)].map((m) => m[1]));
  assert.ok(sent.size > 10);
  assert.deepEqual([...sent].filter((action) => !handled.has(action)), []);
});

await test("executor runs in its own Worker; the Next route stays a thin rollback path", async () => {
  const { readFile } = await import("node:fs/promises");
  const strip = (text) => text.replace(/^\s*\/\/.*$/gm, "");
  const route = await readFile("app/api/internal/video-workflow/step/route.ts", "utf8");
  const entry = await readFile("workers/video-executor.ts", "utf8");
  const workflow = await readFile("workers/video-generation-workflow.ts", "utf8");
  const workflowConfig = JSON.parse(strip(await readFile("wrangler.video-workflow.jsonc", "utf8")));
  const executorConfig = JSON.parse(strip(await readFile("wrangler.video-executor.jsonc", "utf8")));
  assert.match(route, /export const POST = handleExecutorRequest;/);
  assert.match(entry, /pathname !== "\/step"/);
  assert.match(entry, /handleExecutorRequest\(request\)/);
  // Binding preferred, public URL only when the binding is removed.
  assert.match(workflow, /const url = executor \? EXECUTOR_BINDING_URL : executorUrl\(env\);/);
  assert.deepEqual(workflowConfig.services, [{ binding: "VIDEO_EXECUTOR", service: executorConfig.name }]);
  assert.equal(executorConfig.workers_dev, false);
  assert.ok(executorConfig.compatibility_flags.includes("nodejs_compat"));
});

await test("deploy-order skew fails clearly instead of returning an undefined script", async () => {
  // Production 18/10: a workflow deployed ahead of its executor got
  // {ok:true, data:undefined} and later crashed on "reading 'title'".
  const { handleExecutorRequest } = await loadScriptModule("lib/video-workflow/executor.ts");
  const previousSecret = process.env.VIDEO_WORKFLOW_TRIGGER_SECRET;
  process.env.VIDEO_WORKFLOW_TRIGGER_SECRET = "skew-test";
  try {
    const response = await handleExecutorRequest(new Request("https://executor/step", {
      method: "POST", headers: { authorization: "Bearer skew-test" },
      body: JSON.stringify({ action: "future_action", payload: {} }),
    }));
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.ok, false);
    assert.equal(body.retriable, false, "retrying cannot teach an old executor a new action");
    assert.match(body.message, /Unknown executor action "future_action"; deploy the executor before the workflow/);
  } finally {
    if (previousSecret === undefined) delete process.env.VIDEO_WORKFLOW_TRIGGER_SECRET;
    else process.env.VIDEO_WORKFLOW_TRIGGER_SECRET = previousSecret;
  }
  const { readFile } = await import("node:fs/promises");
  const workflow = await readFile("workers/video-generation-workflow.ts", "utf8");
  assert.match(workflow, /if \(result\.data === undefined\) \{\s+return \{\s+ok: false,\s+retriable: false,/);
});

await test("executor builds use node resolution so the AWS SDK never ships its DOMParser XML parser", async () => {
  const { readFile } = await import("node:fs/promises");
  const pkg = JSON.parse(await readFile("package.json", "utf8"));
  for (const name of ["video-executor:dev", "video-executor:check", "video-executor:smoke", "video-executor:deploy"]) {
    assert.match(pkg.scripts[name], /^node scripts\/video-executor\.mjs /, `${name} must go through the build wrapper`);
  }
  const { EXECUTOR_BUILD_ENV, bundleProblems } = await import("../../scripts/video-executor.mjs");
  assert.deepEqual(EXECUTOR_BUILD_ENV, { WRANGLER_BUILD_PLATFORM: "node", WRANGLER_BUILD_CONDITIONS: "workerd" });
  const wrapper = await readFile("scripts/video-executor.mjs", "utf8");
  assert.match(wrapper, /command === "deploy"\) \{ await check\(\); await deploy\(extra\); \}/, "deploy must run the bundle check first");
  assert.match(wrapper, /runWrangler\(\["deploy", "--config", CONFIG, \.\.\.extra\], \{ env: EXECUTOR_BUILD_ENV \}\)/, "deploy keeps the node build env");

  // The check rejects the exact files behind the production failure.
  const { mkdtemp, writeFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = await mkdtemp(join(tmpdir(), "executor-bundle-"));
  try {
    await writeFile(join(dir, "video-executor.js"), "export default {}");
    const map = (sources, sourcesContent) => writeFile(join(dir, "video-executor.js.map"), JSON.stringify({ sources, sourcesContent }));
    await map(["node_modules/@aws-sdk/xml-builder/dist-es/xml-parser.browser.js", "node_modules/x/esm.mjs"],
      ["const p = new DOMParser();", "var r = createRequire(import.meta.url);"]);
    const problems = bundleProblems(dir);
    assert.ok(problems.some((p) => /xml-parser\.browser/.test(p)));
    assert.ok(problems.some((p) => /createRequire/.test(p)));
    await map(["node_modules/@aws-sdk/xml-builder/dist-cjs/index.js"], ["module.exports = parseXML;"]);
    assert.deepEqual(bundleProblems(dir), []);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

await test("env validation rejects flag combinations that fail every generation", () => {
  assert.equal(validateQualityEnvironment({}).valid, true);
  const strict = validateQualityEnvironment({ VIDEO_QA_REQUIRE_COMPLETE: "true", VIDEO_QA_FINAL_MODE: "enforce" });
  assert.equal(strict.valid, false);
  assert.match(strict.errors.join(" "), /rejects every generation/);
  assert.equal(validateQualityEnvironment({ VIDEO_QA_REQUIRE_COMPLETE: "true", VIDEO_QA_FINAL_MODE: "shadow" }).valid, true);
  assert.equal(validateQualityEnvironment({ VIDEO_SHOT_EDITING_ENABLED: "true", VIDEO_SCRIPT_PLANNING_ENABLED: "true",
    VIDEO_SCRIPT_ROLLOUT_ENABLED: "true", VIDEO_SCRIPT_CONTROL_MODEL: "x", OPENAI_SCRIPT_CONTROL_MODEL: "other" }).valid, false);
});

await test("allowed shot counts can always fill the narration within edit pacing", () => {
  // Hook <= 2s, ordinary shots <= 5s; reconciled narration runs at most 1.12x
  // the target (the last-resort render-tempo window in reconcile-narration.ts).
  for (const [seconds, [minShots]] of Object.entries(SHOT_RANGES)) {
    const longestEdit = 2 + (minShots - 1) * 5;
    assert.ok(longestEdit >= Number(seconds) * 1.12, `${seconds}s: ${minShots} shots reach only ${longestEdit}s`);
  }
});

console.log("Workflow error handling and Phase A/B/C/D regressions passed.");
