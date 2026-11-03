"use server";

import { startServerTimer } from "@/lib/perf/server-timing";
import { createAiFilmGeneration } from "@/lib/ai-film/create";
import { createAiClipGeneration } from "@/lib/ai-clip/create";
import { normalizeAiFilmSettings } from "@/lib/ai-film/settings";
import { createClient } from "@/lib/supabase/server";
import { markGenerationFailed } from "@/lib/video-generations/persist";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  VideoGenerationScene,
  VideoGenerationStatus,
  VideoGenerationStep,
  VideoGenerationAspectId,
  VideoGenerationAvatarQualityId,
  VideoGenerationFamilyId,
  VideoGenerationCaptionSettings,
  VideoGenerationFullAiQualityId,
  VideoGenerationGameplayGameId,
  VideoGenerationImageQualityId,
  VideoGenerationMusicSettings,
  VideoGenerationStockSettings,
  VideoGenerationTalkingCharacterQualityId,
  VideoGenerationTalkingCharacterVoiceSource,
  VideoGenerationTransitionPresetId,
  VideoGenerationTransformPresetId,
  VideoGenerationVideoTypeId,
} from "@/lib/types/database";
import { estimateVideoCredits } from "@/lib/billing/credits";
import { createGenerationWithCredits } from "@/lib/billing/server";
import type {
  VideoGenerationAspect,
  VideoGenerationMode,
} from "@/lib/video-workflow/types";
import { dispatchVideoGenerationWorkflow } from "@/lib/video-workflow/dispatch";
import { resolveCreationRenderOptions } from "@/lib/video-workflow/render-options";
import { normalizeVideoStyleId } from "@/lib/video-styles/catalog";
import { DEFAULT_STOCK_SETTINGS } from "@/lib/stock-video/types";
import { normalizeCaptionSettings,
  captionStyleForPipeline,
} from "@/lib/captions/styles";
import { getGameplayClipById } from "@/lib/gameplay/catalog";
import type { VideoHistoryItem } from "./types";
import { queueInfoFromRow } from "@/app/dashboard/components/shared/queue-status";

/** Fields we need to render the history card. Keep in sync with VideoHistoryItem. */
const HISTORY_SELECT = [
  "id",
  "title",
  "prompt",
  "status",
  "current_step",
  "queue_state",
  "queued_at",
  "error_message",
  "scenes",
  "video_url",
  "video_duration_secs",
  "aspect",
  "generator_family",
  "video_type",
  "video_style",
  "image_quality",
  "full_ai_quality",
  "avatar_preset_id",
  "avatar_quality",
  "talking_character_quality",
  "talking_character_voice_source",
  "gameplay_game_id",
  "gameplay_clip_id",
  "script_mode",
  "narration_locale",
  "voice_delivery_style",
  "voice_id",
  "music_track_id",
  "music_settings",
  "caption_style_id",
  "caption_settings",
  "transition_preset",
  "transform_preset",
  "stock_settings",
  "duration_seconds",
  "created_at",
  "completed_at",
].join(", ");

type HistoryRow = {
  id: string;
  title: string | null;
  prompt: string;
  status: VideoGenerationStatus;
  current_step: VideoGenerationStep | null;
  queue_state: unknown;
  queued_at: string | null;
  error_message: string | null;
  scenes: VideoGenerationScene[] | null;
  video_url: string | null;
  video_duration_secs: number | null;
  aspect: VideoGenerationAspectId;
  generator_family: VideoGenerationFamilyId;
  video_type: VideoGenerationVideoTypeId | null;
  video_style: string | null;
  image_quality: VideoGenerationImageQualityId | null;
  full_ai_quality: VideoGenerationFullAiQualityId | null;
  avatar_preset_id: string | null;
  avatar_quality: VideoGenerationAvatarQualityId | null;
  talking_character_quality: VideoGenerationTalkingCharacterQualityId | null;
  talking_character_voice_source: VideoGenerationTalkingCharacterVoiceSource | null;
  gameplay_game_id: VideoGenerationGameplayGameId | null;
  gameplay_clip_id: string | null;
  script_mode: boolean;
  narration_locale: string;
  voice_delivery_style: import("@/lib/elevenlabs/delivery-style").VoiceDeliveryStyle;
  voice_id: string | null;
  music_track_id: string | null;
  music_settings: VideoGenerationMusicSettings;
  caption_style_id: string | null;
  caption_settings: VideoGenerationCaptionSettings;
  transition_preset: VideoGenerationTransitionPresetId | null;
  transform_preset: VideoGenerationTransformPresetId | null;
  transition_sound?: boolean;
  hook_overlay?: boolean;
  duration_mode?: "fixed" | "auto";
  voice_engine?: "elevenlabs" | "pruna" | null;
  pruna_voice?: string | null;
  pruna_voice_language?: string | null;
  scene_sound?: boolean;
  genre?: import("@/lib/video-genres/catalog").VideoGenreChoice;
  stock_settings: VideoGenerationStockSettings;
  duration_seconds: 30 | 60 | 90;
  created_at: string;
  completed_at: string | null;
};

