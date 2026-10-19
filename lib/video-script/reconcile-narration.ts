import OpenAI from "openai";
import type { TranscriptionStepResult } from "@/lib/captions/types";
import { persistVoiceMp3 } from "@/lib/elevenlabs/persist-voice-audio";
import { transcribeAudioFromUrl } from "@/lib/elevenlabs/speech-to-text";
import { estimateElevenLabsMp3DurationSeconds, synthesizeExpressiveStoryToMp3, synthesizeSpeechToTargetDurationMp3 } from "@/lib/elevenlabs/synthesize";
import type { VoiceDeliveryStyle } from "@/lib/elevenlabs/delivery-style";
import type { VoiceoverStepResult } from "@/lib/elevenlabs/voice-step-result";
import { attachProductionPlan } from "./plan-script";
import { textModel, textRequestOptions } from "./model-config";
import type { VideoScriptPack } from "./types";

export function narrationTimingIssue(transcript: TranscriptionStepResult, targetSeconds: number): string | null {
  const spoken = transcript.words.filter((word) => word.type === "word" && Number.isFinite(word.start) && Number.isFinite(word.end));
  const duration = transcript.audioDurationSecs ?? spoken.at(-1)?.end;
  if (!duration || !Number.isFinite(duration) || !spoken.length) return "Narration timing could not be measured.";
  if (duration > targetSeconds + 0.25) return `Narration runs ${duration.toFixed(1)}s for a ${targetSeconds}s video.`;
  if (duration < targetSeconds - 2) return `Narration leaves ${(targetSeconds - duration).toFixed(1)}s unused.`;
  if (spoken.at(-1)!.end > targetSeconds + 0.1) return "The final spoken word exceeds the selected runtime.";
  if (spoken[0].start > 1.5 || targetSeconds - spoken.at(-1)!.end > 2.5)
    return "Narration has a long silent opening or ending.";
  return null;
}

/** One bounded correction before any visual asset is generated. */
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
  const issue = narrationTimingIssue(params.transcript, params.targetSeconds);
  if (!issue) return { script: params.script, transcript: params.transcript, voice: params.voice, revised: false };
  if (!params.voice.elevenLabsVoiceId) throw new Error(issue);
  const model = textModel("video_script");
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 90_000, maxRetries: 1 });
  const previousDuration = params.transcript.audioDurationSecs ?? params.transcript.words.at(-1)?.end ?? params.targetSeconds;
  const targetVoiceSeconds = params.targetSeconds - 0.8;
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
        "Make the smallest edits necessary. End each scene on a complete natural sentence. Do not add stage directions, unsupported facts, or filler.",
        "Do not replace a supplied voiceover with a new story. Do not use punctuation tricks or performance tags to change duration.",
      ].join("\n") },
      { role: "user", content: JSON.stringify({ issue, measuredSeconds: previousDuration,
        targetVoiceSeconds, locale: params.narrationLocale, scenes: params.script.scenes.map(({ index, voiceover }) => ({ index, voiceover })) }) },
    ],
  });
  const choice = response.choices[0];
  if (choice?.message.refusal || choice?.finish_reason !== "stop" || !choice.message.content) throw new Error("Could not revise narration timing.");
  let raw: { scenes?: { index?: number; voiceover?: string }[] };
  try { raw = JSON.parse(choice.message.content); } catch { throw new Error("Narration timing revision was invalid."); }
  if (!Array.isArray(raw.scenes) || raw.scenes.length !== params.script.scenes.length ||
    raw.scenes.some((scene, i) => scene.index !== params.script.scenes[i].index || !scene.voiceover?.trim())) {
    throw new Error("Narration timing revision changed the scene structure.");
  }
  const revisedScenes = params.script.scenes.map((scene, i) => ({ ...scene, voiceover: raw.scenes![i].voiceover!.trim() }));
  let script: VideoScriptPack = { ...params.script, scenes: revisedScenes,
    fullVoiceoverScript: revisedScenes.map((scene) => scene.voiceover).join(" "),
    productionPlan: null, planningStatus: params.script.productionPlan ? "failed" : params.script.planningStatus };
  if (params.script.productionPlan && process.env.VIDEO_SCRIPT_PLANNING_ENABLED === "true") {
    script = await attachProductionPlan(script, { durationSeconds: params.targetSeconds, locale: params.narrationLocale,
      visualMode: params.generationMode === "avatar" ? "presenter" : params.generationMode,
      videoStyle: params.videoStyle, mediaMode: params.mediaMode, aspect: params.aspect,
      storyOutline: params.script.productionPlan.story });
  }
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
    buffer: speech.buffer, filename: "voice-revised.mp3" });
  const voice: VoiceoverStepResult = { ...params.voice, audioUrl: persisted.audioUrl,
    audioObjectKey: persisted.audioObjectKey, mastering: persisted.mastering,
    modelId: speech.modelId, direction: expressive?.direction, characterCount: script.fullVoiceoverScript.length,
    audioDurationSecs: timed?.audioDurationSecs ?? estimateElevenLabsMp3DurationSeconds(speech.buffer),
    voiceSpeed: timed?.voiceSpeed ?? null };
  const transcript = await transcribeAudioFromUrl({ audioUrl: persisted.audioUrl,
    languageCode: new Intl.Locale(params.narrationLocale).language });
  const revisedIssue = narrationTimingIssue(transcript, params.targetSeconds);
  if (revisedIssue) throw new Error(`Narration could not fit the selected duration naturally after one revision: ${revisedIssue}`);
  return { script, voice, transcript, revised: true };
}
