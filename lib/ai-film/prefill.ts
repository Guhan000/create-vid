/**
 * Prefill for the AI Film form from one of the user's own films:
 * - "episode": a completed film continues (same references, look, format and
 *   sound; new prompt), stored as `seriesFromId` on the new row.
 * - "retry": any of their films, every setting including the prompt.
 */
import { normalizeCaptionSettings, type CaptionSettings } from "@/lib/captions/styles";
import { createAdminClient } from "@/lib/supabase/admin";
import { findOwnedVideoOfFamily } from "@/lib/db/video-generations";
import type { VideoGenerationAspectId, VideoGenerationDuration } from "@/lib/types/database";
import { isNarratedDuration } from "@/lib/video-generations/duration";
import type { AiFilmReference, AiFilmSettings } from "./settings";
import { normalizeAiFilmSettings } from "./settings";

export type AiFilmPrefill = {
  mode: "episode" | "retry";
  sourceId: string;
  sourceTitle: string;
  prompt: string;
  durationSeconds: VideoGenerationDuration;
  aspect: VideoGenerationAspectId;
  quality: AiFilmSettings["quality"];
  sound: AiFilmSettings["sound"];
  voiceStyle: AiFilmSettings["voiceStyle"];
  references: AiFilmReference[];
  videoStyle: string | null;
  captionStyleId: string;
  captionSettings: CaptionSettings | null;
  /** Dialogue language: an episode keeps the series' language. */
  language: string;
  /** Background score on/off (on unless the source film switched it off). */
  music: boolean;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function loadAiFilmPrefill(userId: string, sourceId: string | undefined, as: string | undefined): Promise<AiFilmPrefill | null> {
  if (!sourceId || !UUID.test(sourceId)) return null;
  const mode = as === "retry" ? "retry" : "episode";
  const { data } = await findOwnedVideoOfFamily(createAdminClient(), sourceId, userId, "ai_film", ["id", "status", "title", "prompt", "duration_seconds", "aspect", "video_style", "caption_style_id", "caption_settings", "ai_film_settings", "ai_film_plan"]);
  if (!data) return null;
  if (mode === "episode" && data.status !== "completed") return null;
  const settings = normalizeAiFilmSettings(data.ai_film_settings);
  return {
    mode,
    sourceId: data.id,
    sourceTitle: data.ai_film_plan?.title ?? data.title ?? "your film",
    prompt: mode === "retry" ? data.prompt : "",
    durationSeconds: isNarratedDuration(data.duration_seconds) ? data.duration_seconds : 30,
    aspect: data.aspect,
    quality: settings.quality,
    sound: settings.sound,
    voiceStyle: settings.voiceStyle,
    references: settings.references,
    videoStyle: data.video_style,
    captionStyleId: data.caption_style_id ?? "off",
    captionSettings: data.caption_settings ? normalizeCaptionSettings(data.caption_settings) : null,
    language: settings.language,
    music: settings.music !== false,
  };
}