/** First scene image URL, if any. */
function pickThumbnail(scenes: VideoGenerationScene[] | null): string | null {
  if (!scenes || scenes.length === 0) {
    return null;
  }
  const sorted = [...scenes].sort((a, b) => a.index - b.index);
  for (const scene of sorted) {
    if (scene.image?.url) {
      return scene.image.url;
    }
    if (scene.video?.thumbnailUrl) {
      return scene.video.thumbnailUrl;
    }
  }
  return null;
}

function rowToItem(row: HistoryRow): VideoHistoryItem {
  return {
    id: row.id,
    title: row.title,
    prompt: row.prompt,
    status: row.status,
    currentStep: row.current_step,
    queue: row.status === "running" ? queueInfoFromRow(row.queue_state, row.queued_at) : null,
    errorMessage: row.error_message,
    thumbnailUrl: pickThumbnail(row.scenes),
    videoUrl: row.video_url,
    videoDurationSecs: row.video_duration_secs,
    aspect: row.aspect,
    generatorFamily: row.generator_family,
    videoType: row.video_type,
    videoStyle: row.video_style,
    imageQuality: row.image_quality,
    fullAiQuality: row.full_ai_quality,
    avatarPresetId: row.avatar_preset_id,
    avatarQuality: row.avatar_quality,
    talkingCharacterQuality: row.talking_character_quality,
    talkingCharacterVoiceSource: row.talking_character_voice_source,
    gameplayGameId: row.gameplay_game_id,
    gameplayClipId: row.gameplay_clip_id,
    scriptMode: row.script_mode,
    voiceId: row.voice_id,
    musicTrackId: row.music_track_id,
    captionStyleId: row.caption_style_id,
    transitionPreset: row.transition_preset,
    transformPreset: row.transform_preset,
    durationSeconds: row.duration_seconds,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

function toGenerationMode(videoType: VideoGenerationVideoTypeId | null): VideoGenerationMode {
  if (videoType === "moving") return "moving_ai";
  if (videoType === "stock") return "stock";
  return "full_ai";
}

export async function listMyVideoHistory(): Promise<VideoHistoryItem[]> {
  const timer = startServerTimer("history/list");
  const supabase = await createClient();
  // Runs every few seconds while a video renders, so the session token is
  // verified locally instead of with an Auth server round trip. Row-level
  // security still limits the rows to auth.uid().
  const userId = await timer.step("auth", () =>
    supabase.auth.getClaims().then(({ data }) => data?.claims.sub, () => undefined),
  );
  if (!userId) {
    return [];
  }
  timer.setUser(userId);

  const { data, error } = await timer.step("query", () => supabase
    .from("video_generations")
    .select(HISTORY_SELECT)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(60));

  if (error || !data) {
    return [];
  }

  return (data as unknown as HistoryRow[]).map(rowToItem);
}

export async function deleteVideoGeneration(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "You must be signed in." };
  }
  const { data: deleted, error } = await createAdminClient()
    .from("video_generations")
    .delete()
    .neq("status", "running")
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id");
  if (error) {
    return { ok: false, error: error.message };
  }
  if (!deleted?.length) return { ok: false, error: "Only your finished generations can be deleted." };
  return { ok: true };
}

