"use server";

import {
  ASPECT_RATIOS,
  DURATION_OPTIONS,
  type AspectRatioId,
  type DurationSecondsId,
} from "@/app/dashboard/components/faceless/constants";
import { estimateVideoCredits } from "@/lib/billing/credits";
import { createGenerationWithCredits } from "@/lib/billing/server";
import type { VideoGenerationAspect } from "@/lib/video-workflow/types";
import { dispatchVideoGenerationWorkflow } from "@/lib/video-workflow/dispatch";
import { resolveCreationRenderOptions } from "@/lib/video-workflow/render-options";
import { validatePrunaPresenterVoice } from "@/lib/voice/presenter-voice";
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
import { isAvailableNarrationLocale, narrationProfile } from "@/lib/video-script/locale";
import {
  DEFAULT_MUSIC_SETTINGS,
  isValidMusicSelection,
  MUSIC_NONE_ID,
  normalizeMusicSettings,
  type MusicSettings,
} from "@/lib/music/catalog";
import { createClient } from "@/lib/supabase/server";
import { markGenerationFailed } from "@/lib/video-generations/persist";
import { DEFAULT_STOCK_SETTINGS } from "@/lib/stock-video/types";
import { MAX_VIDEO_PROMPT_LENGTH } from "@/lib/video-script/limits";
import {
  DEFAULT_STORY_VISUAL_STYLE,
  isStoryVisualStyle,
  normalizeStorySettings,
  type CharacterFormat,
  type StorySettings,
} from "@/lib/character-story/settings";


export type TalkingCharacterQualityId = "high" | "ultra_high";
export type TalkingCharacterVoiceSource = "manual" | "video";

const DURATION_IDS = new Set<DurationSecondsId>(
  DURATION_OPTIONS.map((option) => option.id),
);
const ASPECT_IDS = new Set<AspectRatioId>(
  ASPECT_RATIOS.map((option) => option.id),
);
const TALKING_CHARACTER_QUALITY_IDS = new Set<TalkingCharacterQualityId>([
  "high",
  "ultra_high",
]);
const VOICE_SOURCES = new Set<TalkingCharacterVoiceSource>(["manual", "video"]);

