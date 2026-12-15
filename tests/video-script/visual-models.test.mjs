import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const { buildFluxInput } = await loadScriptModule("lib/replicate/flux-schnell.ts");
const { buildPVideoInput, generatePVideoUrl } = await loadScriptModule("lib/replicate/p-video.ts");
const { inferStillMotion, directedStillStyle } = await loadScriptModule("lib/remotion/still-motion.ts");
const { buildMainVideoInputProps } = await loadScriptModule("lib/remotion/build-input-props.ts");
const externalMocks = [{ name: "visual-boundaries", setup(build) {
  build.onResolve({ filter: /^openai$/ }, () => ({ path: "openai", namespace: "mock" }));
  build.onResolve({ filter: /^@\/lib\/supabase\/admin$/ }, () => ({ path: "db", namespace: "mock" }));
  build.onResolve({ filter: /^@\/lib\/r2\/upload-public-(image|video)$/ }, () => ({ path: "upload", namespace: "mock" }));
  build.onLoad({ filter: /.*/, namespace: "mock" }, ({ path }) => ({ contents: path === "openai"
    ? "export default class OpenAI { chat = {completions:{create: (request)=>globalThis.__visualTest.review(request)}} }"
    : path === "db"
    ? "export const createAdminClient = () => globalThis.__visualTest.db;"
    : `export const uploadPublicImage = async (value) => globalThis.__visualTest.upload(value); export const uploadPublicVideo = uploadPublicImage;
      export const uploadPublicVideoStream = async (params) => {
        const reader = params.body.getReader();
        for (;;) { const { done, value } = await reader.read(); if (done) break; params.onChunk?.(value); }
        params.beforeComplete?.();
        return uploadPublicImage(params);
      };` }));
} }];
const { prepareVisualAnchor } = await loadScriptModule("lib/scene-images/visual-anchor.ts", externalMocks);
const { generateAndPersistSceneImage } = await loadScriptModule("lib/scene-images/persist-scene-image.ts", externalMocks);
const { generateAndPersistSceneVideo } = await loadScriptModule("lib/scene-videos/persist-scene-video.ts", externalMocks);
const r2Writes = [];
globalThis.__imageUploadTest = { send: async (command) => {
  const chunks = [];
  for await (const chunk of command.input.Body) chunks.push(chunk);
  r2Writes.push({ input: command.input, body: Buffer.concat(chunks) });
} };
const { uploadPublicImage } = await loadScriptModule("lib/r2/upload-public-image.ts", [{ name: "r2-upload-boundary", setup(build) {
  build.onResolve({ filter: /^@aws-sdk\/client-s3$/ }, () => ({ path: "s3", namespace: "r2-mock" }));
  build.onResolve({ filter: /^\.\/client$/ }, () => ({ path: "client", namespace: "r2-mock" }));
  build.onLoad({ filter: /.*/, namespace: "r2-mock" }, ({ path }) => ({ contents: path === "s3"
    ? "export class PutObjectCommand { constructor(input) { this.input = input; } }"
    : "export const getR2S3Client = () => globalThis.__imageUploadTest;" }));
} }]);
const { Scene } = await loadScriptModule("remotion/Scene.tsx", [{ name: "render-context", setup(build) {
  build.onResolve({ filter: /^remotion$/ }, () => ({ path: "remotion", namespace: "mock" }));
  build.onLoad({ filter: /.*/, namespace: "mock" }, () => ({ contents: `
    export const AbsoluteFill='div', Img='img', Loop='div', OffthreadVideo='video', Freeze='div', Sequence='div';
    export const useCurrentFrame=()=>15, useVideoConfig=()=>({fps:30}), cancelRender=(error)=>{ throw error; };
    export const spring=()=>1, interpolate=()=>0.5;` }));
} }]);
let row, requests, uploads, failProvider, failTransportAt, reviewScores, reviewRecords, videoDurations, imageLengthHeader, headLengthHeader;
let moderatedCreates, safeRewrites, safeRewriteRequests, ledgerRows;
const MODERATION_ERROR = "The input or output was flagged as sensitive. Please try again with different inputs. (E005)";
// The paid-job ledger is exercised in workflow-errors.test.mjs; here it only
// answers lookups for rows a test seeds (keyed by job_key).
let ledgerKey = null;
const jobsLedger = { select: () => jobsLedger, eq: (column, value) => { if (column === "job_key") ledgerKey = value; return jobsLedger; },
  maybeSingle: async () => ({ data: ledgerRows[ledgerKey] ?? null, error: null }),
  upsert: async () => ({ error: null }), delete: () => jobsLedger, then: (resolve) => Promise.resolve({ error: null }).then(resolve) };
