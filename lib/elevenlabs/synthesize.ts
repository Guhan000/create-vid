import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import {
  directStoryForSpeech,
  type VoiceStorySegment,
} from "./story-director";
import { readableStreamToBuffer } from "./stream-to-buffer";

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
const MIN_TTS_SPEED = 0.7;
const MAX_TTS_SPEED = 1.2;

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

export function estimateElevenLabsMp3DurationSeconds(buffer: Buffer): number | null {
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

function countSpokenWords(text: string): number {
  return text.match(/[A-Za-z0-9]+(?:'[A-Za-z0-9]+)?/g)?.length ?? 0;
}

function clampVoiceSpeed(speed: number): number {
  if (!Number.isFinite(speed) || speed <= 0) return 1;
  return Math.max(MIN_TTS_SPEED, Math.min(MAX_TTS_SPEED, speed));
}

function initialVoiceSpeed(params: {
  text: string;
  targetDurationSeconds: number;
}): number {
  const words = countSpokenWords(params.text);
  if (words === 0 || params.targetDurationSeconds <= 0) return 1;
  const densitySpeed =
    words / (params.targetDurationSeconds * TARGET_TTS_WORDS_PER_SECOND);
  return clampVoiceSpeed(densitySpeed);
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
}): Promise<Buffer> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Missing ELEVENLABS_API_KEY for text-to-speech.");
  }

  const client = new ElevenLabsClient({ apiKey });
  const stream = await client.textToSpeech.convert(params.elevenLabsVoiceId, {
    text: params.text,
    modelId: params.modelId ?? ELEVEN_TTS_MODEL,
    outputFormat: ELEVEN_TTS_OUTPUT_FORMAT,
    voiceSettings: params.voiceSettings,
    seed: params.seed,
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
}): Promise<{
  buffer: Buffer;
  modelId: string;
  directed: boolean;
}> {
  let speechText = params.text;
  let directed = false;

  try {
    speechText = await directStoryForSpeech({
      fullText: params.text,
      segments: params.storySegments,
    });
    directed = true;
  } catch (error) {
    console.warn("Voice direction failed; using clean narration with Eleven v3.", {
      generationId: params.generationId,
      message: error instanceof Error ? error.message : String(error),
    });
  }

  try {
    const buffer = await synthesizeSpeechToMp3({
      text: speechText,
      elevenLabsVoiceId: params.elevenLabsVoiceId,
      modelId: ELEVEN_EXPRESSIVE_TTS_MODEL,
      // Natural v3 stability balances tag adherence with repeatable narration.
      voiceSettings: { stability: 0.5 },
      seed: stableSpeechSeed(params.generationId),
    });
    return { buffer, modelId: ELEVEN_EXPRESSIVE_TTS_MODEL, directed };
  } catch (error) {
    console.warn("Expressive ElevenLabs synthesis failed; using timed-model fallback.", {
      generationId: params.generationId,
      message: error instanceof Error ? error.message : String(error),
    });
    const buffer = await synthesizeSpeechToMp3({
      text: params.text,
      elevenLabsVoiceId: params.elevenLabsVoiceId,
      modelId: ELEVEN_TTS_MODEL,
    });
    return { buffer, modelId: ELEVEN_TTS_MODEL, directed: false };
  }
}

export async function synthesizeSpeechToTargetDurationMp3(params: {
  text: string;
  elevenLabsVoiceId: string;
  targetDurationSeconds: number;
}): Promise<{
  buffer: Buffer;
  audioDurationSecs: number | null;
  voiceSpeed: number;
}> {
  let voiceSpeed = initialVoiceSpeed({
    text: params.text,
    targetDurationSeconds: params.targetDurationSeconds,
  });
  let buffer = await synthesizeSpeechToMp3({
    text: params.text,
    elevenLabsVoiceId: params.elevenLabsVoiceId,
    voiceSettings: { speed: voiceSpeed },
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
    );
    if (Math.abs(correctedSpeed - voiceSpeed) >= 0.03) {
      voiceSpeed = correctedSpeed;
      buffer = await synthesizeSpeechToMp3({
        text: params.text,
        elevenLabsVoiceId: params.elevenLabsVoiceId,
        voiceSettings: { speed: voiceSpeed },
      });
      audioDurationSecs = estimateElevenLabsMp3DurationSeconds(buffer);
    }
  }

  return { buffer, audioDurationSecs, voiceSpeed };
}
