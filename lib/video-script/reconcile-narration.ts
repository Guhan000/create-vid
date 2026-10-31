import { createObservedOpenAI } from "@/lib/analytics/ai-observability";
import type { TranscriptionStepResult } from "@/lib/captions/types";
import { persistVoiceMp3 } from "@/lib/elevenlabs/persist-voice-audio";
import { transcribeAudioFromUrl } from "@/lib/elevenlabs/speech-to-text";
import { estimateElevenLabsMp3DurationSeconds, MAX_FALLBACK_TTS_SPEED, synthesizeExpressiveStoryToMp3, synthesizeSpeechToTargetDurationMp3 } from "@/lib/elevenlabs/synthesize";
import type { VoiceDeliveryStyle } from "@/lib/elevenlabs/delivery-style";
import type { VoiceoverStepResult } from "@/lib/elevenlabs/voice-step-result";
import { attachProductionPlan } from "./plan-script";
import { textModel, textRequestOptions } from "./model-config";
import type { VideoScriptPack } from "./types";
import {
  naturalDurationWindow,
  naturalOutputSeconds,
  NATURAL_TAIL_SECONDS,
  spokenEndSeconds,
} from "../video-workflow/natural-timing";

// Small TTS duration differences are corrected by the shared renderer, which
// scales the voice, scene boundaries and caption timestamps by the same ratio.
const MIN_NATURAL_PLAYBACK_RATE = 0.92;
const MAX_NATURAL_PLAYBACK_RATE = 1.08;
// Last resort only, after the text rewrites and a speed-controlled retake have
// both missed: the renderer retimes voice, scenes and captions together.
// Shot editing still covers 1.12× (minimum shot counts reach 37/72/102 s).
const MIN_FALLBACK_PLAYBACK_RATE = 0.88;
const MAX_FALLBACK_PLAYBACK_RATE = 1.12;
const MAX_TIMING_REVISIONS = 2;

type PlaybackWindow = { min: number; max: number };
const NATURAL_WINDOW: PlaybackWindow = { min: MIN_NATURAL_PLAYBACK_RATE, max: MAX_NATURAL_PLAYBACK_RATE };
const FALLBACK_WINDOW: PlaybackWindow = { min: MIN_FALLBACK_PLAYBACK_RATE, max: MAX_FALLBACK_PLAYBACK_RATE };

export class NarrationTimingFitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NarrationTimingFitError";
  }
}

export function narrationTimingIssue(
  transcript: TranscriptionStepResult,
  targetSeconds: number,
  window: PlaybackWindow = NATURAL_WINDOW,
): string | null {
  const spoken = transcript.words.filter((word) => word.type === "word" && Number.isFinite(word.start) && Number.isFinite(word.end) && word.end > word.start);
  const duration = transcript.audioDurationSecs ?? spoken.at(-1)?.end;
  if (!duration || !Number.isFinite(duration) || !spoken.length || !Number.isFinite(targetSeconds) || targetSeconds <= 0)
    return "Narration timing could not be measured.";
  if (spoken.at(-1)!.end > duration + 0.1) return "The final spoken word exceeds the measured audio duration.";
  const playbackRate = duration / targetSeconds;
  if (playbackRate > window.max) return `Narration runs ${duration.toFixed(1)}s for a ${targetSeconds}s video.`;
  if (playbackRate < window.min) return `Narration leaves ${(targetSeconds - duration).toFixed(1)}s unused.`;
  if (spoken[0].start / playbackRate > 1.5 || (duration - spoken.at(-1)!.end) / playbackRate > 2.5)
    return "Narration has a long silent opening or ending.";
  return null;
}

function playbackDistance(transcript: TranscriptionStepResult, targetSeconds: number): number {
  const duration = transcript.audioDurationSecs ?? transcript.words.at(-1)?.end;
  return duration && Number.isFinite(duration) ? Math.abs(duration / targetSeconds - 1) : Number.POSITIVE_INFINITY;
}

type ReconcileParams = Parameters<typeof reconcileNarrationTiming>[0];
type ReconcileResult = { script: VideoScriptPack; transcript: TranscriptionStepResult; voice: VoiceoverStepResult; revised: boolean };

