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
  DEFAULT_CAPTION_SETTINGS,
  isValidCaptionStyleId,
  normalizeCaptionSettings,
  type CaptionSettings,
} from "@/lib/captions/styles";
import { isElevenLabsVoiceIdAvailable } from "@/lib/elevenlabs/voices";
import {
  getGameplayClipById,
  getGameplayGameById,
  isGameplayClipId,
  isGameplayGameId,
} from "@/lib/gameplay/catalog";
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

const DURATION_IDS = new Set<DurationSecondsId>(
  DURATION_OPTIONS.map((option) => option.id),
);
const ASPECT_IDS = new Set<AspectRatioId>(
  ASPECT_RATIOS.map((option) => option.id),
);
const DEFAULT_GAMEPLAY_CAPTION_STYLE_ID = "tiktok";

export async function requestGameplayVideoGeneration(input: {
  prompt: string;
  gameId: string;
  clipId: string;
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
  if (!isGameplayGameId(input.gameId)) {
    return { ok: false, error: "Invalid gameplay selection." };
  }
  if (!isGameplayClipId(input.clipId)) {
    return { ok: false, error: "Invalid gameplay video." };
  }
  const game = getGameplayGameById(input.gameId);
  const clip = getGameplayClipById(input.clipId);
  if (!game || !clip || clip.gameId !== game.id) {
    return { ok: false, error: "Pick a gameplay video from the selected game." };
  }
  if (!DURATION_IDS.has(input.durationSeconds)) {
    return { ok: false, error: "Invalid duration." };
  }
  if (!ASPECT_IDS.has(input.aspect) || input.aspect !== "9:16") {
    return { ok: false, error: "Gameplay videos are portrait 9:16 only." };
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

  const requestedCaptionStyleId = input.captionStyleId?.trim();
  const captionStyleId =
    requestedCaptionStyleId && isValidCaptionStyleId(requestedCaptionStyleId)
      ? requestedCaptionStyleId
      : DEFAULT_GAMEPLAY_CAPTION_STYLE_ID;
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
    family: "gameplay",
    durationSeconds: input.durationSeconds,
    aspect: "9:16",
    hasVoiceover: Boolean(elevenLabsVoiceId),
    hasMusic: Boolean(musicTrackId),
    hasCaptions: Boolean(captionStyleId && captionStyleId !== "off"),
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
      aspect: "9:16",
      generator_family: "gameplay",
      video_type: null,
      video_style: null,
      image_quality: null,
      full_ai_quality: null,
      gameplay_game_id: game.id,
      gameplay_clip_id: clip.id,
      stock_settings: DEFAULT_STOCK_SETTINGS,
      voice_id: elevenLabsVoiceId,
      music_track_id: musicTrackId,
      music_settings: musicSettings,
      caption_style_id: captionStyleId,
      caption_settings: captionSettings,
      transition_preset: null,
      transform_preset: null,
      credit_cost: creditEstimate.total,
      credit_transaction_id: charge.transactionId,
    });
  if (insertError) {
    await refundGenerationCredits({
      userId: user.id,
      generationId,
      amount: creditEstimate.total,
      reason: "Refund: gameplay generation could not be recorded.",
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
        generationMode: "gameplay",
        durationSeconds: input.durationSeconds,
        aspect: "9:16" satisfies VideoGenerationAspect,
        scriptMode: Boolean(input.scriptMode),
        videoStyle: null,
        imageQuality: null,
        fullAiQuality: null,
        stockSettings: DEFAULT_STOCK_SETTINGS,
        gameplayGameId: game.id,
        gameplayClipId: clip.id,
        elevenLabsVoiceId,
        musicTrackId,
        musicSettings,
        captionStyleId,
        captionSettings,
        transitionPreset: null,
        transformPreset: null,
      },
    });
    return { ok: true, generationId };
  } catch (err) {
    await refundGenerationCredits({
      userId: user.id,
      generationId,
      amount: creditEstimate.total,
      reason: "Refund: gameplay pipeline could not start.",
    });
    await supabase
      .from("video_generations")
      .update({
        status: "failed",
        current_step: null,
        error_message:
          err instanceof Error
            ? `Could not start gameplay pipeline: ${err.message}`
            : "Could not start gameplay pipeline.",
      })
      .eq("id", generationId);

    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not start gameplay generation.",
    };
  }
}