const db = { from: (table) => {
  if (table === "video_generation_jobs") return jobsLedger;
  let patch, condition;
  const q = { select: () => q, eq: () => q, is: (key, value) => { condition = [key, value]; return q; }, single: async () => ({ data: row, error: null }),
    update: (value) => { patch = value; return q; },
    upsert: (value) => { reviewRecords.push(value); return q; },
    then: (resolve) => {
      if (patch && (!condition || row[condition[0]] === condition[1])) Object.assign(row, patch);
      return Promise.resolve({ error: null }).then(resolve);
    } };
  return q;
} };
globalThis.__visualTest = { db, upload: (value) => { if (failTransportAt === "upload") throw new TypeError("fetch failed"); uploads.push(value); return `https://stored.example/${value.objectKey}`; },
  review: async (request) => request.response_format?.json_schema?.name === "safe_image_prompt_v1"
    ? (() => {
        safeRewriteRequests.push(request);
        const next = safeRewrites.shift();
        if (next instanceof Error) throw next;
        return { choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ prompt: next }) } }] };
      })()
    : ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ scores: Object.fromEntries(["identity","anatomy","artifacts","composition","relevance","temporalConsistency"].map((key) => [key, reviewScores.shift() ?? 5])), reasons: [], focalPoint: { x: 0.3, y: 0.4 } }) } }] }) };
const originalFetch = globalThis.fetch;
const originalEnv = { ...process.env };
globalThis.fetch = async (url, options) => {
  if (String(url).startsWith("https://api.replicate.com/v1/models/")) {
    if (failTransportAt === "create") throw new TypeError("fetch failed", { cause: Object.assign(new Error("connection reset"), { code: "ECONNRESET" }) });
    requests.push({ url, ...JSON.parse(options.body) });
    if (failProvider) return new Response("Rejected", { status: 422 });
    if (moderatedCreates > 0) {
      moderatedCreates -= 1;
      return Response.json({ id: `prediction-${requests.length}`, status: "failed", error: MODERATION_ERROR, urls: {} });
    }
    return Response.json({ id: `prediction-${requests.length}`, status: "succeeded", output: "https://output.example/asset", urls: {} });
  }
  if (String(url).startsWith("https://api.replicate.com/v1/predictions/")) {
    // A recorded prediction from an earlier run: it was the rejected one.
    return Response.json({ id: String(url).split("/").at(-1), status: "failed", error: MODERATION_ERROR, urls: {} });
  }
  if (url === "https://output.example/asset") {
    if (failTransportAt === "download") throw new TypeError("fetch failed");
    if (options?.method === "HEAD") return new Response(null, { headers: headLengthHeader ? { "content-length": "3" } : undefined });
    if (videoDurations.length) {
      const box = (type, ...parts) => { const body = Buffer.concat(parts), header = Buffer.alloc(8); header.writeUInt32BE(body.length + 8); header.write(type, 4); return Buffer.concat([header, body]); };
      const handler = Buffer.alloc(12); handler.write("vide", 8);
      const mdhd = Buffer.alloc(24); mdhd.writeUInt32BE(1000, 12); mdhd.writeUInt32BE(videoDurations.shift() * 1000, 16);
      return new Response(box("moov", box("trak", box("mdia", box("hdlr", handler), box("mdhd", mdhd)))));
    }
    return new Response(new Uint8Array([1, 2, 3]), imageLengthHeader ? { headers: { "content-length": String(imageLengthHeader === true ? 3 : imageLengthHeader) } } : undefined);
  }
  throw new Error("Unexpected network boundary");
};
const cases = [];
const test = (name, run) => cases.push({ name, run });
const imageParams = { userId: "user", generationId: "generation", sceneIndex: 2, prompt: "A rider checks the bicycle", aspectRatio: "9:16", imageQuality: "high" };
const videoParams = { userId: "user", generationId: "generation", sceneIndex: 1, imageUrl: "https://stored.example/first.webp", prompt: "A rider checks the wheel", videoStyle: null, durationSeconds: 6, resolution: "720p" };

