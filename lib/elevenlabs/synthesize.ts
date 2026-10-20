import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { assertMasteringReady } from "@/lib/audio-mastering/client";
import {
  directStoryPerformance,
  type StoryDirection,
  type VoiceStorySegment,
} from "./story-director";
import { readableStreamToBuffer } from "./stream-to-buffer";
import {
  generationNarrationModel,
  timedSpeechModelFor,
  supportsPerformanceTags,
  supportsNarrationLanguage,
} from "./model-routing";
import { countNarrationUnits, narrationProfile } from "@/lib/video-script/locale";
import { performanceProfile } from "./performance-profile";
import { readGenerationAudioContext } from "@/lib/video-generations/audio-context";
import type { VoiceDirectionMetadata } from "./voice-step-result";
import { directedSpeechText, timedVoiceStyle, type VoiceDeliveryStyle } from "./delivery-style";
import {
  pronunciationDictionaries,
  type PronunciationLocator,
} from "./pronunciation";

type SpeechVoiceSettings = {
  stability?: number;
  similarityBoost?: number;
  style?: number;
  useSpeakerBoost?: boolean;
  speed?: number;
};

/** Proven timing-compatible model retained for presenter speech and safe fallback. */
export const ELEVEN_TTS_MODEL = "eleven_turbo_v2_5";
/** Expressive narration model. Duration-locked presenter speech stays on the timed model above. */
export const ELEVEN_EXPRESSIVE_TTS_MODEL = "eleven_v3";

export const ELEVEN_TTS_OUTPUT_FORMAT = "mp3_44100_128" as const;
const ELEVEN_TTS_BITRATE_BITS_PER_SECOND = 128_000;
const TARGET_TTS_WORDS_PER_SECOND = 3.35;
// Voices have different baseline speaking rates. Bound adjustments, then use
// measured audio and revise text if the selected voice still misses the slot.
const MIN_TTS_SPEED = 0.75;
const MAX_TTS_SPEED = 1.08;
/** ElevenLabs' own upper bound for the speed setting; last-resort fits only. */
export const MAX_FALLBACK_TTS_SPEED = 1.15;

function id3v2TagSize(buffer: Buffer): number {
  if (
    buffer.length < 10 ||
    buffer[0] !== 0x49 ||
    buffer[1] !== 0x44 ||
    buffer[2] !== 0x33
  ) {
    return 0;
  }
  const size =
    ((buffer[6] & 0x7f) << 21) |
    ((buffer[7] & 0x7f) << 14) |
    ((buffer[8] & 0x7f) << 7) |
    (buffer[9] & 0x7f);
  return Math.min(buffer.length, 10 + size);
}

export function estimateElevenLabsMp3DurationSeconds(
  buffer: Buffer,
): number | null {
  if (buffer.length === 0) return null;
  const start = id3v2TagSize(buffer);
  const hasId3v1 =
    buffer.length >= 128 &&
    buffer[buffer.length - 128] === 0x54 &&
    buffer[buffer.length - 127] === 0x41 &&
    buffer[buffer.length - 126] === 0x47;
  const end = hasId3v1 ? buffer.length - 128 : buffer.length;
  const audioBytes = Math.max(0, end - start);
  if (audioBytes === 0) return null;
  return (audioBytes * 8) / ELEVEN_TTS_BITRATE_BITS_PER_SECOND;
}

function clampVoiceSpeed(speed: number, maxSpeed = MAX_TTS_SPEED): number {
  if (!Number.isFinite(speed) || speed <= 0) return 1;
  return Math.max(MIN_TTS_SPEED, Math.min(maxSpeed, speed));
}

