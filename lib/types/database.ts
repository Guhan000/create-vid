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
  current_plan_id: string | null;
  current_billing_interval: "monthly" | "yearly" | null;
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
export type SocialPlatformId = "youtube" | "instagram" | "tiktok";
export type SocialAccountStatus = "connected" | "needs_reauth" | "disconnected";
export type ScheduledPostStatus =
  | "scheduled"
  | "queued"
  | "uploading"
  | "published"
  | "failed"
  | "cancelled";
export type ScheduledPostTargetStatus =
  | "pending"
  | "queued"
  | "uploading"
  | "scheduled"
  | "published"
  | "failed"
  | "cancelled";
export type YouTubePrivacyStatus = "public" | "unlisted" | "private";
export type CreditTransactionType = "grant" | "debit" | "refund" | "adjustment";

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
  credit_cost: number;
  credit_transaction_id: string | null;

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
      | "credit_cost"
      | "credit_transaction_id"
    >
  >;

export type VideoGenerationUpdate = Partial<
  Omit<VideoGenerationRow, "id" | "user_id" | "created_at">
>;

export type SocialAccountRow = {
  id: string;
  user_id: string;
  platform: SocialPlatformId;
  platform_account_id: string | null;
  display_name: string | null;
  access_token_encrypted: string;
  refresh_token_encrypted: string | null;
  expires_at: string | null;
  scopes: string[];
  status: SocialAccountStatus;
  metadata: Json;
  last_verified_at: string;
  created_at: string;
  updated_at: string;
};

export type SocialAccountInsert = Pick<
  SocialAccountRow,
  | "user_id"
  | "platform"
  | "access_token_encrypted"
  | "scopes"
  | "status"
  | "metadata"
> &
  Partial<
    Pick<
      SocialAccountRow,
      | "id"
      | "platform_account_id"
      | "display_name"
      | "refresh_token_encrypted"
      | "expires_at"
      | "last_verified_at"
    >
  >;

export type SocialAccountUpdate = Partial<
  Omit<SocialAccountRow, "id" | "user_id" | "created_at">
>;

export type ScheduledPostRow = {
  id: string;
  user_id: string;
  video_generation_id: string;
  title: string;
  description: string;
  scheduled_at: string;
  timezone: string;
  youtube_privacy_status: YouTubePrivacyStatus;
  status: ScheduledPostStatus;
  error_message: string | null;
  created_at: string;
  updated_at: string;
  published_at: string | null;
};

export type ScheduledPostInsert = Pick<
  ScheduledPostRow,
  | "user_id"
  | "video_generation_id"
  | "title"
  | "description"
  | "scheduled_at"
  | "timezone"
  | "youtube_privacy_status"
> &
  Partial<Pick<ScheduledPostRow, "id" | "status" | "error_message" | "published_at">>;

export type ScheduledPostUpdate = Partial<
  Omit<ScheduledPostRow, "id" | "user_id" | "created_at">
>;

export type ScheduledPostTargetRow = {
  id: string;
  scheduled_post_id: string;
  user_id: string;
  platform: SocialPlatformId;
  social_account_id: string | null;
  status: ScheduledPostTargetStatus;
  external_post_id: string | null;
  external_url: string | null;
  error_message: string | null;
  metadata: Json;
  created_at: string;
  updated_at: string;
};

export type ScheduledPostTargetInsert = Pick<
  ScheduledPostTargetRow,
  | "scheduled_post_id"
  | "user_id"
  | "platform"
  | "social_account_id"
  | "status"
  | "metadata"
> &
  Partial<
    Pick<
      ScheduledPostTargetRow,
      "id" | "external_post_id" | "external_url" | "error_message"
    >
  >;

export type ScheduledPostTargetUpdate = Partial<
  Omit<ScheduledPostTargetRow, "id" | "user_id" | "created_at">
>;

export type CreditAccountRow = {
  user_id: string;
  balance: number;
  plan_id: string | null;
  billing_interval: "monthly" | "yearly" | null;
  current_period_started_at: string | null;
  current_period_ends_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CreditAccountInsert = Pick<CreditAccountRow, "user_id"> &
  Partial<Omit<CreditAccountRow, "user_id" | "created_at" | "updated_at">>;

export type CreditAccountUpdate = Partial<
  Omit<CreditAccountRow, "user_id" | "created_at">
>;

export type CreditTransactionRow = {
  id: string;
  user_id: string;
  amount: number;
  balance_after: number;
  type: CreditTransactionType;
  source: string;
  reference_id: string | null;
  description: string;
  metadata: Json;
  created_at: string;
};

export type CreditTransactionInsert = Pick<
  CreditTransactionRow,
  | "user_id"
  | "amount"
  | "balance_after"
  | "type"
  | "source"
  | "description"
  | "metadata"
> &
  Partial<Pick<CreditTransactionRow, "id" | "reference_id">>;

export type CreditTransactionUpdate = Partial<
  Omit<CreditTransactionRow, "id" | "user_id" | "created_at">
>;

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Omit<
          Profile,
          "updated_at" | "current_plan_id" | "current_billing_interval"
        > &
          Partial<
            Pick<Profile, "updated_at" | "current_plan_id" | "current_billing_interval">
          >;
        Update: Partial<Omit<Profile, "id">>;
        Relationships: [];
      };
      credit_accounts: {
        Row: CreditAccountRow;
        Insert: CreditAccountInsert;
        Update: CreditAccountUpdate;
        Relationships: [];
      };
      credit_transactions: {
        Row: CreditTransactionRow;
        Insert: CreditTransactionInsert;
        Update: CreditTransactionUpdate;
        Relationships: [];
      };
      video_generations: {
        Row: VideoGenerationRow;
        Insert: VideoGenerationInsert;
        Update: VideoGenerationUpdate;
        Relationships: [];
      };
      social_accounts: {
        Row: SocialAccountRow;
        Insert: SocialAccountInsert;
        Update: SocialAccountUpdate;
        Relationships: [];
      };
      scheduled_posts: {
        Row: ScheduledPostRow;
        Insert: ScheduledPostInsert;
        Update: ScheduledPostUpdate;
        Relationships: [];
      };
      scheduled_post_targets: {
        Row: ScheduledPostTargetRow;
        Insert: ScheduledPostTargetInsert;
        Update: ScheduledPostTargetUpdate;
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: Record<never, never>;
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