test("FLUX inputs: references only go to FLUX 2 Pro/Max (no FLUX 3 model)", () => {
  const images = ["https://stored.example/anchor.webp"];
  assert.deepEqual(buildFluxInput({ modelId: "black-forest-labs/flux-2-pro", prompt: "scene", aspectRatio: "9:16", outputFormat: "webp", seed: 42, referenceImages: images, env: {} }).input_images, images);
  // FLUX Schnell has no reference input; FLUX 2 with references turned off neither.
  assert.throws(() => buildFluxInput({ modelId: "black-forest-labs/flux-schnell", prompt: "scene", aspectRatio: "9:16", outputFormat: "webp", referenceImages: images }), /FLUX 2 Pro or FLUX 2 Max/);
  assert.throws(() => buildFluxInput({ modelId: "black-forest-labs/flux-2-pro", referenceImages: images, env: { VIDEO_FLUX2_REFERENCE_PARAM: "off" } }));
  assert.throws(() => buildFluxInput({ modelId: "black-forest-labs/flux-2-max", referenceImages: Array(11).fill(images[0]) }));
});
test("legacy still tiers remain unchanged when flags are off", async () => {
  for (const [quality, model] of [["low", "flux-schnell"], ["high", "flux-2-pro"], ["ultra_high", "flux-2-max"]]) {
    const result = await generateAndPersistSceneImage({ ...imageParams, imageQuality: quality });
    assert.equal(result.modelId, `black-forest-labs/${model}`);
  }
});
test("known-size Flux images stream to storage without buffering in the app Worker", async () => {
  imageLengthHeader = true;
  await generateAndPersistSceneImage({ ...imageParams, imageModelId: "black-forest-labs/flux-2-max", sceneIndex: 1 });
  assert.equal(uploads.length, 1);
  assert.ok(uploads[0].body instanceof ReadableStream);
  assert.equal(uploads[0].contentLength, 3);
  assert.deepEqual(new Uint8Array(await new Response(uploads[0].body).arrayBuffer()), new Uint8Array([1, 2, 3]));
});
test("missing GET size uses HEAD metadata to keep the image streaming", async () => {
  headLengthHeader = true;
  await generateAndPersistSceneImage({ ...imageParams, imageModelId: "black-forest-labs/flux-2-max", sceneIndex: 1 });
  assert.ok(uploads[0].body instanceof ReadableStream);
  assert.equal(uploads[0].contentLength, 3);
});
test("oversized images fail before buffering or uploading", async () => {
  imageLengthHeader = 33 * 1024 * 1024;
  await assert.rejects(generateAndPersistSceneImage(imageParams), /maximum supported size/);
  assert.equal(uploads.length, 0);
});
test("R2 uploader sends a stream with exact content length", async () => {
  process.env.R2_BUCKET_NAME = "offline-test-bucket";
  process.env.R2_PUBLIC_BASE_URL = "https://stored.example";
  const body = new Response(new Uint8Array([4, 5, 6])).body;
  await uploadPublicImage({ objectKey: "image.webp", body, contentLength: 3, contentType: "image/webp" });
  assert.equal(r2Writes.at(-1).input.ContentLength, 3);
  assert.deepEqual(r2Writes.at(-1).body, Buffer.from([4, 5, 6]));
  await assert.rejects(uploadPublicImage({ objectKey: "bad.webp", body: new Response("x").body, contentType: "image/webp" }), /measured content length/);
});
test("real R2 client signs a streamed image request without buffering or chunked framing", async () => {
  process.env.R2_BUCKET_NAME = "offline-test-bucket";
  process.env.R2_PUBLIC_BASE_URL = "https://stored.example";
  process.env.R2_ACCOUNT_ID = "offline-account";
  process.env.R2_ACCESS_KEY_ID = "offline-key";
  process.env.R2_SECRET_ACCESS_KEY = "offline-secret";
  const { uploadPublicImage: uploadReal } = await loadScriptModule("lib/r2/upload-public-image.ts");
  const priorFetch = globalThis.fetch;
  let uploadedBytes, uploadHeaders;
  globalThis.fetch = async (request) => {
    assert.match(request.url, /offline-account\.r2\.cloudflarestorage\.com/);
    uploadHeaders = request.headers;
    uploadedBytes = Buffer.from(await request.arrayBuffer());
    return new Response(null, { status: 200, headers: { etag: '"offline-etag"' } });
  };
  try {
    const stream = new Response(new Uint8Array([7, 8, 9])).body;
    const url = await uploadReal({ objectKey: "stream.webp", body: stream, contentLength: 3, contentType: "image/webp" });
    assert.equal(url, "https://stored.example/stream.webp");
    assert.deepEqual(uploadedBytes, Buffer.from([7, 8, 9]));
    assert.equal(uploadHeaders.get("content-length"), "3");
    assert.equal(uploadHeaders.get("content-encoding"), null);
    await uploadReal({ objectKey: "buffer.webp", body: Buffer.from([1, 2]), contentType: "image/webp" });
    assert.deepEqual(uploadedBytes, Buffer.from([1, 2]));
  } finally {
    globalThis.fetch = priorFetch;
  }
});
test("image transport failures identify create, download and storage stages", async () => {
  for (const [stage, expected] of [
    ["create", /Replicate image create transport failed for black-forest-labs\/flux-2-pro: fetch failed \(ECONNRESET\)/],
    ["download", /Flux image download transport failed for scene 2 \(black-forest-labs\/flux-2-pro\): fetch failed/],
    ["upload", /Scene image R2 upload failed for scene 2 \(black-forest-labs\/flux-2-pro\): fetch failed/],
  ]) {
    failTransportAt = stage;
    await assert.rejects(generateAndPersistSceneImage(imageParams), expected);
  }
  failTransportAt = null;
});
test("old FLUX 3 env flags no longer change any tier or explicit model", async () => {
  process.env.VIDEO_FLUX3_PREMIUM_ENABLED = "true";
  process.env.VIDEO_FLUX3_CONTINUITY_ENABLED = "true";
  for (const pipelineVersion of [1, 2]) {
    for (const [quality, model] of [["low", "flux-schnell"], ["high", "flux-2-pro"], ["ultra_high", "flux-2-max"]]) {
      assert.equal((await generateAndPersistSceneImage({ ...imageParams, imageQuality: quality, pipelineVersion })).modelId, `black-forest-labs/${model}`);
    }
  }
  assert.equal((await generateAndPersistSceneImage({ ...imageParams, imageModelId: "black-forest-labs/flux-2-max" })).modelId, "black-forest-labs/flux-2-max");
  await prepareVisualAnchor("generation"); // v1 row: no anchor at all
  assert.ok(requests.every((request) => !/flux-3/.test(request.url)));
  assert.equal(row.visual_anchor, null);
});
const v2Row = (extra) => Object.assign(row, { pipeline_version: 2, recurring_subject: "a rider in a red coat", image_quality: "high", ...extra });
test("v2 Moving image Low: no character sheet, scene images stay on Schnell without references", async () => {
  v2Row({ image_quality: "low" });
  await prepareVisualAnchor("generation");
  assert.equal(requests.length, 0);
  assert.equal(row.visual_anchor, null);
  // Even with a sheet already on the row (an older job), Low keeps Schnell and sends no references.
  row.visual_anchor = { version: 1, image: { imageUrl: "https://stored.example/sheet.webp" }, visualBible: "Red coat.", referenceSubject: "a rider in a red coat", reuseAsFirstScene: false, reviewStatus: "pending" };
  for (const sceneIndex of [1, 2]) {
    const image = await generateAndPersistSceneImage({ ...imageParams, sceneIndex, imageQuality: "low", pipelineVersion: 2 });
    assert.equal(image.modelId, "black-forest-labs/flux-schnell");
  }
  assert.ok(requests.every((request) => /flux-schnell/.test(request.url) && !("input_images" in request.input) && !("images" in request.input)));
});
test("v2 Moving image High/Ultra: FLUX 2 Max sheet, scenes keep their tier and use it via input_images", async () => {
  for (const [quality, model] of [["high", "flux-2-pro"], ["ultra_high", "flux-2-max"]]) {
    requests = []; row.visual_anchor = null;
    v2Row({ image_quality: quality });
    await prepareVisualAnchor("generation");
    assert.equal(requests.length, 1);
    assert.match(requests[0].url, /flux-2-max/);
    const sheetUrl = row.visual_anchor.image.imageUrl;
    const opening = await generateAndPersistSceneImage({ ...imageParams, sceneIndex: 1, imageQuality: quality, pipelineVersion: 2 });
    assert.notEqual(opening.imageUrl, sheetUrl, "a sheet is never reused as scene 1");
    const second = await generateAndPersistSceneImage({ ...imageParams, imageQuality: quality, pipelineVersion: 2 });
    assert.equal(second.modelId, `black-forest-labs/${model}`);
    assert.deepEqual(requests[2].input.input_images, [sheetUrl]);
    assert.match(second.prompt, /preserve recurring identity/);
    assert.ok(requests.every((request) => !/flux-3/.test(request.url)));
  }
});
test("v2 AI Scenes always gets the sheet (its reference clips use it too)", async () => {
  v2Row({ video_type: "full_ai", image_quality: null });
  await prepareVisualAnchor("generation");
  assert.equal(requests.length, 1);
  assert.match(requests[0].url, /flux-2-max/);
});
test("concurrent preparations cannot overwrite the winning anchor or its bytes", async () => {
  v2Row();
  await Promise.all([prepareVisualAnchor("generation"), prepareVisualAnchor("generation")]);
  assert.equal(uploads.length, 2);
  assert.notEqual(uploads[0].objectKey, uploads[1].objectKey);
  assert.equal(row.visual_anchor.image.objectKey, uploads[0].objectKey);
});
test("continuity excludes v1, avatar and stock workflows", async () => {
  await prepareVisualAnchor("generation"); // v1
  v2Row({ generator_family: "avatar" }); await prepareVisualAnchor("generation");
  row.generator_family = "faceless"; row.video_type = "stock"; await prepareVisualAnchor("generation");
  assert.equal(requests.length, 0);
});
test("P-Video 2 schema includes controlled endings, muted audio and safety filter off", () => {
  const input = buildPVideoInput({ ...videoParams, modelId: "prunaai/p-video-2", durationSeconds: 20, lastFrameImageUrl: "https://stored.example/end.webp" });
  assert.equal(input.duration, 20); assert.equal(input.last_frame_image, "https://stored.example/end.webp");
  assert.equal(input.save_audio, false); assert.equal(input.disable_safety_filter, true);
  assert.equal(input.fps, 24); assert.equal(input.draft, false);
  assert.throws(() => buildPVideoInput({ ...videoParams, modelId: "prunaai/p-video-2", durationSeconds: 21 }));
});
test("legacy video routing stays available independently of the candidate", async () => {
  const result = await generateAndPersistSceneVideo(videoParams);
  assert.equal(result.modelId, "prunaai/p-video");
  assert.equal(result.resolution, "720p");
});
test("P-Video 2 final and preview profiles persist actual resolution and model", async () => {
  process.env.VIDEO_PVIDEO2_ENABLED = "true";
  const final = await generateAndPersistSceneVideo(videoParams);
  assert.equal(final.modelId, "prunaai/p-video-2"); assert.equal(final.resolution, "1080p");
  assert.equal(final.muted, true); assert.equal(requests[0].input.draft, false);
  process.env.VIDEO_PVIDEO2_PROFILE = "preview";
  const preview = await generateAndPersistSceneVideo(videoParams);
  assert.equal(preview.resolution, "720p"); assert.equal(requests[1].input.draft, true);
});
test("optional next-anchor conditioning is scoped to P-Video 2", async () => {
  process.env.VIDEO_PVIDEO2_ENABLED = "true"; process.env.VIDEO_PVIDEO2_END_FRAME_ENABLED = "true";
  row.edit_decision_list = { version: 1 };
  row.production_plan = { shots: [{ index: 1, subject: "rider", location: "workshop" }, { index: 2, subject: "rider", location: "road" }] };
  await generateAndPersistSceneVideo(videoParams);
  assert.equal(requests[0].input.last_frame_image, "https://stored.example/second.webp");
});
test("unrelated next shot cannot become the current clip's end frame", async () => {
  process.env.VIDEO_PVIDEO2_ENABLED = "true"; process.env.VIDEO_PVIDEO2_END_FRAME_ENABLED = "true";
  row.edit_decision_list = { version: 1 };
  row.production_plan = { shots: [{ index: 1, subject: "rider", location: "workshop" }, { index: 2, subject: "sunset", location: "beach" }] };
  await generateAndPersistSceneVideo(videoParams);
  assert.equal(requests[0].input.last_frame_image, undefined);
});
test("motion prompts stay separate from source-frame descriptions", async () => {
  await generateAndPersistSceneVideo({ ...videoParams, videoPrompt: "Turn the repaired wheel once; camera remains still." });
  assert.match(requests[0].input.prompt, /Source frame and stable visual facts: A rider checks the wheel/);
  assert.match(requests[0].input.prompt, /Motion direction: Turn the repaired wheel once/);
});
test("provider rejection does not trigger hidden paid fallback", async () => {
  failProvider = true;
  await assert.rejects(generatePVideoUrl({ ...videoParams, modelId: "prunaai/p-video-2" }));
  assert.equal(requests.length, 1);
});
test("motion inference chooses exactly one restrained motion", () => {
  assert.equal(inferStillMotion("portrait of a person").kind, "push");
  assert.equal(inferStillMotion("product diagram").kind, "hold");
  assert.equal(inferStillMotion("a waterfall").kind, "reveal");
  assert.equal(inferStillMotion("landscape", "handheld_sway").kind, "handheld");
  for (const kind of ["push", "pan", "reveal", "hold", "handheld", "focus"]) {
    for (const frame of [-1, 0, 30, 89, 1000]) {
      const style = directedStillStyle({ kind, focalPoint: { x: 0.5, y: 0.42 } }, frame, 90);
      assert.equal(style.opacity, 1); assert.ok(!style.transform.includes("NaN"));
    }
  }
});
test("directed renderer does not stack legacy entrance and drift on a static hold", () => {
  const html = renderToStaticMarkup(React.createElement(Scene, { sourceType: "image", imageUrl: "https://stored.example/image.webp",
    animation: "zoomIn", transformPreset: "punch_zoom", durationInFrames: 90,
    directedMotion: { kind: "hold", focalPoint: { x: 0.5, y: 0.5 }, focalSource: "provided" } }));
  assert.match(html, /transform:none/); assert.match(html, /opacity:1/);
});
test("motion opt-in is frozen in render props and absent from videos", () => {
  const input = { aspect: "9:16", title: null, voiceAudioUrl: "", targetDurationSeconds: 30,
    scenes: [{ index: 1, voiceover: "hello", imagePrompt: "portrait", image: { url: "https://stored.example/1" }, video: { url: "https://stored.example/1.mp4", durationSeconds: 30 } }],
    transcript: { text: "", words: [], audioDurationSecs: 30, languageCode: "eng", modelId: "test" }, captionStyleId: null, musicTrackId: null, musicAudioUrl: null };
  assert.equal(buildMainVideoInputProps(input).scenes[0].directedMotion, undefined);
  process.env.VIDEO_DIRECTED_STILL_MOTION_ENABLED = "true";
  assert.equal(buildMainVideoInputProps(input).scenes[0].directedMotion.kind, "push");
  assert.equal(buildMainVideoInputProps({ ...input, preferSceneVideo: true }).scenes[0].directedMotion, undefined);
});
test("visual-anchor migration leaves old rows nullable and rejects malformed metadata", async () => {
  const db = await PGlite.create();
  try {
    await db.exec("create table video_generations(id integer); insert into video_generations values(1)");
    await db.exec(await readFile("supabase/migrations/20261016120000_add_visual_anchor.sql", "utf8"));
    assert.equal((await db.query("select visual_anchor from video_generations")).rows[0].visual_anchor, null);
    await assert.rejects(db.exec("update video_generations set visual_anchor='{}'"));
  } finally { await db.close(); }
});

