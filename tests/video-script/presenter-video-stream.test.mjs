import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const calls = [];
globalThis.__presenterVideoStreamTest = { client: { send: async (command) => {
  calls.push({ name: command.constructor.name, input: command.input });
  if (command.constructor.name === "CreateMultipartUploadCommand") return { UploadId: "upload-1" };
  if (command.constructor.name === "UploadPartCommand") return { ETag: `etag-${command.input.PartNumber}` };
  return {};
} } };
const mocks = [{ name: "r2-client", setup(build) {
  build.onResolve({ filter: /^(?:@\/lib\/r2\/client|\.\/client)$/ }, () => ({ path: "r2-client", namespace: "r2-test" }));
  build.onLoad({ filter: /.*/, namespace: "r2-test" }, () => ({
    contents: "export const getR2S3Client = () => globalThis.__presenterVideoStreamTest.client;",
  }));
} }];
const { persistPresenterVideo } = await loadScriptModule("lib/scene-videos/persist-presenter-video.ts", mocks);
const originalFetch = globalThis.fetch;
const oldBucket = process.env.R2_BUCKET_NAME;
const oldPublicBase = process.env.R2_PUBLIC_BASE_URL;
process.env.R2_BUCKET_NAME = "test-bucket";
process.env.R2_PUBLIC_BASE_URL = "https://media.example.com";

function box(type, body) {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(body.length + 8);
  header.write(type, 4);
  return Buffer.concat([header, body]);
}
function video(seconds, payloadBytes) {
  const handler = Buffer.alloc(12);
  handler.write("vide", 8);
  const mdhd = Buffer.alloc(24);
  mdhd.writeUInt32BE(1000, 12);
  mdhd.writeUInt32BE(seconds * 1000, 16);
  return Buffer.concat([
    box("mdat", Buffer.alloc(payloadBytes)),
    box("moov", box("trak", box("mdia", Buffer.concat([box("hdlr", handler), box("mdhd", mdhd)])))),
  ]);
}
function mockDownload(bytes) {
  let offset = 0;
  globalThis.fetch = async () => new Response(new ReadableStream({
    pull(controller) {
      if (offset === bytes.length) return controller.close();
      const end = Math.min(bytes.length, offset + 64 * 1024);
      controller.enqueue(bytes.subarray(offset, end));
      offset = end;
    },
  }));
}

try {
  mockDownload(video(10, 9 * 1024 * 1024));
  const result = await persistPresenterVideo({
    sourceUrl: "https://provider.example.com/video.mp4",
    objectKey: "videos/generation/avatar.mp4",
    label: "Avatar",
    speechDurationSeconds: 9.5,
    targetDurationSeconds: 10,
  });
  assert.equal(result.sourceDurationSeconds, 10);
  assert.equal(result.videoUrl, "https://media.example.com/videos/generation/avatar.mp4");
  const parts = calls.filter((call) => call.name === "UploadPartCommand");
  assert.equal(parts.length, 2);
  assert.equal(parts[0].input.Body.byteLength, 8 * 1024 * 1024);
  assert.ok(parts[1].input.Body.byteLength < 8 * 1024 * 1024);
  assert.equal(calls.at(-1).name, "CompleteMultipartUploadCommand");
  assert.deepEqual(calls.at(-1).input.MultipartUpload.Parts.map((part) => part.PartNumber), [1, 2]);

  calls.length = 0;
  mockDownload(video(6, 1024));
  await assert.rejects(persistPresenterVideo({
    sourceUrl: "https://provider.example.com/short.mp4",
    objectKey: "videos/generation/short.mp4",
    label: "Avatar",
    speechDurationSeconds: 9.5,
    targetDurationSeconds: 10,
  }), /truncates narration/);
  assert.equal(calls.at(-1).name, "AbortMultipartUploadCommand");
  assert.ok(!calls.some((call) => call.name === "CompleteMultipartUploadCommand"));
} finally {
  globalThis.fetch = originalFetch;
  if (oldBucket === undefined) delete process.env.R2_BUCKET_NAME;
  else process.env.R2_BUCKET_NAME = oldBucket;
  if (oldPublicBase === undefined) delete process.env.R2_PUBLIC_BASE_URL;
  else process.env.R2_PUBLIC_BASE_URL = oldPublicBase;
  delete globalThis.__presenterVideoStreamTest;
}
console.log("Presenter video streaming: bounded parts, duration, and aborted invalid uploads passed.");
