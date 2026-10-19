import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import type { TranscriptionStepResult, TranscriptWord } from "@/lib/captions/types";

/**
 * Latest scribe model — better word timing accuracy than scribe_v1.
 * @see https://elevenlabs.io/docs/api-reference/speech-to-text
 */
export const ELEVEN_STT_MODEL = "scribe_v2";

function getClient(): ElevenLabsClient {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Missing ELEVENLABS_API_KEY for speech-to-text.");
  }
  return new ElevenLabsClient({ apiKey });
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
export async function transcribeAudioFromUrl(params: {
  audioUrl: string;
  languageCode?: string;
  sourceKind?: "audio" | "video";
}): Promise<TranscriptionStepResult> {
  const client = getClient();

  const response = await client.speechToText.convert({
    modelId: ELEVEN_STT_MODEL,
    ...(params.sourceKind === "video"
      ? { sourceUrl: params.audioUrl }
      : { cloudStorageUrl: params.audioUrl }),
    timestampsGranularity: "word",
    diarize: false,
    tagAudioEvents: false,
    languageCode: params.languageCode,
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

  return {
    text: response.text ?? "",
    languageCode: response.languageCode ?? "und",
    modelId: ELEVEN_STT_MODEL,
    words,
    audioDurationSecs:
      typeof response.audioDurationSecs === "number" ? response.audioDurationSecs : null,
  };
}
