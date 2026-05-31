/** Single token (word or non-word audio event) with timing in seconds. */
export type TranscriptWord = {
  text: string;
  start: number;
  end: number;
  type: "word" | "spacing" | "audio_event";
};

/**
 * Step output for `transcribe-voice-with-elevenlabs-stt`. Feeds the captions
 * step — we hold the word array in the step payload because it is small
 * (~30s of speech ≈ 80 words ≈ <8KB JSON) and the captions step needs to
 * decide format (SRT, burned-in, word-highlight) over the same data.
 */
export type TranscriptionStepResult = {
  /** Plain narration text returned by STT (may differ slightly from the input script). */
  text: string;
  /** ISO-639 code, e.g. `eng`. */
  languageCode: string;
  /** STT model used. */
  modelId: string;
  /** Word tokens with timestamps. `spacing` tokens are included so renderers can pace captions. */
  words: TranscriptWord[];
  /** Total spoken duration as reported by STT (seconds). Null if not provided. */
  audioDurationSecs: number | null;
};
