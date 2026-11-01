import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

// Pipeline v2 captions: catalog, settings, legacy safety, motion maths and
// the render wiring. No network, no browser.
const captions = await loadScriptModule("lib/captions/styles.ts");
const { captionChunkMotion, captionWordHighlight } = await loadScriptModule("remotion/CaptionV2.tsx", [{
  name: "remotion-pure", setup(build) {
    build.onResolve({ filter: /^remotion$/ }, () => ({ path: "remotion", namespace: "mock" }));
    build.onLoad({ filter: /.*/, namespace: "mock" }, () => ({ contents: `
      export const interpolate = (v, [a, b], [c, d], o = {}) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); const e = o.easing ? o.easing(t) : t; return c + (d - c) * e; };
      export const interpolateColors = (v, r, c) => v >= 0.5 ? c[1] : c[0];
      export const spring = ({ frame }) => Math.max(0, Math.min(1, frame / 6));` }));
  },
}]);
const { nearestFontWeight } = await loadScriptModule("remotion/caption-font.ts");
const { buildMainVideoInputProps } = await loadScriptModule("lib/remotion/build-input-props.ts");

const cases = [];
const test = (name, run) => cases.push({ name, run });
const style = (id) => captions.getCaptionStyleById(id);

test("legacy settings normalise exactly as before (no new keys appear)", () => {
  assert.deepEqual(captions.normalizeCaptionSettings({ placement: "bottom", size: "standard", textColor: "#FFFFFF", backgroundColor: "#111827" }),
    { placement: "bottom", size: "standard", textColor: "#FFFFFF", backgroundColor: "#111827" });
  assert.deepEqual(captions.normalizeCaptionSettings(null), captions.DEFAULT_CAPTION_SETTINGS);
});
test("v2 settings keep the highlight mode/colour and 'auto'; junk is dropped", () => {
  const n = captions.normalizeCaptionSettings({ ...captions.DEFAULT_CAPTION_SETTINGS_V2, highlightColor: "#FF00FF" });
  assert.equal(n.highlightMode, "color");
  assert.equal(n.highlightColor, "#FF00FF");
  assert.equal(n.textColor, "auto");
  assert.equal(n.size, "small");
  const junk = captions.normalizeCaptionSettings({ highlightMode: "glitter", highlightColor: "red", textColor: "blue" });
  assert.equal("highlightMode" in junk, false);
  assert.equal("highlightColor" in junk, false);
  assert.equal(junk.textColor, "#FFFFFF");
});
test("the legacy renderer never paints 'auto' as a colour", () => {
  const render = captions.applyCaptionSettings(style("hormozi").render, { textColor: "auto" });
  assert.equal(render.color, style("hormozi").render.color);
});
test("v2 look: bottom at 83%, styles keep their own colours and boxes", () => {
  const spotlight = captions.applyCaptionSettingsV2(style("spotlight").render, captions.DEFAULT_CAPTION_SETTINGS_V2);
  assert.equal(spotlight.version, 2);
  assert.equal(spotlight.positionY, 0.83);
  assert.equal(spotlight.color, "#FFFFFF");
  assert.equal(spotlight.highlightMode, "color");
  assert.equal(spotlight.highlightColor, "#FFD60A", "auto = the style's accent");
  assert.equal(spotlight.activeWordBackground, null, "colour mode draws no box");
  const bubble = captions.applyCaptionSettingsV2(style("bubble").render, captions.DEFAULT_CAPTION_SETTINGS_V2);
  assert.equal(bubble.background, "#FFFFFF", "chunk bubble is kept (no flattening)");
  assert.equal(bubble.color, "#111111");
  const top = captions.applyCaptionSettingsV2(style("spotlight").render, { ...captions.DEFAULT_CAPTION_SETTINGS_V2, placement: "top" });
  assert.equal(top.positionY, 0.2);
});
test("v2 highlight: background mode draws the box in the chosen colour; custom colours win", () => {
  const box = captions.applyCaptionSettingsV2(style("tiktok").render,
    { ...captions.DEFAULT_CAPTION_SETTINGS_V2, highlightMode: "background", boxColor: "#22D3EE", highlightColor: "#111111" });
  assert.equal(box.activeWordBackground, "#22D3EE", "box colour");
  assert.equal(box.activeWordTextColor, "#111111", "spoken word colour inside the box");
  assert.ok(box.activeWordBackgroundPaddingX >= 14);
  const autoText = captions.applyCaptionSettingsV2(style("tiktok").render,
    { ...captions.DEFAULT_CAPTION_SETTINGS_V2, highlightMode: "background", boxColor: "#22D3EE", highlightColor: "auto" });
  assert.equal(autoText.activeWordTextColor, null, "auto = readable contrast, picked by the renderer");
  const autoBox = captions.applyCaptionSettingsV2(style("spotlight").render, { ...captions.DEFAULT_CAPTION_SETTINGS_V2, highlightMode: "background" });
  assert.equal(autoBox.activeWordBackground, "#FFD60A", "auto box = the style's accent");
  // Settings saved before boxColor existed used the highlight swatch for the box.
  const earlier = captions.applyCaptionSettingsV2(style("tiktok").render,
    { placement: "bottom", size: "small", textColor: "auto", backgroundColor: "#111827", highlightMode: "background", highlightColor: "#22D3EE" });
  assert.equal(earlier.activeWordBackground, "#22D3EE");
  assert.equal(earlier.activeWordTextColor, null);
  const color = captions.applyCaptionSettingsV2(style("tiktok").render, { ...captions.DEFAULT_CAPTION_SETTINGS_V2, highlightColor: "#FF4D6D" });
  assert.equal(color.highlightColor, "#FF4D6D");
  const custom = captions.applyCaptionSettingsV2(style("spotlight").render, { ...captions.DEFAULT_CAPTION_SETTINGS_V2, textColor: "#FDE047" });
  assert.equal(custom.color, "#FDE047");
});
test("highlight Off: accepted and stored, draws no box", () => {
  const n = captions.normalizeCaptionSettings({ ...captions.DEFAULT_CAPTION_SETTINGS_V2, highlightMode: "off" });
  assert.equal(n.highlightMode, "off");
  const off = captions.applyCaptionSettingsV2(style("spotlight").render, n);
  assert.equal(off.highlightMode, "off");
  assert.equal(off.activeWordBackground, null);
});
test("v2 rows saved before this change keep the box look (no mode = background with the old colour)", () => {
  const old = captions.applyCaptionSettingsV2(style("tiktok").render, { placement: "bottom", size: "standard", textColor: "#FFFFFF", backgroundColor: "#111827" });
  assert.equal(old.highlightMode, "background");
  assert.equal(old.activeWordBackground, "#111827");
});
test("classic styles get v2 motion derived from their animation", () => {
  const karaoke = captions.applyCaptionSettingsV2(style("karaoke").render, captions.DEFAULT_CAPTION_SETTINGS_V2);
  assert.equal(karaoke.entrance, "fade");
  assert.equal(karaoke.exit, "fade");
  const broadcast = captions.applyCaptionSettingsV2(style("broadcast").render, captions.DEFAULT_CAPTION_SETTINGS_V2);
  assert.equal(broadcast.entrance, "none");
  assert.equal(broadcast.exit, "none");
});
test("catalog: 9 new v2 styles, hidden from the legacy picker and stored safely on v1", () => {
  const v2 = captions.CAPTION_STYLES.filter((s) => s.v2Only).map((s) => s.id);
  assert.deepEqual(v2, ["spotlight", "glow_pop", "retro_3d", "gradient", "bubble", "word_reveal", "cinematic", "bold_box", "comic"]);
  assert.ok(captions.LEGACY_CAPTION_STYLES.every((s) => !s.v2Only));
  assert.equal(captions.CAPTION_LOOK_COUNT, 12, "marketing count unchanged until v2 is on");
  assert.equal(captions.captionStyleForPipeline("spotlight", 1), "tiktok");
  assert.equal(captions.captionStyleForPipeline("spotlight", 2), "spotlight");
  assert.equal(captions.captionStyleForPipeline("karaoke", 1), "karaoke");
  for (const id of v2) {
    const r = style(id).render;
    assert.equal(r.version, 2, id);
    assert.ok(r.entrance && r.highlightColor, id);
    assert.ok(r.maxWordsPerChunk >= 2 && r.maxWordsPerChunk <= 4, id);
  }
  assert.equal(captions.DEFAULT_CAPTION_STYLE_V2, "spotlight");
});
test("motion: entrance ramps in, the exit fades out over the last frames, short chunks still read", () => {
  const render = captions.applyCaptionSettingsV2(style("spotlight").render, captions.DEFAULT_CAPTION_SETTINGS_V2);
  const at = (frame, start = 0, end = 30) => captionChunkMotion({ render, frame, startFrame: start, endFrame: end, fps: 30 });
  assert.ok(at(0).opacity < 1 && at(0).scale < 1, "pops in");
  assert.equal(at(12).opacity, 1);
  assert.equal(at(12).scale, 1);
  assert.ok(at(29).opacity < 0.5, "fades out at the end");
  assert.ok(at(29).translateY < 0, "lifts as it leaves");
  const still = captionChunkMotion({ render: { ...render, exit: "none" }, frame: 29, startFrame: 0, endFrame: 30, fps: 30 });
  assert.equal(still.opacity, 1, "no exit when the style has none");
  const short = captionChunkMotion({ render, frame: 4, startFrame: 0, endFrame: 8, fps: 30 });
  assert.equal(short.opacity, 1, "an 8-frame chunk is fully visible mid-way");
  const blur = captionChunkMotion({ render: { ...render, entrance: "blur" }, frame: 1, startFrame: 0, endFrame: 30, fps: 30 });
  assert.ok(blur.blur > 0 && blur.opacity < 1);
});
test("word highlight eases in over 3 frames and back out after the word", () => {
  assert.equal(captionWordHighlight(9, 10, 20), 0);
  assert.ok(captionWordHighlight(10, 10, 20) > 0 && captionWordHighlight(10, 10, 20) < 1);
  assert.equal(captionWordHighlight(15, 10, 20), 1);
  assert.ok(captionWordHighlight(20, 10, 20) > 0 && captionWordHighlight(20, 10, 20) < 1, "eases back out");
  assert.equal(captionWordHighlight(24, 10, 20), 0);
});
test("fonts: the nearest weight a display font ships is used", () => {
  assert.equal(nearestFontWeight(["400"], 900), "400");
  assert.equal(nearestFontWeight(["100", "400", "700", "900"], 850), "900");
  assert.equal(nearestFontWeight([], 700), null);
});
const base = (extra) => ({ aspect: "9:16", title: null, voiceAudioUrl: "https://e/v.mp3",
  scenes: [{ index: 1, voiceover: "one two three", imagePrompt: "p", image: { url: "https://e/1.png" }, video: null }],
  transcript: { text: "one two three", languageCode: "eng", modelId: "t", audioDurationSecs: 3,
    words: ["one", "two", "three"].map((text, i) => ({ text, start: 0.2 + i * 0.8, end: 0.8 + i * 0.8, type: "word" })) },
  targetDurationSeconds: 30, captionStyleId: "spotlight", captionSettings: captions.DEFAULT_CAPTION_SETTINGS_V2,
  musicTrackId: null, musicAudioUrl: null, transitionPreset: "off", fps: 30, ...extra });
test("render: v2 rows get the v2 caption look, v1 rows the legacy one", () => {
  const v2 = buildMainVideoInputProps(base({ pipelineVersion: 2 }));
  assert.equal(v2.captions.render.version, 2);
  assert.equal(v2.captions.render.positionY, 0.83);
  assert.equal(v2.captions.render.highlightMode, "color");
  assert.equal(v2.captions.size, "small");
  const v1 = buildMainVideoInputProps(base({ captionStyleId: "tiktok", captionSettings: captions.DEFAULT_CAPTION_SETTINGS }));
  assert.equal(v1.captions.render.version, undefined);
  assert.equal(v1.captions.render.positionY, 0.76);
});

let failed = 0;
for (const { name, run } of cases) {
  try {
    await run();
    console.log(`PASS ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${name}`);
    console.error(error);
  }
}
if (failed) {
  console.error(`${failed} caption v2 test(s) failed.`);
  process.exit(1);
}
console.log(`${cases.length} caption v2 tests passed (no network).`);
