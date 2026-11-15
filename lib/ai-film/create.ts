/**
 * Create one AI Film generation (server only): validate the request, verify
 * every reference image is the caller's own stored upload, charge credits and
 * insert the row in one transaction, then start the workflow. Shared by the
 * create action and history retry so both store the same shapes.
 */
import { estimateVideoCredits } from "@/lib/billing/credits";
import { createGenerationWithCredits } from "@/lib/billing/server";
import {
  CAPTION_OFF_ID,
  captionStyleForPipeline,
  DEFAULT_CAPTION_SETTINGS_V2,
  isValidCaptionStyleId,
  normalizeCaptionSettings,
  type CaptionSettings,
} from "@/lib/captions/styles";
import { DEFAULT_MUSIC_SETTINGS } from "@/lib/music/catalog";
import { resolveUserImages } from "@/lib/references/validate";
import { DEFAULT_STOCK_SETTINGS } from "@/lib/stock-video/types";
import { createAdminClient } from "@/lib/supabase/admin";
import type { VideoGenerationAspectId, VideoGenerationDuration } from "@/lib/types/database";
import { markGenerationFailed } from "@/lib/video-generations/persist";
import { MAX_VIDEO_PROMPT_LENGTH } from "@/lib/video-script/limits";
import { normalizeVideoStyleId } from "@/lib/video-styles/catalog";
import { aiModesEnabledFor } from "@/lib/video-workflow/ai-modes";
import { dispatchVideoGenerationWorkflow } from "@/lib/video-workflow/dispatch";
import { AI_MAX_REFERENCES } from "@/lib/ai-media/images";
import { isAiFilmLanguage } from "./language";
import { normalizeAiFilmSettings } from "./settings";

export type AiFilmRequest = {
  prompt: string;
  durationSeconds: number;
  aspect: string;
  quality: string;
  sound: string;
  voiceStyle: string;
  references: Array<{ objectKey: string; url: string; role: string; name: string }>;
  /** Visual style id, or null = match the brief / references. */
  videoStyle: string | null;
  captionStyleId: string | null;
  captionSettings: Partial<CaptionSettings> | null;
  /** "Make next episode": the user's own completed AI Film. */
  seriesFromId?: string | null;
  /** "auto" = the length was picked from the brief (Auto length) and confirmed by the user. */
  durationMode?: "fixed" | "auto";
  /** Dialogue language (BCP-47); English when omitted. */
  language?: string | null;
  /** Quality v2 background score; only `false` turns it off (default on). */
  music?: boolean;
};

export type AiFilmCreateResult = { ok: true; generationId: string } | { ok: false; error: string };

const DURATIONS = new Set<number>([30, 60, 90]);
const ASPECTS = new Set<string>(["9:16", "16:9", "1:1"]);

export async function createAiFilmGeneration(userId: string, input: AiFilmRequest): Promise<AiFilmCreateResult> {
  if (!aiModesEnabledFor(userId)) return { ok: false, error: "AI Film isn't available on your account yet." };
  const prompt = typeof input.prompt === "string" ? input.prompt.trim() : "";
  if (prompt.length < 8) return { ok: false, error: "Describe your film in at least 8 characters." };
  if (prompt.length > MAX_VIDEO_PROMPT_LENGTH) {
    return { ok: false, error: `Keep your prompt under ${MAX_VIDEO_PROMPT_LENGTH.toLocaleString()} characters.` };
  }
  if (!DURATIONS.has(input.durationSeconds)) return { ok: false, error: "Choose a 30, 60 or 90 second film." };
  if (!ASPECTS.has(input.aspect)) return { ok: false, error: "Choose a valid aspect ratio." };
  const durationSeconds = input.durationSeconds as VideoGenerationDuration;
  const durationMode = input.durationMode === "auto" ? "auto" : "fixed";
  const aspect = input.aspect as VideoGenerationAspectId;

  if (input.language != null && input.language !== "" && !isAiFilmLanguage(input.language)) {
    return { ok: false, error: "Choose a supported dialogue language." };
  }
  const requested = Array.isArray(input.references) ? input.references : [];
  if (requested.length > AI_MAX_REFERENCES) return { ok: false, error: `Use up to ${AI_MAX_REFERENCES} reference images.` };
  const normalized = normalizeAiFilmSettings({
    quality: input.quality, sound: input.sound, voiceStyle: input.voiceStyle,
    references: requested, seriesFromId: input.seriesFromId ?? null, language: input.language ?? null,
    music: input.music,
  });
  if (normalized.references.length !== requested.length) {
    return { ok: false, error: "One of your images couldn't be verified. Remove it and upload it again." };
  }
  const images = await resolveUserImages(userId, normalized.references);
  if (!images.ok) return images;
  const settings = { ...normalized, references: images.images };

  if (settings.seriesFromId) {
    const { data: parent } = await createAdminClient().from("video_generations")
      .select("id").eq("id", settings.seriesFromId).eq("user_id", userId)
      .eq("generator_family", "ai_film").eq("status", "completed").maybeSingle();
    if (!parent) return { ok: false, error: "That film can't be continued. Start a new one instead." };
  }

  const videoStyle = input.videoStyle ? normalizeVideoStyleId(input.videoStyle) : null;
  if (input.videoStyle && !videoStyle) return { ok: false, error: "Choose a valid visual style." };
  const requestedCaption = input.captionStyleId?.trim() || CAPTION_OFF_ID;
  const captionStyleId = isValidCaptionStyleId(requestedCaption) ? captionStyleForPipeline(requestedCaption, 2) : CAPTION_OFF_ID;
  const captionSettings = normalizeCaptionSettings(input.captionSettings ?? DEFAULT_CAPTION_SETTINGS_V2);
  const hasCaptions = captionStyleId !== CAPTION_OFF_ID;

  const generationId = crypto.randomUUID();
  const estimate = estimateVideoCredits({
    family: "ai_film", durationSeconds, aspect, aiFilmQuality: settings.quality, hasCaptions,
  });
  const charge = await createGenerationWithCredits({
    userId,
    generationId,
    amount: estimate.total,
    lines: estimate.lines,
    rateVersion: estimate.rateVersion,
    generation: {
      status: "running",
      current_step: "scripting",
      prompt,
      script_mode: false,
      duration_seconds: durationSeconds,
      aspect,
      generator_family: "ai_film",
      video_type: null,
      video_style: videoStyle,
      image_quality: null,
      full_ai_quality: null,
      stock_settings: DEFAULT_STOCK_SETTINGS,
      voice_id: null,
      music_track_id: null,
      music_settings: DEFAULT_MUSIC_SETTINGS,
      caption_style_id: captionStyleId,
      caption_settings: captionSettings,
      transition_preset: "off",
      transition_sound: false,
      hook_overlay: false,
      scene_sound: true,
      pipeline_version: 2,
      duration_mode: durationMode,
      ai_film_settings: settings,
    },
  });
  if (!charge.ok) return { ok: false, error: charge.error };

  try {
    await dispatchVideoGenerationWorkflow({
      generationId,
      userId,
      generationMode: "ai_film",
      prompt,
      durationSeconds,
      aspect,
      pipelineVersion: 2,
      videoStyle,
      captionStyleId,
      captionSettings,
      aiFilm: settings,
    });
    return { ok: true, generationId };
  } catch (error) {
    // Marking it failed refunds the credits (database trigger).
    await markGenerationFailed(generationId,
      error instanceof Error ? `Could not start pipeline: ${error.message}` : "Could not start pipeline.");
    return { ok: false, error: "Could not start your film. Your credits were refunded; try again in a moment." };
  }
}
