import type { AvatarPreset } from "@/lib/avatar/presets";
import {
  generatePVideoAvatarUrl,
  type PVideoAvatarResolution,
} from "@/lib/replicate/p-video-avatar";
import { buildGenerationAssetKey } from "@/lib/r2/object-keys";
import { uploadPublicVideo } from "@/lib/r2/upload-public-video";
import type { VideoScriptScene } from "@/lib/video-script/types";
import type { SceneVideoResult } from "./persist-scene-video";
import { assertPresenterClipCoversSpeech, assertPresenterClipPlaybackPace, mp4VideoDuration } from "@/lib/video-quality/mp4-duration";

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

  const videoBuffer = Buffer.from(arrayBuffer);
  const actualDurationSeconds = mp4VideoDuration(videoBuffer);
  assertPresenterClipCoversSpeech(actualDurationSeconds, params.audioDurationSeconds);
  assertPresenterClipPlaybackPace(actualDurationSeconds, params.targetDurationSeconds);

  const sceneIndex = params.sceneIndex ?? 1;
  const sceneIdPadded = String(sceneIndex).padStart(2, "0");
  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: params.sceneIndex
      ? `avatar-scene-${sceneIdPadded}.mp4`
      : "avatar-video.mp4",
  });
  const videoUrl = await uploadPublicVideo({
    objectKey,
    body: videoBuffer,
    contentType: "video/mp4",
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
    sourceDurationSeconds: actualDurationSeconds,
    muted: false,
    searchQuery: params.avatarPreset.label,
  };
}
