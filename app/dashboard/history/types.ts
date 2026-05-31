import type {
  VideoGenerationAspectId,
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
  videoType: VideoGenerationVideoTypeId;
  durationSeconds: 30 | 60 | 90;
  createdAt: string;
  completedAt: string | null;
};
