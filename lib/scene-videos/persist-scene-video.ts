import { generatePVideoUrl, P_VIDEO_MODEL_ID, P_VIDEO_2_MODEL_ID, type PVideoResolution } from "@/lib/replicate/p-video";
import { buildGenerationAssetKey, versionedFilename } from "@/lib/r2/object-keys";
import { uploadPublicVideo } from "@/lib/r2/upload-public-video";
import { buildImageStylePrompt } from "@/lib/video-styles/catalog";
import { createAdminClient } from "@/lib/supabase/admin";
import { mp4VideoDuration } from "@/lib/video-quality/mp4-duration";
import { fitEditedClip } from "@/lib/remotion/edit-decisions";
import { continuesPlannedVisual } from "@/lib/scene-images/continuity";

export type SceneVideoResult = {
  sceneIndex: number;
  videoUrl: string;
  objectKey: string;
  predictionId: string;
  modelId: string;
  contentType: "video/mp4";
  durationSeconds: number;
  resolution: PVideoResolution;
  provider?: "pexels" | "pixabay";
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

export type FullAiQualityId = "high" | "ultra_high";

export function fullAiQualityToResolution(
  quality: FullAiQualityId | null | undefined,
): PVideoResolution {
  return quality === "ultra_high" ? "1080p" : "720p";
}

export function fullAiClipDurationSeconds(params: {
  totalDurationSeconds: 30 | 60 | 90;
  sceneCount: number;
}): number {
  const sceneCount = Math.max(1, params.sceneCount);
  return Math.max(1, Math.min(10, Math.round(params.totalDurationSeconds / sceneCount)));
}

export function composeImageToVideoPrompt(params: {
  imagePrompt: string;
  videoPrompt?: string;
  videoStyle: string | null;
  clipDurationSeconds: number;
}): string {
  const stylePrompt = buildImageStylePrompt(params.videoStyle);
  return [
    "Animate the provided image into a polished short-form video clip.",
    `Clip length: ${params.clipDurationSeconds} seconds.`,
    `Source frame and stable visual facts: ${params.imagePrompt.trim()}`,
    params.videoPrompt?.trim() ? `Motion direction: ${params.videoPrompt.trim()}` : "Motion direction: animate the scene's single main action naturally.",
    stylePrompt
      ? `${stylePrompt} Preserve this style exactly; do not change the character design, wardrobe, environment, palette, or lighting from the source image.`
      : "Preserve the source image's visual style, palette, lighting, environment, and subject identity.",
    "Subject/action/setting: follow the scene direction above; keep the source subject recognizable throughout.",
    "Camera: preserve recognizable source framing. Follow only the requested shot motion; otherwise use one slow controlled move, not simultaneous pan, orbit and zoom.",
    "Lighting/environment: retain the source lighting and palette; only subtle physically plausible environmental motion.",
    "Start pose: match the supplied first frame. End pose: settle naturally after one described action, preserving all identity, wardrobe, props and spatial relationships. No new subject or scene cut.",
    "Identity constraints: preserve face, anatomy, clothing, product geometry and distinguishing details. Avoid extra limbs, warped hands, morphing faces and flicker.",
    "No captions, no subtitles, no UI, no logos, no watermarks, no generated text overlays.",
    "No audio is needed; final voiceover and background music are added separately.",
  ].join(" ");
}

export async function generateAndPersistSceneVideo(params: {
  minimumDurationSeconds?: number;
  lastFrameImageUrl?: string | null;
  userId: string;
  generationId: string;
  sceneIndex: number;
  imageUrl: string;
  prompt: string;
  videoPrompt?: string;
  videoStyle: string | null;
  durationSeconds: number;
  resolution: PVideoResolution;
}): Promise<SceneVideoResult> {
  if (params.minimumDurationSeconds !== undefined && (!Number.isFinite(params.minimumDurationSeconds) || params.minimumDurationSeconds <= 0)) {
    throw new Error("Invalid minimum clip duration.");
  }
  const useV2 = process.env.VIDEO_PVIDEO2_ENABLED === "true";
  if (useV2 && process.env.VIDEO_PVIDEO2_PROFILE
    && !["preview", "final"].includes(process.env.VIDEO_PVIDEO2_PROFILE)) {
    throw new Error("VIDEO_PVIDEO2_PROFILE must be final or preview.");
  }
  const preview = useV2 && process.env.VIDEO_PVIDEO2_PROFILE === "preview";
  const resolution = useV2 ? (preview ? "720p" : "1080p") : params.resolution;
  let lastFrameImageUrl = params.lastFrameImageUrl;
  if (useV2 && !lastFrameImageUrl && process.env.VIDEO_PVIDEO2_END_FRAME_ENABLED === "true") {
    const { data, error } = await createAdminClient().from("video_generations").select("scenes, production_plan, edit_decision_list")
      .eq("id", params.generationId).eq("user_id", params.userId).single();
    if (error || !data) throw new Error("Could not read the next scene's ending-frame reference.");
    if (data.edit_decision_list && continuesPlannedVisual(data.production_plan?.shots, params.sceneIndex + 1)) {
      lastFrameImageUrl = data.scenes?.find((scene) => scene.index === params.sceneIndex + 1)?.image?.url;
    }
  }
  async function candidate(durationSeconds: number) {
    const result = await generatePVideoUrl({
      job: {
        generationId: params.generationId,
        jobKey: `video:scene-${String(params.sceneIndex).padStart(2, "0")}:d${durationSeconds}`,
      },
      resumeReserveMs: 120_000,
      modelId: useV2 ? P_VIDEO_2_MODEL_ID : P_VIDEO_MODEL_ID,
      lastFrameImageUrl: useV2 ? lastFrameImageUrl : undefined,
      saveAudio: false,
      prompt: composeImageToVideoPrompt({
        imagePrompt: params.prompt,
        videoPrompt: params.videoPrompt,
        videoStyle: params.videoStyle,
        clipDurationSeconds: durationSeconds,
      }),
      imageUrl: params.imageUrl,
      durationSeconds,
      resolution,
      fps: 24,
      draft: preview,
      promptUpsampling: true,
    });

    const downloadRes = await fetch(result.videoUrl, { signal: AbortSignal.timeout(60_000) });
    if (!downloadRes.ok) {
      throw new Error(
        `Failed to download P-Video clip (${downloadRes.status} ${downloadRes.statusText}).`,
      );
    }
    const arrayBuffer = await downloadRes.arrayBuffer();
    if (arrayBuffer.byteLength === 0) {
      throw new Error("P-Video returned an empty video body.");
    }
    const sourceDurationSeconds = params.minimumDurationSeconds !== undefined
      ? mp4VideoDuration(new Uint8Array(arrayBuffer)) : undefined;
    return { result, arrayBuffer, sourceDurationSeconds };
  }

  let requestedDuration = Math.round(params.durationSeconds);
  let selected = await candidate(requestedDuration);
  if (params.minimumDurationSeconds !== undefined) {
    const frames = Math.ceil(params.minimumDurationSeconds * 30);
    try { fitEditedClip(selected.sourceDurationSeconds!, frames); }
    catch (error) {
      // One bounded replacement for a successfully generated but undersized clip.
      // Provider/safety failures above are never bypassed by a second model call.
      const maxDuration = useV2 ? 20 : 10;
      // Asking for the same capped length again would pay for an identical clip.
      if (requestedDuration >= maxDuration) throw error;
      requestedDuration = Math.min(maxDuration, requestedDuration + 1);
      selected = await candidate(requestedDuration);
      fitEditedClip(selected.sourceDurationSeconds!, frames);
    }
  }
  const { result: pVideoResult, arrayBuffer, sourceDurationSeconds } = selected;

  const sceneIdPadded = String(params.sceneIndex).padStart(2, "0");
  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: versionedFilename(`scene-${sceneIdPadded}-video.mp4`, pVideoResult.predictionId),
  });
  const videoUrl = await uploadPublicVideo({
    objectKey,
    body: Buffer.from(arrayBuffer),
    contentType: "video/mp4",
  });

  return {
    sceneIndex: params.sceneIndex,
    videoUrl,
    objectKey,
    predictionId: pVideoResult.predictionId,
    modelId: pVideoResult.modelId,
    contentType: "video/mp4",
    durationSeconds: requestedDuration,
    ...(sourceDurationSeconds ? { sourceDurationSeconds } : {}),
    resolution,
    fps: 24,
    muted: true,
  };
}
