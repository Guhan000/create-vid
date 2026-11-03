import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  access,
  rm,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill } from "@remotion/renderer";
import sharp from "sharp";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";
import { sampleVideoFrames } from "../../scripts/review-video-frames.mjs";

// Real Chromium + FFmpeg smoke, synthetic assets only. No provider calls/downloads.
const browserExecutable =
  process.env.REMOTION_BROWSER_EXECUTABLE ??
  resolve(
    "node_modules/.remotion/chrome-headless-shell/linux64/chrome-headless-shell-linux64/chrome-headless-shell",
  );
await access(browserExecutable);
const directory = await mkdtemp(join(tmpdir(), "creatvid-render-smoke-"));
const { DEFAULT_INPUT_PROPS } = await loadScriptModule("lib/remotion/types.ts");
const { mp4VideoDuration } = await loadScriptModule(
  "lib/video-quality/mp4-duration.ts",
);
const { buildMusicEnvelope } = await loadScriptModule("lib/music/ducking.ts");
const { masterFile } = await loadScriptModule(
  "services/audio-mastering/process.ts",
);
const { inspectMedia } = await loadScriptModule(
  "services/audio-mastering/inspect.ts",
);
function syntheticWav() {
  const rate = 44100,
    samples = rate,
    bytes = samples * 2,
    wav = Buffer.alloc(44 + bytes);
  wav.write("RIFF");
  wav.writeUInt32LE(36 + bytes, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(bytes, 40);
  for (let i = 0; i < samples; i++)
    wav.writeInt16LE(
      Math.round(12000 * Math.sin((2 * Math.PI * 440 * i) / rate)),
      44 + i * 2,
    );
  return wav;
}
const svg = (color) =>
  `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="${color}"/></svg>`).toString("base64")}`;
const still = (index, startFrame, endFrame, color) => ({
  index,
  startFrame,
  endFrame,
  imageUrl: svg(color),
  sourceType: "image",
  animation: "fadeIn",
  editTransition: { kind: "cut", frames: 0 },
  directedMotion: {
    kind: "hold",
    focalPoint: { x: 0.5, y: 0.5 },
    focalSource: "provided",
  },
});
let server;
const originalFfmpeg = process.env.VIDEO_QA_FFMPEG_PATH,
  originalFfprobe = process.env.VIDEO_QA_FFPROBE_PATH;
const originalMasteringFfmpeg = process.env.AUDIO_MASTERING_FFMPEG;
const originalMasteringFfprobe = process.env.AUDIO_MASTERING_FFPROBE;
try {
  await mkdir(join(directory, "public"));
  const serveUrl = await bundle({
    entryPoint: resolve("remotion/index.tsx"),
    outDir: join(directory, "bundle"),
    publicDir: join(directory, "public"),
    enableCaching: false,
  });
  const sourceProps = {
    ...DEFAULT_INPUT_PROPS,
    aspect: "16:9",
    durationInFrames: 30,
    scenes: [still(1, 0, 15, "#ff0000"), still(2, 15, 30, "#00ff00")],
  };
  const composition = {
    id: "VideoFromScenes",
    width: 320,
    height: 180,
    fps: 30,
    durationInFrames: 30,
    defaultProps: DEFAULT_INPUT_PROPS,
    props: sourceProps,
  };
  await renderMedia({
    serveUrl,
    browserExecutable,
    composition,
    inputProps: sourceProps,
    codec: "h264",
    outputLocation: join(directory, "source.mp4"),
    concurrency: 1,
    logLevel: "error",
  });
  const source = await readFile(join(directory, "source.mp4"));
  assert.ok(Math.abs(mp4VideoDuration(source) - 1) < 0.04);
  const wav = syntheticWav();
  server = createServer((request, response) => {
    const isAudio = request.url === "/tone.wav",
      body = isAudio ? wav : source;
    response.writeHead(200, {
      "Content-Type": isAudio ? "audio/wav" : "video/mp4",
      "Content-Length": body.length,
    });
    response.end(body);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const clipUrl = `http://127.0.0.1:${server.address().port}/clip.mp4`;
  const inputProps = {
    ...sourceProps,
    durationInFrames: 96,
    scenes: [
      still(1, 0, 30, "#0000ff"),
      {
        ...still(2, 30, 66, "#000000"),
        sourceType: "video",
        videoUrl: clipUrl,
        videoPlaybackRate: 1,
        videoMuted: true,
        videoPlayFrames: 30,
        videoHoldFrames: 12,
        editTransition: { kind: "dissolve", frames: 6 },
      },
      still(3, 66, 96, "#ffffff"),
    ],
  };
  const finalComposition = {
    ...composition,
    props: inputProps,
    durationInFrames: 96,
  };
  const frame = async (frame) =>
    (
      await renderStill({
        serveUrl,
        browserExecutable,
        composition: finalComposition,
        inputProps,
        frame,
        imageFormat: "png",
        logLevel: "error",
      })
    ).buffer;
  const opening = await frame(0),
    midDissolve = await frame(27),
    holdStart = await frame(55),
    holdEnd = await frame(65),
    hardCut = await frame(66);
  assert.notDeepEqual(opening, midDissolve);
  assert.deepEqual(
    holdStart,
    holdEnd,
    "Short tail must freeze the last decoded frame",
  );
  assert.notDeepEqual(holdEnd, hardCut);
  const longWord = "understood".repeat(8);
  const captionProps = {
    ...sourceProps,
    aspect: "9:16",
    scenes: [still(1, 0, 30, "#000000")],
    captions: {
      ...sourceProps.captions,
      styleId: "minimal",
      size: "large",
      render: { ...sourceProps.captions.render, color: "#FFFFFF", maxWordsPerChunk: 1 },
      chunks: [{ text: longWord, startFrame: 0, endFrame: 30,
        words: [{ text: longWord, startFrame: 0, endFrame: 30 }] }],
    },
  };
  const captionStill = await renderStill({
    serveUrl,
    browserExecutable,
    composition: { ...composition, width: 1080, height: 1920, props: captionProps },
    inputProps: captionProps,
    frame: 10,
    imageFormat: "png",
    logLevel: "error",
  });
  const captionPixels = await sharp(captionStill.buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let minX = 1080, maxX = 0, minY = 1920, maxY = 0;
  for (let y = 0; y < 1920; y++) for (let x = 0; x < 1080; x++) {
    const offset = (y * 1080 + x) * 3;
    if (captionPixels.data[offset] < 160 || captionPixels.data[offset + 1] < 160 || captionPixels.data[offset + 2] < 160) continue;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  assert.ok(minX >= 108 && maxX <= 972, `Caption crossed the safe lane: ${minX}-${maxX}`);
  assert.ok(maxY - minY < 100, `A single word wrapped across lines: ${minY}-${maxY}`);
  console.log("PASS real caption frame: one long word stays on one line inside the portrait safe lane");
  await renderMedia({
    serveUrl,
    browserExecutable,
    composition: finalComposition,
    inputProps,
    codec: "h264",
    outputLocation: join(directory, "final.mp4"),
    concurrency: 1,
    logLevel: "error",
  });
  assert.ok(
    Math.abs(
      mp4VideoDuration(await readFile(join(directory, "final.mp4"))) - 3.2,
    ) < 0.04,
  );
  if (process.platform === "linux" && process.arch === "x64") {
    process.env.VIDEO_QA_FFMPEG_PATH = resolve(
      "node_modules/@remotion/compositor-linux-x64-gnu/ffmpeg",
    );
    process.env.VIDEO_QA_FFPROBE_PATH = resolve(
      "node_modules/@remotion/compositor-linux-x64-gnu/ffprobe",
    );
  }
  const sample = await sampleVideoFrames(join(directory, "final.mp4"));
  assert.equal(sample.frames.length, 8);
  assert.equal(sample.width, 320);
  assert.ok(
    sample.frames.every((f) => f.startsWith("data:image/jpeg;base64,")),
  );
  const audioProps = {
    ...sourceProps,
    durationInFrames: 180,
    scenes: [still(1, 0, 180, "#000000")],
    backgroundMusic: {
      trackId: "synthetic",
      url: clipUrl.replace("clip.mp4", "tone.wav"),
      volume: 0.2,
      envelope: buildMusicEnvelope(
        [
          { type: "word", start: 0.75, end: 2 },
          { type: "word", start: 4, end: 5 },
        ],
        30,
        1,
        false,
      ),
    },
  };
  await renderMedia({
    serveUrl,
    browserExecutable,
    composition: { ...composition, durationInFrames: 180, props: audioProps },
    inputProps: audioProps,
    codec: "h264",
    outputLocation: join(directory, "ducking.mp4"),
    concurrency: 1,
    logLevel: "error",
  });
  const { stdout: decodedWav } = await promisify(execFile)(
    process.env.VIDEO_QA_FFMPEG_PATH || "ffmpeg",
    [
      "-v",
      "error",
      "-i",
      join(directory, "ducking.mp4"),
      "-vn",
      "-ac",
      "1",
      "-ar",
      "44100",
      "-c:a",
      "pcm_s16le",
      "-f",
      "wav",
      "pipe:1",
    ],
    { encoding: "buffer", maxBuffer: 2 * 1024 * 1024 },
  );
  let dataOffset = 12;
  while (
    dataOffset + 8 <= decodedWav.length &&
    decodedWav.toString("ascii", dataOffset, dataOffset + 4) !== "data"
  ) {
    const size = decodedWav.readUInt32LE(dataOffset + 4);
    dataOffset += 8 + size + (size % 2);
  }
  assert.ok(
    dataOffset + 8 < decodedWav.length,
    "Decoded WAV must contain a data chunk",
  );
  const pcm = decodedWav.subarray(dataOffset + 8);
  const rms = (start, end) => {
    let sum = 0,
      count = 0;
    for (let i = Math.floor(start * 44100); i < Math.floor(end * 44100); i++) {
      sum += pcm.readInt16LE(i * 2) ** 2;
      count++;
    }
    return Math.sqrt(sum / count);
  };
  const ratio = rms(1.2, 1.8) / rms(2.8, 3.4);
  assert.ok(
    ratio > 0.4 && ratio < 0.6,
    `Rendered speech/pause music ratio should be 0.5, got ${ratio}`,
  );
  assert.ok(rms(0, 0.1) < rms(2.8, 3.4) * 0.3);
  console.log(
    "PASS real audio render: loop-aware speech ducking, pause lift and intro fade verified from decoded PCM",
  );
  process.env.AUDIO_MASTERING_FFMPEG =
    process.env.VIDEO_QA_FFMPEG_PATH || "ffmpeg";
  const masteredPath = join(directory, "mastered.mp4");
  const mastering = await masterFile(
    join(directory, "ducking.mp4"),
    masteredPath,
    "video",
  );
  assert.ok(Math.abs(mastering.after.integratedLufs + 14) <= 1);
  assert.ok(mastering.after.truePeakDbtp <= -1);
  assert.ok(
    Math.abs(mp4VideoDuration(await readFile(masteredPath)) - 6) < 0.04,
  );
  console.log(
    "PASS final MP4 mastering: encoded loudness/true peak and unchanged video runtime",
  );
  process.env.AUDIO_MASTERING_FFPROBE =
    process.env.VIDEO_QA_FFPROBE_PATH || "ffprobe";
  const inspected = await inspectMedia(masteredPath, directory, "video");
  assert.equal(inspected.width, 320);
  assert.equal(inspected.height, 180);
  assert.equal(inspected.frames.length, 8);
  assert.equal(inspected.hasAudio, true);
  assert.ok(
    inspected.frames.every((f) => f.startsWith("data:image/jpeg;base64,")),
  );
  console.log(
    "PASS native Phase 8 video inspection: measured resolution, audio presence and eight decoded frames",
  );
  const stillPath = join(directory, "inspection.png");
  await writeFile(stillPath, opening);
  const imageInspection = await inspectMedia(stillPath, directory, "image");
  assert.equal(imageInspection.width, 320);
  assert.equal(imageInspection.height, 180);
  assert.equal(imageInspection.frames.length, 1);
  console.log(
    "PASS native Phase 8 still inspection: decoded image dimensions and one review frame",
  );
  // Pipeline v2: paired whip-slide at 24fps, centred on the cut, plus hook card.
  const v2Still = (index, startFrame, endFrame, color) => {
    const rest = still(index, startFrame, endFrame, color);
    delete rest.editTransition;
    return rest;
  };
  const v2Props = {
    ...DEFAULT_INPUT_PROPS,
    pipelineVersion: 2,
    aspect: "16:9",
    fps: 24,
    durationInFrames: 48,
    hook: { text: "Hook card", endFrame: 20 },
    scenes: [
      v2Still(1, 0, 24, "#ff0000"),
      { ...v2Still(2, 24, 48, "#0000ff"), transitionIn: { preset: "whip_slide", frames: 12 } },
    ],
  };
  const v2Composition = { ...composition, fps: 24, durationInFrames: 48, props: v2Props };
  const v2Pixels = async (frameNumber) => {
    const still = await renderStill({
      serveUrl, browserExecutable, composition: v2Composition, inputProps: v2Props,
      frame: frameNumber, imageFormat: "png", logLevel: "error",
    });
    const { data } = await sharp(still.buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return (x, y) => [...data.subarray((y * 320 + x) * 3, (y * 320 + x) * 3 + 3)];
  };
  const isRed = ([r, g, b]) => r > 170 && g < 90 && b < 90;
  const isBlue = ([r, g, b]) => b > 170 && r < 90 && g < 90;
  const beforeCut = await v2Pixels(12);
  assert.ok(isRed(beforeCut(160, 150)), "v2: outgoing scene is untouched before the overlap");
  const atCut = await v2Pixels(24);
  assert.ok(isRed(atCut(20, 150)) && isBlue(atCut(300, 150)),
    `v2: both scenes share the frame at the cut (left ${atCut(20, 150)}, right ${atCut(300, 150)})`);
  const afterCut = await v2Pixels(40);
  assert.ok(isBlue(afterCut(160, 150)), "v2: incoming scene fully settled after the overlap");
  const hookFrame = await v2Pixels(8);
  const [hookR] = hookFrame(160, 36);
  assert.ok(hookR < 140, `v2: hook card draws over the opening (R=${hookR})`);
  assert.ok(isRed(hookFrame(160, 150)), "v2: hook card stays in the top third");
  console.log("PASS real v2 render: 24fps paired whip-slide shares the cut frame; hook card draws top-third");
  // Pipeline v2 presenter take: two reframed shots of ONE clip stay continuous
  // (shot 2 shows the clip's later, green frames instead of restarting red).
  const takeShot = (startFrame, endFrame, scale) => ({
    index: 1, startFrame, endFrame, imageUrl: svg("#000000"), sourceType: "video", animation: "fadeIn",
    videoUrl: clipUrl, videoPlaybackRate: 1, videoMuted: true, continuousTake: true,
    reframe: { scale, focalX: 0.5, focalY: 0.36 },
  });
  const takeProps = { ...DEFAULT_INPUT_PROPS, pipelineVersion: 2, aspect: "16:9", fps: 30, durationInFrames: 30,
    scenes: [takeShot(0, 15, 1), { ...takeShot(15, 30, 1.26), transitionIn: null }] };
  const takeFrame = async (frameNumber) => {
    const still = await renderStill({ serveUrl, browserExecutable,
      composition: { ...composition, durationInFrames: 30, props: takeProps }, inputProps: takeProps,
      frame: frameNumber, imageFormat: "png", logLevel: "error" });
    const { data } = await sharp(still.buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return [...data.subarray((90 * 320 + 160) * 3, (90 * 320 + 160) * 3 + 3)];
  };
  const [r1, g1] = await takeFrame(5);
  const [r2, g2] = await takeFrame(22);
  assert.ok(r1 > 170 && g1 < 90, `take shot 1 shows the clip start (red), got ${r1},${g1}`);
  assert.ok(g2 > 170 && r2 < 90, `take shot 2 continues the clip (green), got ${r2},${g2}`);
  console.log("PASS real v2 presenter take: reframed shots of one clip play continuously");
  // 3D Story speaking clip: the sequence starts half a transition early, but
  // the clip holds its first frame through that lead-in and plays from the
  // window start, so its lips match the narration (red frames 0-14, green 15+).
  const speakProps = { ...DEFAULT_INPUT_PROPS, pipelineVersion: 2, aspect: "16:9", fps: 30, durationInFrames: 60,
    scenes: [
      { ...v2Still(1, 0, 20, "#000000") },
      { index: 2, startFrame: 20, endFrame: 60, imageUrl: svg("#000000"), sourceType: "video", animation: "fadeIn",
        videoUrl: clipUrl, videoPlaybackRate: 1, videoMuted: true, videoLeadFrames: 5,
        videoPlayFrames: 35, videoHoldFrames: 10,
        transitionIn: { preset: "whip_slide", frames: 10 } },
    ] };
  const speakFrame = async (frameNumber) => {
    const still = await renderStill({ serveUrl, browserExecutable,
      composition: { ...composition, durationInFrames: 60, props: speakProps }, inputProps: speakProps,
      frame: frameNumber, imageFormat: "png", logLevel: "error" });
    const { data } = await sharp(still.buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return [...data.subarray((90 * 320 + 160) * 3, (90 * 320 + 160) * 3 + 3)];
  };
  const [sr, sg] = await speakFrame(34);
  const [gr, gg] = await speakFrame(37);
  assert.ok(sr > 170 && sg < 90, `speaking clip is 5 frames behind its sequence: frame 34 = clip frame 14 (red), got ${sr},${sg}`);
  assert.ok(gg > 170 && gr < 90, `then plays in real time: frame 37 = clip frame 17 (green), got ${gr},${gg}`);
  console.log("PASS real v2 story speaking clip: frozen through the transition lead-in, then in sync with the narration");
  // v2 captions: Spotlight with a magenta colour highlight at the new 83%
  // bottom position; the highlight moves word to word, the chunk fades out.
  const captionStyles = await loadScriptModule("lib/captions/styles.ts");
  const capRender = captionStyles.applyCaptionSettingsV2(captionStyles.getCaptionStyleById("spotlight").render,
    { ...captionStyles.DEFAULT_CAPTION_SETTINGS_V2, highlightColor: "#FF00FF" });
  const capProps = { ...DEFAULT_INPUT_PROPS, pipelineVersion: 2, aspect: "9:16", fps: 30, durationInFrames: 30,
    scenes: [{ ...v2Still(1, 0, 30, "#1f2937") }],
    captions: { styleId: "spotlight", size: "small", render: capRender,
      chunks: [{ text: "HELLO WORLD", startFrame: 0, endFrame: 30, words: [
        { text: "HELLO", startFrame: 0, endFrame: 15 }, { text: "WORLD", startFrame: 15, endFrame: 30 }] }] } };
  const magenta = async (frameNumber) => {
    const still = await renderStill({ serveUrl, browserExecutable,
      composition: { ...composition, width: 1080, height: 1920, durationInFrames: 30, props: capProps }, inputProps: capProps,
      frame: frameNumber, imageFormat: "png", logLevel: "error" });
    const { data, info } = await sharp(still.buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let count = 0, sumX = 0, sumY = 0;
    for (let y = 0; y < info.height; y += 2) for (let x = 0; x < info.width; x += 2) {
      const i = (y * info.width + x) * 3;
      if (data[i] > 200 && data[i + 1] < 90 && data[i + 2] > 200) { count++; sumX += x; sumY += y; }
    }
    return { count, x: count ? sumX / count : 0, y: count ? sumY / count / info.height : 0 };
  };
  const first = await magenta(9);
  const second = await magenta(23);
  const leaving = await magenta(29);
  assert.ok(first.count > 50 && second.count > 50, `the spoken word is drawn in the highlight colour (${first.count}, ${second.count})`);
  assert.ok(Math.abs(first.y - 0.83) < 0.05 && Math.abs(second.y - 0.83) < 0.05, `bottom captions sit at ~83% (${first.y.toFixed(3)}, ${second.y.toFixed(3)})`);
  assert.ok(second.x > first.x + 40, `the highlight moves to the next word (x ${first.x.toFixed(0)} → ${second.x.toFixed(0)})`);
  assert.ok(leaving.count < second.count * 0.7, `the chunk fades out at its end (${second.count} → ${leaving.count})`);
  console.log("PASS real v2 captions: colour highlight at 83%, moves word to word, smooth exit");
  // Highlight Off: no word is ever tinted, not even a key-emphasis word.
  const offRender = captionStyles.applyCaptionSettingsV2(captionStyles.getCaptionStyleById("spotlight").render,
    { ...captionStyles.DEFAULT_CAPTION_SETTINGS_V2, highlightMode: "off", highlightColor: "#FF00FF" });
  capProps.captions = { ...capProps.captions, render: offRender,
    chunks: [{ ...capProps.captions.chunks[0], words: capProps.captions.chunks[0].words.map((word, i) => ({ ...word, emphasis: i === 1 })) }] };
  const plain = await magenta(23);
  assert.equal(plain.count, 0, `highlight off leaves every word in the text colour (${plain.count} magenta px)`);
  console.log("PASS real v2 captions: highlight Off keeps every word plain, key words included");
  // Box mode: the chosen box colour (green) behind the spoken word, whose
  // letters use the chosen spoken-word colour (magenta).
  const boxRender = captionStyles.applyCaptionSettingsV2(captionStyles.getCaptionStyleById("spotlight").render,
    { ...captionStyles.DEFAULT_CAPTION_SETTINGS_V2, highlightMode: "background", boxColor: "#00FF00", highlightColor: "#FF00FF" });
  capProps.captions = { ...capProps.captions, render: boxRender };
  const boxStill = await renderStill({ serveUrl, browserExecutable,
    composition: { ...composition, width: 1080, height: 1920, durationInFrames: 30, props: capProps }, inputProps: capProps,
    frame: 23, imageFormat: "png", logLevel: "error" });
  const boxPixels = await sharp(boxStill.buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let green = 0, pink = 0;
  for (let i = 0; i < boxPixels.data.length; i += 6) {
    const [r, g, b] = [boxPixels.data[i], boxPixels.data[i + 1], boxPixels.data[i + 2]];
    if (g > 200 && r < 90 && b < 90) green++;
    if (r > 200 && g < 90 && b > 200) pink++;
  }
  assert.ok(green > 500 && pink > 50, `box colour and spoken-word colour both drawn (green ${green}, magenta ${pink})`);
  console.log("PASS real v2 captions: Box mode draws the chosen box colour and spoken-word colour");
  // Genre film grain: a flat red frame gains visible pixel noise; none without grain.
  const grainVariance = async (grade) => {
    const grainProps = { ...DEFAULT_INPUT_PROPS, pipelineVersion: 2, aspect: "16:9", fps: 30, durationInFrames: 10, grade,
      scenes: [{ ...v2Still(1, 0, 10, "#cc2222") }] };
    const still = await renderStill({ serveUrl, browserExecutable,
      composition: { ...composition, durationInFrames: 10, props: grainProps }, inputProps: grainProps,
      frame: 3, imageFormat: "png", logLevel: "error" });
    const { data } = await sharp(still.buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const reds = [];
    for (let i = 0; i < data.length; i += 3 * 97) reds.push(data[i]);
    const mean = reds.reduce((a, b) => a + b, 0) / reds.length;
    return reds.reduce((a, b) => a + (b - mean) ** 2, 0) / reds.length;
  };
  const neutral = { contrast: 1, saturation: 1, warmth: 0, brightness: 1 };
  const flat = await grainVariance(neutral);
  const grainy = await grainVariance({ ...neutral, grain: 0.5 });
  assert.ok(flat < 2 && grainy > flat + 4, `grain adds noise (flat ${flat.toFixed(2)}, grain ${grainy.toFixed(2)})`);
  console.log(`  grain variance: flat ${flat.toFixed(1)}, grain 0.5 → ${grainy.toFixed(1)}`);
  console.log("PASS real v2 grain: genre film grain adds visible noise only when enabled");
  console.log(
    "PASS real Remotion render: directed still, dissolve, hard cut, final-frame hold and 3.2s MP4 runtime (no provider calls)",
  );
} finally {
  if (server) await new Promise((done) => server.close(done));
  if (originalFfmpeg === undefined) delete process.env.VIDEO_QA_FFMPEG_PATH;
  else process.env.VIDEO_QA_FFMPEG_PATH = originalFfmpeg;
  if (originalFfprobe === undefined) delete process.env.VIDEO_QA_FFPROBE_PATH;
  else process.env.VIDEO_QA_FFPROBE_PATH = originalFfprobe;
  if (originalMasteringFfmpeg === undefined)
    delete process.env.AUDIO_MASTERING_FFMPEG;
  else process.env.AUDIO_MASTERING_FFMPEG = originalMasteringFfmpeg;
  if (originalMasteringFfprobe === undefined)
    delete process.env.AUDIO_MASTERING_FFPROBE;
  else process.env.AUDIO_MASTERING_FFPROBE = originalMasteringFfprobe;
  await rm(directory, { recursive: true, force: true });
}
