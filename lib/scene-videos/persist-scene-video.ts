import { generatePVideoUrl, P_VIDEO_MODEL_ID, P_VIDEO_2_MODEL_ID, type PVideoResolution } from "@/lib/replicate/p-video";
import { buildGenerationAssetKey, versionedFilename } from "@/lib/r2/object-keys";
import { uploadPublicVideoStream } from "@/lib/r2/upload-public-video";
import { buildImageStylePrompt } from "@/lib/video-styles/catalog";
import { promptQualityEnabled, QUALITY_VIDEO_ENVIRONMENT, QUALITY_VIDEO_MOTION } from "@/lib/video-script/prompt-quality";
import { createAdminClient } from "@/lib/supabase/admin";
import { StreamingMp4Duration } from "@/lib/video-quality/mp4-duration";
import { fitEditedClip } from "@/lib/remotion/edit-decisions";
import { continuesPlannedVisual } from "@/lib/scene-images/continuity";
import { runReplicateVideoModel } from "@/lib/replicate/run-video-model";
import { PRUNA_PRO_FALLBACK_RULES } from "@/lib/replicate/validation-fallback";
import { withTransferWatchdog } from "@/lib/video-workflow/transfer-watchdog";
import {
  buildPVideo2ProInput,
  buildPVideo2ProReferenceInput,
  buildPVideoUpscaleInput,
  P_VIDEO_2_PRO_MODEL_ID,
  P_VIDEO_2_PRO_REFERENCE_MODEL_ID,
  referenceImageCount,
  P_VIDEO_UPSCALE_MODEL_ID,
  PRO_MAX_CLIP_SECONDS,
  PRO_MIN_CLIP_SECONDS,
  stableSeed,
} from "@/lib/replicate/pruna-v2";
import type { VideoGenerationAspectId } from "@/lib/types/database";

/** Covers the streamed download + R2 upload; also reserved before the step deadline. */
/** Executor time kept for a clip transfer after its prediction finishes. */
const SCENE_VIDEO_TRANSFER_MS = 180_000;
/** Hard cap for one clip transfer; it fails earlier only if it stalls. */
const SCENE_VIDEO_TRANSFER_MAX_MS = 420_000;

