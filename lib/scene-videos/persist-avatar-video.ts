import type { AvatarPreset } from "@/lib/avatar/presets";
import {
  generatePVideoAvatarUrl,
  type PVideoAvatarResolution,
} from "@/lib/replicate/p-video-avatar";
import { buildGenerationAssetKey } from "@/lib/r2/object-keys";
import { uploadPublicVideo } from "@/lib/r2/upload-public-video";
import type { SceneVideoResult } from "./persist-scene-video";

export type AvatarQualityId = "high" | "ultra_high";

export function avatarQualityToResolution(
  quality: AvatarQualityId | null | undefined,
): PVideoAvatarResolution {
  return quality === "ultra_high" ? "1080p" : "720p";
}

export async function generateAndPersistAvatarVideo(params: {
  userId: string;
  generationId: string;
  avatarImageUrl: string;
  avatarPreset: AvatarPreset;
  audioUrl: string;
  audioDurationSeconds: number | null;
  targetDurationSeconds: 30 | 60 | 90;
  resolution: PVideoAvatarResolution;
}): Promise<SceneVideoResult> {
  const avatarResult = await generatePVideoAvatarUrl({
    imageUrl: params.avatarImageUrl,
    audioUrl: params.audioUrl,
    resolution: params.resolution,
    videoPrompt: params.avatarPreset.videoPrompt,
  });

  const downloadRes = await fetch(avatarResult.videoUrl);
  if (!downloadRes.ok) {
    throw new Error(
      `Failed to download P-Video Avatar clip (${downloadRes.status} ${downloadRes.statusText}).`,
    );
  }
  const arrayBuffer = await downloadRes.arrayBuffer();
  if (arrayBuffer.byteLength === 0) {
    throw new Error("P-Video Avatar returned an empty video body.");
  }

  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: "avatar-video.mp4",
  });
  const videoUrl = await uploadPublicVideo({
    objectKey,
    body: Buffer.from(arrayBuffer),
    contentType: "video/mp4",
  });

  return {
    sceneIndex: 1,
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
    sourceDurationSeconds:
      params.audioDurationSeconds && params.audioDurationSeconds > 0
        ? params.audioDurationSeconds
        : params.targetDurationSeconds,
    searchQuery: params.avatarPreset.label,
  };
}