/** One bounded LLM rewrite of the spoken text, re-synthesized and re-transcribed. */
async function reviseNarration(ctx: {
  params: ReconcileParams;
  client: ReturnType<typeof createObservedOpenAI>;
  model: string;
  voiceId: string;
  currentScript: VideoScriptPack;
  issue: string;
  attempt: number;
  measuredSeconds: number;
  targetVoiceSeconds: number;
}): Promise<{ script: VideoScriptPack; voice: VoiceoverStepResult; transcript: TranscriptionStepResult }> {
  const { params, client, model, voiceId, currentScript, issue, attempt, targetVoiceSeconds } = ctx;
  const previousDuration = ctx.measuredSeconds;
  const response = await client.chat.completions.create({
    ...textRequestOptions(model, 3000), store: false,
    response_format: { type: "json_schema", json_schema: { name: "narration_timing_revision_v1", strict: true,
      schema: { type: "object", additionalProperties: false, required: ["scenes"], properties: {
        scenes: { type: "array", items: { type: "object", additionalProperties: false,
          required: ["index", "voiceover"], properties: { index: { type: "integer" }, voiceover: { type: "string" } } } },
      } },
    } },
    messages: [
      { role: "system", content: [
        "Revise ONLY the spoken text to fit measured TTS audio duration at a natural pace. Return JSON only.",
        "Keep the same language, story-versus-direct format, viewpoint, facts, chronology, named entities, tone, scene count and scene meanings.",
        "Make the smallest edits necessary, but correct the measured duration enough to fit the target. End each scene on a complete natural sentence. Do not add stage directions, unsupported facts, or filler.",
        "Do not replace a supplied voiceover with a new story. Do not use punctuation tricks or performance tags to change duration.",
      ].join("\n") },
      { role: "user", content: JSON.stringify({ issue, attempt, measuredSeconds: previousDuration,
        targetVoiceSeconds, approximateTextScale: Number((targetVoiceSeconds / previousDuration).toFixed(2)),
        locale: params.narrationLocale, scenes: currentScript.scenes.map(({ index, voiceover }) => ({ index, voiceover })) }) },
    ],
  });
  const choice = response.choices[0];
  if (choice?.message.refusal || choice?.finish_reason !== "stop" || !choice.message.content) throw new NarrationTimingFitError("Could not revise narration timing.");
  let raw: { scenes?: { index?: number; voiceover?: string }[] };
  try { raw = JSON.parse(choice.message.content); } catch { throw new NarrationTimingFitError("Narration timing revision was invalid."); }
  if (!Array.isArray(raw.scenes) || raw.scenes.length !== currentScript.scenes.length ||
    raw.scenes.some((scene, i) => scene.index !== currentScript.scenes[i].index || !scene.voiceover?.trim())) {
    throw new NarrationTimingFitError("Narration timing revision changed the scene structure.");
  }
  const revisedScenes = currentScript.scenes.map((scene, i) => ({ ...scene, voiceover: raw.scenes![i].voiceover!.trim() }));
  const script: VideoScriptPack = { ...currentScript, scenes: revisedScenes,
    fullVoiceoverScript: revisedScenes.map((scene) => scene.voiceover).join(" "),
    productionPlan: null, planningStatus: params.script.productionPlan ? "failed" : currentScript.planningStatus };
  const timed = params.generationMode === "avatar"
    ? await synthesizeSpeechToTargetDurationMp3({ text: script.fullVoiceoverScript,
        elevenLabsVoiceId: voiceId, targetDurationSeconds: params.targetSeconds,
        narrationLocale: params.narrationLocale, voiceDeliveryStyle: params.voiceDeliveryStyle })
    : null;
  const expressive = timed ? null : await synthesizeExpressiveStoryToMp3({
    text: script.fullVoiceoverScript, storySegments: script.scenes.map(({ index, voiceover }) => ({ index, text: voiceover })),
    elevenLabsVoiceId: voiceId, generationId: params.generationId,
    narrationLocale: params.narrationLocale, voiceDeliveryStyle: params.voiceDeliveryStyle,
  });
  const speech = timed ?? expressive!;
  const persisted = await persistVoiceMp3({ userId: params.userId, generationId: params.generationId,
    buffer: speech.buffer, filename: `voice-revised-${attempt}.mp3` });
  const voice: VoiceoverStepResult = { ...params.voice, audioUrl: persisted.audioUrl,
    audioObjectKey: persisted.audioObjectKey, mastering: persisted.mastering,
    modelId: speech.modelId, direction: expressive?.direction, characterCount: script.fullVoiceoverScript.length,
    audioDurationSecs: timed?.audioDurationSecs ?? estimateElevenLabsMp3DurationSeconds(speech.buffer),
    voiceSpeed: timed?.voiceSpeed ?? null };
  const transcript = await transcribeAudioFromUrl({ audioUrl: persisted.audioUrl,
    languageCode: params.narrationLocale, requireSpokenWords: true });
  return { script, voice, transcript };
}

