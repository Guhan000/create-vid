/** Script locales only. TTS voice availability must be evaluated separately. */
const PROFILES = {
  en: { locale: "en-US", unitsPerSecond: 2.47 },
  ta: { locale: "ta-IN", unitsPerSecond: 1.9 },
  hi: { locale: "hi-IN", unitsPerSecond: 2.5 },
  es: { locale: "es-ES", unitsPerSecond: 2.6 },
  fr: { locale: "fr-FR", unitsPerSecond: 2.5 },
  ja: { locale: "ja-JP", unitsPerSecond: 3.0 },
  zh: { locale: "zh-CN", unitsPerSecond: 3.3 },
  ar: { locale: "ar-SA", unitsPerSecond: 2.3 },
  he: { locale: "he-IL", unitsPerSecond: 2.3 },
} as const;

export function narrationProfile(input?: string | null) {
  if (input != null && (typeof input !== "string" || !input.trim())) {
    throw new Error("Narration locale must be a supported BCP-47 language tag.");
  }
  const canonical = Intl.getCanonicalLocales(input ?? "en-US")[0];
  const language = new Intl.Locale(canonical).language;
  if (!(language in PROFILES)) throw new Error(`Unsupported narration language: ${language}.`);
  const profile = PROFILES[language as keyof typeof PROFILES];
  return { language, locale: canonical.includes("-") ? canonical : profile.locale, unitsPerSecond: profile.unitsPerSecond };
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
