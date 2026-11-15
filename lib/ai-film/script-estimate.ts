/**
 * AI Film quality v2 (A6): a rough read of how long a prompt's dialogue runs,
 * for the form's length hint. Client-safe and pure.
 *
 * Films now follow their script, and the 30/60/90 pick is a ceiling. A prompt
 * with only a few lines makes a film shorter than the pick, and the hint says
 * so before the user generates. Only quoted lines are counted, and only for
 * space-separated languages, where word counts mean something. Otherwise
 * there is no estimate and no hint.
 */

const SPACED_LANGUAGES = new Set([
  "en", "de", "fr", "es", "it", "pt", "nl", "pl", "sv", "da", "nb", "no", "fi", "ro", "cs", "sk", "tr", "id", "ms",
  "hu", "el", "ru", "uk", "hr", "sr", "bg", "sl", "lt", "lv", "et", "vi", "fil", "tl", "sw", "af", "ca",
]);

const QUOTED = /“([^”]{2,400})”|"([^"\n]{2,400})"|„([^“”]{2,400})[“”]|«([^»]{2,400})»|»([^«]{2,400})«/g;

/** Words per second the films are planned with, plus a short beat around each line. */
const WORDS_PER_SECOND = 1.6;
const SECONDS_AROUND_A_LINE = 1;
const MIN_LINE_SECONDS = 2.5;

/** The quoted lines in a prompt, in order. */
export function quotedLines(prompt: string): string[] {
  return [...prompt.matchAll(QUOTED)]
    .map((match) => (match[1] ?? match[2] ?? match[3] ?? match[4] ?? match[5] ?? "").replace(/\s+/g, " ").trim())
    .filter((line) => line.split(" ").filter(Boolean).length >= 1);
}

/**
 * About how many seconds the quoted dialogue runs on screen, or null when
 * there's nothing to estimate: no quoted lines, or a language whose words
 * aren't separated by spaces.
 */
export function estimateDialogueSeconds(prompt: string, language: string | null | undefined): number | null {
  const base = (language || "en").split("-")[0].toLowerCase();
  if (!SPACED_LANGUAGES.has(base)) return null;
  const lines = quotedLines(prompt);
  if (!lines.length) return null;
  const seconds = lines.reduce((sum, line) => {
    const words = line.split(" ").filter(Boolean).length;
    return sum + Math.max(MIN_LINE_SECONDS, words / WORDS_PER_SECOND + SECONDS_AROUND_A_LINE);
  }, 0);
  return Math.round(seconds);
}

/** Show the hint only when the dialogue clearly fills much less than the picked length. */
export function shortScriptHint(estimate: number | null, pickedSeconds: number): boolean {
  return estimate !== null && estimate > 0 && estimate < pickedSeconds * 0.6;
}
