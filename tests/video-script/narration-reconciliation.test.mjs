import assert from "node:assert/strict";
import { loadScriptModule } from "../../scripts/load-script-module.mjs";

const scenarios = { response: null, transcript: null, calls: [], speech: 0, filenames: [], timedCalls: [] };
globalThis.__narrationTest = scenarios;
const mocks = [{ name: "narration-boundaries", setup(build) {
  build.onResolve({ filter: /^openai$/ }, () => ({ path: "openai", namespace: "mock" }));
  build.onResolve({ filter: /^@\/lib\/elevenlabs\/(synthesize|persist-voice-audio|speech-to-text)$/ }, ({ path }) => ({ path, namespace: "mock" }));
  build.onLoad({ filter: /.*/, namespace: "mock" }, ({ path }) => ({ contents:
    path === "openai" ? "export default class OpenAI {chat={completions:{create:(request)=>globalThis.__narrationTest.response(request)}}}" :
    path.endsWith("synthesize") ? `
      export const estimateElevenLabsMp3DurationSeconds=()=>29;
      export const MAX_FALLBACK_TTS_SPEED=1.15;
      export const synthesizeSpeechToTargetDurationMp3=async(p)=>{globalThis.__narrationTest.speech++;globalThis.__narrationTest.timedCalls.push(p);return {buffer:Buffer.from([1]),modelId:'timed',audioDurationSecs:29,voiceSpeed:1.12}};
      export const synthesizeExpressiveStoryToMp3=async()=>{globalThis.__narrationTest.speech++;return {buffer:Buffer.from([1]),modelId:'expressive',direction:null}};` :
    path.endsWith("persist-voice-audio") ? "export const persistVoiceMp3=async({filename})=>{globalThis.__narrationTest.filenames.push(filename);return {audioUrl:`https://audio.example/${filename}`,audioObjectKey:filename,mastering:null}}" :
    "export const transcribeAudioFromUrl=async()=>Array.isArray(globalThis.__narrationTest.transcript)?globalThis.__narrationTest.transcript.shift():globalThis.__narrationTest.transcript" }));
} }];
const { NarrationTimingFitError, narrationTimingIssue, reconcileNarrationTiming } = await loadScriptModule("lib/video-script/reconcile-narration.ts", mocks);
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
assert.equal(narrationTimingIssue(transcript(31.2), 30), null);
assert.match(narrationTimingIssue(transcript(24), 30), /unused/);
assert.match(narrationTimingIssue(transcript(33), 30), /runs/);
assert.match(narrationTimingIssue({ audioDurationSecs: 30, words: [] }, 30), /could not be measured/);
assert.match(narrationTimingIssue(transcript(30, 31), 30), /measured audio duration/);

const accepted = await reconcileNarrationTiming({ ...params, transcript: transcript(31.2) });
assert.equal(accepted.revised, false);
assert.equal(scenarios.speech, 0);
for (const generationMode of ["moving_ai", "full_ai", "stock", "gameplay", "avatar"]) {
  const modeResult = await reconcileNarrationTiming({ ...params, generationMode, transcript: transcript(31.2) });
  assert.equal(modeResult.revised, false, `${generationMode} should use gentle render-time correction`);
}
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
assert.equal(revised.voice.audioObjectKey, "voice-revised-1.mp3");
assert.equal(revised.transcript.audioDurationSecs, 29);
assert.equal(scenarios.speech, 1);
assert.equal(scenarios.calls[0].response_format.json_schema.strict, true);
assert.match(scenarios.calls[0].messages[1].content, /ta-IN/);

scenarios.transcript = [transcript(35), transcript(31.2)];
const twiceRevised = await reconcileNarrationTiming({ ...params, transcript: transcript(24) });
assert.equal(twiceRevised.revised, true);
assert.equal(twiceRevised.voice.audioObjectKey, "voice-revised-2.mp3");
assert.deepEqual(scenarios.filenames, ["voice-revised-1.mp3", "voice-revised-1.mp3", "voice-revised-2.mp3"]);
assert.equal(scenarios.speech, 3);

// Rewrites alone stuck at 35 s / 34 s (the production 33-for-30 failure mode):
// one speed-controlled retake of the closest text fits.
scenarios.filenames = [];
scenarios.transcript = [transcript(35), transcript(34), transcript(29)];
const retaken = await reconcileNarrationTiming({ ...params, transcript: transcript(24) });
assert.equal(retaken.revised, true);
assert.equal(retaken.voice.audioObjectKey, "voice-revised-timed.mp3");
assert.equal(retaken.voice.modelId, "timed");
assert.equal(retaken.voice.voiceSpeed, 1.12);
assert.equal(retaken.transcript.audioDurationSecs, 29);
assert.deepEqual(scenarios.filenames, ["voice-revised-1.mp3", "voice-revised-2.mp3", "voice-revised-timed.mp3"]);
const retakeCall = scenarios.timedCalls.at(-1);
assert.equal(retakeCall.maxSpeed, 1.15);
assert.equal(retakeCall.targetDurationSeconds, 29.2);
assert.equal(retakeCall.text, retaken.script.fullVoiceoverScript);

// The retake misses too, but one attempt is within the widened ±12% render tempo.
scenarios.transcript = [transcript(35), transcript(33.3), transcript(36)];
const widened = await reconcileNarrationTiming({ ...params, transcript: transcript(24) });
assert.equal(widened.revised, true);
assert.equal(widened.transcript.audioDurationSecs, 33.3);
assert.equal(widened.voice.audioObjectKey, "voice-revised-2.mp3");

// The original take can be the accepted one; it keeps its script unchanged.
scenarios.transcript = [transcript(35), transcript(35.5), transcript(36)];
const keptOriginal = await reconcileNarrationTiming({ ...params, transcript: transcript(26.8) });
assert.equal(keptOriginal.revised, false);
assert.equal(keptOriginal.script, script);

// Nothing within ±12%: still a clear, non-retriable timing failure.
scenarios.transcript = [transcript(35), transcript(34), transcript(36)];
await assert.rejects(reconcileNarrationTiming({ ...params, transcript: transcript(24) }),
  (error) => error instanceof NarrationTimingFitError && /after 2 revisions and a speed-controlled retake/.test(error.message));
delete globalThis.__narrationTest;
console.log("Narration reconciliation: fixed-duration retiming, two corrections, multilingual and failure paths passed.");
