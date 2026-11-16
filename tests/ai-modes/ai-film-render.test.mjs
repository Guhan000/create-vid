import assert from "node:assert/strict";
import { access, mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill } from "@remotion/renderer";
import sharp from "sharp";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// AI Film quality v2 (A1/A2), real Chromium + FFmpeg with synthetic assets
// only. No provider calls. The test clip is red and silent for 2s (the
// model's lead-in), then green with a tone (the line). A natural render with
// the play window must open on green with sound, at the window's length.
const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE
  ?? resolve("node_modules/.remotion/chrome-headless-shell/linux64/chrome-headless-shell-linux64/chrome-headless-shell");
await access(browserExecutable);
const ffmpeg = process.env.VIDEO_QA_FFMPEG_PATH || "ffmpeg";
const directory = await mkdtemp(join(tmpdir(), "creatvid-ai-film-render-"));
const { buildMainVideoInputProps } = await loadScriptModule("lib/remotion/build-input-props.ts");
const { EMPTY_TRANSCRIPT } = await loadScriptModule("lib/ai-film/plan-helpers.ts");
const { DEFAULT_INPUT_PROPS } = await loadScriptModule("lib/remotion/types.ts");

let server;
try {
  const clipPath = join(directory, "clip.mp4");
  execFileSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y",
    "-f", "lavfi", "-i", "color=c=red:s=320x180:r=24:d=2",
    "-f", "lavfi", "-i", "color=c=green:s=320x180:r=24:d=2",
    "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono:d=2",
    "-f", "lavfi", "-i", "sine=f=440:r=48000:d=2",
    "-filter_complex", "[0:v][2:a][1:v][3:a]concat=n=2:v=1:a=1[v][a]",
    "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", clipPath]);
  const clip = await readFile(clipPath);
  server = createServer((_request, response) => {
    response.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": clip.length });
    response.end(clip);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const clipUrl = `http://127.0.0.1:${server.address().port}/clip.mp4`;

  const inputProps = buildMainVideoInputProps({
    aspect: "16:9", title: "T", voiceAudioUrl: "", targetDurationSeconds: 30, transcript: EMPTY_TRANSCRIPT,
    scenes: [{ index: 1, voiceover: "", imagePrompt: "", image: null,
      video: { url: clipUrl, objectKey: "k", predictionId: "p", modelId: "m", contentType: "video/mp4", resolution: "768p",
        durationSeconds: 4, sourceDurationSeconds: 4, muted: false,
        playWindow: { startSec: 2, endSec: 4, speechStartSec: 2, speechEndSec: 4 } } }],
    musicTrackId: null, musicAudioUrl: null, musicSettings: null, captionStyleId: "off", captionSettings: null,
    pipelineVersion: 2, fps: 24, hookText: null, emphasisPhrases: [], transitionSound: false, grade: null,
    transitionPreset: "off", preferSceneVideo: true, sceneTimingMode: "scene_duration", sceneSound: true,
    aiFilm: true, aiFilmNatural: true,
  });
  assert.equal(inputProps.durationInFrames, 48, "natural length = the 2s play window");
  assert.equal(inputProps.scenes[0].videoTrimStartFrames, 48);

  await mkdir(join(directory, "public"));
  const serveUrl = await bundle({ entryPoint: resolve("remotion/index.tsx"), outDir: join(directory, "bundle"),
    publicDir: join(directory, "public"), enableCaching: false });
  const composition = { id: "VideoFromScenes", width: 320, height: 180, fps: 24, durationInFrames: 48,
    defaultProps: DEFAULT_INPUT_PROPS, props: inputProps };

  const centre = async (frame) => {
    const still = await renderStill({ serveUrl, browserExecutable, composition, inputProps, frame, imageFormat: "png", logLevel: "error" });
    const { data } = await sharp(still.buffer).removeAlpha().extract({ left: 150, top: 80, width: 20, height: 20 }).raw().toBuffer({ resolveWithObject: true });
    let r = 0, g = 0;
    for (let i = 0; i < data.length; i += 3) { r += data[i]; g += data[i + 1]; }
    const pixels = data.length / 3;
    return { r: r / pixels, g: g / pixels };
  };
  for (const frame of [0, 24, 47]) {
    const colour = await centre(frame);
    assert.ok(colour.g > 90 && colour.r < 60, `frame ${frame} should show the line (green), got ${JSON.stringify(colour)}`);
  }
  console.log("PASS real frames: the trimmed clip opens on the line, never on the silent lead-in");

  const output = join(directory, "film.mp4");
  await renderMedia({ serveUrl, browserExecutable, composition, inputProps, codec: "h264", outputLocation: output, concurrency: 1, logLevel: "error" });
  // ffmpeg writes volumedetect to stderr; spawnSync captures it without a shell.
  const meanDb = (from, seconds) => {
    const { stderr } = spawnSync(ffmpeg, ["-hide_banner", "-ss", String(from), "-t", String(seconds), "-i", output,
      "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" });
    return Number(String(stderr).match(/mean_volume:\s*(-?[\d.]+) dB/)?.[1] ?? -120);
  };
  const opening = meanDb(0.2, 0.5);
  assert.ok(opening > -35, `the film should open with sound (no dead air), mean ${opening} dB`);
  console.log(`PASS real audio: the film opens on the line's sound (mean ${opening} dB, no silent lead-in)`);

  // A4: the end card holds the last frame (dimmed, silent) under its text; a message card sits over the shot.
  // The window ends at 3.4s while the clip's tone runs to 4s: a held tail that kept playing would be loud.
  const carded = buildMainVideoInputProps({
    aspect: "16:9", title: "T", voiceAudioUrl: "", targetDurationSeconds: 30, transcript: EMPTY_TRANSCRIPT,
    scenes: [{ index: 1, voiceover: "", imagePrompt: "", image: null,
      video: { url: clipUrl, objectKey: "k", predictionId: "p", modelId: "m", contentType: "video/mp4", resolution: "768p",
        durationSeconds: 4, sourceDurationSeconds: 4, muted: false,
        playWindow: { startSec: 2, endSec: 3.4, speechStartSec: 2, speechEndSec: 3.4 } } }],
    musicTrackId: null, musicAudioUrl: null, musicSettings: null, captionStyleId: "off", captionSettings: null,
    pipelineVersion: 2, fps: 24, hookText: null, emphasisPhrases: [], transitionSound: false, grade: null,
    transitionPreset: "off", preferSceneVideo: true, sceneTimingMode: "scene_duration", sceneSound: true,
    aiFilm: true, aiFilmNatural: true, aiFilmText: { endCard: "THE END", messages: [{ shotIndex: 1, text: "Message card" }] },
  });
  assert.equal(carded.durationInFrames, 94, "1.4s of the line + 2.5s end-card hold");
  const cardedComposition = { ...composition, durationInFrames: 94, props: carded };
  const region = async (frame, box) => {
    const still = await renderStill({ serveUrl, browserExecutable, composition: cardedComposition, inputProps: carded, frame, imageFormat: "png", logLevel: "error" });
    const { data } = await sharp(still.buffer).removeAlpha().extract(box).raw().toBuffer({ resolveWithObject: true });
    let g = 0, bright = 0;
    for (let i = 0; i < data.length; i += 3) {
      g += data[i + 1];
      if (data[i] > 200 && data[i + 1] > 200 && data[i + 2] > 200) bright += 1;
    }
    return { g: g / (data.length / 3), bright };
  };
  const messageArea = await region(14, { left: 60, top: 14, width: 200, height: 24 });
  assert.ok(messageArea.bright > 100, `the message card shows near the top (${messageArea.bright} bright pixels)`);
  const corner = await region(90, { left: 4, top: 150, width: 24, height: 24 });
  assert.ok(corner.g > 20 && corner.g < 75, `the frozen last frame is dimmed, not black (green ${corner.g})`);
  const endText = await region(90, { left: 100, top: 70, width: 120, height: 40 });
  assert.ok(endText.bright > 40, `the end card text is drawn (${endText.bright} bright pixels)`);
  console.log("PASS real frames: message card over the shot; end card over the dimmed, frozen last frame (never black)");
  const cardedOutput = join(directory, "carded.mp4");
  await renderMedia({ serveUrl, browserExecutable, composition: cardedComposition, inputProps: carded, codec: "h264", outputLocation: cardedOutput, concurrency: 1, logLevel: "error" });
  const holdDb = (() => {
    const { stderr } = spawnSync(ffmpeg, ["-hide_banner", "-ss", "1.8", "-t", "1.8", "-i", cardedOutput, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" });
    return Number(String(stderr).match(/mean_volume:\s*(-?[\d.]+) dB/)?.[1] ?? -120);
  })();
  assert.ok(holdDb < -50, `the held tail is silent, mean ${holdDb} dB`);
  console.log(`PASS real audio: the end-card hold is silent (mean ${holdDb} dB) though the source clip still has sound there`);

  // v3 (C3): the whole clip plays from its first frame (no trim), the end card
  // overlays the still-playing final seconds, and the sound keeps going under it.
  const full = buildMainVideoInputProps({
    aspect: "16:9", title: "T", voiceAudioUrl: "", targetDurationSeconds: 30, transcript: EMPTY_TRANSCRIPT,
    scenes: [{ index: 1, voiceover: "", imagePrompt: "", image: null,
      video: { url: clipUrl, objectKey: "k", predictionId: "p", modelId: "m", contentType: "video/mp4", resolution: "768p",
        durationSeconds: 4, sourceDurationSeconds: 4, muted: false,
        playWindow: { startSec: 2, endSec: 3.4, speechStartSec: 2, speechEndSec: 3.4 } } }],
    musicTrackId: null, musicAudioUrl: null, musicSettings: null, captionStyleId: "off", captionSettings: null,
    pipelineVersion: 2, fps: 24, hookText: null, emphasisPhrases: [], transitionSound: false, grade: null,
    transitionPreset: "off", preferSceneVideo: true, sceneTimingMode: "scene_duration", sceneSound: true,
    aiFilm: true, aiFilmFullClips: true, aiFilmText: { endCard: "THE END", messages: [] },
  });
  assert.equal(full.durationInFrames, 96, "the whole 4s clip, nothing trimmed or added");
  const fullComposition = { ...composition, durationInFrames: 96, props: full };
  const fullRegion = async (frame, box) => {
    const still = await renderStill({ serveUrl, browserExecutable, composition: fullComposition, inputProps: full, frame, imageFormat: "png", logLevel: "error" });
    const { data } = await sharp(still.buffer).removeAlpha().extract(box).raw().toBuffer({ resolveWithObject: true });
    let r = 0, g = 0, bright = 0;
    for (let i = 0; i < data.length; i += 3) {
      r += data[i]; g += data[i + 1];
      if (data[i] > 200 && data[i + 1] > 200 && data[i + 2] > 200) bright += 1;
    }
    const pixels = data.length / 3;
    return { r: r / pixels, g: g / pixels, bright };
  };
  const firstFrame = await fullRegion(10, { left: 150, top: 20, width: 20, height: 20 });
  assert.ok(firstFrame.r > 150 && firstFrame.g < 60, `v3 starts at the clip first frame, not a trimmed one (${JSON.stringify(firstFrame)})`);
  const pictureUnderCard = await fullRegion(90, { left: 150, top: 10, width: 20, height: 20 });
  assert.ok(pictureUnderCard.g > 90, `the picture stays visible above the gradient (${JSON.stringify(pictureUnderCard)})`);
  const cardText = await fullRegion(90, { left: 90, top: 85, width: 140, height: 40 });
  assert.ok(cardText.bright > 30, `the end card text is drawn (${cardText.bright} bright pixels)`);
  console.log("PASS real frames (v3): the whole clip plays from frame 0; the end card overlays the still-visible picture");
  const fullOutput = join(directory, "full.mp4");
  await renderMedia({ serveUrl, browserExecutable, composition: fullComposition, inputProps: full, codec: "h264", outputLocation: fullOutput, concurrency: 1, logLevel: "error" });
  const underCard = (() => {
    const { stderr } = spawnSync(ffmpeg, ["-hide_banner", "-ss", "2.9", "-t", "0.9", "-i", fullOutput, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" });
    return Number(String(stderr).match(/mean_volume:\s*(-?[\d.]+) dB/)?.[1] ?? -120);
  })();
  assert.ok(underCard > -35, `the sound keeps playing under the v3 end card, mean ${underCard} dB`);
  console.log(`PASS real audio (v3): the clip's sound continues under the end card (mean ${underCard} dB)`);
  console.log("AI Film render (quality v2 + v3) checks passed.");
} finally {
  server?.close();
  await rm(directory, { recursive: true, force: true });
}
