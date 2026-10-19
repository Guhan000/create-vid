import type { VideoGenerationTranscriptWord } from "@/lib/types/database";
import { captionIsCjk, joinCaptionWords } from "./locale";

export type CaptionWord = {
  text: string;
  startSec: number;
  endSec: number;
};

export type CaptionChunk = {
  /** Plain text joined, e.g. "this is huge" */
  text: string;
  /** Chunk visibility window. */
  startSec: number;
  endSec: number;
  /** The individual words inside, kept for karaoke-style per-word highlighting. */
  words: CaptionWord[];
};

const SENTENCE_BREAKS = /[.!?…—。！？؟।][”’"')\]】」』]*$/u;
const PHRASE_BREAKS = /[,;:،؛、，：；]$/u;

/**
 * Group transcript words into chunks for on-screen display. Optimised for
 * short-form video: compact chunks that can expand during fast speech, with
 * breaks on punctuation or audible pauses so the visible text follows phrasing.
 *
 * Brief word gaps stay readable; noticeable silence clears the caption.
 */
export function chunkTranscriptWords(
  words: VideoGenerationTranscriptWord[],
  options: {
    maxWordsPerChunk: number;
    pauseSecBreakThreshold?: number;
    minReadableDurationSec?: number;
    locale?: string;
    /** Approximate two-line capacity in full-width glyph units. */
    maxTextUnits?: number;
  } = {
    maxWordsPerChunk: 3,
  },
): CaptionChunk[] {
  const textUnits = (text: string) => Array.from(text).reduce((sum, char) =>
    sum + (/\s/u.test(char) ? 0.3 : /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Arabic}\p{Script=Devanagari}\p{Script=Tamil}]/u.test(char) ? 1 : 0.62), 0);
  const sourceWords: CaptionWord[] = words
    .filter((w) => w.type === "word" && w.text.trim().length > 0 && Number.isFinite(w.start) && Number.isFinite(w.end) && w.start >= 0 && w.end > w.start)
    .map((w) => ({ text: w.text.trim(), startSec: w.start, endSec: w.end }));
  const onlyWords: CaptionWord[] = sourceWords.flatMap((word) => {
    const limit = options.maxTextUnits ? Math.max(5, Math.floor(options.maxTextUnits * 0.43)) : Infinity;
    if (textUnits(word.text) <= limit) return [word];
    const graphemes = Array.from(new Intl.Segmenter(options.locale ?? "en", { granularity: "grapheme" }).segment(word.text), (item) => item.segment);
    const parts: string[] = [];
    let part = "";
    for (const grapheme of graphemes) {
      if (part && textUnits(part + grapheme) > limit) { parts.push(part); part = ""; }
      part += grapheme;
    }
    if (part) parts.push(part);
    const duration = (word.endSec - word.startSec) / parts.length;
    return parts.map((text, index) => ({
      text: index < parts.length - 1 && /[\p{Script=Latin}]/u.test(text) ? `${text}-` : text,
      startSec: word.startSec + index * duration,
      endSec: word.startSec + (index + 1) * duration,
    }));
  });

  if (onlyWords.length === 0 || options.maxWordsPerChunk <= 0) {
    return [];
  }

  const softMaxWords = Math.max(1, Math.min(5, options.maxWordsPerChunk));
  const hardMaxWords = Math.max(softMaxWords, Math.min(5, softMaxWords + 2));
  const pauseThreshold = options.pauseSecBreakThreshold ?? 0.45;
  const minReadableDurationSec = options.minReadableDurationSec ?? 0.75;
  const minPhraseDurationSec = Math.min(0.45, minReadableDurationSec);

  const chunks: CaptionChunk[] = [];
  let buffer: CaptionWord[] = [];

  const flush = () => {
    if (buffer.length === 0) return;
    chunks.push({
      text: joinCaptionWords(buffer.map((w) => w.text), options.locale),
      startSec: buffer[0].startSec,
      endSec: buffer[buffer.length - 1].endSec,
      words: buffer,
    });
    buffer = [];
  };

  for (let i = 0; i < onlyWords.length; i++) {
    const current = onlyWords[i];
    if (buffer.length && options.maxTextUnits &&
      textUnits(joinCaptionWords([...buffer.map((word) => word.text), current.text], options.locale)) > options.maxTextUnits) {
      flush();
    }
    buffer.push(current);

    const durationSec = current.endSec - buffer[0].startSec;
    const reachedSoftMax = buffer.length >= softMaxWords;
    const reachedHardMax = buffer.length >= hardMaxWords;
    const reachedCharacterLimit = captionIsCjk(options.locale) && Array.from(buffer.map((w) => w.text).join("")).length >= 12;
    const endsSentence = SENTENCE_BREAKS.test(current.text);
    const endsPhrase = PHRASE_BREAKS.test(current.text);
    const nextWord = onlyWords[i + 1];
    const gapToNext = nextWord ? nextWord.startSec - current.endSec : 0;
    const longPause = nextWord !== undefined && gapToNext >= pauseThreshold;

    const minWords = endsSentence || endsPhrase ? 1 : 2;
    if (
      reachedHardMax || reachedCharacterLimit ||
      (reachedSoftMax && durationSec >= minReadableDurationSec) ||
      (buffer.length >= minWords &&
        (endsSentence || longPause) &&
        durationSec >= minPhraseDurationSec) ||
      (buffer.length >= 2 && endsPhrase && durationSec >= minPhraseDurationSec)
    ) {
      flush();
    }
  }
  flush();

  // Keep only a short hold across connected speech; real pauses stay blank.
  for (let i = 0; i < chunks.length - 1; i++) {
    const nextStart = chunks[i + 1].startSec;
    if (nextStart > chunks[i].endSec && nextStart - chunks[i].endSec <= 0.18) {
      chunks[i].endSec = Math.max(chunks[i].endSec, nextStart);
    }
  }

  return chunks;
}
