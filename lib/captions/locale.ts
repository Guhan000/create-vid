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
  return ["ar", "he", "fa", "ur"].includes(captionLanguage(locale));
}
export function captionIsCjk(locale?: string): boolean {
  return ["ja", "zh"].includes(captionLanguage(locale));
}
export function joinCaptionWords(words: string[], locale?: string): string {
  return words.join(captionIsCjk(locale) ? "" : " ");
}
