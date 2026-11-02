"use server";

import {
  type AspectRatioId,
  type DurationSecondsId,
  type FullAiQualityId,
  getVoiceOptionByFormId,
  type ImageQualityId,
  isVisualTransformPresetId,
  normalizeVisualTransformPreset,
  isValidVoiceFormId,
  type TransformPresetId,
  type TransitionPresetId,
  type VideoTypeId,
} from "@/app/dashboard/components/faceless/constants";
import { estimateVideoCredits } from "@/lib/billing/credits";
import { createGenerationWithCredits } from "@/lib/billing/server";
import {
  CAPTION_OFF_ID,
  DEFAULT_CAPTION_SETTINGS,
  isValidCaptionStyleId,
  normalizeCaptionSettings,
  type CaptionSettings,
  captionStyleForPipeline,
} from "@/lib/captions/styles";
import { validateGenerationVoice } from "@/lib/elevenlabs/voice-selection";
import { isVoiceDeliveryStyle, type VoiceDeliveryStyle } from "@/lib/elevenlabs/delivery-style";
import type {
  VideoGenerationAspect,
  VideoGenerationMode,
} from "@/lib/video-workflow/types";
import { dispatchVideoGenerationWorkflow } from "@/lib/video-workflow/dispatch";
import { resolveCreationRenderOptions } from "@/lib/video-workflow/render-options";
import { isVideoGenreChoice, type VideoGenreChoice } from "@/lib/video-genres/catalog";
import {
  DEFAULT_MUSIC_SETTINGS,
  isValidMusicSelection,
  MUSIC_NONE_ID,
  normalizeMusicSettings,
  type MusicSettings,
} from "@/lib/music/catalog";
import { DEFAULT_STOCK_SETTINGS } from "@/lib/stock-video/types";
import { createClient } from "@/lib/supabase/server";
import { markGenerationFailed } from "@/lib/video-generations/persist";
import { MAX_VIDEO_PROMPT_LENGTH } from "@/lib/video-script/limits";
import { normalizeVideoStyleId } from "@/lib/video-styles/catalog";

const VIDEO_TYPE_IDS = new Set<VideoTypeId>(["moving", "full_ai", "stock"]);
const DURATION_IDS = new Set<DurationSecondsId>([30, 60, 90]);
const ASPECT_IDS = new Set<AspectRatioId>(["9:16", "16:9", "1:1"]);
const IMAGE_QUALITY_IDS = new Set<ImageQualityId>(["low", "high", "ultra_high"]);
const FULL_AI_QUALITY_IDS = new Set<FullAiQualityId>(["high", "ultra_high"]);

function toGenerationMode(videoType: VideoTypeId): VideoGenerationMode {
  if (videoType === "moving") return "moving_ai";
  if (videoType === "stock") return "stock";
  return "full_ai";
}

