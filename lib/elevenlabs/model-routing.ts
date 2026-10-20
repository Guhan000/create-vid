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
export function activeFacelessNarrationModel(): string {
  return process.env.VIDEO_STORY_VOICE_ENABLED === "true" ? narrationModel() : "eleven_v3";
}
export type NarrationFamily = "faceless" | "gameplay" | "avatar" | "talking_character";
export function generationNarrationModel(family: NarrationFamily, locale: string): string {
  const language = new Intl.Locale(locale).language;
  if (family === "avatar" || family === "talking_character") {
    return timedSpeechModelFor(language);
  }
  if (family !== "faceless") return "eleven_v3";
  const configured = activeFacelessNarrationModel();
  // The configured long-form model may cover fewer languages than the catalog.
  return supportsNarrationLanguage(configured, language) ? configured : "eleven_v3";
}
/**
 * Duration-locked speech needs ElevenLabs' speed setting, which Eleven v3/v4
 * do not support. Use the timed model wherever it covers the language; only
 * languages it lacks (e.g. Hebrew, Telugu, Armenian) fall back to v3 + pacing cues.
 */
export function timedSpeechModelFor(language: string): string {
  const timed = timedSpeechModel();
  return supportsNarrationLanguage(timed, language) ? timed : "eleven_v3";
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
  const multilingual = ["en", "ja", "zh", "de", "hi", "fr", "ko", "pt", "it", "es", "id", "nl", "tr", "fil", "pl", "sv", "bg", "ro", "ar", "cs", "el", "fi", "hr", "ms", "sk", "da", "ta", "uk", "ru"];
  if (model === "eleven_multilingual_v2") return multilingual.includes(languageCode);
  if (model === "eleven_flash_v2_5" || model === "eleven_turbo_v2_5")
    return multilingual.includes(languageCode) || ["hu", "no", "vi"].includes(languageCode);
  return false;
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
