import type { AvatarPreset } from "@/lib/avatar/presets";
import {
  generatePVideoAvatarUrl,
  type PVideoAvatarResolution,
} from "@/lib/replicate/p-video-avatar";
import { buildGenerationAssetKey } from "@/lib/r2/object-keys";
import type { VideoScriptScene } from "@/lib/video-script/types";
import type { SceneVideoResult } from "./persist-scene-video";
import { persistPresenterVideo } from "./persist-presenter-video";

export type AvatarQualityId = "high" | "ultra_high";

export function avatarQualityToResolution(
  quality: AvatarQualityId | null | undefined,
): PVideoAvatarResolution {
  return quality === "ultra_high" ? "1080p" : "720p";
}

export async function generateAndPersistAvatarVideo(params: {
  userId: string;
  generationId: string;
  sceneIndex?: number;
  avatarImageUrl: string;
  avatarPreset: AvatarPreset;
  userPrompt?: string | null;
  scene?: VideoScriptScene | null;
  sceneCount?: number | null;
  title?: string | null;
  fullScript?: string | null;
  audioUrl: string;
  audioDurationSeconds: number | null;
  targetDurationSeconds: number;
  resolution: PVideoAvatarResolution;
}): Promise<SceneVideoResult> {
  const avatarResult = await generatePVideoAvatarUrl({
    imageUrl: params.avatarImageUrl,
    audioUrl: params.audioUrl,
    resolution: params.resolution,
    videoPrompt: "The person is talking.",
    negativePrompt: "",
    strengthNegativePrompt: 0.5,
    disableSafetyFilter: true,
    disablePromptUpsampling: false,
  });

  const sceneIndex = params.sceneIndex ?? 1;
  const sceneIdPadded = String(sceneIndex).padStart(2, "0");
  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: params.sceneIndex
      ? `avatar-scene-${sceneIdPadded}.mp4`
      : "avatar-video.mp4",
  });
  const { videoUrl, sourceDurationSeconds } = await persistPresenterVideo({
    sourceUrl: avatarResult.videoUrl,
    objectKey,
    label: "P-Video Avatar",
    speechDurationSeconds: params.audioDurationSeconds,
    targetDurationSeconds: params.targetDurationSeconds,
  });

  return {
    sceneIndex,
    videoUrl,
    objectKey,
    predictionId: avatarResult.predictionId,
    modelId: avatarResult.modelId,
    contentType: "video/mp4",
    durationSeconds: params.targetDurationSeconds,
    resolution: params.resolution,
    sourceId: params.avatarPreset.id,
    sourceUrl: params.avatarImageUrl,
    thumbnailUrl: params.avatarImageUrl,
    sourceDurationSeconds,
    muted: false,
    searchQuery: params.avatarPreset.label,
  };
}
