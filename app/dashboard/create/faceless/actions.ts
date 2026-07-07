"use server";

import {
  type AspectRatioId,
  type DurationSecondsId,
  type FullAiQualityId,
  getVoiceOptionByFormId,
  type ImageQualityId,
  isAllowedElevenLabsVoiceId,
  isVisualTransformPresetId,
  isVisualTransitionPresetId,
  normalizeVisualTransformPreset,
  isValidVoiceFormId,
  normalizeVisualTransitionPreset,
  type TransformPresetId,
  type TransitionPresetId,
  type VideoTypeId,
} from "@/app/dashboard/components/faceless/constants";
import { inngest } from "@/inngest";
import { estimateVideoCredits } from "@/lib/billing/credits";
import {
  consumeGenerationCredits,
  refundGenerationCredits,
} from "@/lib/billing/server";
import {
  CAPTION_OFF_ID,
  DEFAULT_CAPTION_SETTINGS,
  isValidCaptionStyleId,
  normalizeCaptionSettings,
  type CaptionSettings,
} from "@/lib/captions/styles";
import { isElevenLabsVoiceIdAvailable } from "@/lib/elevenlabs/voices";
import type {
  VideoGenerationAspect,
  VideoGenerationMode,
} from "@/inngest/generateVideo";
import {
  DEFAULT_MUSIC_SETTINGS,
  isValidMusicSelection,
  MUSIC_NONE_ID,
  normalizeMusicSettings,
  type MusicSettings,
} from "@/lib/music/catalog";
import { DEFAULT_STOCK_SETTINGS } from "@/lib/stock-video/types";
import { createClient } from "@/lib/supabase/server";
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
  transitionPreset?: TransitionPresetId | null;
  transformPreset?: TransformPresetId | null;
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
    return { ok: false, error: "Invalid Full AI quality." };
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
  const transitionPreset =
    input.videoType === "moving"
      ? normalizeVisualTransitionPreset(input.transitionPreset ?? "whip_slide")
      : input.videoType === "full_ai"
        ? normalizeVisualTransitionPreset(input.transitionPreset ?? "dreamy_zoom")
        : null;
  if (transitionPreset !== null && !isVisualTransitionPresetId(transitionPreset)) {
    return { ok: false, error: "Invalid transition preset." };
  }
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

  const videoStyle =
    input.videoType === "stock" ? null : normalizeVideoStyleId(input.videoStyle);
  if (input.videoType !== "stock" && !videoStyle) {
    return { ok: false, error: "Pick a visual style to continue." };
  }

  // Pre-insert the row using the user's session (RLS check `auth.uid() = user_id`).
  // The same id becomes the R2 folder for every asset.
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
      generator_family: "faceless",
      video_type: input.videoType,
      video_style: videoStyle,
      image_quality: imageQuality,
      full_ai_quality: fullAiQuality,
      stock_settings: DEFAULT_STOCK_SETTINGS,
      voice_id: elevenLabsVoiceId,
      music_track_id: musicTrackId,
      music_settings: musicSettings,
      caption_style_id: captionStyleId,
      caption_settings: captionSettings,
      transition_preset: transitionPreset,
      transform_preset: transformPreset,
      credit_cost: creditEstimate.total,
      credit_transaction_id: charge.transactionId,
    });
  if (insertError) {
    await refundGenerationCredits({
      userId: user.id,
      generationId,
      amount: creditEstimate.total,
      reason: "Refund: generation could not be recorded.",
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
        captionStyleId,
        captionSettings,
        transitionPreset,
        transformPreset,
      },
    });
    return { ok: true, generationId };
  } catch (err) {
    await refundGenerationCredits({
      userId: user.id,
      generationId,
      amount: creditEstimate.total,
      reason: "Refund: generation pipeline could not start.",
    });
    // Inngest dispatch failed — mark the row so the user isn't stuck on "running" forever.
    await supabase
      .from("video_generations")
      .update({
        status: "failed",
        current_step: null,
        error_message:
          err instanceof Error
            ? `Could not start pipeline: ${err.message}`
            : "Could not start pipeline.",
      })
      .eq("id", generationId);

    const message =
      err instanceof Error ? err.message : "Could not start video generation.";
    return { ok: false, error: message };
  }
}