export type SceneVideoResult = {
  sceneIndex: number;
  /** Pipeline v2: 0-based clip within the scene when one window needs several clips. */
  partIndex?: number;
  videoUrl: string;
  objectKey: string;
  predictionId: string;
  modelId: string;
  contentType: "video/mp4";
  durationSeconds: number;
  /** "768p" for Pruna v2 Pro outputs that are not upscaled. */
  resolution: PVideoResolution | "768p";
  /** Pipeline v2: the clip carries generated ambient sound (not speech). */
  ambientAudio?: boolean;
  /** Pipeline v2: the clip was upscaled after generation. */
  upscaled?: boolean;
  /** Set when Pro ran in "speed" (schema fallback or AI Film v3 High) or "quality" (AI Film v3 Ultra); priced accordingly. */
  providerMode?: "speed" | "quality";
  /** 3D Story speaking clip: seconds it covers on the timeline. */
  windowSeconds?: number;
  /** Pipeline v2 continuity: billed reference images (first/last frames included). */
  referenceImages?: number;
  /** AI Film quality v2: the part of the clip that plays (dialogue shots; lead-in trimmed). */
  playWindow?: import("@/lib/ai-film/natural-timing").AiFilmPlayWindow;
  /**
   * AI Film: no clip could be made (the provider's content filter blocked every
   * try), so the shot shows its keyframe for `durationSeconds`. The URL fields
   * are empty; persistence stores the scene with no video and `stillSeconds`.
   */
  still?: true;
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
  /** Pipeline v2: 0-based clip within a long scene, and how many clips it has. */
  partIndex?: number;
  partCount?: number;
  /** Pipeline v2 (Pro): the clip's own ambient sound is mixed under the voice. */
  ambientSound?: boolean;
}): string {
  const stylePrompt = buildImageStylePrompt(params.videoStyle);
  // Quality wording (on unless VIDEO_PROMPT_QUALITY_ENABLED=false); clip length and every other line stay the same.
  const quality = promptQualityEnabled();
  const continuation = params.partIndex && params.partCount && params.partCount > 1
    ? `This is shot ${params.partIndex + 1} of ${params.partCount} for the same moment: show it from a clearly different camera angle or framing (closer detail or wider reveal) while the same action continues, so it cuts naturally after the previous shot.`
    : null;
  return [
    "Animate the provided image into a polished short-form video clip.",
    `Clip length: ${params.clipDurationSeconds} seconds.`,
    continuation,
    `Source frame and stable visual facts: ${params.imagePrompt.trim()}`,
    params.videoPrompt?.trim() ? `Motion direction: ${params.videoPrompt.trim()}` : "Motion direction: animate the scene's single main action naturally.",
    stylePrompt
      ? `${stylePrompt} Preserve this style exactly; do not change the character design, wardrobe, environment, palette, or lighting from the source image.`
      : "Preserve the source image's visual style, palette, lighting, environment, and subject identity.",
    "Subject/action/setting: follow the scene direction above; keep the source subject recognizable throughout.",
    quality ? QUALITY_VIDEO_MOTION : null,
    "Camera: preserve recognizable source framing. Follow only the requested shot motion; otherwise use one slow controlled move, not simultaneous pan, orbit and zoom.",
    quality
      ? QUALITY_VIDEO_ENVIRONMENT
      : "Lighting/environment: retain the source lighting and palette; only subtle physically plausible environmental motion.",
    "Start pose: match the supplied first frame. End pose: settle naturally after one described action, preserving all identity, wardrobe, props and spatial relationships. No new subject or scene cut.",
    "Identity constraints: preserve face, anatomy, clothing, product geometry and distinguishing details. Avoid extra limbs, warped hands, morphing faces and flicker.",
    "No captions, no subtitles, no UI, no logos, no watermarks, no generated text overlays.",
    params.ambientSound
      ? "Sound: only natural ambient sound effects that match the scene (environment, movement, objects). No speech, no voices, no singing, no music."
      : "No audio is needed; final voiceover and background music are added separately.",
  ].filter(Boolean).join(" ");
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
  /** Pipeline v2: clip position/count when one scene window needs several clips. */
  partIndex?: number;
  partCount?: number;
  /** 2 = quality pipeline: p-video-2-pro 768p (cost mode), Ultra upscaled to 1080p. */
  pipelineVersion?: 1 | 2;
  aspect?: VideoGenerationAspectId;
}): Promise<SceneVideoResult> {
  if (params.pipelineVersion === 2) return generateAndPersistProSceneVideo(params);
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
  const sceneIdPadded = String(params.sceneIndex).padStart(2, "0");
  const partIndex = params.partIndex ?? 0;
  // Part 0 keeps the legacy job key so in-flight v1 jobs resume unchanged.
  const partKey = partIndex ? `:p${partIndex}` : "";
  const minimumFrames = params.minimumDurationSeconds !== undefined
    ? Math.ceil(params.minimumDurationSeconds * 30) : null;

  async function candidate(durationSeconds: number) {
    const result = await generatePVideoUrl({
      job: {
        generationId: params.generationId,
        jobKey: `video:scene-${sceneIdPadded}${partKey}:d${durationSeconds}`,
      },
      resumeReserveMs: SCENE_VIDEO_TRANSFER_MS,
      modelId: useV2 ? P_VIDEO_2_MODEL_ID : P_VIDEO_MODEL_ID,
      lastFrameImageUrl: useV2 ? lastFrameImageUrl : undefined,
      saveAudio: false,
      prompt: composeImageToVideoPrompt({
        imagePrompt: params.prompt,
        videoPrompt: params.videoPrompt,
        videoStyle: params.videoStyle,
        clipDurationSeconds: durationSeconds,
        partIndex,
        partCount: params.partCount,
      }),
      imageUrl: params.imageUrl,
      durationSeconds,
      resolution,
      fps: 24,
      draft: preview,
      promptUpsampling: true,
    });

    // Stream into R2 instead of buffering: whole 1080p clips, two at a time,
    // pushed the shared executor isolate past 128 MB (Cloudflare 1102).
    return withTransferWatchdog({ label: "P-Video clip transfer", maxMs: SCENE_VIDEO_TRANSFER_MAX_MS }, async ({ signal, touch }) => {
      const downloadRes = await fetch(result.videoUrl, { signal });
      touch();
      if (!downloadRes.ok) {
        throw new Error(
          `Failed to download P-Video clip (${downloadRes.status} ${downloadRes.statusText}).`,
        );
      }
      if (!downloadRes.body) throw new Error("P-Video returned an empty video body.");

      const objectKey = buildGenerationAssetKey({
        userId: params.userId,
        generationId: params.generationId,
        filename: versionedFilename(`scene-${sceneIdPadded}${partIndex ? `-part-${partIndex + 1}` : ""}-video.mp4`, result.predictionId),
    });
    const durationProbe = minimumFrames !== null ? new StreamingMp4Duration() : null;
    let sourceDurationSeconds: number | undefined;
    let tooShort: unknown = null;
    try {
      const videoUrl = await uploadPublicVideoStream({
        objectKey,
        body: downloadRes.body,
        onChunk: (chunk) => {
          touch();
          durationProbe?.push(chunk);
        },
        beforeComplete: () => {
          if (!durationProbe || minimumFrames === null) return;
          sourceDurationSeconds = durationProbe.finish();
          // Reject an undersized clip before its upload completes.
          try { fitEditedClip(sourceDurationSeconds, minimumFrames); }
          catch (error) { tooShort = error; throw error; }
        },
      });
      return { result, objectKey, videoUrl, sourceDurationSeconds, tooShort: null };
    } catch (error) {
      if (error === tooShort) return { result, objectKey, videoUrl: null, sourceDurationSeconds, tooShort };
      throw error;
    }
    });
  }

  let requestedDuration = Math.round(params.durationSeconds);
  let selected = await candidate(requestedDuration);
  if (selected.tooShort) {
    // One bounded replacement for a successfully generated but undersized clip.
    // Provider/safety failures above are never bypassed by a second model call.
    const maxDuration = useV2 ? 20 : 10;
    // Asking for the same capped length again would pay for an identical clip.
    if (requestedDuration >= maxDuration) throw selected.tooShort;
    requestedDuration = Math.min(maxDuration, requestedDuration + 1);
    selected = await candidate(requestedDuration);
    if (selected.tooShort) throw selected.tooShort;
  }
  const { result: pVideoResult, objectKey, videoUrl, sourceDurationSeconds } = selected;
  if (!videoUrl) throw new Error("P-Video clip upload did not complete.");

  return {
    sceneIndex: params.sceneIndex,
    ...(partIndex ? { partIndex } : {}),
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

/** Stream a provider MP4 into R2, measuring its real duration on the way. */
async function streamClipToR2(sourceUrl: string, objectKey: string, label: string): Promise<{ videoUrl: string; seconds: number | undefined }> {
  return withTransferWatchdog({ label: `${label} clip transfer`, maxMs: SCENE_VIDEO_TRANSFER_MAX_MS }, async ({ signal, touch }) => {
    const response = await fetch(sourceUrl, { signal });
    touch();
    if (!response.ok) throw new Error(`Failed to download ${label} clip (${response.status} ${response.statusText}).`);
    if (!response.body) throw new Error(`${label} returned an empty video body.`);
    const probe = new StreamingMp4Duration();
    let probeFailed = false;
    const videoUrl = await uploadPublicVideoStream({
      objectKey,
      body: response.body,
      onChunk: (chunk) => {
        touch();
        if (probeFailed) return;
        try { probe.push(chunk); } catch { probeFailed = true; }
      },
    });
    let seconds: number | undefined;
    if (!probeFailed) {
      try { seconds = probe.finish(); } catch { seconds = undefined; }
    }
    return { videoUrl, seconds };
  });
}

/**
 * Store a finished Pro clip in R2; Ultra (1080p) then upscales it per clip and
 * stores that too. Shared by Full AI and 3D Story shots.
 */
export async function storeProClip(params: {
  userId: string;
  generationId: string;
  /** e.g. "scene-03-part-2" (file names) */
  fileStem: string;
  /** e.g. "scene-03:p1" (upscale job key) */
  jobStem: string;
  generated: { videoUrl: string; predictionId: string };
  resolution: "720p" | "768p" | "1080p";
}): Promise<{ videoUrl: string; objectKey: string; seconds: number | undefined; upscaled: boolean }> {
  const baseKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: versionedFilename(`${params.fileStem}-video.mp4`, params.generated.predictionId),
  });
  const base = await streamClipToR2(params.generated.videoUrl, baseKey, "P-Video 2 Pro");
  if (params.resolution !== "1080p") return { videoUrl: base.videoUrl, objectKey: baseKey, seconds: base.seconds, upscaled: false };
  const upscaled = await runReplicateVideoModel({
    modelId: P_VIDEO_UPSCALE_MODEL_ID,
    label: "Pruna P-Video Upscale",
    input: buildPVideoUpscaleInput({ videoUrl: base.videoUrl, target: "1080p" }),
    maxWaitMs: 300_000,
    job: { generationId: params.generationId, jobKey: `upscale:${params.jobStem}` },
    resumeReserveMs: SCENE_VIDEO_TRANSFER_MS,
  });
  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: versionedFilename(`${params.fileStem}-video-1080p.mp4`, upscaled.predictionId),
  });
  const videoUrl = (await streamClipToR2(upscaled.videoUrl, objectKey, "P-Video Upscale")).videoUrl;
  return { videoUrl, objectKey, seconds: base.seconds, upscaled: true };
}