/** Bounded corrections before any visual asset is generated. */
export async function reconcileNarrationTiming(params: {
  script: VideoScriptPack;
  transcript: TranscriptionStepResult;
  voice: VoiceoverStepResult;
  targetSeconds: 30 | 60 | 90;
  userId: string;
  generationId: string;
  narrationLocale: string;
  voiceDeliveryStyle: VoiceDeliveryStyle;
  generationMode: string;
  videoStyle: string | null;
  aspect: "9:16" | "16:9" | "1:1";
  mediaMode?: "moving" | "full_ai" | "stock";
  /** 2 = natural duration: accept target ± 7s instead of stretching to the target. */
  pipelineVersion?: 1 | 2;
}): Promise<ReconcileResult> {
  if (params.pipelineVersion === 2) return reconcileNarrationNaturally(params);
  let issue = narrationTimingIssue(params.transcript, params.targetSeconds);
  const original = { script: params.script, transcript: params.transcript, voice: params.voice, revised: false };
  if (!issue) return original;
  if (!params.voice.elevenLabsVoiceId) {
    if (!narrationTimingIssue(params.transcript, params.targetSeconds, FALLBACK_WINDOW)) return original;
    throw new NarrationTimingFitError(issue);
  }
  const voiceId = params.voice.elevenLabsVoiceId;
  type Attempt = { script: VideoScriptPack; transcript: TranscriptionStepResult; voice: VoiceoverStepResult; revised: boolean };
  const attempts: Attempt[] = [original];
  // Revised text invalidates the old shot plan; rebuild it like a fresh plan.
  // A retake of the original text keeps its plan (anchors follow the words).
  const finish = async (attempt: Attempt) => {
    if (!attempt.revised || attempt.script === params.script) return attempt;
    const plannedScript = params.script.productionPlan && process.env.VIDEO_SCRIPT_PLANNING_ENABLED === "true"
      ? await attachProductionPlan(attempt.script, { durationSeconds: params.targetSeconds, locale: params.narrationLocale,
          visualMode: params.generationMode === "avatar" ? "presenter" : params.generationMode,
          videoStyle: params.videoStyle, mediaMode: params.mediaMode, aspect: params.aspect,
          storyOutline: params.script.productionPlan.story })
      : attempt.script;
    return { ...attempt, script: plannedScript };
  };
  const model = textModel("video_script");
  const client = createObservedOpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 90_000, maxRetries: 1 });
  const targetVoiceSeconds = params.targetSeconds - 0.8;
  let currentScript = params.script;
  let currentTranscript = params.transcript;
  for (let attempt = 1; attempt <= MAX_TIMING_REVISIONS; attempt++) {
    const measuredDuration = currentTranscript.audioDurationSecs ?? currentTranscript.words.at(-1)?.end;
    const previousDuration = measuredDuration && Number.isFinite(measuredDuration) && measuredDuration > 0
      ? measuredDuration : params.targetSeconds;
    const { script, voice, transcript } = await reviseNarration({
      params, client, model, voiceId, currentScript, issue: issue!, attempt,
      measuredSeconds: previousDuration, targetVoiceSeconds,
    });
    issue = narrationTimingIssue(transcript, params.targetSeconds);
    const revision = { script, voice, transcript, revised: true };
    if (!issue) return finish(revision);
    attempts.push(revision);
    currentScript = script;
    currentTranscript = transcript;
  }

  // Eleven v3 has no speed setting and its voice director adds its own pacing,
  // so rewrites alone may not converge (a 30 s video stuck at 33 s). Retake the
  // closest text once on the speed-controlled timed model (Turbo, where the
  // language is supported; v3 + pacing cues otherwise).
  const closest = (candidates: Attempt[]) => candidates.reduce((best, next) =>
    playbackDistance(next.transcript, params.targetSeconds) < playbackDistance(best.transcript, params.targetSeconds) ? next : best);
  const base = closest(attempts);
  const retake = await synthesizeSpeechToTargetDurationMp3({ text: base.script.fullVoiceoverScript,
    elevenLabsVoiceId: voiceId, targetDurationSeconds: targetVoiceSeconds, maxSpeed: MAX_FALLBACK_TTS_SPEED,
    narrationLocale: params.narrationLocale, voiceDeliveryStyle: params.voiceDeliveryStyle });
  const retakeAudio = await persistVoiceMp3({ userId: params.userId, generationId: params.generationId,
    buffer: retake.buffer, filename: "voice-revised-timed.mp3" });
  const retakeVoice: VoiceoverStepResult = { ...params.voice, audioUrl: retakeAudio.audioUrl,
    audioObjectKey: retakeAudio.audioObjectKey, mastering: retakeAudio.mastering, modelId: retake.modelId,
    direction: undefined, characterCount: base.script.fullVoiceoverScript.length,
    audioDurationSecs: retake.audioDurationSecs ?? estimateElevenLabsMp3DurationSeconds(retake.buffer),
    voiceSpeed: retake.voiceSpeed };
  const retakeTranscript = await transcribeAudioFromUrl({ audioUrl: retakeAudio.audioUrl,
    languageCode: params.narrationLocale, requireSpokenWords: true });
  const retakeAttempt = { script: base.script, voice: retakeVoice, transcript: retakeTranscript, revised: true };
  issue = narrationTimingIssue(retakeTranscript, params.targetSeconds);
  if (!issue) return finish(retakeAttempt);
  attempts.push(retakeAttempt);

  const acceptable = attempts.filter((attempt) => !narrationTimingIssue(attempt.transcript, params.targetSeconds, FALLBACK_WINDOW));
  if (acceptable.length) {
    const best = closest(acceptable);
    console.warn("Narration accepted in the widened render-tempo window", {
      generationId: params.generationId, targetSeconds: params.targetSeconds,
      measuredSeconds: best.transcript.audioDurationSecs ?? best.transcript.words.at(-1)?.end,
    });
    return finish(best);
  }
  throw new NarrationTimingFitError(
    `Narration could not fit the selected duration naturally after ${MAX_TIMING_REVISIONS} revisions and a speed-controlled retake: ${narrationTimingIssue(closest(attempts).transcript, params.targetSeconds) ?? issue}`,
  );
}

