import type {
  VideoGenerationAspectId,
  VideoGenerationFamilyId,
  VideoGenerationFullAiQualityId,
  VideoGenerationImageQualityId,
  VideoGenerationStatus,
  VideoGenerationStep,
  VideoGenerationVideoTypeId,
} from "@/lib/types/database";

/**
 * Narrow projection of `video_generations` for the History page. The page does
 * not need the full script, captions, or every scene — only what a card needs.
 * Keeping this type small means the server action ships a tiny payload and the
 * polling loop stays cheap.
 */
export type VideoHistoryItem = {
  id: string;
  title: string | null;
  prompt: string;
  status: VideoGenerationStatus;
  currentStep: VideoGenerationStep | null;
  errorMessage: string | null;
  thumbnailUrl: string | null;
  videoUrl: string | null;
  videoDurationSecs: number | null;
  aspect: VideoGenerationAspectId;
  generatorFamily: VideoGenerationFamilyId;
  videoType: VideoGenerationVideoTypeId;
  videoStyle: string | null;
  imageQuality: VideoGenerationImageQualityId | null;
  fullAiQuality: VideoGenerationFullAiQualityId | null;
  scriptMode: boolean;
  voiceId: string | null;
  musicTrackId: string | null;
  captionStyleId: string | null;
  durationSeconds: 30 | 60 | 90;
  createdAt: string;
  completedAt: string | null;
};
