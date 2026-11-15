/**
 * AI Film inputs (generator family `ai_film`): a prompt plus 0-3 reference
 * images becomes one stitched 30/60/90s film whose dialogue and sound all
 * come from the video model. No voiceover; quality v2 films add a quiet library
 * score under the dialogue (lib/ai-film/music.ts). Stored in
 * `video_generations.ai_film_settings`.
 */
import {
  AI_MAX_REFERENCES,
  AI_REFERENCE_NAME_MAX,
  asRecord,
  cleanText,
  isAiReferenceRole,
  normalizeAiImageRef,
  type AiImageRef,
  type AiReferenceRole,
} from "@/lib/ai-media/images";
import { AI_FILM_DEFAULT_LANGUAGE, normalizeAiFilmLanguage } from "./language";

export type AiFilmQuality = "high" | "ultra_high";
/** "dialogue": characters speak planned lines; "ambient": effects and ambience only. */
export type AiFilmSound = "dialogue" | "ambient";
/**
 * Dialogue delivery. "natural" keeps Pruna's prompt upsampler on (accurate
 * words, steadier delivery, no added music); "expressive" turns it off on
 * dialogue shots (livelier voices, but the model may add background music).
 * Measured in the Phase 0 test, 2026-11-02.
 */
export type AiFilmVoiceStyle = "natural" | "expressive";

export type AiFilmReference = AiImageRef & {
  /** Stable id the shot planner uses ("ref-1".."ref-3"). */
  id: string;
  role: AiReferenceRole;
  /** Optional short name the prompt can use ("Bones the skeleton"). */
  name: string;
};

export type AiFilmSettings = {
  version: 1;
  quality: AiFilmQuality;
  sound: AiFilmSound;
  voiceStyle: AiFilmVoiceStyle;
  references: AiFilmReference[];
  /** "Make next episode": the user's own completed AI Film this one continues. */
  seriesFromId: string | null;
  /**
   * Language the characters speak (BCP-47, e.g. "ta-IN"). Rows from before
   * language support have none and normalize to English.
   */
  language: string;
  /**
   * Quality v2 background score (owner decision 2026-11-15: on by default).
   * Only `false` turns it off; absent means on. Older plans never get music
   * whatever this says, because music is decided when a v2 plan is made.
   */
  music?: boolean;
};

export const AI_FILM_QUALITIES: readonly AiFilmQuality[] = ["high", "ultra_high"];
export const DEFAULT_AI_FILM_SETTINGS: AiFilmSettings = {
  version: 1,
  quality: "high",
  sound: "dialogue",
  voiceStyle: "natural",
  references: [],
  seriesFromId: null,
  language: AI_FILM_DEFAULT_LANGUAGE,
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function aiFilmReferenceId(index: number): string {
  return `ref-${index + 1}`;
}

/**
 * Validate and normalise the form's AI Film input. Unknown values fall back
 * to defaults; malformed or duplicate references are dropped; at most three
 * are kept and re-numbered in order.
 */
export function normalizeAiFilmSettings(input: unknown): AiFilmSettings {
  const raw = asRecord(input);
  const seen = new Set<string>();
  const references: AiFilmReference[] = [];
  for (const item of Array.isArray(raw.references) ? raw.references : []) {
    const image = normalizeAiImageRef(item);
    if (!image || seen.has(image.objectKey)) continue;
    seen.add(image.objectKey);
    const fields = asRecord(item);
    references.push({
      ...image,
      id: aiFilmReferenceId(references.length),
      role: isAiReferenceRole(fields.role) ? fields.role : "character",
      name: cleanText(fields.name, AI_REFERENCE_NAME_MAX),
    });
    if (references.length >= AI_MAX_REFERENCES) break;
  }
  const seriesFromId = typeof raw.seriesFromId === "string" && UUID.test(raw.seriesFromId.trim())
    ? raw.seriesFromId.trim().toLowerCase()
    : null;
  return {
    version: 1,
    quality: raw.quality === "ultra_high" ? "ultra_high" : "high",
    sound: raw.sound === "ambient" ? "ambient" : "dialogue",
    voiceStyle: raw.voiceStyle === "expressive" ? "expressive" : "natural",
    references,
    seriesFromId,
    language: normalizeAiFilmLanguage(raw.language),
    // Only an explicit "off" is stored, so existing settings stay identical.
    ...(raw.music === false ? { music: false } : {}),
  };
}
