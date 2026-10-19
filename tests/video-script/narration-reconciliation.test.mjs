import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const scenarios = { response: null, transcript: null, calls: [], speech: 0 };
globalThis.__narrationTest = scenarios;
const mocks = [{ name: "narration-boundaries", setup(build) {
  build.onResolve({ filter: /^openai$/ }, () => ({ path: "openai", namespace: "mock" }));
  build.onResolve({ filter: /^@\/lib\/elevenlabs\/(synthesize|persist-voice-audio|speech-to-text)$/ }, ({ path }) => ({ path, namespace: "mock" }));
  build.onLoad({ filter: /.*/, namespace: "mock" }, ({ path }) => ({ contents:
    path === "openai" ? "export default class OpenAI {chat={completions:{create:(request)=>globalThis.__narrationTest.response(request)}}}" :
    path.endsWith("synthesize") ? `
      export const estimateElevenLabsMp3DurationSeconds=()=>29;
      export const synthesizeSpeechToTargetDurationMp3=async()=>{globalThis.__narrationTest.speech++;return {buffer:Buffer.from([1]),modelId:'timed',audioDurationSecs:29,voiceSpeed:1}};
      export const synthesizeExpressiveStoryToMp3=async()=>{globalThis.__narrationTest.speech++;return {buffer:Buffer.from([1]),modelId:'expressive',direction:null}};` :
    path.endsWith("persist-voice-audio") ? "export const persistVoiceMp3=async()=>({audioUrl:'https://audio.example/revised.mp3',audioObjectKey:'voice-revised.mp3',mastering:null})" :
    "export const transcribeAudioFromUrl=async()=>globalThis.__narrationTest.transcript" }));
} }];
const { narrationTimingIssue, reconcileNarrationTiming } = await loadScriptModule("lib/video-script/reconcile-narration.ts", mocks);
const transcript = (duration, end = duration - 0.5) => ({ audioDurationSecs: duration, words: [
  { type: "word", text: "Hello", start: 0.1, end: 0.5 }, { type: "word", text: "world", start: end - 0.5, end },
] });
const script = { title: "Bicycle", fullVoiceoverScript: "A red bicycle rolls home.", scenes: [
  { index: 1, voiceover: "A red bicycle rolls home.", imagePrompt: "Red bicycle on a road" },
] };
const voice = { elevenLabsVoiceId: "voice", audioUrl: "https://audio.example/old.mp3", audioObjectKey: "old.mp3", modelId: "expressive", characterCount: 27 };
const params = { script, voice, targetSeconds: 30, userId: "user", generationId: "generation",
  narrationLocale: "ta-IN", voiceDeliveryStyle: "auto", generationMode: "moving_ai", videoStyle: null, aspect: "9:16" };

assert.equal(narrationTimingIssue(transcript(29.5), 30), null);
assert.match(narrationTimingIssue(transcript(24), 30), /unused/);
assert.match(narrationTimingIssue(transcript(32), 30), /runs/);
assert.match(narrationTimingIssue({ audioDurationSecs: 30, words: [] }, 30), /could not be measured/);
assert.match(narrationTimingIssue(transcript(30, 31), 30), /final spoken word/);

const accepted = await reconcileNarrationTiming({ ...params, transcript: transcript(29) });
assert.equal(accepted.revised, false);
assert.equal(scenarios.speech, 0);

scenarios.response = async (request) => {
  scenarios.calls.push(request);
  return { choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ scenes: [
    { index: 1, voiceover: "A red bicycle rolls safely home after repair." },
  ] }) } }] };
};
scenarios.transcript = transcript(29);
const revised = await reconcileNarrationTiming({ ...params, transcript: transcript(24) });
assert.equal(revised.revised, true);
assert.equal(revised.script.fullVoiceoverScript, revised.script.scenes[0].voiceover);
assert.equal(revised.voice.audioObjectKey, "voice-revised.mp3");
assert.equal(revised.transcript.audioDurationSecs, 29);
assert.equal(scenarios.speech, 1);
assert.equal(scenarios.calls[0].response_format.json_schema.strict, true);
assert.match(scenarios.calls[0].messages[1].content, /ta-IN/);

scenarios.transcript = transcript(24);
await assert.rejects(reconcileNarrationTiming({ ...params, transcript: transcript(24) }), /could not fit/);
delete globalThis.__narrationTest;
console.log("Narration reconciliation: natural timing, one correction, multilingual and failure paths passed.");
