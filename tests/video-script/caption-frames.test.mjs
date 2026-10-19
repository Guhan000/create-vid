import assert from "node:assert/strict";
import { mkdtemp, rm, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { bundle } from "@remotion/bundler";
import { renderStill } from "@remotion/renderer";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE ??
  resolve("node_modules/.remotion/chrome-headless-shell/linux64/chrome-headless-shell-linux64/chrome-headless-shell");
await access(browserExecutable);
const { DEFAULT_INPUT_PROPS } = await loadScriptModule("lib/remotion/types.ts");
const { captionLayout, applyCaptionSettings, getCaptionStyleById } = await loadScriptModule("lib/captions/styles.ts");
const { chunkTranscriptWords } = await loadScriptModule("lib/captions/chunk-words.ts");
const { aspectToDimensions } = await loadScriptModule("lib/remotion/composition-config.ts");
const fixtures = [
  ["en", "The story begins here"], ["ta", "கதை இங்கே தொடங்குகிறது"],
  ["hi", "कहानी यहाँ शुरू होती है"], ["ar", "تبدأ القصة هنا"],
  ["ja", "物語はここから始まります"], ["en", "Supercalifragilisticexpialidocious"],
];
const directory = await mkdtemp(join(tmpdir(), "creatvid-caption-frames-"));
let count = 0;
try {
  const serveUrl = await bundle({ entryPoint: resolve("remotion/index.tsx"), outDir: join(directory, "bundle"), enableCaching: false });
  for (const [sizeIndex, size] of ["small", "standard", "large"].entries()) {
    for (const [fixtureIndex, [locale, sample]] of fixtures.entries()) {
      const aspect = ["9:16", "1:1", "16:9"][(sizeIndex + fixtureIndex) % 3];
      const placement = ["top", "center", "bottom"][(sizeIndex + fixtureIndex) % 3];
      const { width, height } = aspectToDimensions(aspect);
      const layout = captionLayout(aspect, size);
      const settings = { size, placement, textColor: "#FFFFFF", backgroundColor: "#111827" };
      const render = applyCaptionSettings(getCaptionStyleById("subtitle").render, settings);
      const transcriptWords = sample.split(" ").map((text, index) => ({ text, type: "word", start: index * 0.4, end: (index + 1) * 0.4 }));
      const chunk = chunkTranscriptWords(transcriptWords, {
        maxWordsPerChunk: 4, locale, maxTextUnits: Math.floor(layout.laneWidthPx * 2 / layout.fontSizePx),
      })[0];
      const props = { ...DEFAULT_INPUT_PROPS, aspect, fps: 30, durationInFrames: 30,
        scenes: [], captions: { styleId: "subtitle", size, locale, render, chunks: [{
          text: chunk.text, startFrame: 0, endFrame: 30,
          words: chunk.words.map((word) => ({ text: word.text, startFrame: 0, endFrame: 30 })),
        }] } };
      const result = await renderStill({ serveUrl, browserExecutable, imageFormat: "png", frame: 1,
        logLevel: "error", inputProps: props,
        composition: { id: "VideoFromScenes", width, height, fps: 30, durationInFrames: 30,
          defaultProps: DEFAULT_INPUT_PROPS, props } });
      const { data, info } = await sharp(result.buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      let minX = width, maxX = -1, minY = height, maxY = -1;
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const offset = (y * width + x) * info.channels;
        if (data[offset] <= 8 && data[offset + 1] <= 8 && data[offset + 2] <= 8) continue;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
      assert.ok(maxX >= minX, `caption disappeared: ${locale}/${size}/${aspect}`);
      assert.ok(minX >= (width - layout.laneWidthPx) / 2 - 2, `left overflow: ${locale}/${size}/${aspect}`);
      assert.ok(maxX <= (width + layout.laneWidthPx) / 2 + 2, `right overflow: ${locale}/${size}/${aspect}`);
      assert.ok(minY >= layout.safeTopFraction * height - 2, `top overflow: ${locale}/${size}/${aspect}`);
      assert.ok(maxY <= layout.safeBottomFraction * height + 2, `bottom overflow: ${locale}/${size}/${aspect}`);
      count++;
    }
  }
  console.log(`PASS ${count} real Remotion caption frames across sizes, aspects, placements and languages`);
} finally {
  await rm(directory, { recursive: true, force: true });
}
