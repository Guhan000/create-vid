"use server";

import {
  ASPECT_RATIOS,
  DURATION_OPTIONS,
  type AspectRatioId,
  type DurationSecondsId,
} from "@/app/dashboard/components/faceless/constants";
import { UGC_AVATAR_VOICES } from "@/app/dashboard/components/avatar/constants";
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

const TALKING_CHARACTER_TRANSITION_PRESET = "ripple_warp";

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
const ALLOWED_UGC_VOICE_IDS = new Set(
  UGC_AVATAR_VOICES.map((voice) => voice.voiceId),
);

export async function requestTalkingCharacterVideoGeneration(input: {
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
    input.voiceSource === "manual" ? explicitVoiceId || null : null;
  if (input.voiceSource === "manual" && !elevenLabsVoiceId) {
    return { ok: false, error: "Pick a voice for manual lip-sync." };
  }
  if (
    elevenLabsVoiceId &&
    !ALLOWED_UGC_VOICE_IDS.has(elevenLabsVoiceId) &&
    !(await isElevenLabsVoiceIdAvailable(elevenLabsVoiceId))
  ) {
    return { ok: false, error: "Voice is not available on your ElevenLabs account." };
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
    family: "talking_character",
    durationSeconds: input.durationSeconds,
    aspect: input.aspect,
    talkingCharacterQuality: input.talkingCharacterQuality,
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
      generator_family: "talking_character",
      video_type: null,
      video_style: null,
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
      caption_style_id: captionStyleId,
      caption_settings: captionSettings,
      transition_preset: TALKING_CHARACTER_TRANSITION_PRESET,
      credit_cost: creditEstimate.total,
      credit_transaction_id: charge.transactionId,
    });
  if (insertError) {
    await refundGenerationCredits({
      userId: user.id,
      generationId,
      amount: creditEstimate.total,
      reason: "Refund: talking-character generation could not be recorded.",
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
        generationMode: "talking_character",
        durationSeconds: input.durationSeconds,
        aspect: input.aspect satisfies VideoGenerationAspect,
        scriptMode: Boolean(input.scriptMode),
        videoStyle: null,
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
        captionStyleId,
        captionSettings,
        transitionPreset: TALKING_CHARACTER_TRANSITION_PRESET,
      },
    });
    return { ok: true, generationId };
  } catch (err) {
    await refundGenerationCredits({
      userId: user.id,
      generationId,
      amount: creditEstimate.total,
      reason: "Refund: talking-character pipeline could not start.",
    });
    await supabase
      .from("video_generations")
      .update({
        status: "failed",
        current_step: null,
        error_message:
          err instanceof Error
            ? `Could not start talking-character pipeline: ${err.message}`
            : "Could not start talking-character pipeline.",
      })
      .eq("id", generationId);

    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Could not start talking-character generation.",
    };
  }
}
