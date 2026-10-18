import type { VideoGenerationTranscriptWord } from "../types/database";
import { captionLanguage } from "./locale";

/** Restore source punctuation/casing only when every spoken token agrees exactly.
 * No fuzzy replacement, guessed timestamps, or forced display of omitted narration.
 */
export function reconcileCaptionWords(
  words: VideoGenerationTranscriptWord[],
  source: string,
  locale: string,
): VideoGenerationTranscriptWord[] {
  const expected: string[] = [];
  let leading = "";
  for (const part of new Intl.Segmenter(captionLanguage(locale), {
    granularity: "word",
  }).segment(source)) {
    if (part.isWordLike) {
      expected.push(leading + part.segment);
      leading = "";
    } else if (part.segment.trim()) {
      if (expected.length) expected[expected.length - 1] += part.segment;
      else leading += part.segment;
    }
  }
  const spoken = words.filter((w) => w.type === "word" && w.text.trim());
  const normalize = (text: string) =>
    text
      .normalize("NFKC")
      .toLocaleLowerCase(captionLanguage(locale))
      .replace(/[^\p{L}\p{N}]/gu, "");
  if (
    !expected.length ||
    expected.length !== spoken.length ||
    spoken.some((word, i) => normalize(word.text) !== normalize(expected[i]))
  )
    return words;
  let index = 0;
  return words.map((word) =>
    word.type === "word" && word.text.trim()
      ? { ...word, text: expected[index++] }
      : word,
  );
}
