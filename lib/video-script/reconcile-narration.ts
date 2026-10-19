import { aiObservabilityProperties, createAiObservation, createObservedOpenAI } from "@/lib/analytics/posthog-ai";
import type { TranscriptionStepResult } from "@/lib/captions/types";
import { persistVoiceMp3 } from "@/lib/elevenlabs/persist-voice-audio";
import { transcribeAudioFromUrl } from "@/lib/elevenlabs/speech-to-text";
import { estimateElevenLabsMp3DurationSeconds, synthesizeExpressiveStoryToMp3, synthesizeSpeechToTargetDurationMp3 } from "@/lib/elevenlabs/synthesize";
import type { VoiceDeliveryStyle } from "@/lib/elevenlabs/delivery-style";
import type { VoiceoverStepResult } from "@/lib/elevenlabs/voice-step-result";
import { attachProductionPlan } from "./plan-script";
import { textModel, textRequestOptions } from "./model-config";
import type { VideoScriptPack } from "./types";

// Small TTS duration differences are corrected by the shared renderer, which
// scales the voice, scene boundaries and caption timestamps by the same ratio.
const MIN_NATURAL_PLAYBACK_RATE = 0.92;
const MAX_NATURAL_PLAYBACK_RATE = 1.08;
const MAX_TIMING_REVISIONS = 2;

export class NarrationTimingFitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NarrationTimingFitError";
  }
}

export function narrationTimingIssue(transcript: TranscriptionStepResult, targetSeconds: number): string | null {
  const spoken = transcript.words.filter((word) => word.type === "word" && Number.isFinite(word.start) && Number.isFinite(word.end) && word.end > word.start);
  const duration = transcript.audioDurationSecs ?? spoken.at(-1)?.end;
  if (!duration || !Number.isFinite(duration) || !spoken.length || !Number.isFinite(targetSeconds) || targetSeconds <= 0)
    return "Narration timing could not be measured.";
  if (spoken.at(-1)!.end > duration + 0.1) return "The final spoken word exceeds the measured audio duration.";
  const playbackRate = duration / targetSeconds;
  if (playbackRate > MAX_NATURAL_PLAYBACK_RATE) return `Narration runs ${duration.toFixed(1)}s for a ${targetSeconds}s video.`;
  if (playbackRate < MIN_NATURAL_PLAYBACK_RATE) return `Narration leaves ${(targetSeconds - duration).toFixed(1)}s unused.`;
  if (spoken[0].start / playbackRate > 1.5 || (duration - spoken.at(-1)!.end) / playbackRate > 2.5)
    return "Narration has a long silent opening or ending.";
  return null;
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
}): Promise<{ script: VideoScriptPack; transcript: TranscriptionStepResult; voice: VoiceoverStepResult; revised: boolean }> {
  let issue = narrationTimingIssue(params.transcript, params.targetSeconds);
  if (!issue) return { script: params.script, transcript: params.transcript, voice: params.voice, revised: false };
  if (!params.voice.elevenLabsVoiceId) throw new NarrationTimingFitError(issue);
  const model = textModel("video_script");
  const observation = createAiObservation(params.generationId, params.userId);
  const { client, flush } = createObservedOpenAI(process.env.OPENAI_API_KEY, observation, { timeout: 90_000, maxRetries: 1 });
  const targetVoiceSeconds = params.targetSeconds - 0.8;
  let currentScript = params.script;
  let currentTranscript = params.transcript;
  for (let attempt = 1; attempt <= MAX_TIMING_REVISIONS; attempt++) {
    const measuredDuration = currentTranscript.audioDurationSecs ?? currentTranscript.words.at(-1)?.end;
    const previousDuration = measuredDuration && Number.isFinite(measuredDuration) && measuredDuration > 0
      ? measuredDuration : params.targetSeconds;
    const response = await client.chat.completions.create({
      ...textRequestOptions(model, 3000),
      ...aiObservabilityProperties(observation), store: false,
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
    await flush();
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
          elevenLabsVoiceId: params.voice.elevenLabsVoiceId, targetDurationSeconds: params.targetSeconds,
          narrationLocale: params.narrationLocale, voiceDeliveryStyle: params.voiceDeliveryStyle })
      : null;
    const expressive = timed ? null : await synthesizeExpressiveStoryToMp3({
      text: script.fullVoiceoverScript, storySegments: script.scenes.map(({ index, voiceover }) => ({ index, text: voiceover })),
      elevenLabsVoiceId: params.voice.elevenLabsVoiceId, generationId: params.generationId,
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
    issue = narrationTimingIssue(transcript, params.targetSeconds);
    if (!issue) {
      const plannedScript = params.script.productionPlan && process.env.VIDEO_SCRIPT_PLANNING_ENABLED === "true"
        ? await attachProductionPlan(script, { durationSeconds: params.targetSeconds, locale: params.narrationLocale,
            visualMode: params.generationMode === "avatar" ? "presenter" : params.generationMode,
            videoStyle: params.videoStyle, mediaMode: params.mediaMode, aspect: params.aspect,
            storyOutline: params.script.productionPlan.story, aiObservation: observation })
        : script;
      return { script: plannedScript, voice, transcript, revised: true };
    }
    currentScript = script;
    currentTranscript = transcript;
  }
  throw new NarrationTimingFitError(`Narration could not fit the selected duration naturally after ${MAX_TIMING_REVISIONS} revisions: ${issue}`);
}