/** Rebuild the shot plan for revised text, as a fresh plan would be. */
async function withFreshPlan(params: ReconcileParams, attempt: ReconcileResult): Promise<ReconcileResult> {
  if (!attempt.revised || attempt.script === params.script) return attempt;
  const plannedScript = params.script.productionPlan && process.env.VIDEO_SCRIPT_PLANNING_ENABLED === "true"
    ? await attachProductionPlan(attempt.script, { durationSeconds: params.targetSeconds, locale: params.narrationLocale,
        visualMode: params.generationMode === "avatar" ? "presenter" : params.generationMode,
        videoStyle: params.videoStyle, mediaMode: params.mediaMode, aspect: params.aspect,
        storyOutline: params.script.productionPlan.story })
    : attempt.script;
  return { ...attempt, script: plannedScript };
}

/**
 * Pipeline v2: the video follows the narration. Problems are only a story
 * that ends outside target ± 7s (silence after the last word is trimmed by
 * the renderer, never stretched).
 */
export function naturalNarrationIssue(transcript: TranscriptionStepResult, targetSeconds: number): string | null {
  const spokenEnd = spokenEndSeconds(transcript);
  if (!spokenEnd || !Number.isFinite(targetSeconds) || targetSeconds <= 0) return "Narration timing could not be measured.";
  const output = naturalOutputSeconds(transcript, targetSeconds);
  const window = naturalDurationWindow(targetSeconds);
  if (output > window.max) return `Narration runs ${output.toFixed(1)}s; a ${targetSeconds}s video allows up to ${window.max}s.`;
  if (output < window.min) return `Narration ends at ${output.toFixed(1)}s; a ${targetSeconds}s video needs at least ${window.min}s.`;
  return null;
}

