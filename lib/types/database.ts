export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

// NOTE: these are `type` aliases (not interfaces) on purpose. Supabase v2's
// generic schema check requires Row/Insert/Update to satisfy
// `Record<string, unknown>`, which interfaces do not because they are
// considered "open" (could be augmented elsewhere). Using `type` makes the
// shape closed and assignable.

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  updated_at: string;
};

export type VideoGenerationFamilyId =
  | "faceless"
  | "gameplay"
  | "fake_text"
  | "reddit_text"
  | "avatar"
  | "talking_character";
export type VideoGenerationStatus = "running" | "completed" | "failed";
export type VideoGenerationStep =
  | "scripting"
  | "voicing"
  | "transcribing"
  | "music"
  | "imaging"
  | "videoing"
  | "rendering";
export type VideoGenerationAspectId = "9:16" | "16:9" | "1:1";
export type VideoGenerationVideoTypeId = "moving" | "full_ai" | "stock";
export type VideoGenerationImageQualityId = "low" | "high" | "ultra_high";
export type VideoGenerationFullAiQualityId = "high" | "ultra_high";
export type VideoGenerationAvatarQualityId = "high" | "ultra_high";
export type VideoGenerationTalkingCharacterQualityId = "high" | "ultra_high";
export type VideoGenerationTalkingCharacterVoiceSource = "manual" | "video";
export type VideoGenerationGameplayGameId =
  | "subway-surfer"
  | "temple-run"
  | "minecraft"
  | "gta-5"
  | "steep-surfing";
export type VideoGenerationStockProviderId = "pexels" | "pixabay";
export type VideoGenerationTransitionPresetId =
  | "off"
  | "whip_slide"
  | "flash_zoom"
  | "cinematic_wipe"
  | "dreamy_zoom"
  | "film_burn"
  | "cross_zoom"
  | "ripple_warp";
export type VideoGenerationTransformPresetId =
  | "cinematic_drift"
  | "slow_push"
  | "parallax_float"
  | "orbit_tilt"
  | "punch_zoom"
  | "handheld_sway";
export type VideoGenerationDuration = 30 | 60 | 90;

export type VideoGenerationMusicSettings = {
  volume: number;
};

export type VideoGenerationCaptionSettings = {
  placement: "top" | "center" | "bottom";
  textColor: string;
  backgroundColor: string;
};

export type VideoGenerationStockSettings = {
  primaryProvider: VideoGenerationStockProviderId;
  fallbackProvider: VideoGenerationStockProviderId;
  searchStrategy: "scene_keywords";
};

export type ImageContentType = "image/webp" | "image/jpeg" | "image/png";
export type VideoContentType = "video/mp4";

/** Persisted scene image — mirrors `SceneImageResult`. */
export type VideoGenerationSceneImage = {
  url: string;
  objectKey: string;
  predictionId: string;
  modelId?: string;
  contentType: ImageContentType;
};

export type VideoGenerationSceneVideo = {
  url: string;
  objectKey: string;
  predictionId: string;
  modelId: string;
  contentType: VideoContentType;
  durationSeconds: number;
  resolution: "720p" | "1080p";
  provider?: VideoGenerationStockProviderId;
  sourceId?: string;
  sourceUrl?: string;
  thumbnailUrl?: string | null;
  sourceDurationSeconds?: number;
  width?: number;
  height?: number;
  fps?: number | null;
  muted?: boolean;
  authorName?: string | null;
  authorUrl?: string | null;
  searchQuery?: string;
};

/** A single beat of the video: script + (eventually) image. Persisted inside `scenes` jsonb. */
export type VideoGenerationScene = {
  index: number;
  voiceover: string;
  imagePrompt: string;
  stockSearchQuery?: string | null;
  image: VideoGenerationSceneImage | null;
  video?: VideoGenerationSceneVideo | null;
};

export type TranscriptWordType = "word" | "spacing" | "audio_event";

