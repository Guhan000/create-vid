import { recordGenerationProviderCost } from "@/lib/video-generations/provider-cost";
import { narratedDuration } from "@/lib/video-generations/duration";
import type { TranscriptionStepResult } from "@/lib/captions/types";
import type { VoiceoverStepResult } from "@/lib/elevenlabs/voice-step-result";
import type {
  LambdaRenderHandle,
  LambdaRenderResult,
} from "@/lib/remotion/render-lambda";
import type { BackgroundMusicStepResult } from "@/lib/music/persist-background-music";
import type { SceneImageResult } from "@/lib/scene-images/persist-scene-image";
import type { SceneVideoResult } from "@/lib/scene-videos/persist-scene-video";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  VideoGenerationQueueState,
  VideoGenerationScene,
  VideoGenerationTranscript,
} from "@/lib/types/database";
import type { VideoScriptPack } from "@/lib/video-script/types";
import { buildAudioTimeline } from "@/lib/remotion/audio-timeline";
import { prepareVisualAnchor } from "@/lib/scene-images/visual-anchor";
import { reviewScriptBeforeSynthesis, reviewBeforeComplete } from "@/lib/video-quality/gates";
import { qaPolicy } from "@/lib/video-quality/gate-contract";
import { userFacingFailureMessage } from "@/lib/video-workflow/user-facing-error";
import { permanentStepError } from "@/lib/video-workflow/errors";
import { mergeGenerationProduct, type GenerationProductPatch } from "@/lib/ugc-product/generation";
import type { GenerationProductReference } from "@/lib/ugc-product/types";

/** Convert the OpenAI script pack into the JSONB scene array we store. */
function scenesFromScript(script: VideoScriptPack): VideoGenerationScene[] {
  return script.scenes.map((scene) => ({
    index: scene.index,
    voiceover: scene.voiceover,
    imagePrompt: scene.imagePrompt,
    ...(scene.videoPrompt ? { videoPrompt: scene.videoPrompt } : {}),
    stockSearchQuery: scene.stockSearchQuery ?? null,
    localizedStockSearchQuery: scene.localizedStockSearchQuery ?? null,
    image: null,
    video: null,
  }));
}

/** Convert the STT step result into our typed transcript JSONB shape. */
function transcriptFromStepResult(
  result: TranscriptionStepResult,
): VideoGenerationTranscript {
  return {
    text: result.text,
    languageCode: result.languageCode,
    modelId: result.modelId,
    audioDurationSecs: result.audioDurationSecs,
    words: result.words.map((w) => ({
      text: w.text,
      start: w.start,
      end: w.end,
      type: w.type,
    })),
  };
}

export async function persistScriptResult(
  generationId: string,
  script: VideoScriptPack,
  nextStep: "voicing" | "transcribing" = "voicing",
): Promise<void> {
  await reviewScriptBeforeSynthesis(generationId, script);
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("video_generations")
    .update({
      title: script.title,
      ...(qaPolicy("script").mode === "off" ? { script_quality_report: null } : {}),
      full_voiceover_script: script.fullVoiceoverScript,
      script_model: script.scriptModel ?? null,
      production_plan: script.productionPlan ?? null,
      planning_status: script.planningStatus ?? null,
      audio_timeline: null,
      edit_decision_list: null,
      visual_anchor: null,
      voice_direction: null,
      voice_mastering: null,
      audio_mastering: null,
      pre_render_quality_report: null,
      final_quality_report: null,
      music_generation: null,
      scenes: scenesFromScript(script),
      // Pipeline v2 only (v1 packs never carry these keys).
      ...(script.genre !== undefined ? { resolved_genre: script.genre } : {}),
      ...(script.recurringSubject !== undefined ? { recurring_subject: script.recurringSubject } : {}),
      current_step: nextStep,
    })
    .eq("id", generationId);
  if (error) {
    throw new Error(`Failed to persist script for ${generationId}: ${error.message}`);
  }
}

export async function persistVoiceResult(
  generationId: string,
  voice: VoiceoverStepResult,
): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("video_generations")
    .update({
      voice_id: voice.elevenLabsVoiceId,
      pre_render_quality_report: null,
      final_quality_report: null,
      voice_tts_model: voice.modelId,
      voice_direction: voice.direction ?? null,
      voice_mastering: voice.mastering ?? null,
      voice_audio_url: voice.audioUrl,
      voice_audio_object_key: voice.audioObjectKey,
      voice_character_count: voice.characterCount,
      current_step: "transcribing",
    })
    .eq("id", generationId);
  if (error) {
    throw new Error(`Failed to persist voice for ${generationId}: ${error.message}`);
  }
}