/** Hard ceiling after every correction: a little past the cap, never more. */
const NATURAL_ACCEPT_OVERRUN_SECONDS = 3;

async function reconcileNarrationNaturally(params: ReconcileParams): Promise<ReconcileResult> {
  const original: ReconcileResult = { script: params.script, transcript: params.transcript, voice: params.voice, revised: false };
  const issue = naturalNarrationIssue(params.transcript, params.targetSeconds);
  if (!issue) return original;
  const window = naturalDurationWindow(params.targetSeconds);
  const outputOf = (attempt: ReconcileResult) => naturalOutputSeconds(attempt.transcript, params.targetSeconds);
  const distance = (attempt: ReconcileResult) => Math.abs(outputOf(attempt) - params.targetSeconds);
  const closest = (attempts: ReconcileResult[]) => attempts.reduce((best, next) => distance(next) < distance(best) ? next : best);
  const acceptOrThrow = async (attempts: ReconcileResult[], lastIssue: string) => {
    const best = closest(attempts);
    // Too short is acceptable (cheaper, still a complete story); too long only
    // within a small overrun so provider cost stays bounded.
    if (outputOf(best) <= window.max + NATURAL_ACCEPT_OVERRUN_SECONDS) {
      console.warn("Narration accepted outside the natural window", {
        generationId: params.generationId, targetSeconds: params.targetSeconds, outputSeconds: outputOf(best),
      });
      return withFreshPlan(params, best);
    }
    throw new NarrationTimingFitError(`Narration could not fit the ${params.targetSeconds}s target naturally: ${lastIssue}`);
  };
  if (!params.voice.elevenLabsVoiceId) return acceptOrThrow([original], issue);

  const voiceId = params.voice.elevenLabsVoiceId;
  const tooLong = outputOf(original) > window.max;
  const model = textModel("video_script");
  const client = createObservedOpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 90_000, maxRetries: 1 });
  const targetVoiceSeconds = params.targetSeconds - NATURAL_TAIL_SECONDS;
  // One text correction toward the target.
  const revised = await reviseNarration({
    params, client, model, voiceId, currentScript: params.script, issue, attempt: 1,
    measuredSeconds: spokenEndSeconds(params.transcript) ?? params.targetSeconds, targetVoiceSeconds,
  });
  const revision: ReconcileResult = { ...revised, revised: true };
  const revisionIssue = naturalNarrationIssue(revision.transcript, params.targetSeconds);
  if (!revisionIssue) return withFreshPlan(params, revision);
  if (!tooLong || outputOf(revision) <= window.max) return acceptOrThrow([original, revision], revisionIssue);

  // Still too long: one speed-controlled retake of the closer text (≤1.08×).
  const base = closest([original, revision]);
  const retake = await synthesizeSpeechToTargetDurationMp3({ text: base.script.fullVoiceoverScript,
    elevenLabsVoiceId: voiceId, targetDurationSeconds: targetVoiceSeconds,
    narrationLocale: params.narrationLocale, voiceDeliveryStyle: params.voiceDeliveryStyle });
  const retakeAudio = await persistVoiceMp3({ userId: params.userId, generationId: params.generationId,
    buffer: retake.buffer, filename: "voice-revised-natural.mp3" });
  const retakeVoice: VoiceoverStepResult = { ...params.voice, audioUrl: retakeAudio.audioUrl,
    audioObjectKey: retakeAudio.audioObjectKey, mastering: retakeAudio.mastering, modelId: retake.modelId,
    direction: undefined, characterCount: base.script.fullVoiceoverScript.length,
    audioDurationSecs: retake.audioDurationSecs ?? estimateElevenLabsMp3DurationSeconds(retake.buffer),
    voiceSpeed: retake.voiceSpeed };
  const retakeTranscript = await transcribeAudioFromUrl({ audioUrl: retakeAudio.audioUrl,
    languageCode: params.narrationLocale, requireSpokenWords: true });
  const retakeAttempt: ReconcileResult = { script: base.script, voice: retakeVoice, transcript: retakeTranscript, revised: true };
  const retakeIssue = naturalNarrationIssue(retakeTranscript, params.targetSeconds);
  if (!retakeIssue) return withFreshPlan(params, retakeAttempt);
  return acceptOrThrow([original, revision, retakeAttempt], retakeIssue);
}
