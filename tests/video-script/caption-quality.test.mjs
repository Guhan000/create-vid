import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const { captionLayout, normalizeCaptionSettings, applyCaptionSettings, CAPTION_STYLES } = await loadScriptModule("lib/captions/styles.ts");
const { chunkTranscriptWords } = await loadScriptModule("lib/captions/chunk-words.ts");
const { mapFinalClipTranscript } = await loadScriptModule("lib/captions/final-video-transcript.ts");
const { CaptionChunkView } = await loadScriptModule("remotion/Caption.tsx");

for (const [aspect, values, lane] of [
  ["9:16", [60, 72, 84], 864], ["1:1", [48, 56, 64], 864], ["16:9", [48, 56, 64], 1200],
]) {
  for (const [index, size] of ["small", "standard", "large"].entries()) {
    const layout = captionLayout(aspect, size);
    assert.equal(layout.fontSizePx, values[index]);
    assert.equal(layout.laneWidthPx, lane);
  }
}
assert.equal(normalizeCaptionSettings({ placement: "top" }).size, "standard");
assert.deepEqual(normalizeCaptionSettings({ size: "large", textColor: "#123456", backgroundColor: "#FFFFFF" }), {
  placement: "bottom", size: "large", textColor: "#123456", backgroundColor: "#FFFFFF",
});
assert.equal(normalizeCaptionSettings({ backgroundColor: "transparent" }).backgroundColor, "transparent");
for (const placement of ["top", "center", "bottom"]) {
  const rendered = applyCaptionSettings(CAPTION_STYLES[1].render, { placement, size: "standard" });
  assert.ok(rendered.positionY >= 0.12 && rendered.positionY <= 0.88);
  assert.equal(rendered.background, null);
  assert.equal(rendered.activeWordBackground, "#111827");
}
const customRender = applyCaptionSettings(CAPTION_STYLES[1].render,
  { placement: "center", size: "large", textColor: "#123456", backgroundColor: "#ABCDEF" });
assert.equal(customRender.color, "#123456");
assert.equal(customRender.background, null);
assert.equal(customRender.activeWordBackground, "#ABCDEF");
assert.equal(applyCaptionSettings(CAPTION_STYLES[1].render, { backgroundColor: "transparent" }).activeWordBackground, null);
const timedChunk = { text: "first second", startFrame: 0, endFrame: 24, words: [
  { text: "first", startFrame: 0, endFrame: 6 },
  { text: "second", startFrame: 12, endFrame: 18 },
] };
const highlightedWordsAt = (frame) => {
  const html = renderToStaticMarkup(createElement(CaptionChunkView, {
    chunk: timedChunk, frame, baseFontSize: 72, render: customRender, locale: "en",
  }));
  return (html.match(/background:#ABCDEF/g) ?? []).length;
};
assert.equal(highlightedWordsAt(0), 1, "selected background appears on the first spoken word immediately");
assert.equal(highlightedWordsAt(8), 0, "selected background clears between spoken words");
assert.equal(highlightedWordsAt(12), 1, "selected background follows the next spoken word");
assert.equal(highlightedWordsAt(20), 0, "selected background clears after speech ends");
const words = [
  { text: "Hello", start: 0, end: 0.3, type: "word" },
  { text: "world", start: 0.35, end: 0.7, type: "word" },
  { text: "again", start: 2, end: 2.4, type: "word" },
];
const chunks = chunkTranscriptWords(words, { maxWordsPerChunk: 2, maxTextUnits: 15, locale: "en" });
assert.equal(chunks[0].startSec, 0);
assert.ok(chunks[0].endSec < 1, "noticeable silence must clear captions");
assert.equal(chunks.at(-1).startSec, 2);
for (const [locale, text] of [
  ["ta", "வணக்கம்"], ["hi", "नमस्ते"], ["ar", "مرحبا"], ["ja", "こんにちは"],
  ["en", "supercalifragilisticexpialidocious"],
]) {
  const result = chunkTranscriptWords([{ text, start: 0, end: 1, type: "word" }],
    { maxWordsPerChunk: 2, maxTextUnits: 12, locale });
  assert.ok(result.length > 0);
  assert.ok(result.every((chunk) => chunk.text.length > 0));
}
const scene = (index, startFrame, endFrame, videoPlaybackRate = 1) => ({ index, startFrame, endFrame, videoPlaybackRate });
const spoken = (text, start, end) => ({ text, start, end, type: "word" });
const clip = (sceneValue, wordsValue) => ({ scene: sceneValue, transcript: {
  text: "", languageCode: "eng", modelId: "test", audioDurationSecs: null, words: wordsValue,
} });
const mapped = mapFinalClipTranscript([
  clip(scene(1, 0, 150, 2), [spoken("first", 0, 1), spoken("second", 2, 3)]),
  clip(scene(2, 150, 300, 0.5), [spoken("third", 0.25, 0.75)]),
], 30, 300);
assert.deepEqual(mapped.words.map((word) => word.start), [0, 1, 5.5]);
assert.equal(mapped.audioDurationSecs, 10);
assert.throws(() => mapFinalClipTranscript([clip(scene(1, 0, 150), [])], 30, 150), /No usable spoken-word/);
assert.throws(() => mapFinalClipTranscript([clip(scene(1, 0, 150), [spoken("late", 10, 11)])], 30, 150), /outside rendered scene/);
console.log("caption quality contracts passed");
