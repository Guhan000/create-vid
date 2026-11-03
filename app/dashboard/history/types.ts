import type {
  VideoGenerationAspectId,
  VideoGenerationAvatarQualityId,
  VideoGenerationFamilyId,
  VideoGenerationFullAiQualityId,
  VideoGenerationGameplayGameId,
  VideoGenerationImageQualityId,
  VideoGenerationTalkingCharacterQualityId,
  VideoGenerationTalkingCharacterVoiceSource,
  VideoGenerationStatus,
  VideoGenerationStep,
  VideoGenerationTransitionPresetId,
  VideoGenerationTransformPresetId,
  VideoGenerationVideoTypeId,
} from "@/lib/types/database";

/**
 * Narrow projection of `video_generations` for the History page. The page does
 * not need the full script, captions, or every scene - only what a card needs.
 * Keeping this type small means the server action ships a tiny payload and the
 * polling loop stays cheap.
 */
export type VideoHistoryItem = {
  id: string;
  title: string | null;
  prompt: string;
  status: VideoGenerationStatus;
  currentStep: VideoGenerationStep | null;
  /** Set while a running video waits in the capacity queue. */
  queue: import("@/app/dashboard/components/shared/queue-status").VideoQueueInfo | null;
  errorMessage: string | null;
  thumbnailUrl: string | null;
  videoUrl: string | null;
  videoDurationSecs: number | null;
  aspect: VideoGenerationAspectId;
  generatorFamily: VideoGenerationFamilyId;
  videoType: VideoGenerationVideoTypeId | null;
  videoStyle: string | null;
  imageQuality: VideoGenerationImageQualityId | null;
  fullAiQuality: VideoGenerationFullAiQualityId | null;
  avatarPresetId: string | null;
  avatarQuality: VideoGenerationAvatarQualityId | null;
  talkingCharacterQuality: VideoGenerationTalkingCharacterQualityId | null;
  talkingCharacterVoiceSource: VideoGenerationTalkingCharacterVoiceSource | null;
  gameplayGameId: VideoGenerationGameplayGameId | null;
  gameplayClipId: string | null;
  scriptMode: boolean;
  voiceId: string | null;
  musicTrackId: string | null;
  captionStyleId: string | null;
  transitionPreset: VideoGenerationTransitionPresetId | null;
  transformPreset: VideoGenerationTransformPresetId | null;
  durationSeconds: 30 | 60 | 90;
  createdAt: string;
  completedAt: string | null;
};
