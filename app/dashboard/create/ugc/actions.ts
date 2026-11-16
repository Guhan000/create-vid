"use server";

import {
  ASPECT_RATIOS,
  DURATION_OPTIONS,
  getVoiceOptionByFormId,
  isValidVoiceFormId,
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
import { avatarPresetFromObjectKey, isAvatarObjectKey } from "@/lib/avatar/presets";
import { prepareGenerationProduct, type ProductCreateInput, type PreparedProduct } from "@/lib/ugc-product/create";

export type AvatarQualityId = "high" | "ultra_high";

const DURATION_IDS = new Set<DurationSecondsId>(
  DURATION_OPTIONS.map((option) => option.id),
);
const ASPECT_IDS = new Set<AspectRatioId>(
  ASPECT_RATIOS.map((option) => option.id),
);
const AVATAR_QUALITY_IDS = new Set<AvatarQualityId>(["high", "ultra_high"]);

export async function requestAvatarVideoGeneration(input: {
  narrationLocale?: string;
  voiceDeliveryStyle?: VoiceDeliveryStyle;
  prompt: string;
  avatarPresetId: string;
  avatarQuality: AvatarQualityId;
  durationSeconds: DurationSecondsId;
  aspect: AspectRatioId;
  scriptMode: boolean;
  voiceFormId?: string;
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
  /** v2: the creator presents this product (from analyzeProductPhoto). */
  product?: ProductCreateInput | null;
}): Promise<{ ok: true; generationId: string } | { ok: false; error: string }> {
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
  if (!isAvatarObjectKey(input.avatarPresetId)) {
    return { ok: false, error: "Invalid creator." };
  }
  const avatarPreset = avatarPresetFromObjectKey(input.avatarPresetId);
  if (!avatarPreset) {
    return { ok: false, error: "Invalid creator." };
  }
  if (!AVATAR_QUALITY_IDS.has(input.avatarQuality)) {
    return { ok: false, error: "Invalid video quality." };
  }
  if (!DURATION_IDS.has(input.durationSeconds)) {
    return { ok: false, error: "Invalid duration." };
  }
  if (!ASPECT_IDS.has(input.aspect)) {
    return { ok: false, error: "Invalid aspect ratio." };
  }

  const explicitVoiceId =
    input.elevenLabsVoiceId === undefined
      ? undefined
      : typeof input.elevenLabsVoiceId === "string"
        ? input.elevenLabsVoiceId.trim()
        : null;
  let elevenLabsVoiceId: string | null | undefined = usesPrunaVoice ? null : explicitVoiceId;
  if (elevenLabsVoiceId === "") {
    elevenLabsVoiceId = null;
  }
  if (!elevenLabsVoiceId && !usesPrunaVoice) {
    if (!input.voiceFormId || !isValidVoiceFormId(input.voiceFormId)) {
      return { ok: false, error: "Pick a voice for the creator." };
    }
    const voice = getVoiceOptionByFormId(input.voiceFormId);
    if (!voice) {
      return { ok: false, error: "Pick a valid voice for the creator." };
    }
    elevenLabsVoiceId = voice.elevenLabsVoiceId;
  }
  const voiceDeliveryStyle = input.voiceDeliveryStyle ?? "auto";
  if (!isVoiceDeliveryStyle(voiceDeliveryStyle)) return { ok: false, error: "Choose a valid voice delivery style." };
  const voiceCheck = usesPrunaVoice
    ? validatePrunaPresenterVoice({ family: "avatar", locale: input.narrationLocale, prunaVoice: input.prunaVoice })
    : await validateGenerationVoice({ family: "avatar", locale: input.narrationLocale,
        voiceId: elevenLabsVoiceId ?? null });
  if (!voiceCheck.ok) return voiceCheck;
  const narrationLocale = voiceCheck.locale;
  const prunaVoice: string | null = "prunaVoice" in voiceCheck ? String(voiceCheck.prunaVoice) : null;
  const prunaVoiceLanguage: string | null = "prunaVoiceLanguage" in voiceCheck ? String(voiceCheck.prunaVoiceLanguage) : null;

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
    mode: "avatar",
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

  // Product: checked against the owner's stored row before anything is charged.
  let product: Extract<PreparedProduct, { ok: true }> | null = null;
  if (input.product) {
    if (pipelineVersion !== 2) {
      return { ok: false, error: "Products aren't available on your account yet. Remove the product to continue." };
    }
    const prepared = await prepareGenerationProduct(user.id, input.product);
    if (!prepared.ok) return prepared;
    product = prepared;
  }

  const generationId = crypto.randomUUID();
  const creditEstimate = estimateVideoCredits({
    family: "avatar",
    durationSeconds: input.durationSeconds,
    aspect: input.aspect,
    avatarQuality: input.avatarQuality,
    hasVoiceover: Boolean(elevenLabsVoiceId),
    hasMusic: Boolean(musicTrackId),
    hasCaptions: Boolean(captionStyleId && captionStyleId !== CAPTION_OFF_ID),
    pipelineVersion,
    ...(pipelineVersion === 2 ? { musicSource: musicSettings.source } : {}),
    ...(product ? { hasProduct: true, productShots: product.payload.shots } : {}),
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
      generator_family: "avatar",
      video_type: null,
      video_style: null,
      image_quality: null,
      full_ai_quality: null,
      avatar_preset_id: avatarPreset.id,
      avatar_quality: input.avatarQuality,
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
      ...(product ? { product_reference: product.generationProduct } : {}),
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
      generationMode: "avatar",
      durationSeconds: input.durationSeconds,
      aspect: input.aspect satisfies VideoGenerationAspect,
      scriptMode: Boolean(input.scriptMode),
      videoStyle: null,
      imageQuality: null,
      fullAiQuality: null,
      stockSettings: DEFAULT_STOCK_SETTINGS,
      avatarPresetId: avatarPreset.id,
      avatarQuality: input.avatarQuality,
      elevenLabsVoiceId: elevenLabsVoiceId ?? null,
      musicTrackId,
      musicSettings,
      captionStyleId: storedCaptionStyleId,
      captionSettings,
      transitionPreset,
      ...(voiceEngine ? { voiceEngine, prunaVoice, prunaVoiceLanguage } : {}),
      pipelineVersion,
      transitionSound,
      hookOverlay,
      ...(product ? { product: product.payload } : {}),
    });
    return { ok: true, generationId };
  } catch (err) {
    await markGenerationFailed(
      generationId,
      err instanceof Error ? `Could not start pipeline: ${err.message}` : "Could not start pipeline.",
    );

    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not start UGC video generation.",
    };
  }
}
