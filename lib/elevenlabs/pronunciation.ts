export type PronunciationLocator = {
  pronunciationDictionaryId: string;
  versionId: string;
};

/** Approved provider dictionaries only; never let an LLM rewrite names or numbers. */
export function pronunciationDictionaries(
  locale: string,
): PronunciationLocator[] {
  const raw = process.env.ELEVENLABS_PRONUNCIATION_DICTIONARIES_JSON;
  if (!raw?.trim()) return [];
  const config: unknown = JSON.parse(raw);
  if (!config || typeof config !== "object" || Array.isArray(config))
    throw new Error("Invalid pronunciation dictionary configuration.");
  const language = new Intl.Locale(locale).language;
  const entries =
    (config as Record<string, unknown>)[locale] ??
    (config as Record<string, unknown>)[language] ??
    [];
  if (!Array.isArray(entries) || entries.length > 3)
    throw new Error("Use at most three pronunciation dictionaries per locale.");
  return entries.map((entry) => {
    if (
      !entry ||
      typeof entry !== "object" ||
      typeof entry.pronunciationDictionaryId !== "string" ||
      typeof entry.versionId !== "string" ||
      !/^[\w-]{1,128}$/.test(entry.pronunciationDictionaryId) ||
      !/^[\w-]{1,128}$/.test(entry.versionId)
    ) {
      throw new Error(
        "Pronunciation dictionaries must have explicit valid IDs and versions.",
      );
    }
    return {
      pronunciationDictionaryId: entry.pronunciationDictionaryId,
      versionId: entry.versionId,
    };
  });
}
