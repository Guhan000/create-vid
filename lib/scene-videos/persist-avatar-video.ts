import { forgetWorkflowJob, type WorkflowJobKey } from "@/lib/video-workflow/jobs";
import { isPresenterClipRejection } from "@/lib/video-quality/mp4-duration";
import type { AvatarPreset } from "@/lib/avatar/presets";
import {
  generatePVideoAvatarUrl,
  type PVideoAvatarResolution,
} from "@/lib/replicate/p-video-avatar";
import { buildGenerationAssetKey, versionedFilename } from "@/lib/r2/object-keys";
import type { VideoScriptScene } from "@/lib/video-script/types";
import type { SceneVideoResult } from "./persist-scene-video";
import { persistPresenterVideo, PRESENTER_RESUME_RESERVE_MS } from "./persist-presenter-video";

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
  const job: WorkflowJobKey = {
    generationId: params.generationId,
    jobKey: params.sceneIndex
      ? `avatar:scene-${String(params.sceneIndex).padStart(2, "0")}`
      : "avatar:full",
  };
  const avatarResult = await generatePVideoAvatarUrl({
    job,
    resumeReserveMs: PRESENTER_RESUME_RESERVE_MS,
    imageUrl: params.avatarImageUrl,
    audioUrl: params.audioUrl,
    resolution: params.resolution,
    // The preset carries identity/framing direction; the bare default made
    // every avatar drift in pose and background.
    videoPrompt: params.avatarPreset.videoPrompt?.trim() || "The person is talking.",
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
    filename: versionedFilename(
      params.sceneIndex ? `avatar-scene-${sceneIdPadded}.mp4` : "avatar-video.mp4",
      avatarResult.predictionId,
    ),
  });
  const { videoUrl, sourceDurationSeconds } = await persistPresenterVideo({
    sourceUrl: avatarResult.videoUrl,
    objectKey,
    label: "P-Video Avatar",
    speechDurationSeconds: params.audioDurationSeconds,
    targetDurationSeconds: params.targetDurationSeconds,
  }).catch(async (error: unknown) => {
    // A rejected clip should be regenerated on retry, not resumed.
    if (isPresenterClipRejection(error)) await forgetWorkflowJob(job).catch(() => undefined);
    throw error;
  });

  return {
    sceneIndex,
    videoUrl,
    objectKey,
    predictionId: avatarResult.predictionId,
    modelId: avatarResult.modelId,
    contentType: "video/mp4",
    // Report what the provider actually delivered, not what was requested.
    durationSeconds: sourceDurationSeconds,
    resolution: params.resolution,
    sourceId: params.avatarPreset.id,
    sourceUrl: params.avatarImageUrl,
    thumbnailUrl: params.avatarImageUrl,
    sourceDurationSeconds,
    muted: false,
    searchQuery: params.avatarPreset.label,
  };
}