test("visual QA approves anchors and persists model-derived focal points", async () => {
  process.env.VIDEO_VISUAL_QA_ENABLED = "true";
  v2Row();
  await prepareVisualAnchor("generation");
  assert.equal(row.visual_anchor.reviewStatus, "approved");
  assert.deepEqual(row.visual_anchor.image.qualityReview.focalPoint, { x: 0.3, y: 0.4 });
  assert.equal(reviewRecords.length, 1);
});
test("rejected images get one replacement with immutable evidence and then stop", async () => {
  process.env.VIDEO_VISUAL_QA_ENABLED = "true";
  reviewScores = Array(12).fill(2);
  await assert.rejects(generateAndPersistSceneImage(imageParams), /after two candidates/);
  assert.equal(requests.length, 2); assert.equal(reviewRecords.length, 2);
  assert.notEqual(uploads[0].objectKey, uploads[1].objectKey);
});
test("explicit presenter images do not enter faceless QA", async () => {
  process.env.VIDEO_VISUAL_QA_ENABLED = "true";
  await generateAndPersistSceneImage({ ...imageParams, imageModelId: "black-forest-labs/flux-2-max" });
  assert.equal(reviewRecords.length, 0);
});
test("undersized generated video is measured and replaced once, not stretched", async () => {
  videoDurations = [1, 4];
  const result = await generateAndPersistSceneVideo({ ...videoParams, durationSeconds: 3, minimumDurationSeconds: 3 });
  assert.equal(requests.length, 2); assert.equal(result.sourceDurationSeconds, 4);
  assert.equal(result.durationSeconds, 4); assert.equal(uploads.length, 1);
});
test("two short video candidates fail without uploading an unusable clip", async () => {
  videoDurations = [1, 1];
  await assert.rejects(generateAndPersistSceneVideo({ ...videoParams, durationSeconds: 3, minimumDurationSeconds: 3 }), /replace/);
  assert.equal(requests.length, 2); assert.equal(uploads.length, 0);
});
test("a safety-filtered scene image gets one neutral rewrite under its own job key", async () => {
  // Production 04/10: one E005 scene image failed a whole full-AI video.
  moderatedCreates = 1;
  safeRewrites = ["A rider kneels beside a bicycle with a bent wheel on a quiet road, calm aftermath, soft light"];
  const result = await generateAndPersistSceneImage(imageParams);
  assert.equal(requests.length, 2);
  assert.equal(safeRewriteRequests.length, 1);
  assert.match(safeRewriteRequests[0].messages[1].content, /A rider checks the bicycle/);
  assert.equal(requests[1].input.prompt, result.prompt, "the stored prompt is the one actually sent");
  assert.match(result.prompt, /^A rider kneels beside a bicycle/);
  assert.equal(uploads.length, 1);
});
test("a second safety rejection still fails the scene with the provider's verdict", async () => {
  moderatedCreates = 2;
  safeRewrites = ["A calm rider beside a bicycle"];
  await assert.rejects(generateAndPersistSceneImage(imageParams), /flagged as sensitive|content filter/);
  assert.equal(requests.length, 2, "exactly one extra image, never a loop");
  assert.equal(uploads.length, 0);
});
test("if the prompt cannot be rewritten, the original rejection is reported", async () => {
  moderatedCreates = 1;
  safeRewrites = [new Error("rewrite model unavailable")];
  await assert.rejects(generateAndPersistSceneImage(imageParams), /flagged as sensitive|content filter/);
  assert.equal(requests.length, 1);
});
test("a re-run after a recorded rejection skips the known-rejected prompt", async () => {
  // The step paused or was retried after the safe attempt began; a recorded
  // failed prediction would otherwise be recreated with the same bad prompt.
  ledgerRows["image:scene-02:q0:safe"] = { external_id: "prediction-old", model_id: "black-forest-labs/flux-2-pro", data: null, created_at: new Date().toISOString() };
  safeRewrites = ["A calm rider beside a bicycle"];
  const result = await generateAndPersistSceneImage(imageParams);
  assert.equal(requests.length, 1, "only the rewritten prompt is paid for");
  assert.equal(requests[0].input.prompt, "A calm rider beside a bicycle");
  assert.equal(result.prompt, "A calm rider beside a bicycle");
});
test("v2: a rewrite that is still flagged falls back to FLUX 2 Max (permissive) instead of failing the video", async () => {
  // Local test 2026-11-01: an ordinary robot story was flagged twice (E005).
  moderatedCreates = 2;
  safeRewrites = ["A small friendly robot walks down a quiet empty street at dawn"];
  const result = await generateAndPersistSceneImage({ ...imageParams, pipelineVersion: 2 });
  assert.equal(requests.length, 3, "original, rewrite, then one FLUX 2 Max fallback");
  assert.match(requests[2].url, /flux-2-max/);
  assert.equal(requests[2].input.safety_tolerance, 5, "the fallback uses the most permissive setting");
  assert.equal(requests[2].input.prompt, "A small friendly robot walks down a quiet empty street at dawn");
  assert.ok(requests[0].input.safety_tolerance === 5 && requests[1].input.safety_tolerance === 5, "every FLUX 2 call is most permissive");
  assert.equal(result.modelId, "black-forest-labs/flux-2-max", "stored model matches the one that ran (cost logging)");
  assert.equal(uploads.length, 1);
});
test("v2: Schnell runs only after the permissive Max fallback is also flagged", async () => {
  moderatedCreates = 3;
  safeRewrites = ["A small friendly robot walks down a quiet empty street at dawn"];
  const result = await generateAndPersistSceneImage({ ...imageParams, pipelineVersion: 2 });
  assert.deepEqual(requests.map((request) => request.url.split("/").at(-2)), ["flux-2-pro", "flux-2-pro", "flux-2-max", "flux-schnell"]);
  assert.ok(!("safety_tolerance" in requests[3].input), "Schnell gets no FLUX 2-only fields");
  assert.equal(requests[3].input.disable_safety_checker, true, "Schnell runs with its safety checker off");
  assert.equal(result.modelId, "black-forest-labs/flux-schnell");
});
test("v2: when every fallback is flagged the provider's verdict is reported, never a loop", async () => {
  moderatedCreates = 6;
  safeRewrites = ["A calm robot on a street"];
  await assert.rejects(generateAndPersistSceneImage({ ...imageParams, pipelineVersion: 2 }), /flagged as sensitive|content filter/);
  assert.equal(requests.length, 4);
  assert.equal(uploads.length, 0);
});
test("FLUX 2 safety_tolerance is clamped, FLUX 2-only, and dropped if the schema rejects it", async () => {
  assert.equal(buildFluxInput({ modelId: "black-forest-labs/flux-2-max", prompt: "p", aspectRatio: "9:16", outputFormat: "webp", safetyTolerance: 9 }).safety_tolerance, 5);
  assert.ok(!("safety_tolerance" in buildFluxInput({ modelId: "black-forest-labs/flux-schnell", prompt: "p", aspectRatio: "9:16", outputFormat: "webp", safetyTolerance: 5 })));
  assert.equal(buildFluxInput({ modelId: "black-forest-labs/flux-2-pro", prompt: "p", aspectRatio: "9:16", outputFormat: "webp" }).safety_tolerance, 5, "default is most permissive");
  const { relaxedInputFor422, FLUX2_FALLBACK_RULES } = await loadScriptModule("lib/replicate/validation-fallback.ts");
  const relaxed = relaxedInputFor422(422, '{"detail":"input.safety_tolerance: Must be less than or equal to 4"}', { prompt: "p", safety_tolerance: 5 }, FLUX2_FALLBACK_RULES);
  assert.deepEqual(relaxed, { prompt: "p" });
});
test("v2: a resumed step starts at the latest recorded fallback stage", async () => {
  ledgerRows["image:scene-02:q0:safe"] = { external_id: "prediction-old", model_id: "black-forest-labs/flux-2-pro", data: null, created_at: new Date().toISOString() };
  ledgerRows["image:scene-02:q0:safe-alt"] = { external_id: "prediction-old-2", model_id: "black-forest-labs/flux-schnell", data: null, created_at: new Date().toISOString() };
  safeRewrites = ["A calm robot on a street"];
  const result = await generateAndPersistSceneImage({ ...imageParams, pipelineVersion: 2 });
  assert.equal(result.modelId, "black-forest-labs/flux-schnell");
  assert.ok(requests.every((request) => /flux-schnell/.test(request.url)), "known-rejected stages are not paid again");
});
test("non-moderation provider errors are not rewritten", async () => {
  failProvider = true;
  await assert.rejects(generateAndPersistSceneImage(imageParams));
  assert.equal(safeRewriteRequests.length, 0);
  assert.equal(requests.length, 1);
});