export async function requestFacelessVideoGeneration(input: {
  narrationLocale?: string;
  voiceDeliveryStyle?: VoiceDeliveryStyle;
  prompt: string;
  videoType: VideoTypeId;
  durationSeconds: DurationSecondsId;
  aspect: AspectRatioId;
  scriptMode: boolean;
  videoStyle: string | null;
  imageQuality?: ImageQualityId | null;
  fullAiQuality?: FullAiQualityId | null;
  voiceFormId?: string;
  elevenLabsVoiceId?: string | null;
  musicTrackId?: string | null;
  musicSettings?: Partial<MusicSettings> | null;
  captionStyleId?: string | null;
  captionSettings?: Partial<CaptionSettings> | null;
  transitionPreset?: TransitionPresetId | "auto" | null;
  transitionSound?: boolean;
  hookOverlay?: boolean;
  durationMode?: "fixed" | "auto";
  /** v2 Full AI: mix each clip's generated ambient sound under the narration. */
  sceneSound?: boolean;
  /** v2 Moving / Full AI genre preset; "auto" detects it from the brief. */
  genre?: string | null;
  transformPreset?: TransformPresetId | null;
}): Promise<{ ok: true; generationId: string } | { ok: false; error: string }> {
  const voiceDeliveryStyle = input.voiceDeliveryStyle ?? "auto";
  if (!isVoiceDeliveryStyle(voiceDeliveryStyle)) return { ok: false, error: "Choose a valid voice delivery style." };
  const trimmed = input.prompt.trim();
  if (trimmed.length < 8) {
    return { ok: false, error: "Add at least 8 characters to continue." };
  }
  if (trimmed.length > MAX_VIDEO_PROMPT_LENGTH) {
    return {
      ok: false,
      error: `Keep your prompt under ${MAX_VIDEO_PROMPT_LENGTH} characters.`,
    };
  }
  if (!VIDEO_TYPE_IDS.has(input.videoType)) {
    return { ok: false, error: "Invalid video type." };
  }
  if (!DURATION_IDS.has(input.durationSeconds)) {
    return { ok: false, error: "Invalid duration." };
  }
  if (!ASPECT_IDS.has(input.aspect)) {
    return { ok: false, error: "Invalid aspect ratio." };
  }
  const imageQuality =
    input.videoType === "moving" ? input.imageQuality ?? "low" : null;
  if (imageQuality !== null && !IMAGE_QUALITY_IDS.has(imageQuality)) {
    return { ok: false, error: "Invalid image quality." };
  }
  const fullAiQuality =
    input.videoType === "full_ai" ? input.fullAiQuality ?? "high" : null;
  if (fullAiQuality !== null && !FULL_AI_QUALITY_IDS.has(fullAiQuality)) {
    return { ok: false, error: "Invalid Animated AI Scenes quality." };
  }
  const explicitVoiceId =
    input.elevenLabsVoiceId === undefined
      ? undefined
      : typeof input.elevenLabsVoiceId === "string"
        ? input.elevenLabsVoiceId.trim()
        : null;
  let elevenLabsVoiceId: string | null | undefined = explicitVoiceId;
  if (elevenLabsVoiceId === "") {
    elevenLabsVoiceId = null;
  }
  if (elevenLabsVoiceId === undefined) {
    if (!input.voiceFormId || !isValidVoiceFormId(input.voiceFormId)) {
      return { ok: false, error: "Invalid voice selection." };
    }
    const voice = getVoiceOptionByFormId(input.voiceFormId);
    if (!voice) {
      return { ok: false, error: "Invalid voice selection." };
    }
    elevenLabsVoiceId = voice.elevenLabsVoiceId;
  }
  if (!elevenLabsVoiceId) {
    return { ok: false, error: "Pick a voiceover voice to continue." };
  }

  const voiceCheck = await validateGenerationVoice({ family: "faceless", locale: input.narrationLocale,
    voiceId: elevenLabsVoiceId });
  if (!voiceCheck.ok) return voiceCheck;
  const narrationLocale = voiceCheck.locale;

  const rawMusicId = input.musicTrackId?.trim() ?? null;
  const musicTrackId = rawMusicId && rawMusicId !== MUSIC_NONE_ID ? rawMusicId : null;
  if (!isValidMusicSelection(musicTrackId)) {
    return { ok: false, error: "Unknown background music track." };
  }
  let musicSettings: MusicSettings;
  try {
    musicSettings = musicTrackId
      ? normalizeMusicSettings(input.musicSettings ?? DEFAULT_MUSIC_SETTINGS)
      : DEFAULT_MUSIC_SETTINGS;
  } catch {
    return { ok: false, error: "Choose a valid music direction." };
  }

  const captionStyleId =
    input.captionStyleId?.trim() && isValidCaptionStyleId(input.captionStyleId)
      ? input.captionStyleId.trim()
      : CAPTION_OFF_ID;
  const captionSettings = normalizeCaptionSettings(
    input.captionSettings ?? DEFAULT_CAPTION_SETTINGS,
  );
  const transformPreset =
    input.videoType === "moving"
      ? normalizeVisualTransformPreset(input.transformPreset)
      : null;
  if (transformPreset !== null && !isVisualTransformPresetId(transformPreset)) {
    return { ok: false, error: "Invalid image transform preset." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "You must be signed in." };
  }
  const renderOptions = resolveCreationRenderOptions({
    userId: user.id,
    mode: toGenerationMode(input.videoType),
    transitionPreset: input.transitionPreset,
    transitionSound: input.transitionSound,
    hookOverlay: input.hookOverlay,
    durationMode: input.durationMode,
  });
  if (!renderOptions.ok) return renderOptions;
  const { pipelineVersion, durationMode, transitionPreset, transitionSound, hookOverlay } = renderOptions.options;
  // v2-only caption styles need the v2 renderer.
  const storedCaptionStyleId = captionStyleForPipeline(captionStyleId, pipelineVersion);
  if (input.genre && !isVideoGenreChoice(input.genre)) return { ok: false, error: "Choose a valid genre." };
  // Genres shape v2 Moving / Full AI scripts; everything else stays "auto".
  const genre = pipelineVersion === 2 && (input.videoType === "moving" || input.videoType === "full_ai")
    ? (input.genre as VideoGenreChoice | null | undefined) ?? "auto" : "auto";

  const videoStyle =
    input.videoType === "stock" ? null : normalizeVideoStyleId(input.videoStyle);
  if (input.videoType !== "stock" && !videoStyle) {
    return { ok: false, error: "Pick a visual style to continue." };
  }

  // The authenticated user's ID owns both the atomic reservation and generation.
  // The generation ID also becomes the R2 folder for every asset.
  const generationId = crypto.randomUUID();
  const creditEstimate = estimateVideoCredits({
    family: "faceless",
    videoType: input.videoType,
    durationSeconds: input.durationSeconds,
    aspect: input.aspect,
    imageQuality,
    fullAiQuality,
    hasVoiceover: Boolean(elevenLabsVoiceId),
    hasMusic: Boolean(musicTrackId),
    hasCaptions: Boolean(captionStyleId && captionStyleId !== CAPTION_OFF_ID),
    pipelineVersion,
    ...(pipelineVersion === 2 ? { musicSource: musicSettings.source } : {}),
  });
  const charge = await createGenerationWithCredits({
    userId: user.id,
    generationId,
    amount: creditEstimate.total,
    lines: creditEstimate.lines,
    rateVersion: creditEstimate.rateVersion,
    generation: {
      status: "running",
      current_step: "scripting",
      prompt: trimmed,
      script_mode: Boolean(input.scriptMode),
      narration_locale: narrationLocale,
      voice_delivery_style: voiceDeliveryStyle,
      duration_seconds: input.durationSeconds,
      aspect: input.aspect,
      generator_family: "faceless",
      video_type: input.videoType,
      video_style: videoStyle,
      image_quality: imageQuality,
      full_ai_quality: fullAiQuality,
      stock_settings: DEFAULT_STOCK_SETTINGS,
      voice_id: elevenLabsVoiceId,
      music_track_id: musicTrackId,
      music_settings: musicSettings,
      caption_style_id: storedCaptionStyleId,
      caption_settings: captionSettings,
      transition_preset: transitionPreset,
      transform_preset: transformPreset,
      pipeline_version: pipelineVersion,
      duration_mode: durationMode,
      scene_sound: input.sceneSound !== false,
      genre,
      transition_sound: transitionSound,
      hook_overlay: hookOverlay,
    },
  });
  if (!charge.ok) return { ok: false, error: charge.error };

  try {
    await dispatchVideoGenerationWorkflow({
      generationId,
      narrationLocale,
      voiceDeliveryStyle,
      userId: user.id,
      prompt: trimmed,
      generationMode: toGenerationMode(input.videoType),
      durationSeconds: input.durationSeconds,
      aspect: input.aspect satisfies VideoGenerationAspect,
      scriptMode: Boolean(input.scriptMode),
      videoStyle,
      imageQuality,
      fullAiQuality,
      stockSettings: DEFAULT_STOCK_SETTINGS,
      elevenLabsVoiceId,
      musicTrackId,
      musicSettings,
      captionStyleId: storedCaptionStyleId,
      captionSettings,
      transitionPreset,
      transformPreset,
      pipelineVersion,
      ...(pipelineVersion === 2 && input.videoType === "full_ai" ? { sceneSound: input.sceneSound !== false } : {}),
      transitionSound,
      hookOverlay,
    });
    return { ok: true, generationId };
  } catch (err) {
    await markGenerationFailed(
      generationId,
      err instanceof Error ? `Could not start pipeline: ${err.message}` : "Could not start pipeline.",
    );

    const message =
      err instanceof Error ? err.message : "Could not start video generation.";
    return { ok: false, error: message };
  }
}
