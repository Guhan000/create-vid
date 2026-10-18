/** Scribe may return ISO-639-3; renderer needs BCP-47 for shaping. */
export function captionLanguage(locale?: string): string {
  const aliases: Record<string, string> = {
    eng: "en",
    tam: "ta",
    hin: "hi",
    spa: "es",
    fra: "fr",
    jpn: "ja",
    zho: "zh",
    cmn: "zh",
    ara: "ar",
    heb: "he",
  };
  const language = (locale ?? "en").toLowerCase().split(/[-_]/)[0];
  return aliases[language] ?? language;
}
export function captionIsRtl(locale?: string): boolean {
  return ["ar", "he", "fa", "ur", "ps", "sd"].includes(captionLanguage(locale));
}
export function captionIsCjk(locale?: string): boolean {
  return ["ja", "zh", "yue"].includes(captionLanguage(locale));
}
const PREVIEW_SAMPLES: Record<string, string> = {
  en: "The story begins here.",
  ta: "கதை இங்கே தொடங்குகிறது.",
  hi: "कहानी यहाँ शुरू होती है।",
  es: "La historia empieza aquí.",
  fr: "L’histoire commence ici.",
  ja: "物語はここから始まります。",
  zh: "故事从这里开始。",
  ar: "تبدأ القصة هنا.",
  he: "הסיפור מתחיל כאן.",
};
export function captionPreviewSample(locale?: string): string {
  const language = captionLanguage(locale);
  if (PREVIEW_SAMPLES[language]) return PREVIEW_SAMPLES[language];
  try { return new Intl.DisplayNames([locale ?? language], { type: "language" }).of(language) ?? PREVIEW_SAMPLES.en; }
  catch { return PREVIEW_SAMPLES.en; }
}
export function joinCaptionWords(words: string[], locale?: string): string {
  return words.join(captionIsCjk(locale) ? "" : " ");
}