export type VideoGenerationTranscriptWord = {
  text: string;
  start: number;
  end: number;
  type: TranscriptWordType;
};

/** ElevenLabs scribe_v2 output — caption data lives here. Persisted in `transcript` jsonb. */
export type VideoGenerationTranscript = {
  text: string;
  languageCode: string;
  modelId: string;
  words: VideoGenerationTranscriptWord[];
  audioDurationSecs: number | null;
};

export type VideoGenerationRow = {
  id: string;
  user_id: string;

  status: VideoGenerationStatus;
  current_step: VideoGenerationStep | null;
  error_message: string | null;

  prompt: string;
  script_mode: boolean;
  duration_seconds: VideoGenerationDuration;
  aspect: VideoGenerationAspectId;
  generator_family: VideoGenerationFamilyId;
  video_type: VideoGenerationVideoTypeId | null;
  video_style: string | null;
  image_quality: VideoGenerationImageQualityId | null;
  full_ai_quality: VideoGenerationFullAiQualityId | null;
  stock_settings: VideoGenerationStockSettings;
  avatar_preset_id: string | null;
  avatar_quality: VideoGenerationAvatarQualityId | null;
  talking_character_quality: VideoGenerationTalkingCharacterQualityId | null;
  talking_character_voice_source: VideoGenerationTalkingCharacterVoiceSource | null;
  gameplay_game_id: VideoGenerationGameplayGameId | null;
  gameplay_clip_id: string | null;
  transition_preset: VideoGenerationTransitionPresetId | null;
  transform_preset: VideoGenerationTransformPresetId | null;

  title: string | null;
  full_voiceover_script: string | null;
  scenes: VideoGenerationScene[] | null;

  voice_id: string | null;
  voice_tts_model: string | null;
  voice_audio_url: string | null;
  voice_audio_object_key: string | null;
  voice_character_count: number | null;

  transcript: VideoGenerationTranscript | null;

  music_track_id: string | null;
  music_audio_url: string | null;
  music_audio_object_key: string | null;
  music_audio_content_type: string | null;
  music_duration_secs: number | null;
  music_settings: VideoGenerationMusicSettings;
  caption_style_id: string | null;
  caption_settings: VideoGenerationCaptionSettings;

  // Remotion / Lambda render handle + output
  lambda_render_id: string | null;
  lambda_bucket_name: string | null;
  lambda_function_name: string | null;
  lambda_region: string | null;
  video_url: string | null;
  video_object_key: string | null;
  video_size_bytes: number | null;
  video_duration_secs: number | null;

  created_at: string;
  updated_at: string;
  completed_at: string | null;
};

/** Required fields for the initial insert from the server action. */
export type VideoGenerationInsert = Pick<
  VideoGenerationRow,
  | "id"
  | "user_id"
  | "prompt"
  | "script_mode"
  | "duration_seconds"
  | "aspect"
  | "generator_family"
  | "video_type"
  | "video_style"
  | "music_track_id"
  | "music_settings"
  | "caption_style_id"
  | "caption_settings"
  | "stock_settings"
> &
  Partial<
    Pick<
      VideoGenerationRow,
      | "status"
      | "current_step"
      | "voice_id"
      | "image_quality"
      | "full_ai_quality"
      | "avatar_preset_id"
      | "avatar_quality"
      | "talking_character_quality"
      | "talking_character_voice_source"
      | "gameplay_game_id"
      | "gameplay_clip_id"
      | "transition_preset"
      | "transform_preset"
    >
  >;

export type VideoGenerationUpdate = Partial<
  Omit<VideoGenerationRow, "id" | "user_id" | "created_at">
>;

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Omit<Profile, "updated_at"> & { updated_at?: string };
        Update: Partial<Omit<Profile, "id">>;
        Relationships: [];
      };
      video_generations: {
        Row: VideoGenerationRow;
        Insert: VideoGenerationInsert;
        Update: VideoGenerationUpdate;
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: Record<never, never>;
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
