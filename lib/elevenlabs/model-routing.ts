/** Candidate models are opt-in; invalid configuration fails before a paid call. */
const NARRATORS = ["eleven_v4", "eleven_v3", "eleven_multilingual_v2"] as const;
const PREVIEWS = ["eleven_flash_v2_5", "eleven_turbo_v2_5"] as const;
function configuredModel(
  name: string,
  allowed: readonly string[],
  fallback: string,
): string {
  const value = process.env[name]?.trim() || fallback;
  if (!allowed.includes(value))
    throw new Error(`Unsupported ${name}: ${value}`);
  return value;
}
export function narrationModel(): string {
  return configuredModel("ELEVENLABS_NARRATION_MODEL", NARRATORS, "eleven_v3");
}
export function timedSpeechModel(): string {
  return configuredModel(
    "ELEVENLABS_TIMED_MODEL",
    PREVIEWS,
    "eleven_turbo_v2_5",
  );
}
export function previewModel(languageCode?: string): string {
  const model = configuredModel(
    "ELEVENLABS_PREVIEW_MODEL",
    PREVIEWS,
    "eleven_turbo_v2_5",
  );
  // Hebrew is supported by expressive models, not the v2.5 preview family.
  return languageCode === "he" ? "eleven_v3" : model;
}
export function supportsNarrationLanguage(
  model: string,
  languageCode: string,
): boolean {
  if (supportsPerformanceTags(model)) return true;
  return ["en", "ta", "hi", "es", "fr", "ja", "zh", "ar"].includes(
    languageCode,
  );
}
export function supportsPerformanceTags(model: string): boolean {
  return model === "eleven_v3" || model === "eleven_v4";
}
export function musicModel(): "music_v1" | "music_v2_5" {
  return configuredModel(
    "ELEVENLABS_MUSIC_MODEL",
    ["music_v1", "music_v2_5"],
    "music_v1",
  ) as "music_v1" | "music_v2_5";
}
