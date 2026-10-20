/**
 * Script locales only. TTS voice availability must be evaluated separately.
 * unitsPerSecond = locale word segments per second of ElevenLabs narration.
 * ta and he were recalibrated from production audio (Oct 2026: ta ~1.55,
 * he ~2.1); the old guesses (1.9, 2.3) made scripts ~10–20% too long.
 * Re-measure with `node --env-file=.env.prod scripts/narration-rate-report.mjs`.
 */
const PROFILES = {
  en: { locale: "en-US", unitsPerSecond: 2.47 },
  ta: { locale: "ta-IN", unitsPerSecond: 1.6 },
  hi: { locale: "hi-IN", unitsPerSecond: 2.5 },
  es: { locale: "es-ES", unitsPerSecond: 2.6 },
  fr: { locale: "fr-FR", unitsPerSecond: 2.5 },
  ja: { locale: "ja-JP", unitsPerSecond: 3.0 },
  zh: { locale: "zh-CN", unitsPerSecond: 3.3 },
  ar: { locale: "ar-SA", unitsPerSecond: 2.3 },
  he: { locale: "he-IL", unitsPerSecond: 2.1 },
} as const;

/** Measured rates for candidate languages without a tested profile (te ~1.23). */
const CANDIDATE_UNITS_PER_SECOND: Partial<Record<string, number>> = {
  te: 1.3,
};

/** Provider candidates, not a claim of end-to-end product verification. */
export const NARRATION_LANGUAGE_CANDIDATES = [
  "af", "ar", "hy", "as", "ast", "az", "be", "bn", "bs", "bg", "my", "yue",
  "ca", "ceb", "ny", "hr", "cs", "da", "nl", "en", "et", "fil", "fi", "fr",
  "gl", "ka", "de", "el", "gu", "ha", "he", "hi", "hu", "is", "id", "ga",
  "it", "ja", "jv", "kn", "kk", "ky", "ko", "lv", "ln", "lt", "lb", "mk",
  "ms", "ml", "mt", "mi", "mr", "mn", "ne", "no", "oc", "or", "ps", "fa",
  "pl", "pt", "pa", "ro", "ru", "sr", "sd", "sk", "sl", "so", "es", "sw",
  "sv", "tg", "ta", "te", "th", "tr", "uk", "ur", "uz", "vi", "cy", "yo", "zh",
] as const;

const CANDIDATES = new Set<string>(NARRATION_LANGUAGE_CANDIDATES);

export type VideoLocaleFamily = "faceless" | "gameplay" | "avatar" | "talking_character";
/** All listed languages are supported by the production Eleven v3 narration route. */
export function availableLanguageCodes(family: VideoLocaleFamily = "faceless"): Set<string> {
  switch (family) {
    case "faceless":
    case "gameplay":
    case "avatar":
    case "talking_character":
      return new Set(CANDIDATES);
  }
}

export function isAvailableNarrationLocale(locale: string, family: VideoLocaleFamily = "faceless"): boolean {
  try {
    return availableLanguageCodes(family).has(new Intl.Locale(locale).language);
  } catch {
    return false;
  }
}

/** The create form offers tested script locales; the backend still accepts regional BCP-47 variants. */
export const NARRATION_LOCALE_OPTIONS = [
  { locale: "en-US", label: "English (US)" },
  { locale: "en-GB", label: "English (UK)" },
  { locale: "ta-IN", label: "Tamil (India)" },
  { locale: "hi-IN", label: "Hindi (India)" },
  { locale: "es-ES", label: "Spanish (Spain)" },
  { locale: "es-MX", label: "Spanish (Mexico)" },
  { locale: "fr-FR", label: "French (France)" },
  { locale: "ja-JP", label: "Japanese (Japan)" },
  { locale: "zh-CN", label: "Chinese (Simplified)" },
  { locale: "ar-SA", label: "Arabic (Saudi Arabia)" },
  { locale: "he-IL", label: "Hebrew (Israel)" },
] as const;

const LANGUAGE_NAMES = new Intl.DisplayNames(["en"], { type: "language" });
export const NARRATION_CANDIDATE_OPTIONS = NARRATION_LANGUAGE_CANDIDATES
  .filter((language) => !(language in PROFILES))
  .map((language) => ({ locale: language, label: LANGUAGE_NAMES.of(language) ?? language }))
  .sort((a, b) => a.label.localeCompare(b.label));

export function narrationProfile(input?: string | null) {
  if (input != null && (typeof input !== "string" || !input.trim())) {
    throw new Error("Narration locale must be a supported BCP-47 language tag.");
  }
  const canonical = Intl.getCanonicalLocales(input ?? "en-US")[0];
  const language = new Intl.Locale(canonical).language;
  if (!CANDIDATES.has(language)) throw new Error(`Unsupported narration language: ${language}.`);
  const profile = language in PROFILES ? PROFILES[language as keyof typeof PROFILES] : null;
  return { language, locale: canonical.includes("-") ? canonical : profile?.locale ?? canonical,
    unitsPerSecond: profile?.unitsPerSecond ?? CANDIDATE_UNITS_PER_SECOND[language] ?? 2.47 };
}

export function countNarrationUnits(text: string, locale = "en-US"): number {
  // Preserve English budgeting while correctly segmenting other scripts (including CJK).
  if (narrationProfile(locale).language === "en") return text.match(/[A-Za-z0-9]+(?:'[A-Za-z0-9]+)?/g)?.length ?? 0;
  return [...new Intl.Segmenter(locale, { granularity: "word" }).segment(text)]
    .filter((segment) => segment.isWordLike).length;
}

export function estimateNarrationSeconds(text: string, locale: string): number {
  return countNarrationUnits(text, locale) / narrationProfile(locale).unitsPerSecond;
}
