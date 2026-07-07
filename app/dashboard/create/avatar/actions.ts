"use server";

import {
  ASPECT_RATIOS,
  DURATION_OPTIONS,
  getVoiceOptionByFormId,
  isAllowedElevenLabsVoiceId,
  isValidVoiceFormId,
  type AspectRatioId,
  type DurationSecondsId,
} from "@/app/dashboard/components/faceless/constants";
import { inngest } from "@/inngest";
import { estimateVideoCredits } from "@/lib/billing/credits";
import {
  consumeGenerationCredits,
  refundGenerationCredits,
} from "@/lib/billing/server";
import type { VideoGenerationAspect } from "@/inngest/generateVideo";
import {
  CAPTION_OFF_ID,
  DEFAULT_CAPTION_SETTINGS,
  isValidCaptionStyleId,
  normalizeCaptionSettings,
  type CaptionSettings,
} from "@/lib/captions/styles";
import { isElevenLabsVoiceIdAvailable } from "@/lib/elevenlabs/voices";
import {
  DEFAULT_MUSIC_SETTINGS,
  isValidMusicSelection,
  MUSIC_NONE_ID,
  normalizeMusicSettings,
  type MusicSettings,
} from "@/lib/music/catalog";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_STOCK_SETTINGS } from "@/lib/stock-video/types";
import { MAX_VIDEO_PROMPT_LENGTH } from "@/lib/video-script/limits";
import { avatarPresetFromObjectKey, isAvatarObjectKey } from "@/lib/avatar/presets";

export type AvatarQualityId = "high" | "ultra_high";

const DURATION_IDS = new Set<DurationSecondsId>(
  DURATION_OPTIONS.map((option) => option.id),
);
const ASPECT_IDS = new Set<AspectRatioId>(
  ASPECT_RATIOS.map((option) => option.id),
);
const AVATAR_QUALITY_IDS = new Set<AvatarQualityId>(["high", "ultra_high"]);

export async function requestAvatarVideoGeneration(input: {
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
}): Promise<{ ok: true; generationId: string } | { ok: false; error: string }> {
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
    return { ok: false, error: "Invalid avatar preset." };
  }
  const avatarPreset = avatarPresetFromObjectKey(input.avatarPresetId);
  if (!avatarPreset) {
    return { ok: false, error: "Invalid avatar preset." };
  }
  if (!AVATAR_QUALITY_IDS.has(input.avatarQuality)) {
    return { ok: false, error: "Invalid avatar quality." };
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
  let elevenLabsVoiceId: string | null | undefined = explicitVoiceId;
  if (elevenLabsVoiceId === "") {
    elevenLabsVoiceId = null;
  }
  if (!elevenLabsVoiceId) {
    if (!input.voiceFormId || !isValidVoiceFormId(input.voiceFormId)) {
      return { ok: false, error: "Pick a voice for the avatar." };
    }
    const voice = getVoiceOptionByFormId(input.voiceFormId);
    if (!voice) {
      return { ok: false, error: "Pick a valid voice for the avatar." };
    }
    elevenLabsVoiceId = voice.elevenLabsVoiceId;
  }
  if (elevenLabsVoiceId && !isAllowedElevenLabsVoiceId(elevenLabsVoiceId)) {
    const isAvailable = await isElevenLabsVoiceIdAvailable(elevenLabsVoiceId);
    if (!isAvailable) {
      return { ok: false, error: "Voice is not available on your ElevenLabs account." };
    }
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

  const generationId = crypto.randomUUID();
  const creditEstimate = estimateVideoCredits({
    family: "avatar",
    durationSeconds: input.durationSeconds,
    aspect: input.aspect,
    avatarQuality: input.avatarQuality,
    hasVoiceover: Boolean(elevenLabsVoiceId),
    hasMusic: Boolean(musicTrackId),
    hasCaptions: Boolean(captionStyleId && captionStyleId !== CAPTION_OFF_ID),
  });
  const charge = await consumeGenerationCredits({
    userId: user.id,
    generationId,
    amount: creditEstimate.total,
    lines: creditEstimate.lines,
  });
  if (!charge.ok) {
    return { ok: false, error: charge.error };
  }

  const { error: insertError } = await supabase
    .from("video_generations")
    .insert({
      id: generationId,
      user_id: user.id,
      status: "running",
      current_step: "scripting",
      prompt: trimmed,
      script_mode: Boolean(input.scriptMode),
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
      caption_style_id: captionStyleId,
      caption_settings: captionSettings,
      credit_cost: creditEstimate.total,
      credit_transaction_id: charge.transactionId,
    });
  if (insertError) {
    await refundGenerationCredits({
      userId: user.id,
      generationId,
      amount: creditEstimate.total,
      reason: "Refund: avatar generation could not be recorded.",
    });
    return {
      ok: false,
      error: `Could not record this generation: ${insertError.message}`,
    };
  }

  try {
    await inngest.send({
      name: "app/video.generation.requested",
      data: {
        generationId,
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
        elevenLabsVoiceId,
        musicTrackId,
        musicSettings,
        captionStyleId,
        captionSettings,
      },
    });
    return { ok: true, generationId };
  } catch (err) {
    await refundGenerationCredits({
      userId: user.id,
      generationId,
      amount: creditEstimate.total,
      reason: "Refund: avatar pipeline could not start.",
    });
    await supabase
      .from("video_generations")
      .update({
        status: "failed",
        current_step: null,
        error_message:
          err instanceof Error
            ? `Could not start avatar pipeline: ${err.message}`
            : "Could not start avatar pipeline.",
      })
      .eq("id", generationId);

    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not start avatar generation.",
    };
  }
}
