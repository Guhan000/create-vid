/**
 * AI Film dialogue language (pure; Worker-safe). The video model speaks the
 * lines itself, so the language decides how lines are written, sized, fitted
 * and checked. English keeps the exact Phase 0 behaviour (word budget,
 * matching); other languages use locale-aware word segmentation, and scripts
 * written without spaces (Chinese, Japanese, Thai…) are compared by
 * character.
 *
 * Offered languages are the same list as the narrated modes (the owner
 * confirmed native Tamil dialogue on p-video-2-pro, 2026-11-02). Spot-check
 * a language with `scripts/test-ai-film-languages.mjs`.
 */
import { NARRATION_LANGUAGE_CANDIDATES, narrationProfile } from "@/lib/video-script/locale";

export const AI_FILM_DEFAULT_LANGUAGE = "en-US";

/** Base languages AI Film offers: the same list as Faceless narration. */
export const AI_FILM_LANGUAGES: readonly string[] = NARRATION_LANGUAGE_CANDIDATES;
const ALLOWED = new Set<string>(AI_FILM_LANGUAGES);

/** Scripts without spaces between words: matched by character, not word. */
const UNSPACED = new Set(["zh", "ja", "th", "yue", "lo", "km", "my"]);

/** English rate the Phase 0 budget was measured with (narration units/s). */
const ENGLISH_UNITS_PER_SECOND = 2.47;
/** Native speech measured in Phase 0 (English words per second). */
const ENGLISH_DIALOGUE_WORDS_PER_SECOND = 1.6;
const SPEECH_MARGIN_SECONDS = 1.5;

function canonical(locale: unknown): string | null {
  if (typeof locale !== "string" || !locale.trim()) return null;
  try {
    return Intl.getCanonicalLocales(locale.trim())[0] ?? null;
  } catch {
    return null;
  }
}

/** Base language of a locale ("ta-IN" → "ta"); "en" for anything unknown. */
export function aiFilmLanguageCode(locale: string | null | undefined): string {
  const tag = canonical(locale);
  if (!tag) return "en";
  try {
    return new Intl.Locale(tag).language;
  } catch {
    return "en";
  }
}

export function isAiFilmLanguage(locale: unknown): boolean {
  const tag = canonical(locale);
  return Boolean(tag) && ALLOWED.has(aiFilmLanguageCode(tag));
}

/** A supported locale tag, or the default (English, US). */
export function normalizeAiFilmLanguage(locale: unknown): string {
  const tag = canonical(locale);
  return tag && ALLOWED.has(aiFilmLanguageCode(tag)) ? tag : AI_FILM_DEFAULT_LANGUAGE;
}

export function isEnglish(locale: string | null | undefined): boolean {
  return aiFilmLanguageCode(locale) === "en";
}

/** The language's own name ("ta-IN" → "தமிழ்"), or null when it equals the English name. */
export function aiFilmLanguageNativeName(locale: string | null | undefined): string | null {
  const code = aiFilmLanguageCode(locale);
  try {
    const native = new Intl.DisplayNames([code], { type: "language" }).of(code);
    return native && native.toLowerCase() !== aiFilmLanguageName(locale).toLowerCase() ? native : null;
  } catch {
    return null;
  }
}

/** English display name ("ta-IN" → "Tamil"). */
export function aiFilmLanguageName(locale: string | null | undefined): string {
  const code = aiFilmLanguageCode(locale);
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Dialogue units per second for this language (English = 1.6 words/s, Phase 0). */
export function dialogueUnitsPerSecond(locale: string | null | undefined): number {
  if (isEnglish(locale)) return ENGLISH_DIALOGUE_WORDS_PER_SECOND;
  let rate = ENGLISH_UNITS_PER_SECOND;
  try {
    rate = narrationProfile(aiFilmLanguageCode(locale)).unitsPerSecond;
  } catch {
    rate = ENGLISH_UNITS_PER_SECOND;
  }
  return (ENGLISH_DIALOGUE_WORDS_PER_SECOND * rate) / ENGLISH_UNITS_PER_SECOND;
}

/** Most dialogue units (words; segmenter words for other scripts) one line may have. */
export function dialogueBudget(shotSeconds: number, locale?: string | null): number {
  return Math.max(0, Math.floor(dialogueUnitsPerSecond(locale) * (shotSeconds - SPEECH_MARGIN_SECONDS)));
}

type Unit = { text: string; end: number };

/** Word-like segments with their end offsets in `text` (any script). */
function wordUnits(text: string, locale: string): Unit[] {
  const units: Unit[] = [];
  for (const part of new Intl.Segmenter(aiFilmLanguageCode(locale), { granularity: "word" }).segment(text)) {
    if (part.isWordLike) units.push({ text: part.segment, end: part.index + part.segment.length });
  }
  return units;
}

/** Number of dialogue units in a line for this language. */
export function countDialogueUnits(text: string, locale?: string | null): number {
  if (isEnglish(locale)) return text.split(/\s+/).filter(Boolean).length;
  return wordUnits(text, locale ?? AI_FILM_DEFAULT_LANGUAGE).length;
}

/**
 * Cut a non-English line to `budget` units, preferring a sentence end.
 * (English uses `fitLine` in plan.ts, unchanged since Phase 0.)
 */
export function fitLineForLanguage(line: string, budget: number, locale: string): string {
  const clean = line.replace(/\s+/g, " ").trim();
  const units = wordUnits(clean, locale);
  if (units.length <= budget) return clean;
  if (budget <= 0) return "";
  const cut = clean.slice(0, units[budget - 1].end);
  const ends = [...cut.matchAll(/[.!?。！？।]/g)].map((match) => (match.index ?? 0) + 1);
  const lastEnd = ends.at(-1) ?? 0;
  if (lastEnd > cut.length * 0.4) return cut.slice(0, lastEnd).trim();
  return `${cut.replace(/[,;:、，\s]+$/u, "")}…`;
}

/**
 * Comparable units of spoken text for the line check. English: the Phase 0
 * word list. Other spaced scripts: lower-cased segmenter words (combining
 * vowel signs kept). Unspaced scripts: letters/digits one by one.
 */
export function spokenUnits(text: string, locale?: string | null): string[] {
  const value = String(text ?? "");
  if (isEnglish(locale)) {
    return value.toLowerCase().normalize("NFKD").replace(/[’']/g, "")
      .replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  }
  const code = aiFilmLanguageCode(locale);
  const normalized = value.normalize("NFC").toLocaleLowerCase(code);
  if (UNSPACED.has(code)) return [...normalized].filter((char) => /[\p{L}\p{N}]/u.test(char));
  return wordUnits(normalized, code).map((unit) => unit.text);
}