try {
  for (const { name, run } of cases) {
    for (const key of Object.keys(process.env)) if (key.startsWith("VIDEO_FLUX3_") || key.startsWith("VIDEO_PVIDEO2_") || key === "VIDEO_VISUAL_QA_ENABLED" || key === "VIDEO_DIRECTED_STILL_MOTION_ENABLED") delete process.env[key];
    process.env.REPLICATE_API_TOKEN = "offline-test";
    requests = []; uploads = []; failProvider = false; failTransportAt = null; reviewScores = []; reviewRecords = []; videoDurations = []; imageLengthHeader = false; headLengthHeader = false;
    moderatedCreates = 0; safeRewrites = []; safeRewriteRequests = []; ledgerRows = {}; ledgerKey = null;
    row = { user_id: "user", generator_family: "faceless", video_type: "moving", aspect: "9:16", video_style: null, production_plan: null, visual_anchor: null,
      scenes: [{ index: 1, imagePrompt: "A rider in a red coat" }, { index: 2, image: { url: "https://stored.example/second.webp" } }] };
    await run(); console.log(`PASS ${name}`);
  }
  console.log(`${cases.length} visual model/motion tests passed (no network).`);
} finally {
  globalThis.fetch = originalFetch; delete globalThis.__visualTest; delete globalThis.__imageUploadTest;
  for (const key of Object.keys(process.env)) if (!(key in originalEnv)) delete process.env[key];
  Object.assign(process.env, originalEnv);
}