function initialVoiceSpeed(params: {
  text: string;
  targetDurationSeconds: number;
  locale: string;
  maxSpeed?: number;
}): number {
  // Locale word segments, so Tamil, Hindi, CJK, etc. are not counted as zero
  // English words. The timed model's natural rate scales with the locale's.
  const units = countNarrationUnits(params.text, params.locale);
  if (units === 0 || params.targetDurationSeconds <= 0) return 1;
  const unitsPerSecond = TARGET_TTS_WORDS_PER_SECOND *
    (narrationProfile(params.locale).unitsPerSecond / narrationProfile("en-US").unitsPerSecond);
  const densitySpeed = units / (params.targetDurationSeconds * unitsPerSecond);
  return clampVoiceSpeed(densitySpeed, params.maxSpeed);
}

/**
 * Renders full narration to MP3 via [Text to Speech](https://elevenlabs.io/docs/eleven-api/guides/cookbooks/text-to-speech).
 */
export async function synthesizeSpeechToMp3(params: {
  text: string;
  elevenLabsVoiceId: string;
  voiceSettings?: SpeechVoiceSettings;
  modelId?: string;
  seed?: number;
  languageCode?: string;
  pronunciationDictionaryLocators?: PronunciationLocator[];
}): Promise<Buffer> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Missing ELEVENLABS_API_KEY for text-to-speech.");
  }

  // Bounded so a stalled TTS request fails inside the workflow step window.
  const client = new ElevenLabsClient({ apiKey, timeoutInSeconds: 150, maxRetries: 1 });
  await assertMasteringReady();
  const stream = await client.textToSpeech.convert(params.elevenLabsVoiceId, {
    text: params.text,
    modelId: params.modelId ?? ELEVEN_TTS_MODEL,
    outputFormat: ELEVEN_TTS_OUTPUT_FORMAT,
    voiceSettings: params.voiceSettings,
    seed: params.seed,
    languageCode: params.languageCode,
    pronunciationDictionaryLocators: params.pronunciationDictionaryLocators,
  });

  return readableStreamToBuffer(stream);
}