export async function requestTalkingCharacterVideoGeneration(input: {
  narrationLocale?: string;
  voiceDeliveryStyle?: VoiceDeliveryStyle;
  prompt: string;
  talkingCharacterQuality: TalkingCharacterQualityId;
  voiceSource: TalkingCharacterVoiceSource;
  durationSeconds: DurationSecondsId;
  aspect: AspectRatioId;
  scriptMode: boolean;
  elevenLabsVoiceId?: string | null;
  musicTrackId?: string | null;
  musicSettings?: Partial<MusicSettings> | null;
  captionStyleId?: string | null;
  captionSettings?: Partial<CaptionSettings> | null;
  transitionPreset?: string | null;
  transitionSound?: boolean;
  hookOverlay?: boolean;
  durationMode?: "fixed" | "auto";
  /** v2: "pruna" lets the Pro avatar model speak the script with its own voice. */
  voiceEngine?: "elevenlabs" | "pruna";
  prunaVoice?: string | null;
  /** v2: "story" = shot-based animated story; default "talking" (single take). */
  characterFormat?: CharacterFormat;
  story?: Partial<Omit<StorySettings, "version">> | null;
  storyVisualStyle?: string | null;
}): Promise<{ ok: true; generationId: string } | { ok: false; error: string }> {
  const wantsStory = input.characterFormat === "story";
  if (wantsStory && input.voiceEngine === "pruna") {
    return { ok: false, error: "Story videos use one ElevenLabs voice for every shot. Pick an ElevenLabs voice." };
  }
  if (wantsStory && input.voiceSource !== "manual") return { ok: false, error: "Story videos need a voiceover." };
  const usesPrunaVoice = input.voiceEngine === "pruna";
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
  if (!TALKING_CHARACTER_QUALITY_IDS.has(input.talkingCharacterQuality)) {
    return { ok: false, error: "Invalid video quality." };
  }
  if (!VOICE_SOURCES.has(input.voiceSource)) {
    return { ok: false, error: "Invalid voice source." };
  }
  if (!DURATION_IDS.has(input.durationSeconds)) {
    return { ok: false, error: "Invalid duration." };
  }
  if (!ASPECT_IDS.has(input.aspect)) {
    return { ok: false, error: "Invalid aspect ratio." };
  }

  const explicitVoiceId =
    typeof input.elevenLabsVoiceId === "string"
      ? input.elevenLabsVoiceId.trim()
      : null;
  const elevenLabsVoiceId =
    input.voiceSource === "manual" && !usesPrunaVoice ? explicitVoiceId || null : null;
  if (input.voiceSource === "manual" && !usesPrunaVoice && !elevenLabsVoiceId) {
    return { ok: false, error: "Pick a voice for manual lip-sync." };
  }
  const voiceDeliveryStyle = input.voiceDeliveryStyle ?? "auto";
  if (!isVoiceDeliveryStyle(voiceDeliveryStyle)) return { ok: false, error: "Choose a valid voice delivery style." };
  let narrationLocale: string;
  try { narrationLocale = narrationProfile(input.narrationLocale).locale; }
  catch { return { ok: false, error: "Choose a supported narration language." }; }
  if (!isAvailableNarrationLocale(narrationLocale, "talking_character")) return { ok: false, error: "Choose a supported narration language." };
  if (input.voiceSource === "video" && !usesPrunaVoice && new Intl.Locale(narrationLocale).language !== "en") {
    return { ok: false, error: "Use manual lip-sync for non-English 3D character speech." };
  }
  const prunaCheck = usesPrunaVoice
    ? validatePrunaPresenterVoice({ family: "talking_character", locale: narrationLocale, prunaVoice: input.prunaVoice })
    : null;
  if (prunaCheck && !prunaCheck.ok) return prunaCheck;
  const prunaVoice = prunaCheck?.ok ? prunaCheck.prunaVoice : null;
  const prunaVoiceLanguage = prunaCheck?.ok ? prunaCheck.prunaVoiceLanguage : null;
  if (input.voiceSource === "manual" && !usesPrunaVoice) {
    const voiceCheck = await validateGenerationVoice({ family: "talking_character", locale: narrationLocale,
      voiceId: elevenLabsVoiceId });
    if (!voiceCheck.ok) return voiceCheck;
  }

  const rawMusicId = input.musicTrackId?.trim() ?? null;
  const musicTrackId = rawMusicId && rawMusicId !== MUSIC_NONE_ID ? rawMusicId : null;
  if (!isValidMusicSelection(musicTrackId)) {
    return { ok: false, error: "Unknown background music track." };
  }
  const musicSettings = musicTrackId
    ? normalizeMusicSettings(input.musicSettings ?? DEFAULT_MUSIC_SETTINGS)
    : DEFAULT_MUSIC_SETTINGS;

  const captionStyleId =
    input.captionStyleId?.trim() && isValidCaptionStyleId(input.captionStyleId)
      ? input.captionStyleId.trim()
      : CAPTION_OFF_ID;
  const captionSettings = normalizeCaptionSettings(
    input.captionSettings ?? DEFAULT_CAPTION_SETTINGS,
  );

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "You must be signed in." };
  }
  const renderOptions = resolveCreationRenderOptions({
    userId: user.id,
    mode: "talking_character",
    transitionPreset: input.transitionPreset,
    transitionSound: input.transitionSound,
    hookOverlay: input.hookOverlay,
    durationMode: input.durationMode,
  });
  if (!renderOptions.ok) return renderOptions;
  const { pipelineVersion, durationMode, transitionPreset, transitionSound, hookOverlay } = renderOptions.options;
  // v2-only caption styles need the v2 renderer.
  const storedCaptionStyleId = captionStyleForPipeline(captionStyleId, pipelineVersion);
  if (usesPrunaVoice && pipelineVersion !== 2) {
    return { ok: false, error: "CreatVid voices are not available on your account yet. Pick an ElevenLabs voice." };
  }
  const voiceEngine = pipelineVersion === 2 ? (usesPrunaVoice ? "pruna" as const : "elevenlabs" as const) : null;
  if (wantsStory && pipelineVersion !== 2) {
    return { ok: false, error: "The Story format isn't available on your account yet. Use Talking to camera." };
  }
  const characterFormat: CharacterFormat | null = pipelineVersion === 2 ? (wantsStory ? "story" : "talking") : null;
  const storySettings = wantsStory ? normalizeStorySettings(input.story ?? {}) : null;
  const storyVisualStyle = wantsStory
    ? (isStoryVisualStyle(input.storyVisualStyle) ? input.storyVisualStyle : DEFAULT_STORY_VISUAL_STYLE)
    : null;

  const generationId = crypto.randomUUID();
  const creditEstimate = estimateVideoCredits({
    family: "talking_character",
    durationSeconds: input.durationSeconds,
    aspect: input.aspect,
    talkingCharacterQuality: input.talkingCharacterQuality,
    hasVoiceover: Boolean(elevenLabsVoiceId),
    hasMusic: Boolean(musicTrackId),
    hasCaptions: Boolean(captionStyleId && captionStyleId !== CAPTION_OFF_ID),
    pipelineVersion,
    ...(pipelineVersion === 2 ? { musicSource: musicSettings.source } : {}),
    ...(characterFormat ? { characterFormat } : {}),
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
      generator_family: "talking_character",
      video_type: null,
      video_style: storyVisualStyle,
      image_quality: null,
      full_ai_quality: null,
      avatar_preset_id: null,
      avatar_quality: null,
      talking_character_quality: input.talkingCharacterQuality,
      talking_character_voice_source: input.voiceSource,
      stock_settings: DEFAULT_STOCK_SETTINGS,
      voice_id: elevenLabsVoiceId,
      music_track_id: musicTrackId,
      music_settings: musicSettings,
      caption_style_id: storedCaptionStyleId,
      caption_settings: captionSettings,
      transition_preset: transitionPreset,
      pipeline_version: pipelineVersion,
      duration_mode: durationMode,
      voice_engine: voiceEngine,
      pruna_voice: prunaVoice,
      pruna_voice_language: prunaVoiceLanguage,
      transition_sound: transitionSound,
      hook_overlay: hookOverlay,
      ...(characterFormat ? { character_format: characterFormat } : {}),
      ...(storySettings ? { story_settings: storySettings } : {}),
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
      generationMode: "talking_character",
      durationSeconds: input.durationSeconds,
      aspect: input.aspect satisfies VideoGenerationAspect,
      scriptMode: Boolean(input.scriptMode),
      videoStyle: storyVisualStyle,
      imageQuality: null,
      fullAiQuality: null,
      stockSettings: DEFAULT_STOCK_SETTINGS,
      avatarPresetId: null,
      avatarQuality: null,
      talkingCharacterQuality: input.talkingCharacterQuality,
      talkingCharacterVoiceSource: input.voiceSource,
      elevenLabsVoiceId,
      musicTrackId,
      musicSettings,
      captionStyleId: storedCaptionStyleId,
      captionSettings,
      transitionPreset,
      ...(voiceEngine ? { voiceEngine, prunaVoice, prunaVoiceLanguage } : {}),
      ...(characterFormat ? { characterFormat } : {}),
      pipelineVersion,
      transitionSound,
      hookOverlay,
    });
    return { ok: true, generationId };
  } catch (err) {
    await markGenerationFailed(
      generationId,
      err instanceof Error ? `Could not start pipeline: ${err.message}` : "Could not start pipeline.",
    );

    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Could not start 3D character generation.",
    };
  }
}
