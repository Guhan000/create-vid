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
  | "talking_character"
  /** No voiceover: a stitched film with the video model's own dialogue and sound. */
  | "ai_film"
  /** One 1-15s clip from a chosen Replicate model. */
  | "ai_clip";
export type VideoGenerationStatus = "running" | "completed" | "failed";

/**
 * Capacity queue: where a running generation is waiting for a provider slot
 * (see lib/video-workflow/queue.ts). Null while it works.
 */
export type VideoGenerationQueueState = {
  gate: import("@/lib/video-workflow/queue").VideoQueueGate;
  /** 1 = next in line. */
  position: number;
  /** Rough wait from recent slot hold times; null until measured. */
  etaSeconds: number | null;
  /** When this state was written (ISO). */
  updatedAt: string;
};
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
  | "auto"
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
/** Stored duration: 30/60/90 for every family; AI Clip rows also allow 1-15s. */
export type VideoGenerationStoredDuration =
  | VideoGenerationDuration
  | import("@/lib/ai-clip/settings").AiClipDurationSeconds;
/** How the target duration was chosen: by the user, or estimated from the brief. */
export type VideoGenerationDurationMode = "fixed" | "auto";
/** 1 = legacy pipeline, 2 = quality pipeline. Fixed per row at insert. */
export type VideoPipelineVersion = 1 | 2;
export type SocialPlatformId =
  | "youtube"
  | "instagram"
  | "facebook"
  | "threads"
  | "tiktok"
  | "x";
export type SocialAccountStatus = "connected" | "needs_reauth" | "disconnected";
export type ScheduledPostStatus =
  | "scheduled"
  | "queued"
  | "uploading"
  | "published"
  | "partially_published"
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
export type TikTokPrivacyLevel =
  | "PUBLIC_TO_EVERYONE"
  | "FOLLOWER_OF_CREATOR"
  | "MUTUAL_FOLLOW_FRIENDS"
  | "SELF_ONLY";
export type YouTubeTargetSettings = {
  title: string;
  description: string;
  privacyStatus: YouTubePrivacyStatus;
};
export type InstagramTargetSettings = {
  caption: string;
  shareToFeed: boolean;
};
export type FacebookTargetSettings = {
  title: string;
  description: string;
};
export type ThreadsTargetSettings = {
  text: string;
};
export type TikTokTargetSettings = {
  caption: string;
  privacyLevel: TikTokPrivacyLevel;
  allowComment: boolean;
  allowDuet: boolean;
  allowStitch: boolean;
  brandContent: boolean;
  brandOrganic: boolean;
  isAigc: true;
  consentedAt: string;
};
export type XTargetSettings = {
  text: string;
  madeWithAi: true;
};
export type SocialTargetSettings =
  | YouTubeTargetSettings
  | InstagramTargetSettings
  | FacebookTargetSettings
  | ThreadsTargetSettings
  | TikTokTargetSettings
  | XTargetSettings;
export type CreditTransactionType = "grant" | "debit" | "refund" | "adjustment";

export type VideoGenerationMusicSettings = {
  volume: number;
  palette?: import("@/lib/music/composition-plan").MusicPalette;
  /** Pipeline v2: library track as-is (free) or AI-composed (charged). */
  source?: "library" | "ai";
};

