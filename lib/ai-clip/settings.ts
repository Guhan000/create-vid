/**
 * AI Clip inputs (generator family `ai_clip`): one 1-15s clip from a chosen
 * Replicate model, with optional start/end frames or reference images.
 * Stored in `video_generations.ai_clip_settings`. The per-model capabilities
 * and input builders live in lib/ai-clip/models.ts (Phase 6).
 */
import type { VideoGenerationAspectId } from "@/lib/types/database";
import type { AiImageRef } from "@/lib/ai-media/images";

/** The owner-confirmed lineup (2026-11-02). */
export const AI_CLIP_MODEL_IDS = [
  "bytedance/seedance-2.0",
  "bytedance/seedance-2.0-fast",
  "kwaivgi/kling-v4.0",
  "alibaba/wan-3",
  "xai/grok-imagine-video",
  "prunaai/p-video-2",
] as const;
export type AiClipModelId = (typeof AI_CLIP_MODEL_IDS)[number];

export type AiClipResolution = "480p" | "720p" | "1080p";
export const AI_CLIP_RESOLUTIONS: readonly AiClipResolution[] = ["480p", "720p", "1080p"];

export const AI_CLIP_MIN_SECONDS = 1;
export const AI_CLIP_MAX_SECONDS = 15;
export type AiClipDurationSeconds = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15;

export type AiClipSettings = {
  version: 1;
  modelId: AiClipModelId;
  /** What the user picked (the final clip length). */
  durationSeconds: AiClipDurationSeconds;
  /** What the model generates (≥ its minimum); trimmed to `durationSeconds` when longer. */
  generatedSeconds: number;
  resolution: AiClipResolution;
  aspect: VideoGenerationAspectId;
  startFrame: AiImageRef | null;
  endFrame: AiImageRef | null;
  references: AiImageRef[];
  /** Price snapshot at creation, for margin reports. */
  usdPerSecond: number;
};

export function isAiClipModelId(value: unknown): value is AiClipModelId {
  return typeof value === "string" && (AI_CLIP_MODEL_IDS as readonly string[]).includes(value);
}

export function isAiClipResolution(value: unknown): value is AiClipResolution {
  return typeof value === "string" && (AI_CLIP_RESOLUTIONS as readonly string[]).includes(value);
}

export function isAiClipDurationSeconds(value: unknown): value is AiClipDurationSeconds {
  return typeof value === "number" && Number.isInteger(value) && value >= AI_CLIP_MIN_SECONDS && value <= AI_CLIP_MAX_SECONDS;
}