export async function persistTranscriptResult(
  generationId: string,
  transcript: TranscriptionStepResult,
  nextStep: "music" | "imaging" = "imaging",
): Promise<void> {
  const supabase = createAdminClient();
  const { data: generation, error: readError } = await supabase.from("video_generations")
    .select("scenes, production_plan, duration_seconds, narration_locale, generator_family")
    .eq("id", generationId).single();
  if (readError || !generation) throw new Error(`Failed to load timing inputs for ${generationId}.`);
  const persistedTranscript = transcriptFromStepResult(transcript);
  const timeline = generation.generator_family === "faceless" ? buildAudioTimeline({
    scenes: generation.scenes ?? [], transcript: persistedTranscript,
    plan: generation.production_plan, durationSeconds: narratedDuration(generation.duration_seconds), locale: generation.narration_locale,
  }) : null;
  const { error } = await supabase
    .from("video_generations")
    .update({
      transcript: persistedTranscript,
      audio_timeline: timeline,
      current_step: nextStep,
    })
    .eq("id", generationId);
  if (error) {
    throw new Error(
      `Failed to persist transcript for ${generationId}: ${error.message}`,
    );
  }
}

/** Final-clip captions arrive during rendering; do not reset the job's lifecycle step. */
export async function persistFinalCaptionTranscript(
  generationId: string,
  transcript: TranscriptionStepResult,
): Promise<void> {
  const { error } = await createAdminClient()
    .from("video_generations")
    .update({ transcript: transcriptFromStepResult(transcript) })
    .eq("id", generationId);
  if (error) throw new Error(`Failed to persist final caption transcript for ${generationId}: ${error.message}`);
}

export async function persistMusicResult(
  generationId: string,
  music: BackgroundMusicStepResult | null,
): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("video_generations")
    .update({
      music_track_id: music?.trackId ?? null,
      music_audio_url: music?.audioUrl ?? null,
      music_audio_object_key: music?.audioObjectKey ?? null,
      music_audio_content_type: music?.contentType ?? null,
      music_duration_secs: music?.durationSeconds ?? null,
      music_generation: music?.generation ?? null,
      current_step: "imaging",
    })
    .eq("id", generationId);
  if (error) {
    throw new Error(`Failed to persist music for ${generationId}: ${error.message}`);
  }
  // Both orchestration engines await this step before their parallel image jobs.
  await prepareVisualAnchor(generationId);
}

/**
 * Merge per-scene image data into the `scenes` jsonb and transition the row
 * into the rendering step. Rebuilds the scene array from script + image
 * results so the write is one UPDATE with no read-modify-write race.
 */
/**
 * AI Film: most shots a film may show as stills (blocked clips) and still be
 * delivered; more fails it as a content-filter failure (refunded).
 */
export function maxAiFilmStills(sceneCount: number): number {
  return Math.max(1, Math.floor(sceneCount / 3));
}

function scenesFromVisualResults(
  script: VideoScriptPack,
  images: SceneImageResult[],
  videos: SceneVideoResult[] = [],
): VideoGenerationScene[] {
  const imageBySceneIndex = new Map(images.map((img) => [img.sceneIndex, img]));
  // AI Film stills carry no clip: the scene keeps its keyframe and its planned seconds.
  const stills = new Map(videos.filter((video) => video.still).map((video) => [video.sceneIndex, video.durationSeconds]));
  const videosBySceneIndex = groupSceneVideos(videos);
  if (stills.size) {
    const allowed = maxAiFilmStills(script.scenes.length);
    const unusable = [...stills.keys()].filter((index) => !imageBySceneIndex.get(index)?.imageUrl);
    if (stills.size > allowed || unusable.length) {
      throw permanentStepError(
        `The provider's content filter blocked ${stills.size} of ${script.scenes.length} shots`
          + `${unusable.length ? ` (${unusable.length} without a keyframe)` : ""}, more than the film can show as stills.`,
        { provider: "replicate" },
      );
    }
  }

  return script.scenes.map((scene) => {
    const image = imageBySceneIndex.get(scene.index);
    const [video, ...parts] = videosBySceneIndex.get(scene.index) ?? [];
    const stillSeconds = stills.get(scene.index);
    return {
      index: scene.index,
      voiceover: scene.voiceover,
      imagePrompt: scene.imagePrompt,
      ...(scene.videoPrompt ? { videoPrompt: scene.videoPrompt } : {}),
      stockSearchQuery: scene.stockSearchQuery ?? null,
      localizedStockSearchQuery: scene.localizedStockSearchQuery ?? null,
      image: image
        ? {
            url: image.imageUrl,
            objectKey: image.objectKey,
            predictionId: image.predictionId,
            modelId: image.modelId,
            contentType: image.contentType,
            qualityReview: image.qualityReview,
          }
        : null,
      video: video ? toSceneVideo(video) : null,
      ...(parts.length ? { videoParts: parts.map(toSceneVideo) } : {}),
      ...(stillSeconds !== undefined && !video ? { stillSeconds } : {}),
    };
  });
}

