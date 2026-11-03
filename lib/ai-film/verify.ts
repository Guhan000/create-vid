/**
 * AI Film audio checks (pure). Dialogue shots must actually say their planned
 * line; sound-only shots must not contain stray speech, unless the shot plans
 * group vocals (screams, cheers, chanting), which are expected there.
 */
import { spokenUnits } from "./language";

/** Below this share of planned words heard in order, a dialogue shot is re-rolled once. */
export const DIALOGUE_MATCH_THRESHOLD = 60;

/** English words as compared since Phase 0 (other languages: `spokenUnits`). */
export function spokenWords(text: string): string[] {
  return spokenUnits(text, "en");
}

/**
 * Percent of the planned words heard in order (longest common subsequence),
 * 0-100. `locale` is the film's dialogue language: other scripts compare
 * segmenter words, or characters where words aren't spaced.
 */
export function lineMatchPercent(planned: string, heard: string, locale?: string | null): number {
  const a = spokenUnits(planned, locale ?? "en");
  const b = spokenUnits(heard, locale ?? "en");
  if (!a.length) return 100;
  const row = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = 0;
    for (let j = 1; j <= b.length; j += 1) {
      const above = row[j];
      row[j] = a[i - 1] === b[j - 1] ? diagonal + 1 : Math.max(row[j], row[j - 1]);
      diagonal = above;
    }
  }
  return Math.round((row[b.length] / a.length) * 100);
}

// Only sounds people make. Ambiguous words that usually describe things
// (a door groans, wind howls, an engine roars) are deliberately left out.
const GROUP_VOCALS = /\b(scream|screams|screamed|screaming|shriek|shrieks|shrieking|shout|shouts|shouted|shouting|yell|yells|yelled|yelling|cheer|cheers|cheered|cheering|chant|chants|chanted|chanting|sing|sings|singing|sang|song|songs|laugh|laughs|laughed|laughing|laughter|giggle|giggles|giggling|chorus|crowd|crowds|murmur|murmurs|murmuring|babble|babbling)\b/i;

/** A shot whose planned sound includes voices that aren't dialogue (crowds, screams, singing). */
export function plansGroupVocals(...texts: Array<string | null | undefined>): boolean {
  return texts.some((text) => Boolean(text && GROUP_VOCALS.test(text)));
}

/** Two or more spoken words = speech (a single "oh" or breath is not). */
export function containsSpeech(heard: { words: Array<{ type: string }> }): boolean {
  return heard.words.filter((word) => word.type === "word").length >= 2;
}
