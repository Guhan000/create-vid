import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, access, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createServer } from "node:http";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill } from "@remotion/renderer";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";
import { sampleVideoFrames } from "../../scripts/review-video-frames.mjs";

// Real Chromium + FFmpeg smoke, synthetic assets only. No provider calls/downloads.
const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE
  ?? resolve("node_modules/.remotion/chrome-headless-shell/linux64/chrome-headless-shell-linux64/chrome-headless-shell");
await access(browserExecutable);
const directory = await mkdtemp(join(tmpdir(), "creatvid-render-smoke-"));
const { DEFAULT_INPUT_PROPS } = await loadScriptModule("lib/remotion/types.ts");
const { mp4VideoDuration } = await loadScriptModule("lib/video-quality/mp4-duration.ts");
const svg = (color) => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="${color}"/></svg>`).toString("base64")}`;
const still = (index, startFrame, endFrame, color) => ({ index, startFrame, endFrame, imageUrl: svg(color),
  sourceType: "image", animation: "fadeIn", editTransition: { kind: "cut", frames: 0 },
  directedMotion: { kind: "hold", focalPoint: { x: 0.5, y: 0.5 }, focalSource: "provided" } });
let server;
const originalFfmpeg = process.env.VIDEO_QA_FFMPEG_PATH, originalFfprobe = process.env.VIDEO_QA_FFPROBE_PATH;
try {
  await mkdir(join(directory, "public"));
  const serveUrl = await bundle({ entryPoint: resolve("remotion/index.tsx"), outDir: join(directory, "bundle"),
    publicDir: join(directory, "public"), enableCaching: false });
  const sourceProps = { ...DEFAULT_INPUT_PROPS, aspect: "16:9", durationInFrames: 30,
    scenes: [still(1, 0, 15, "#ff0000"), still(2, 15, 30, "#00ff00")] };
  const composition = { id: "VideoFromScenes", width: 320, height: 180, fps: 30, durationInFrames: 30,
    defaultProps: DEFAULT_INPUT_PROPS, props: sourceProps };
  await renderMedia({ serveUrl, browserExecutable, composition, inputProps: sourceProps, codec: "h264",
    outputLocation: join(directory, "source.mp4"), concurrency: 1, logLevel: "error" });
  const source = await readFile(join(directory, "source.mp4"));
  assert.ok(Math.abs(mp4VideoDuration(source) - 1) < 0.04);
  server = createServer((_request, response) => { response.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": source.length }); response.end(source); });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const clipUrl = `http://127.0.0.1:${server.address().port}/clip.mp4`;
  const inputProps = { ...sourceProps, durationInFrames: 96,
    scenes: [still(1, 0, 30, "#0000ff"), { ...still(2, 30, 66, "#000000"), sourceType: "video", videoUrl: clipUrl,
      videoPlaybackRate: 1, videoMuted: true, videoPlayFrames: 30, videoHoldFrames: 12,
      editTransition: { kind: "dissolve", frames: 6 } }, still(3, 66, 96, "#ffffff")] };
  const finalComposition = { ...composition, props: inputProps, durationInFrames: 96 };
  const frame = async (frame) => (await renderStill({ serveUrl, browserExecutable, composition: finalComposition,
    inputProps, frame, imageFormat: "png", logLevel: "error" })).buffer;
  const opening = await frame(0), midDissolve = await frame(27), holdStart = await frame(55), holdEnd = await frame(65), hardCut = await frame(66);
  assert.notDeepEqual(opening, midDissolve);
  assert.deepEqual(holdStart, holdEnd, "Short tail must freeze the last decoded frame");
  assert.notDeepEqual(holdEnd, hardCut);
  await renderMedia({ serveUrl, browserExecutable, composition: finalComposition, inputProps, codec: "h264",
    outputLocation: join(directory, "final.mp4"), concurrency: 1, logLevel: "error" });
  assert.ok(Math.abs(mp4VideoDuration(await readFile(join(directory, "final.mp4"))) - 3.2) < 0.04);
  if (process.platform === "linux" && process.arch === "x64") {
    process.env.VIDEO_QA_FFMPEG_PATH = resolve("node_modules/@remotion/compositor-linux-x64-gnu/ffmpeg");
    process.env.VIDEO_QA_FFPROBE_PATH = resolve("node_modules/@remotion/compositor-linux-x64-gnu/ffprobe");
  }
  const sample = await sampleVideoFrames(join(directory, "final.mp4"));
  assert.equal(sample.frames.length, 8); assert.equal(sample.width, 320);
  assert.ok(sample.frames.every((f) => f.startsWith("data:image/jpeg;base64,")));
  console.log("PASS real Remotion render: directed still, dissolve, hard cut, final-frame hold and 3.2s MP4 runtime (no provider calls)");
} finally {
  if (server) await new Promise((done) => server.close(done));
  if (originalFfmpeg === undefined) delete process.env.VIDEO_QA_FFMPEG_PATH; else process.env.VIDEO_QA_FFMPEG_PATH = originalFfmpeg;
  if (originalFfprobe === undefined) delete process.env.VIDEO_QA_FFPROBE_PATH; else process.env.VIDEO_QA_FFPROBE_PATH = originalFfprobe;
  await rm(directory, { recursive: true, force: true });
}
