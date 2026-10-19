import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const state = { durations: [], revisions: [], speechCalls: [], modelCalls: 0 };
globalThis.__presenterFitTest = state;
const mocks = [{ name: "presenter-fit-boundaries", setup(build) {
  build.onResolve({ filter: /^openai$/ }, () => ({ path: "openai", namespace: "mock" }));
  build.onResolve({ filter: /^@\/lib\/elevenlabs\/synthesize$/ }, () => ({ path: "synthesize", namespace: "mock" }));
  build.onLoad({ filter: /.*/, namespace: "mock" }, ({ path }) => ({ contents: path === "openai"
    ? "export default class OpenAI { chat = { completions: { create: async (request) => { globalThis.__presenterFitTest.modelCalls++; return { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ voiceover: globalThis.__presenterFitTest.revisions.shift() }) } }] }; } } }; }"
    : "export const synthesizeSpeechToTargetDurationMp3 = async (params) => { globalThis.__presenterFitTest.speechCalls.push(params); return { buffer: Buffer.from([1]), audioDurationSecs: globalThis.__presenterFitTest.durations.shift(), modelId: 'eleven_v3', voiceSpeed: 1 }; };" }));
} }];
const { fitPresenterSceneSpeech } = await loadScriptModule("lib/video-script/fit-presenter-scene.ts", mocks);
const tamil = "இது ஒரு பெரிய கதையின் முக்கியமான தருணம் இப்போது நடந்தது.";
const shortTamil = "இப்போது முக்கியமான தருணம் நடந்தது.";
const base = { text: tamil, elevenLabsVoiceId: "voice", targetDurationSeconds: 9.2,
  maxDurationSeconds: 10, narrationLocale: "ta-IN" };

state.durations = [9.6];
let result = await fitPresenterSceneSpeech(base);
assert.equal(result.text, tamil);
assert.equal(state.modelCalls, 0);
assert.equal(state.speechCalls[0].allowTimingMismatch, true);

state.durations = [12.5, 9.4];
state.revisions = [shortTamil];
result = await fitPresenterSceneSpeech(base);
assert.equal(result.text, shortTamil);
assert.equal(result.speech.audioDurationSecs, 9.4);
assert.equal(state.modelCalls, 1);
assert.equal(state.speechCalls.at(-1).narrationLocale, "ta-IN");

state.durations = [12.5, 11.5, 10.8, 9.3];
state.revisions = [shortTamil, "முக்கியமான தருணம் நடந்தது.", "தருணம் நடந்தது."];
result = await fitPresenterSceneSpeech(base);
assert.equal(result.speech.audioDurationSecs, 9.3, "a third measured rewrite can rescue a previously failing scene");
assert.equal(state.modelCalls, 4);

state.durations = [12.5, 11.5, 10.8, 10.6, 10.5];
state.revisions = [shortTamil, "முக்கியமான தருணம் நடந்தது.", "தருணம் நடந்தது.", "நடந்தது."];
await assert.rejects(fitPresenterSceneSpeech(base), /10\.5s.*4 revisions/);
assert.equal(state.modelCalls, 8);

state.durations = [12.5];
state.revisions = [tamil];
await assert.rejects(fitPresenterSceneSpeech(base), /could not be revised/);

state.durations = [12.5];
state.revisions = ["The important moment happened."];
await assert.rejects(fitPresenterSceneSpeech(base), /could not be revised/);

state.durations = [6.8, 9.1];
state.revisions = ["இப்போது ஒரு பெரிய கதையின் மிக முக்கியமான தருணம் நடந்தது."];
result = await fitPresenterSceneSpeech({ ...base, text: shortTamil });
assert.equal(result.speech.audioDurationSecs, 9.1);
assert.ok(result.text.length > shortTamil.length);

for (const [locale, longText, shortText] of [
  ["en-US", "The important moment in this story happened unexpectedly today.", "The important moment happened."],
  ["hi-IN", "आज इस कहानी में एक बहुत महत्वपूर्ण घटना अचानक घटी।", "आज एक महत्वपूर्ण घटना घटी।"],
  ["ar-SA", "حدثت لحظة مهمة للغاية في هذه القصة اليوم.", "حدثت لحظة مهمة اليوم."],
  ["ja-JP", "今日はこの物語でとても重要な出来事が起こりました。", "今日は重要な出来事が起こりました。"],
]) {
  state.durations = [12.2, 9.3];
  state.revisions = [shortText];
  const fitted = await fitPresenterSceneSpeech({ ...base, text: longText, narrationLocale: locale });
  assert.equal(fitted.text, shortText);
  assert.equal(fitted.speech.audioDurationSecs, 9.3);
}

delete globalThis.__presenterFitTest;
console.log("Presenter scene fit: multilingual timing, bounded revision, and failure paths passed.");
