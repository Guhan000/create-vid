import type { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { createElevenLabsClient } from "./client";
import type { TranscriptionStepResult, TranscriptWord } from "@/lib/captions/types";
import { retriableStepError } from "@/lib/video-workflow/errors";

/**
 * Latest scribe model — better word timing accuracy than scribe_v1.
 * @see https://elevenlabs.io/docs/api-reference/speech-to-text
 */
export const ELEVEN_STT_MODEL = "scribe_v2";

async function getClient(): Promise<ElevenLabsClient> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Missing ELEVENLABS_API_KEY for speech-to-text.");
  }
  return await createElevenLabsClient({ apiKey, timeoutInSeconds: 150, maxRetries: 1 });
}

function toTranscriptWord(
  raw: { text: string; start?: number; end?: number; type: "word" | "spacing" | "audio_event" },
): TranscriptWord {
  return {
    text: raw.text,
    start: typeof raw.start === "number" ? raw.start : 0,
    end: typeof raw.end === "number" ? raw.end : 0,
    type: raw.type,
  };
}

/**
 * Transcribe the audio at a public R2 URL into word-level tokens.
 *
 * We pass `cloudStorageUrl` instead of re-uploading the MP3 bytes — the file
 * is already public in our R2 bucket after the TTS step. Multi-channel and
 * diarization are off; this is single-speaker narration.
 */
/** Scribe expects an ISO-639 language, not a full locale such as "en-US". */
export function sttLanguageCode(locale?: string): string | undefined {
  if (!locale?.trim() || locale === "und") return undefined;
  try {
    return new Intl.Locale(locale.trim()).language || undefined;
  } catch {
    return undefined;
  }
}

export async function transcribeAudioFromUrl(params: {
  audioUrl: string;
  languageCode?: string;
  sourceKind?: "audio" | "video";
  /** Narration must contain speech; presenter clips may legitimately be silent. */
  requireSpokenWords?: boolean;
}): Promise<TranscriptionStepResult> {
  const client = await getClient();

  const response = await client.speechToText.convert({
    modelId: ELEVEN_STT_MODEL,
    ...(params.sourceKind === "video"
      ? { sourceUrl: params.audioUrl }
      : { cloudStorageUrl: params.audioUrl }),
    timestampsGranularity: "word",
    diarize: false,
    tagAudioEvents: false,
    languageCode: sttLanguageCode(params.languageCode),
  });

  if ("transcripts" in response) {
    throw new Error(
      "Multichannel STT response not supported for single-speaker narration.",
    );
  }
  if ("requestId" in response) {
    throw new Error(
      "STT was queued for webhook delivery; pipeline expects an inline transcript.",
    );
  }

  const words = (response.words ?? []).map(toTranscriptWord);
  // Empty output is a transcription fault, not a script-timing problem; retry
  // it instead of paying for script rewrites that cannot fix it.
  if (params.requireSpokenWords && !words.some((word) => word.type === "word")) {
    throw retriableStepError("Speech-to-text returned no spoken words for the narration audio.");
  }

  return {
    text: response.text ?? "",
    languageCode: response.languageCode ?? "und",
    modelId: ELEVEN_STT_MODEL,
    words,
    audioDurationSecs:
      typeof response.audioDurationSecs === "number" ? response.audioDurationSecs : null,
  };
}