/** Persisted shape of one clip result (shared by every mode). */
function toSceneVideo(video: SceneVideoResult): NonNullable<VideoGenerationScene["video"]> {
  return {
    url: video.videoUrl,
    objectKey: video.objectKey,
    predictionId: video.predictionId,
    modelId: video.modelId,
    contentType: video.contentType,
    durationSeconds: video.durationSeconds,
    resolution: video.resolution,
    provider: video.provider,
    sourceId: video.sourceId,
    sourceUrl: video.sourceUrl,
    thumbnailUrl: video.thumbnailUrl,
    sourceDurationSeconds: video.sourceDurationSeconds,
    width: video.width,
    height: video.height,
    fps: video.fps,
    muted: video.muted,
    authorName: video.authorName,
    authorUrl: video.authorUrl,
    searchQuery: video.searchQuery,
    ...(video.ambientAudio ? { ambientAudio: true } : {}),
    ...(video.upscaled ? { upscaled: true } : {}),
    ...(video.providerMode ? { providerMode: video.providerMode } : {}),
    ...(video.windowSeconds ? { windowSeconds: video.windowSeconds } : {}),
    ...(video.referenceImages ? { referenceImages: video.referenceImages } : {}),
    ...(video.playWindow ? { playWindow: video.playWindow } : {}),
  };
}

/** Group clip results by scene: part 0 is the scene's video, the rest play after it. */
function groupSceneVideos(videos: SceneVideoResult[]): Map<number, SceneVideoResult[]> {
  const groups = new Map<number, SceneVideoResult[]>();
  for (const video of videos) {
    // AI Film stills carry no clip (see scenesFromVisualResults).
    if (video.still) continue;
    const list = groups.get(video.sceneIndex) ?? [];
    list.push(video);
    groups.set(video.sceneIndex, list);
  }
  for (const list of groups.values()) list.sort((a, b) => (a.partIndex ?? 0) - (b.partIndex ?? 0));
  return groups;
}

export async function persistImagesAndStartVideoing(
  generationId: string,
  script: VideoScriptPack,
  images: SceneImageResult[],
): Promise<VideoGenerationScene[]> {
  const scenes = scenesFromVisualResults(script, images);

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("video_generations")
    .update({
      scenes,
      current_step: "videoing",
    })
    .eq("id", generationId);
  if (error) {
    throw new Error(
      `Failed to persist images for ${generationId}: ${error.message}`,
    );
  }
  return scenes;
}

export async function persistImagesAndStartRendering(
  generationId: string,
  script: VideoScriptPack,
  images: SceneImageResult[],
  videos: SceneVideoResult[] = [],
): Promise<VideoGenerationScene[]> {
  const scenes = scenesFromVisualResults(script, images, videos);

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("video_generations")
    .update({
      scenes,
      full_voiceover_script: script.fullVoiceoverScript,
      current_step: "rendering",
    })
    .eq("id", generationId);
  if (error) {
    throw new Error(
      `Failed to persist scenes for ${generationId}: ${error.message}`,
    );
  }
  return scenes;
}

export async function persistAvatarVideoAndStartRendering(
  generationId: string,
  script: VideoScriptPack,
  video: SceneVideoResult,
): Promise<VideoGenerationScene[]> {
  const scenes: VideoGenerationScene[] = [
    {
      index: 1,
      voiceover: script.fullVoiceoverScript,
      imagePrompt:
        script.scenes[0]?.imagePrompt ??
        "A UGC avatar presenter speaking directly to camera.",
      stockSearchQuery: null,
      image: null,
      video: toSceneVideo(video),
    },
  ];

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("video_generations")
    .update({
      scenes,
      full_voiceover_script: script.fullVoiceoverScript,
      current_step: "rendering",
    })
    .eq("id", generationId);
  if (error) {
    throw new Error(
      `Failed to persist avatar scene for ${generationId}: ${error.message}`,
    );
  }
  return scenes;
}