export async function retryVideoGeneration(
  id: string,
): Promise<{ ok: true; generationId: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "You must be signed in." };
  }

  const { data, error } = await supabase
    .from("video_generations")
    .select(
      [
        "id",
        "user_id",
        "status",
        "prompt",
        "script_mode",
        "narration_locale",
        "voice_delivery_style",
        "duration_seconds",
        "aspect",
        "generator_family",
        "video_type",
        "video_style",
        "image_quality",
        "full_ai_quality",
        "avatar_preset_id",
        "avatar_quality",
        "talking_character_quality",
        "talking_character_voice_source",
        "gameplay_game_id",
        "gameplay_clip_id",
        "voice_id",
        "music_track_id",
        "music_settings",
        "caption_style_id",
        "caption_settings",
        "transition_preset",
        "transform_preset",
        "transition_sound",
        "hook_overlay",
        "duration_mode",
        "voice_engine",
        "pruna_voice",
        "pruna_voice_language",
        "scene_sound",
        "genre",
        "stock_settings",
        "character_format",
        "story_settings",
      ].join(", "),
    )
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (error || !data) {
    return { ok: false, error: "Could not find that generation." };
  }

  const source = data as unknown as Pick<
    HistoryRow,
    | "id"
    | "status"
    | "prompt"
    | "script_mode"
    | "narration_locale"
    | "voice_delivery_style"
    | "duration_seconds"
    | "aspect"
    | "generator_family"
    | "video_type"
    | "video_style"
    | "image_quality"
    | "full_ai_quality"
    | "avatar_preset_id"
    | "avatar_quality"
    | "talking_character_quality"
    | "talking_character_voice_source"
    | "gameplay_game_id"
    | "gameplay_clip_id"
    | "voice_id"
    | "music_track_id"
    | "music_settings"
    | "caption_style_id"
    | "caption_settings"
    | "transition_preset"
    | "transform_preset"
    | "transition_sound"
    | "hook_overlay"
    | "duration_mode"
    | "voice_engine"
    | "pruna_voice"
    | "pruna_voice_language"
    | "scene_sound"
    | "genre"
    | "stock_settings"
  >;

  // 3D Story inputs travel with the retry; its shot plan is made fresh.
  const storySource = data as unknown as Pick<import("@/lib/types/database").VideoGenerationRow, "character_format" | "story_settings">;
  const retriesStory = source.generator_family === "talking_character" && storySource.character_format === "story";

  if (source.status !== "failed") {
    return { ok: false, error: "Only failed generations can be retried." };
  }
  // AI Film / AI Clip rows carry their own settings and never take the
  // narrated retry path below (it would rebuild them as a faceless video).
  if (source.generator_family === "ai_film") {
    const { data: film } = await supabase.from("video_generations")
      .select("ai_film_settings, caption_style_id, caption_settings, video_style").eq("id", id).eq("user_id", user.id).single();
    const settings = normalizeAiFilmSettings(film?.ai_film_settings);
    return createAiFilmGeneration(user.id, {
      prompt: source.prompt,
      durationSeconds: source.duration_seconds,
      aspect: source.aspect,
      quality: settings.quality,
      sound: settings.sound,
      voiceStyle: settings.voiceStyle,
      references: settings.references,
      videoStyle: film?.video_style ?? null,
      captionStyleId: film?.caption_style_id ?? null,
      captionSettings: film?.caption_settings ?? null,
      seriesFromId: settings.seriesFromId,
      language: settings.language,
    });
  }
  if (source.generator_family === "ai_clip") {
    const { data: clip } = await supabase.from("video_generations")
      .select("ai_clip_settings").eq("id", id).eq("user_id", user.id).single();
    const settings = clip?.ai_clip_settings;
    if (!settings) return { ok: false, error: "This clip is missing its settings. Create it again from its page." };
    return createAiClipGeneration(user.id, {
      prompt: source.prompt,
      modelId: settings.modelId,
      durationSeconds: settings.durationSeconds,
      resolution: settings.resolution,
      aspect: source.aspect,
      startFrame: settings.startFrame,
      endFrame: settings.endFrame,
      references: settings.references,
    });
  }
  if (
    source.generator_family !== "faceless" &&
    source.generator_family !== "avatar" &&
    source.generator_family !== "talking_character" &&
    source.generator_family !== "gameplay"
  ) {
    return {
      ok: false,
      error:
        "Retry is only available for faceless, UGC, 3D character, and gameplay videos right now.",
    };
  }
  if (source.generator_family === "avatar" && !source.avatar_preset_id) {
    return { ok: false, error: "This UGC video is missing its creator." };
  }
  if (source.generator_family === "avatar" && !source.voice_id && source.voice_engine !== "pruna") {
    return { ok: false, error: "UGC retry requires the original voice." };
  }
  if (
    source.generator_family === "talking_character" &&
    source.talking_character_voice_source === "manual" &&
    !source.voice_id
  ) {
    return {
      ok: false,
      error: "Manual 3D character retry requires the original voice.",
    };
  }
  if (source.generator_family === "gameplay" && !source.voice_id) {
    return { ok: false, error: "Gameplay retry requires the original voice." };
  }
  if (
    source.generator_family === "gameplay" &&
    !getGameplayClipById(source.gameplay_clip_id)
  ) {
    return { ok: false, error: "This gameplay generation is missing its selected clip." };
  }
  const generationId = crypto.randomUUID();
  const imageQuality =
    source.generator_family === "faceless" && source.video_type === "moving"
      ? source.image_quality ?? "low"
      : null;
  const fullAiQuality =
    source.generator_family === "faceless" && source.video_type === "full_ai"
      ? source.full_ai_quality ?? "high"
      : null;
  const videoStyle =
    source.generator_family === "faceless" && source.video_type !== "stock"
      ? normalizeVideoStyleId(source.video_style)
      : retriesStory
        ? source.video_style
        : null;
  const avatarPresetId =
    source.generator_family === "avatar" ? source.avatar_preset_id : null;
  const avatarQuality =
    source.generator_family === "avatar" ? source.avatar_quality ?? "high" : null;
  const talkingCharacterQuality =
    source.generator_family === "talking_character"
      ? source.talking_character_quality ?? "high"
      : null;
  const talkingCharacterVoiceSource =
    source.generator_family === "talking_character"
      ? source.talking_character_voice_source ?? "manual"
      : null;
  const gameplayClip =
    source.generator_family === "gameplay"
      ? getGameplayClipById(source.gameplay_clip_id)
      : null;
  const gameplayGameId =
    source.generator_family === "gameplay" ? gameplayClip?.gameId ?? null : null;
  const gameplayClipId =
    source.generator_family === "gameplay" ? gameplayClip?.id ?? null : null;
  // A retry is a new generation: it re-resolves the pipeline version, keeping
  // the original transition choice and toggles.
  const retryMode =
    source.generator_family === "talking_character"
      ? "talking_character"
      : source.generator_family === "avatar"
        ? "avatar"
        : source.generator_family === "gameplay"
          ? "gameplay"
          : toGenerationMode(source.video_type);
  const renderOptions = resolveCreationRenderOptions({
    userId: user.id,
    mode: retryMode,
    transitionPreset: source.transition_preset,
    transitionSound: source.transition_sound,
    hookOverlay: source.hook_overlay,
    durationMode: source.duration_mode,
  });
  if (!renderOptions.ok) return renderOptions;
  const { pipelineVersion, durationMode, transitionPreset, transitionSound, hookOverlay } = renderOptions.options;
  if (source.voice_engine === "pruna" && pipelineVersion !== 2) {
    return { ok: false, error: "This video used a CreatVid voice. Create it again with an ElevenLabs voice." };
  }
  if (retriesStory && pipelineVersion !== 2) {
    return { ok: false, error: "Story videos aren't available on your account right now. Create it again as Talking to camera." };
  }
  const characterFormat = source.generator_family === "talking_character" && pipelineVersion === 2
    ? (retriesStory ? "story" as const : "talking" as const)
    : null;
  const pricing = { pipelineVersion, ...(pipelineVersion === 2 ? { musicSource: source.music_settings?.source } : {}) };
  const creditEstimate =
    source.generator_family === "avatar"
      ? estimateVideoCredits({
          ...pricing,
          family: "avatar",
          durationSeconds: source.duration_seconds,
          aspect: source.aspect,
          avatarQuality: avatarQuality ?? "high",
          hasVoiceover: Boolean(source.voice_id),
          hasMusic: Boolean(source.music_track_id),
          hasCaptions: Boolean(source.caption_style_id && source.caption_style_id !== "off"),
        })
      : source.generator_family === "talking_character"
        ? estimateVideoCredits({
          ...pricing,
            family: "talking_character",
            durationSeconds: source.duration_seconds,
            aspect: source.aspect,
            talkingCharacterQuality: talkingCharacterQuality ?? "high",
            hasVoiceover: Boolean(source.voice_id),
            hasMusic: Boolean(source.music_track_id),
            hasCaptions: Boolean(source.caption_style_id && source.caption_style_id !== "off"),
            ...(characterFormat ? { characterFormat } : {}),
          })
        : source.generator_family === "gameplay"
          ? estimateVideoCredits({
          ...pricing,
              family: "gameplay",
              durationSeconds: source.duration_seconds,
              aspect: "9:16",
              hasVoiceover: Boolean(source.voice_id),
              hasMusic: Boolean(source.music_track_id),
              hasCaptions: Boolean(source.caption_style_id && source.caption_style_id !== "off"),
            })
          : estimateVideoCredits({
          ...pricing,
              family: "faceless",
              videoType: source.video_type ?? "moving",
              durationSeconds: source.duration_seconds,
              aspect: source.aspect,
              imageQuality,
              fullAiQuality,
              hasVoiceover: Boolean(source.voice_id),
              hasMusic: Boolean(source.music_track_id),
              hasCaptions: Boolean(source.caption_style_id && source.caption_style_id !== "off"),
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
      prompt: source.prompt,
      script_mode: source.script_mode,
      narration_locale: source.narration_locale,
      voice_delivery_style: source.voice_delivery_style,
      duration_seconds: source.duration_seconds,
      aspect: source.aspect,
      generator_family: source.generator_family,
      video_type: source.video_type,
      video_style: videoStyle,
      image_quality: imageQuality,
      full_ai_quality: fullAiQuality,
      avatar_preset_id: avatarPresetId,
      avatar_quality: avatarQuality,
      talking_character_quality: talkingCharacterQuality,
      talking_character_voice_source: talkingCharacterVoiceSource,
      gameplay_game_id: gameplayGameId,
      gameplay_clip_id: gameplayClipId,
      stock_settings: source.stock_settings ?? DEFAULT_STOCK_SETTINGS,
      voice_id: source.voice_id,
      music_track_id: source.music_track_id,
      music_settings: source.music_settings,
      caption_style_id: source.caption_style_id ? captionStyleForPipeline(source.caption_style_id, pipelineVersion) : null,
      caption_settings: source.caption_settings,
      transition_preset: transitionPreset,
      transform_preset: source.transform_preset,
      pipeline_version: pipelineVersion,
      duration_mode: durationMode,
      // A Pruna-voiced take can only be retried on v2; otherwise fall back to v1 + ElevenLabs.
      voice_engine: pipelineVersion === 2 ? source.voice_engine ?? null : null,
      pruna_voice: pipelineVersion === 2 ? source.pruna_voice ?? null : null,
      pruna_voice_language: pipelineVersion === 2 ? source.pruna_voice_language ?? null : null,
      scene_sound: source.scene_sound !== false,
      genre: pipelineVersion === 2 ? source.genre ?? "auto" : "auto",
      transition_sound: transitionSound,
      hook_overlay: hookOverlay,
      ...(characterFormat ? { character_format: characterFormat } : {}),
      ...(retriesStory && storySource.story_settings ? { story_settings: storySource.story_settings } : {}),
    },
  });
  if (!charge.ok) return { ok: false, error: charge.error };

  try {
    await dispatchVideoGenerationWorkflow({
      generationId,
      narrationLocale: source.narration_locale,
      voiceDeliveryStyle: source.voice_delivery_style,
      userId: user.id,
      prompt: source.prompt,
      generationMode:
        source.generator_family === "talking_character"
          ? "talking_character"
          : source.generator_family === "avatar"
            ? "avatar"
            : source.generator_family === "gameplay"
              ? "gameplay"
              : toGenerationMode(source.video_type),
      durationSeconds: source.duration_seconds,
      aspect: source.aspect satisfies VideoGenerationAspect,
      scriptMode: source.script_mode,
      videoStyle,
      imageQuality,
      fullAiQuality,
      stockSettings: source.stock_settings ?? DEFAULT_STOCK_SETTINGS,
      avatarPresetId,
      avatarQuality,
      talkingCharacterQuality,
      talkingCharacterVoiceSource,
      gameplayGameId,
      gameplayClipId,
      elevenLabsVoiceId: source.voice_id,
      musicTrackId: source.music_track_id,
      musicSettings: source.music_settings,
      captionStyleId: source.caption_style_id ? captionStyleForPipeline(source.caption_style_id, pipelineVersion) : null,
      captionSettings: normalizeCaptionSettings(source.caption_settings),
      transitionPreset,
      transformPreset: source.transform_preset,
      pipelineVersion,
      ...(pipelineVersion === 2 && source.voice_engine
        ? { voiceEngine: source.voice_engine, prunaVoice: source.pruna_voice, prunaVoiceLanguage: source.pruna_voice_language }
        : {}),
      sceneSound: source.scene_sound !== false,
      ...(characterFormat ? { characterFormat } : {}),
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
      error: err instanceof Error ? err.message : "Could not retry generation.",
    };
  }
}
