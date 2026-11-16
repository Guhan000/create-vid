/**
 * AI Film (quality v3, C1): the film length a prompt asks for, in many
 * languages. Client-safe and pure.
 *
 * Auto length already reads English lengths ("60 seconds", "1 min"). An AI
 * Film brief is often written in the dialogue language: "etwa 60 Sekunden",
 * "un video de 90 segundos", "une minute". Only AI Film uses this; every
 * other mode keeps `explicitDurationTier` exactly as it was.
 *
 * Story time is common in briefs ("in the first 2 seconds", "5 seconds
 * later"), so:
 * - the LONGEST stated length wins;
 * - second values under 15 are ignored (the shortest film is 30s).
 */

export type AiFilmDurationTier = 30 | 60 | 90;
const TIERS: AiFilmDurationTier[] = [30, 60, 90];

/** Same rounding as Auto length: the nearest tier, ties round up. */
function nearestTier(seconds: number): AiFilmDurationTier {
  return TIERS.reduce((best, tier) => (Math.abs(tier - seconds) <= Math.abs(best - seconds) ? tier : best), 30);
}

// Unit words, longest forms first so "minutes" isn't read as "min" + "utes".
const SECOND_UNITS = [
  "seconds", "second", "secs", "sec", "sekunden", "sekunde", "sek", "segundos", "segundo", "seg", "secondes", "seconde",
  "secondi", "secondo", "seconden", "seconde", "sekunder", "sekund", "sekundy", "sekundi", "saniye", "detik", "giây",
  "секунд", "секунды", "секунду", "сек", "s",
];
const MINUTE_UNITS = [
  "minutes", "minute", "mins", "min", "minuten", "minutos", "minuto", "minuti", "minuut", "minuter", "minutter", "minut",
  "minuty", "dakika", "menit", "phút", "минуты", "минут", "минута", "мин",
];
// "one / a / an" in common languages, for "a minute", "eine Minute", "une minute", "un minuto".
const ONE_WORDS = ["one", "a", "an", "eine", "einer", "ein", "une", "un", "una", "uma", "um", "een", "en", "ett", "jedna", "одну", "одна", "bir"];
const HALF_WORDS = ["half", "halbe", "halb", "demi", "media", "medio", "mezzo", "meio", "halve"];

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const UNIT_END = "(?![\\p{L}])";
// A number must start a word ("in the 1990s" is not "990s").
const NUMBER_START = "(?<![\\p{L}\\p{N}.,])";
const SECONDS_RE = new RegExp(`${NUMBER_START}(\\d{1,3})\\s*[- ]?\\s*(?:${SECOND_UNITS.map(escape).join("|")})${UNIT_END}`, "giu");
const MINUTES_RE = new RegExp(`${NUMBER_START}(\\d+(?:[.,]\\d+)?|${[...ONE_WORDS, ...HALF_WORDS].map(escape).join("|")})\\s*[- ]?\\s*(?:${MINUTE_UNITS.map(escape).join("|")})${UNIT_END}`, "giu");

/**
 * The film length the prompt asks for, rounded to 30/60/90, or null when it
 * names none. Lengths over 90s cap at 90.
 */
export function aiFilmExplicitDurationTier(prompt: string): AiFilmDurationTier | null {
  const text = prompt.toLowerCase();
  const asked: number[] = [];
  for (const match of text.matchAll(MINUTES_RE)) {
    const raw = match[1];
    const value = ONE_WORDS.includes(raw) ? 1 : HALF_WORDS.includes(raw) ? 0.5 : Number(raw.replace(",", "."));
    if (Number.isFinite(value) && value > 0) asked.push(value * 60);
  }
  for (const match of text.matchAll(SECONDS_RE)) {
    const value = Number(match[1]);
    if (Number.isFinite(value) && value >= 15) asked.push(value);
  }
  if (!asked.length) return null;
  return nearestTier(Math.min(90, Math.max(...asked)));
}