export async function persistGameplayVideoAndStartRendering(
  generationId: string,
  script: VideoScriptPack,
  video: SceneVideoResult,
  /** Pipeline v2: further clips of the same game chained after `video`. */
  parts: SceneVideoResult[] = [],
): Promise<VideoGenerationScene[]> {
  const scenes: VideoGenerationScene[] = [
    {
      index: 1,
      voiceover: script.fullVoiceoverScript,
      imagePrompt:
        script.scenes[0]?.imagePrompt ??
        "Portrait gameplay footage under narration.",
      stockSearchQuery: null,
      image: null,
      video: toSceneVideo(video),
      ...(parts.length ? { videoParts: parts.map(toSceneVideo) } : {}),
    },
  ];

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("video_generations")
    .update({
      scenes,
      current_step: "rendering",
    })
    .eq("id", generationId);
  if (error) {
    throw new Error(
      `Failed to persist gameplay scene for ${generationId}: ${error.message}`,
    );
  }
  return scenes;
}

export async function persistRenderHandle(
  generationId: string,
  handle: LambdaRenderHandle,
): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("video_generations")
    .update({
      lambda_render_id: handle.renderId,
      lambda_bucket_name: handle.bucketName,
      lambda_function_name: handle.functionName,
      lambda_region: handle.region,
    })
    .eq("id", generationId);
  if (error) {
    throw new Error(
      `Failed to persist Lambda render handle for ${generationId}: ${error.message}`,
    );
  }
}

export async function persistVideoAndComplete(
  generationId: string,
  result: LambdaRenderResult,
  videoDurationSecs: number,
): Promise<void> {
  await reviewBeforeComplete(generationId, result);
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("video_generations")
    .update({
      video_url: result.outputUrl,
      ...(qaPolicy("final").mode === "off" ? { final_quality_report: null } : {}),
      audio_mastering: result.mastering ?? null,
      video_object_key: result.outKey,
      video_size_bytes: result.outputSizeInBytes,
      video_duration_secs: Number.isFinite(videoDurationSecs)
        ? videoDurationSecs
        : null,
      status: "completed",
      current_step: null,
      completed_at: new Date().toISOString(),
    })
    .eq("id", generationId);
  if (error) {
    throw new Error(
      `Failed to persist final video for ${generationId}: ${error.message}`,
    );
  }
  // Best-effort: never throws, so a telemetry problem can't fail the video.
  await recordGenerationProviderCost(generationId);
}

export async function markGenerationFailed(
  generationId: string,
  errorMessage: string,
): Promise<void> {
  // Creators see a plain-language reason; the raw provider text stays in logs.
  console.error("Video generation failed", { generationId, error: errorMessage.slice(0, 4000) });
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("video_generations")
    .update({
      status: "failed",
      current_step: null,
      error_message: userFacingFailureMessage(errorMessage).slice(0, 2000),
    })
    .eq("id", generationId);
  if (error) {
    throw new Error(
      `Failed to mark generation ${generationId} as failed: ${error.message}`,
    );
  }
  // Failed jobs still cost money: record what the persisted assets cost so
  // margins include failures (a lower bound; never throws).
  await recordGenerationProviderCost(generationId, "failed");
}

/**
 * Capacity queue: record that a running generation is waiting at a gate.
 * `queuedAt` is when this wait started (kept across position updates; the
 * 60-minute limit counts from it). Callers throttle writes to changes.
 * Only running rows are touched, so a finished generation is never revived.
 */
export async function persistQueueState(
  generationId: string,
  state: VideoGenerationQueueState,
  queuedAt: string,
): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("video_generations")
    .update({ queue_state: state, queued_at: queuedAt })
    .eq("id", generationId)
    .eq("status", "running");
  if (error) {
    throw new Error(`Failed to persist queue state for ${generationId}: ${error.message}`);
  }
}

/** Capacity queue: the generation got its slot (or left the queue); clear the wait. */
export async function clearQueueState(generationId: string): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("video_generations")
    .update({ queue_state: null, queued_at: null })
    .eq("id", generationId)
    .not("queued_at", "is", null);
  if (error) {
    throw new Error(`Failed to clear queue state for ${generationId}: ${error.message}`);
  }
}

/**
 * UGC product reference: merge one step's result into
 * video_generations.product_reference (throws when the video has no product). Read-merge-write is safe here: product steps of one video run in
 * a single workflow and each patch only adds its own fields.
 */
export async function saveGenerationProduct(
  generationId: string,
  patch: GenerationProductPatch,
): Promise<GenerationProductReference> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("video_generations")
    .select("product_reference")
    .eq("id", generationId)
    .single();
  if (error || !data) throw new Error(`Failed to read product state for ${generationId}: ${error?.message ?? "no row"}`);
  if (!data.product_reference) throw new Error(`Generation ${generationId} has no product reference.`);
  const next = mergeGenerationProduct(data.product_reference, patch);
  const { error: updateError } = await supabase
    .from("video_generations")
    .update({ product_reference: next })
    .eq("id", generationId);
  if (updateError) throw new Error(`Failed to save product state for ${generationId}: ${updateError.message}`);
  return next;
}