function stableSpeechSeed(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Generates a full story narration with Eleven v3. Direction is best-effort:
 * if the directing pass fails, the original narration is still synthesized so
 * a temporary OpenAI failure cannot break the video workflow.
 */
export async function synthesizeExpressiveStoryToMp3(params: {
  text: string;
  storySegments: VoiceStorySegment[];
  elevenLabsVoiceId: string;
  generationId: string;
  narrationLocale?: string;
  voiceDeliveryStyle?: VoiceDeliveryStyle;
}): Promise<{
  buffer: Buffer;
  modelId: string;
  directed: boolean;
  direction?: VoiceDirectionMetadata;
}> {
  let speechText = params.text;
  let directed = false;
  let beatDirections: StoryDirection[] = [];
  const context =
    process.env.VIDEO_STORY_VOICE_ENABLED === "true"
      ? await readGenerationAudioContext(params.generationId)
      : null;
  const enhanced = context?.generator_family === "faceless";
  const locale = params.narrationLocale ?? context?.narration_locale ?? "en-US";
  const modelId = enhanced ? generationNarrationModel("faceless", locale) : ELEVEN_EXPRESSIVE_TTS_MODEL;
  const plan = enhanced ? context.production_plan : null;
  const profile = performanceProfile(
    `${plan?.story.narratorProfile ?? ""} ${plan?.story.tone ?? ""}`,
  );
  const languageCode = new Intl.Locale(locale).language;
  const dictionaries = enhanced
    ? pronunciationDictionaries(context.narration_locale)
    : undefined;
  if (languageCode && !supportsNarrationLanguage(modelId, languageCode)) {
    throw new Error(
      `Narration model ${modelId} does not support ${languageCode}. Use eleven_v3 or eleven_v4.`,
    );
  }
  const metadata = (
    actualModel: string,
    wasDirected: boolean,
  ): VoiceDirectionMetadata | undefined =>
    enhanced
      ? {
          version: 1,
          locale: context.narration_locale,
          requestedModel: modelId,
          actualModel,
          directed: wasDirected,
          beats: wasDirected ? beatDirections : [],
          performance: profile.name,
          fallback: actualModel !== modelId,
        }
      : undefined;

  if (supportsPerformanceTags(modelId)) {
    try {
      const performance = await directStoryPerformance({
        fullText: params.text,
        segments: params.storySegments,
        context: enhanced
          ? {
              locale: context.narration_locale,
              plan,
              performance: profile.name,
            }
          : undefined,
      });
      speechText = performance.text;
      beatDirections = performance.directions;
      directed = true;
    } catch (error) {
      console.warn("Voice direction failed; using clean narration.", {
        generationId: params.generationId,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  try {
    const buffer = await synthesizeSpeechToMp3({
      text: supportsPerformanceTags(modelId)
        ? directedSpeechText(speechText, params.voiceDeliveryStyle ?? "auto")
        : speechText,
      elevenLabsVoiceId: params.elevenLabsVoiceId,
      modelId,
      languageCode,
      pronunciationDictionaryLocators: dictionaries,
      // Natural v3 stability balances tag adherence with repeatable narration.
      voiceSettings: enhanced
        ? {
            stability: beatDirections.length
              ? Math.round(
                  (beatDirections.reduce(
                    (sum, b) => sum + (b.stability ?? 0.5),
                    0,
                  ) /
                    beatDirections.length) *
                    2,
                ) / 2
              : profile.stability,
            ...(supportsPerformanceTags(modelId)
              ? {}
              : { style: timedVoiceStyle(params.voiceDeliveryStyle ?? "auto") ?? profile.style, speed: profile.speed }),
          }
        : { stability: 0.5 },
      seed: stableSpeechSeed(params.generationId),
    });
    return {
      buffer,
      modelId,
      directed,
      direction: metadata(modelId, directed),
    };
  } catch (error) {
    console.warn(
      "ElevenLabs narration failed; trying the configured safe fallback.",
      {
        generationId: params.generationId,
        message: error instanceof Error ? error.message : String(error),
      },
    );
    const fallback = enhanced
      ? modelId === "eleven_v4"
        ? "eleven_v3"
        : "eleven_multilingual_v2"
      : ELEVEN_TTS_MODEL;
    if (fallback === modelId) throw error;
    // Account, quota and voice errors fail the same way on every model; only
    // model-side failures justify a (lower quality) second attempt.
    if (!modelFallbackCanHelp(error)) throw error;
    if (languageCode && !supportsNarrationLanguage(fallback, languageCode))
      throw error;
    const buffer = await synthesizeSpeechToMp3({
      text: supportsPerformanceTags(fallback)
        ? directedSpeechText(params.text, params.voiceDeliveryStyle ?? "auto")
        : params.text,
      elevenLabsVoiceId: params.elevenLabsVoiceId,
      modelId: fallback,
      languageCode,
      pronunciationDictionaryLocators: dictionaries,
    });
    return {
      buffer,
      modelId: fallback,
      directed: false,
      direction: metadata(fallback, false),
    };
  }
}

function modelFallbackCanHelp(error: unknown): boolean {
  const status = (error as { statusCode?: unknown })?.statusCode;
  if (status === 401 || status === 402 || status === 403 || status === 404) return false;
  const message = error instanceof Error ? error.message : String(error);
  return !/quota|voice_not_found|mastering/i.test(message);
}

export async function synthesizeSpeechToTargetDurationMp3(params: {
  text: string;
  elevenLabsVoiceId: string;
  targetDurationSeconds: number;
  maxDurationSeconds?: number;
  /** Let the presenter scene fitter inspect measured audio before deciding whether to revise text. */
  allowTimingMismatch?: boolean;
  /** Raise the speed cap (up to MAX_FALLBACK_TTS_SPEED) for last-resort fits. */
  maxSpeed?: number;
  narrationLocale?: string;
  voiceDeliveryStyle?: VoiceDeliveryStyle;
}): Promise<{
  buffer: Buffer;
  audioDurationSecs: number | null;
  voiceSpeed: number;
  modelId: string;
}> {
  const locale = params.narrationLocale ?? "en-US";
  const languageCode = new Intl.Locale(locale).language;
  const modelId = timedSpeechModelFor(languageCode);
  const maxSpeed = Math.min(MAX_FALLBACK_TTS_SPEED, params.maxSpeed ?? MAX_TTS_SPEED);
  if (modelId === "eleven_v3") {
    const baseText = directedSpeechText(params.text, params.voiceDeliveryStyle ?? "auto");
    let buffer = await synthesizeSpeechToMp3({
      text: baseText,
      elevenLabsVoiceId: params.elevenLabsVoiceId,
      modelId,
      languageCode,
      voiceSettings: { stability: 0.5 },
    });
    let audioDurationSecs = estimateElevenLabsMp3DurationSeconds(buffer);
    if (params.maxDurationSeconds && audioDurationSecs && params.targetDurationSeconds > 0 &&
      (audioDurationSecs > params.targetDurationSeconds * 1.1 || audioDurationSecs < params.targetDurationSeconds * 0.88)) {
      const cue = audioDurationSecs > params.targetDurationSeconds ? "[speaking quickly]" : "[speaking slowly]";
      const retry = await synthesizeSpeechToMp3({
        text: `${cue} ${baseText}`, elevenLabsVoiceId: params.elevenLabsVoiceId,
        modelId, languageCode, voiceSettings: { stability: 0.5 },
      });
      const retryDuration = estimateElevenLabsMp3DurationSeconds(retry);
      if (retryDuration && Math.abs(retryDuration - params.targetDurationSeconds) < Math.abs(audioDurationSecs - params.targetDurationSeconds)) {
        buffer = retry;
        audioDurationSecs = retryDuration;
      }
    }
    if (!params.allowTimingMismatch && params.maxDurationSeconds && audioDurationSecs && (audioDurationSecs > params.targetDurationSeconds * 1.25 || audioDurationSecs < params.targetDurationSeconds * 0.7)) {
      throw new Error("Narration timing did not fit the selected video duration. Try a shorter brief.");
    }
    if (!params.allowTimingMismatch && audioDurationSecs && params.maxDurationSeconds && audioDurationSecs > params.maxDurationSeconds) {
      throw new Error("Scene narration exceeds its lip-sync clip. Try a shorter brief.");
    }
    return { buffer, audioDurationSecs, voiceSpeed: 1, modelId };
  }
  let voiceSpeed = initialVoiceSpeed({
    text: params.text,
    targetDurationSeconds: params.targetDurationSeconds,
    locale,
    maxSpeed,
  });
  let buffer = await synthesizeSpeechToMp3({
    text: params.text,
    elevenLabsVoiceId: params.elevenLabsVoiceId,
    voiceSettings: { speed: voiceSpeed, style: timedVoiceStyle(params.voiceDeliveryStyle ?? "auto") },
    modelId,
    languageCode,
  });
  let audioDurationSecs = estimateElevenLabsMp3DurationSeconds(buffer);

  if (
    audioDurationSecs &&
    params.targetDurationSeconds > 0 &&
    (audioDurationSecs < params.targetDurationSeconds * 0.92 ||
      audioDurationSecs > params.targetDurationSeconds * 1.08)
  ) {
    const correctedSpeed = clampVoiceSpeed(
      voiceSpeed * (audioDurationSecs / params.targetDurationSeconds),
      maxSpeed,
    );
    if (Math.abs(correctedSpeed - voiceSpeed) >= 0.03) {
      voiceSpeed = correctedSpeed;
      buffer = await synthesizeSpeechToMp3({
        text: params.text,
        elevenLabsVoiceId: params.elevenLabsVoiceId,
        // Same delivery style as the first pass; only the speed changes.
        voiceSettings: { speed: voiceSpeed, style: timedVoiceStyle(params.voiceDeliveryStyle ?? "auto") },
        modelId,
        languageCode,
      });
      audioDurationSecs = estimateElevenLabsMp3DurationSeconds(buffer);
    }
  }

  return { buffer, audioDurationSecs, voiceSpeed, modelId };
}