/**
 * Pipeline v2 Full AI clip: p-video-2-pro 768p in cost mode (5–15s), with
 * prompt upsampling and its own ambient sound. Ultra quality upscales each
 * clip to 1080p (per clip: the upscaler caps at 1,200 processed frames).
 */
async function generateAndPersistProSceneVideo(params: Parameters<typeof generateAndPersistSceneVideo>[0]): Promise<SceneVideoResult> {
  const sceneIdPadded = String(params.sceneIndex).padStart(2, "0");
  const partIndex = params.partIndex ?? 0;
  const partKey = partIndex ? `:p${partIndex}` : "";
  const partName = partIndex ? `-part-${partIndex + 1}` : "";
  const duration = Math.min(PRO_MAX_CLIP_SECONDS, Math.max(PRO_MIN_CLIP_SECONDS, Math.round(params.durationSeconds)));
  const lastPart = partIndex === Math.max(1, params.partCount ?? 1) - 1;
  const continuity = await loadClipContinuity({ ...params, lastPart });
  const basePrompt = composeImageToVideoPrompt({
    imagePrompt: params.prompt,
    videoPrompt: params.videoPrompt,
    videoStyle: params.videoStyle,
    clipDurationSeconds: duration,
    partIndex,
    partCount: params.partCount,
    ambientSound: true,
  });
  const seed = stableSeed(`${params.generationId}:${params.sceneIndex}:${partIndex}`);
  const aspect = params.aspect ?? "9:16";
  // Continuity: the character sheet carries identity for shots of the subject.
  const input = continuity.anchorUrl
    ? buildPVideo2ProReferenceInput({
        prompt: `${basePrompt} Keep the recurring subject identical to the reference image: same face, hair, body, clothing, colors and materials.`,
        firstFrameUrl: params.imageUrl,
        lastFrameUrl: continuity.lastFrameUrl,
        referenceImageUrls: [continuity.anchorUrl],
        durationSeconds: duration,
        aspect,
        seed,
      })
    : buildPVideo2ProInput({
        prompt: basePrompt,
        imageUrl: params.imageUrl,
        lastFrameImageUrl: continuity.lastFrameUrl,
        durationSeconds: duration,
        aspect,
        seed,
      });
  const modelId = continuity.anchorUrl ? P_VIDEO_2_PRO_REFERENCE_MODEL_ID : P_VIDEO_2_PRO_MODEL_ID;
  const generated = await runReplicateVideoModel({
    modelId,
    label: continuity.anchorUrl ? "Pruna P-Video 2 Pro Reference" : "Pruna P-Video 2 Pro",
    input,
    maxWaitMs: 300_000,
    job: { generationId: params.generationId,
      jobKey: `${continuity.anchorUrl ? "video-ref" : "video-pro"}:scene-${sceneIdPadded}${partKey}:d${duration}` },
    resumeReserveMs: SCENE_VIDEO_TRANSFER_MS,
    // Pruna documents mode "cost"; if Replicate's schema rejects it, run "speed" once.
    validationFallback: PRUNA_PRO_FALLBACK_RULES,
  });
  const providerMode = generated.input.mode === "speed" || generated.input.mode === "quality" ? generated.input.mode : undefined;
  const stored = await storeProClip({
    userId: params.userId, generationId: params.generationId,
    fileStem: `scene-${sceneIdPadded}${partName}`, jobStem: `scene-${sceneIdPadded}${partKey}`,
    generated, resolution: params.resolution,
  });
  const { videoUrl, objectKey } = stored;
  const base = { seconds: stored.seconds };
  const upscale = stored.upscaled;
  return {
    sceneIndex: params.sceneIndex,
    ...(partIndex ? { partIndex } : {}),
    videoUrl,
    objectKey,
    predictionId: generated.predictionId,
    modelId,
    contentType: "video/mp4",
    durationSeconds: duration,
    ...(continuity.anchorUrl ? { referenceImages: referenceImageCount(input) } : {}),
    ...(base.seconds ? { sourceDurationSeconds: base.seconds } : {}),
    // Pro bills 768p generation (+ upscale) — the provider-cost table prices
    // "p-video-2-pro@1080p" as exactly that sum.
    resolution: upscale ? "1080p" : "768p",
    ...(upscale ? { upscaled: true } : {}),
    ...(providerMode ? { providerMode } : {}),
    fps: 24,
    // No speech in the clip: transitions may overlap it; its ambient sound is
    // mixed low under the narration by the renderer.
    muted: true,
    ambientAudio: true,
  };
}