export type VideoGenerationCaptionSettings = {
  placement: "top" | "center" | "bottom";
  size?: "small" | "standard" | "large";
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
  qualityReview?: import("@/lib/video-quality/visual-review").VisualReview;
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
  /** "480p": AI Clip models offer it (Seedance, Wan, Grok). */
  resolution: "720p" | "768p" | "1080p" | "480p";
  /** Pipeline v2: generated ambient sound (not speech), mixed low under narration. */
  ambientAudio?: boolean;
  upscaled?: boolean;
  /** Pro ran in "speed" mode after the schema rejected "cost" (priced higher). */
  providerMode?: "speed" | "quality";
  /** 3D Story speaking clip: seconds it covers on the timeline (its narration slice). */
  windowSeconds?: number;
  /** Pipeline v2 continuity: billed reference images for this clip. */
  referenceImages?: number;
  /**
   * AI Film quality v2: the part of the clip that plays (seconds into the
   * clip), so the model's silent lead-in is cut. Absent everywhere else.
   */
  playWindow?: import("@/lib/ai-film/natural-timing").AiFilmPlayWindow;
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
  localizedStockSearchQuery?: string | null;
  index: number;
  voiceover: string;
  imagePrompt: string;
  videoPrompt?: string;
  stockSearchQuery?: string | null;
  image: VideoGenerationSceneImage | null;
  video?: VideoGenerationSceneVideo | null;
  /**
   * Pipeline v2: further clips that play after `video` inside the same scene
   * window (long scenes, short stock clips, chained gameplay). In play order.
   */
  videoParts?: VideoGenerationSceneVideo[];
  /**
   * AI Film: the shot's clip was blocked by the provider's content filter on
   * every try, so the scene shows its keyframe (no `video`) for this many
   * seconds. Absent everywhere else.
   */
  stillSeconds?: number;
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
  script_quality_report: import("@/lib/video-quality/gate-contract").QualityReport | null;
  pre_render_quality_report: import("@/lib/video-quality/gate-contract").QualityReport | null;
  final_quality_report: import("@/lib/video-quality/gate-contract").QualityReport | null;
  voice_mastering: import("@/lib/audio-mastering/contract").MasteringReport | null;
  audio_mastering: import("@/lib/audio-mastering/contract").MasteringReport | null;
  voice_direction: import("@/lib/elevenlabs/voice-step-result").VoiceDirectionMetadata | null;
  music_generation: import("@/lib/music/persist-background-music").MusicGenerationMetadata | null;
  edit_decision_list: import("@/lib/remotion/edit-decisions").EditDecisionList | null;
  script_rollout: import("@/lib/video-script/rollout").ScriptRollout | null;
  visual_anchor: import("@/lib/scene-images/visual-anchor").VisualAnchor | null;
  audio_timeline: import("@/lib/remotion/audio-timeline").AudioTimeline | null;
  narration_locale: string;
  voice_delivery_style: import("@/lib/elevenlabs/delivery-style").VoiceDeliveryStyle;
  script_model: string | null;
  production_plan: import("@/lib/video-script/production-plan").ProductionPlan | null;
  planning_status: "completed" | "failed" | null;
  id: string;
  user_id: string;

  status: VideoGenerationStatus;
  current_step: VideoGenerationStep | null;
  error_message: string | null;
  /** Set together while waiting at a capacity gate; the database clears both when status leaves "running". */
  queue_state: VideoGenerationQueueState | null;
  queued_at: string | null;

  prompt: string;
  script_mode: boolean;
  duration_seconds: VideoGenerationStoredDuration;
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
  pipeline_version: VideoPipelineVersion;
  duration_mode: VideoGenerationDurationMode;
  voice_engine: "elevenlabs" | "pruna" | null;
  pruna_voice: string | null;
  pruna_voice_language: string | null;
  scene_sound: boolean;
  genre: import("@/lib/video-genres/catalog").VideoGenreChoice;
  resolved_genre: import("@/lib/video-genres/catalog").ResolvedVideoGenre | null;
  recurring_subject: string | null;
  /** 3D Character (v2): "story" = shot-based animated story; "talking"/null = single take. */
  character_format: import("@/lib/character-story/settings").CharacterFormat | null;
  story_settings: import("@/lib/character-story/settings").StorySettings | null;
  story_plan: import("@/lib/character-story/prepare").PersistedStoryPlan | null;
  /** AI Film inputs (family "ai_film"); null for every other family. */
  ai_film_settings: import("@/lib/ai-film/settings").AiFilmSettings | null;
  /** AI Film shot plan, written by the pipeline. */
  ai_film_plan: import("@/lib/ai-film/plan-types").AiFilmPlan | null;
  /** AI Clip inputs (family "ai_clip"); null for every other family. */
  ai_clip_settings: import("@/lib/ai-clip/settings").AiClipSettings | null;
  /** UGC product reference (null when no product is attached). */
  product_reference: import("@/lib/ugc-product/types").GenerationProductReference | null;
  transition_sound: boolean;
  hook_overlay: boolean;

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
  provider_cost_usd: number | null;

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
      | "narration_locale"
      | "voice_delivery_style"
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
      | "pipeline_version"
      | "duration_mode"
      | "voice_engine"
      | "pruna_voice"
      | "pruna_voice_language"
      | "scene_sound"
      | "genre"
      | "character_format"
      | "story_settings"
      | "ai_film_settings"
      | "ai_clip_settings"
      | "product_reference"
      | "transition_sound"
      | "hook_overlay"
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
  settings: Json;
  metadata: Json;
  published_at: string | null;
  attempt_count: number;
  last_attempt_at: string | null;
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
  | "settings"
  | "metadata"
> &
  Partial<
    Pick<
      ScheduledPostTargetRow,
      | "id"
      | "external_post_id"
      | "external_url"
      | "error_message"
      | "published_at"
      | "attempt_count"
      | "last_attempt_at"
    >
  >;

export type ScheduledPostTargetUpdate = Partial<
  Omit<ScheduledPostTargetRow, "id" | "user_id" | "created_at">
>;

export type CreditAccountRow = {
  user_id: string;
  balance: number;
  subscription_balance: number;
  credit_period_id: string | null;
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
  charge_state: "reserved" | "settled" | "refunded" | null;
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
  Partial<Pick<CreditTransactionRow, "id" | "reference_id" | "charge_state">>;

export type CreditTransactionUpdate = Partial<
  Omit<CreditTransactionRow, "id" | "user_id" | "created_at">
>;

export type BillingPaidTermRow = {
  id: string; user_id: string; provider: string; payment_reference: string;
  plan_id: string; billing_interval: "monthly" | "yearly";
  starts_at: string; ends_at: string; monthly_credits: number;
  /** 'upfront': one period with monthly_credits x 12 (yearly terms since 2026-10-30). */
  credit_schedule: "monthly" | "upfront";
  revoked_at: string | null; created_at: string;
};
export type CreditPeriodRow = {
  id: string; user_id: string; term_id: string; starts_at: string;
  ends_at: string; allowance: number; granted_at: string | null;
};

type BillingCustomerRow = { provider: string; user_id: string; customer_id: string; created_at: string };
type BillingCheckoutRow = { provider: string; user_id: string; request_id: string; product_id: string; session_id: string | null; checkout_url: string | null; expires_at: string };
export type BillingSubscriptionRow = { plan_id: string | null; billing_interval: "monthly" | "yearly" | null; last_paid_at: string | null; last_failed_at: string | null; provider: string; subscription_id: string; user_id: string; customer_id: string; product_id: string; status: string; cancel_at_period_end: boolean; period_start: string; period_end: string; observed_at: string };
export type BillingPlanChangeRow = {
  id: string; provider: string; subscription_id: string; user_id: string; term_id: string;
  from_plan_id: string; to_plan_id: string; product_id: string; billing_interval: "monthly" | "yearly";
  amount: number; status: "pending" | "applied" | "closed"; payment_id: string | null;
  provider_period_start: string | null; provider_period_end: string | null;
  payment_url: string | null; expires_at: string; created_at: string; applied_at: string | null;
};
type BillingWebhookRow = { provider: string; event_id: string; event_type: string; processed_at: string };
type BillingReversalRow = { provider: string; payment_id: string; reason: string; created_at: string };
/** One-time credit top-up checkout and its grant (service role writes; owner reads). */
export type BillingTopupStatus = "pending" | "superseded" | "closed" | "granted" | "reversed";
export type BillingTopupRow = {
  id: string; provider: string; user_id: string; quantity: number; credits: number; amount_cents: number;
  status: BillingTopupStatus; session_id: string | null; checkout_url: string | null; payment_id: string | null;
  clawed_back: number | null; created_at: string; expires_at: string; granted_at: string | null; reversed_at: string | null;
};
/** Affiliate first-touch attribution, one row per user (service role only). */
export type ReferralAttributionRow = {
  user_id: string; provider: "affonso"; referral_id: string; source: "signup" | "checkout";
  captured_at: string; signup_reported_at: string | null;
};
export type VideoAssetReviewRow = {
  generation_id: string; user_id: string; asset_id: string; scene_index: number; asset_url: string;
  review: import("@/lib/video-quality/visual-review").VisualReview; created_at: string;
};
/** Paid provider job started by the video workflow (service role only). */
export type VideoGenerationJobRow = {
  generation_id: string;
  job_key: string;
  provider: "replicate" | "remotion_lambda";
  external_id: string;
  model_id: string | null;
  data: Record<string, unknown> | null;
  created_at: string;
};
/** UGC product library: one row per uploaded main product photo (service role only). */
export type ProductReferenceRow = {
  id: string;
  user_id: string;
  object_key: string;
  angle_object_keys: string[];
  name: string | null;
  interaction: import("@/lib/ugc-product/types").ProductInteraction | null;
  analysis: import("@/lib/ugc-product/types").ProductAnalysis | null;
  analysis_model: string | null;
  status: import("@/lib/ugc-product/types").ProductReferenceStatus;
  created_at: string;
  last_used_at: string;
};

type BillingTable<T, K extends keyof T> = { Row: T; Insert: Omit<T, K> & Partial<Pick<T, K>>; Update: Partial<T>; Relationships: [] };

/** Fixed-window counters for the public LLM tools (service role only). */
export type ToolRateLimitRow = { bucket: string; window_start: string; hits: number };
export type ToolRateLimitBucket = { key: string; limit: number; window_seconds: number };
export type ToolRateLimitResult = { allowed: boolean; retry_after_seconds: number; remaining: number };

export type Database = {
  public: {
    Tables: {
      billing_customers: BillingTable<BillingCustomerRow, "created_at">;
      billing_checkout_attempts: BillingTable<BillingCheckoutRow, "request_id" | "session_id" | "checkout_url" | "expires_at">;
      billing_subscriptions: BillingTable<BillingSubscriptionRow, "observed_at" | "cancel_at_period_end" | "plan_id" | "billing_interval" | "last_paid_at" | "last_failed_at">;
      billing_plan_changes: BillingTable<BillingPlanChangeRow, "id" | "status" | "payment_id" | "payment_url" | "expires_at" | "created_at" | "applied_at" | "provider_period_start" | "provider_period_end">;
      billing_webhook_events: BillingTable<BillingWebhookRow, "processed_at">;
      billing_payment_reversals: BillingTable<BillingReversalRow, "created_at">;
      billing_topups: BillingTable<BillingTopupRow, "id" | "status" | "session_id" | "checkout_url" | "payment_id" | "clawed_back" | "created_at" | "expires_at" | "granted_at" | "reversed_at">;
      referral_attributions: BillingTable<ReferralAttributionRow, "provider" | "captured_at" | "signup_reported_at">;
      billing_paid_terms: {
        Row: BillingPaidTermRow;
        Insert: Omit<BillingPaidTermRow, "id" | "created_at" | "revoked_at" | "credit_schedule"> & Partial<Pick<BillingPaidTermRow, "id" | "created_at" | "revoked_at" | "credit_schedule">>;
        Update: Partial<BillingPaidTermRow>;
        Relationships: [];
      };
      credit_periods: {
        Row: CreditPeriodRow;
        Insert: Omit<CreditPeriodRow, "id" | "granted_at"> & Partial<Pick<CreditPeriodRow, "id" | "granted_at">>;
        Update: Partial<CreditPeriodRow>;
        Relationships: [];
      };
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
      video_asset_reviews: BillingTable<VideoAssetReviewRow, "created_at">;
      video_generation_jobs: BillingTable<VideoGenerationJobRow, "created_at" | "model_id" | "data">;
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
      tool_rate_limits: BillingTable<ToolRateLimitRow, "hits">;
      product_references: BillingTable<ProductReferenceRow, "id" | "angle_object_keys" | "name" | "interaction" | "analysis" | "analysis_model" | "status" | "created_at" | "last_used_at">;
    };
    Views: Record<never, never>;
    Functions: {
      get_billing_access: { Args: { p_user_id: string }; Returns: Json };
      sync_billing_subscription: { Args: { p_snapshot: Json }; Returns: string };
      record_subscription_payment_state: { Args: { p_provider: string; p_subscription_id: string; p_payment_id: string; p_created_at: string; p_success: boolean }; Returns: undefined };
      begin_subscription_upgrade: { Args: { p_provider: string; p_subscription_id: string; p_user_id: string; p_plan_id: string; p_interval: string; p_product_id: string }; Returns: BillingPlanChangeRow };
      apply_native_subscription_upgrade: { Args: { p_request_id: string; p_payment_id: string; p_amount: number; p_starts_at: string; p_ends_at: string }; Returns: undefined };
      apply_paid_subscription_upgrade: { Args: { p_request_id: string; p_payment_id: string; p_amount: number }; Returns: undefined };
      billing_plan_credits: { Args: { p_plan: string }; Returns: number | null };
      begin_billing_checkout: { Args: { p_provider: string; p_user_id: string; p_product_id: string }; Returns: BillingCheckoutRow };
      apply_provider_paid_term: { Args: { p_user_id: string; p_provider: string; p_payment_reference: string; p_plan_id: string; p_interval: string; p_starts_at: string; p_ends_at: string }; Returns: string | null };
      reverse_provider_payment: { Args: { p_provider: string; p_payment_id: string; p_reason: string }; Returns: undefined };
      get_topup_state: { Args: { p_user_id: string }; Returns: Json };
      begin_topup_checkout: { Args: { p_provider: string; p_user_id: string; p_quantity: number }; Returns: BillingTopupRow };
      grant_topup_credits: {
        Args: { p_provider: string; p_payment_id: string; p_topup_id: string; p_user_id: string; p_quantity: number; p_amount_cents: number };
        Returns: "granted" | "already_granted" | "reversed";
      };
      refresh_credit_account: { Args: { p_user_id: string }; Returns: CreditAccountRow };
      record_paid_credit_term: {
        Args: { p_user_id: string; p_provider: string; p_payment_reference: string; p_plan_id: string;
          p_interval: string; p_starts_at: string; p_ends_at: string };
        Returns: string;
      };
      revoke_paid_credit_term: { Args: { p_provider: string; p_payment_reference: string }; Returns: undefined };
      reserve_generation_credits: {
        Args: { p_user_id: string; p_generation_id: string; p_amount: number; p_lines: Json }; Returns: Json;
      };
      create_generation_with_credits: {
        Args: { p_user_id: string; p_generation_id: string; p_amount: number; p_lines: Json; p_generation: Json; p_rate_version?: string }; Returns: Json;
      };
      refund_generation_credits: {
        Args: { p_user_id: string; p_generation_id: string; p_reason: string }; Returns: undefined;
      };
      refresh_due_credit_accounts: { Args: { p_limit?: number }; Returns: number };
      consume_tool_rate_limits: { Args: { p_buckets: ToolRateLimitBucket[] }; Returns: ToolRateLimitResult };
      create_scheduled_post_with_targets: {
        Args: {
          p_video_generation_id: string;
          p_title: string;
          p_description: string;
          p_scheduled_at: string;
          p_timezone: string;
          p_youtube_privacy_status: string;
          p_targets: Json;
        };
        Returns: string;
      };
      recompute_scheduled_post_status: {
        Args: { p_scheduled_post_id: string };
        Returns: string;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