/**
 * Pipeline v2 continuity for one Full AI clip: the character sheet (when the
 * story has one) for shots of the recurring subject, and the next scene's
 * image as the closing frame when the shot plan connects the two shots.
 */
export async function loadClipContinuity(params: {
  userId: string;
  generationId: string;
  sceneIndex: number;
  lastFrameImageUrl?: string | null;
  lastPart: boolean;
}): Promise<{ anchorUrl: string | null; lastFrameUrl: string | null }> {
  const { data, error } = await createAdminClient().from("video_generations")
    .select("visual_anchor, production_plan, edit_decision_list, scenes")
    .eq("id", params.generationId).eq("user_id", params.userId).single();
  if (error || !data) throw new Error("Could not read clip continuity.");
  const anchor = data.visual_anchor;
  const shots = data.production_plan?.shots;
  let anchorUrl: string | null = null;
  if (anchor?.image?.imageUrl) {
    // With an edit list shots are scenes, so only shots of the subject use it;
    // without one, scenes are story beats and the recurring subject runs through them.
    const subject = data.edit_decision_list
      ? shots?.find((shot) => shot.index === params.sceneIndex)?.subject.trim().toLocaleLowerCase("en")
      : null;
    const reference = anchor.referenceSubject?.trim().toLocaleLowerCase("en");
    anchorUrl = !data.edit_decision_list || !reference || subject === reference ? anchor.image.imageUrl : null;
  }
  let lastFrameUrl = params.lastFrameImageUrl ?? null;
  if (!lastFrameUrl && params.lastPart && data.edit_decision_list && continuesPlannedVisual(shots, params.sceneIndex + 1)) {
    lastFrameUrl = data.scenes?.find((scene) => scene.index === params.sceneIndex + 1)?.image?.url ?? null;
  }
  return { anchorUrl, lastFrameUrl };
}
