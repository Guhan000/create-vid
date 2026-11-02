/**
 * AI Clip generation and persistence (executor side). One resumable model
 * run (job key), streamed straight into R2 (never buffered), then either
 * completed directly or, when the pick was below the model's minimum, handed
 * to a short trim render.
 */
import { buildGenerationAssetKey, versionedFilename } from "@/lib/r2/object-keys";
import { uploadPublicVideoStream } from "@/lib/r2/upload-public-video";
import { stableSeed } from "@/lib/replicate/pruna-v2";
import { runReplicateVideoModel } from "@/lib/replicate/run-video-model";
import { createAdminClient } from "@/lib/supabase/admin";
import type { VideoGenerationScene } from "@/lib/types/database";
import { recordGenerationProviderCost } from "@/lib/video-generations/provider-cost";
import { StreamingMp4Duration } from "@/lib/video-quality/mp4-duration";
import { permanentStepError } from "@/lib/video-workflow/errors";
import { withTransferWatchdog } from "@/lib/video-workflow/transfer-watchdog";
import { getAiClipModel } from "./models";
import type { AiClipSettings } from "./settings";

/** Executor time kept for the transfer once the prediction finishes. */
const TRANSFER_RESERVE_MS = 180_000;
const TRANSFER_MAX_MS = 420_000;

export type AiClipVideoResult = {
  videoUrl: string;
  objectKey: string;
  sizeBytes: number;
  /** Measured length of the stored MP4, when the header could be read. */
  seconds: number | null;
  predictionId: string;
  modelId: string;
  resolution: AiClipSettings["resolution"];
  generatedSeconds: number;
  /** The pick was below the model's minimum: the clip is trimmed by a render. */
  needsTrim: boolean;
};

async function loadClip(generationId: string, userId?: string) {
  let query = createAdminClient().from("video_generations")
    .select("user_id, prompt, aspect, generator_family, ai_clip_settings").eq("id", generationId);
  if (userId) query = query.eq("user_id", userId);
  const { data, error } = await query.single();
  if (error || !data?.ai_clip_settings || data.generator_family !== "ai_clip") throw new Error("Could not load the AI Clip settings.");
  return { ...data, settings: data.ai_clip_settings };
}

export async function generateAndStoreAiClip(params: { userId: string; generationId: string }): Promise<AiClipVideoResult> {
  const row = await loadClip(params.generationId, params.userId);
  const { settings } = row;
  const model = getAiClipModel(settings.modelId);
  if (!model) throw permanentStepError(`Unknown AI Clip model ${settings.modelId}.`);
  const input = model.buildInput({
    prompt: row.prompt,
    seconds: settings.generatedSeconds,
    resolution: settings.resolution,
    aspect: settings.aspect,
    startUrl: settings.startFrame?.url ?? null,
    endUrl: settings.endFrame?.url ?? null,
    referenceUrls: settings.references.map((ref) => ref.url),
    seed: stableSeed(`${params.generationId}:ai-clip`),
  });
  await createAdminClient().from("video_generations").update({ current_step: "videoing" })
    .eq("id", params.generationId).eq("status", "running");

  const generated = await runReplicateVideoModel({
    modelId: model.id,
    label: model.label,
    input,
    // Premium models at 1080p/15s can take several minutes; resumable via the job key.
    maxWaitMs: 900_000,
    job: { generationId: params.generationId, jobKey: `ai-clip:${model.id}:${settings.resolution}:d${settings.generatedSeconds}` },
    resumeReserveMs: TRANSFER_RESERVE_MS,
  });

  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: versionedFilename("clip.mp4", generated.predictionId),
  });
  const stored = await withTransferWatchdog({ label: `${model.label} clip transfer`, maxMs: TRANSFER_MAX_MS }, async ({ signal, touch }) => {
    const response = await fetch(generated.videoUrl, { signal });
    touch();
    if (!response.ok) throw new Error(`Failed to download the ${model.label} clip (${response.status} ${response.statusText}).`);
    if (!response.body) throw new Error(`${model.label} returned an empty video.`);
    const probe = new StreamingMp4Duration();
    let probeFailed = false;
    let sizeBytes = 0;
    const videoUrl = await uploadPublicVideoStream({
      objectKey,
      body: response.body,
      // Untrimmed clips are the final video: Download saves the file instead of
      // opening the player (rendered videos get this from the Lambda output).
      contentDisposition: `attachment; filename="ai-clip-${params.generationId.slice(0, 8)}.mp4"`,
      onChunk: (chunk) => {
        touch();
        sizeBytes += chunk.byteLength;
        if (probeFailed) return;
        try { probe.push(chunk); } catch { probeFailed = true; }
      },
    });
    let seconds: number | null = null;
    if (!probeFailed) {
      try { seconds = probe.finish() ?? null; } catch { seconds = null; }
    }
    return { videoUrl, seconds, sizeBytes };
  });

  return {
    ...stored,
    objectKey,
    predictionId: generated.predictionId,
    modelId: model.id,
    resolution: settings.resolution,
    generatedSeconds: settings.generatedSeconds,
    needsTrim: settings.durationSeconds < settings.generatedSeconds,
  };
}

/** The clip as the row's single scene (thumbnail = the start frame, when one was given). */
export function aiClipScene(clip: AiClipVideoResult, settings: AiClipSettings, prompt: string): VideoGenerationScene {
  return {
    index: 1,
    voiceover: "",
    imagePrompt: prompt.slice(0, 500),
    image: null,
    video: {
      url: clip.videoUrl,
      objectKey: clip.objectKey,
      predictionId: clip.predictionId,
      modelId: clip.modelId,
      contentType: "video/mp4",
      // Billed (generated) seconds; the trim render cuts to the picked length.
      durationSeconds: clip.generatedSeconds,
      ...(clip.seconds ? { sourceDurationSeconds: clip.seconds } : {}),
      resolution: clip.resolution,
      muted: false,
      thumbnailUrl: settings.startFrame?.url ?? null,
    },
  };
}

/**
 * Store the clip as the row's scene. Without a trim the stored clip IS the
 * final video: the row completes here (settling the credits). With a trim,
 * the row moves to rendering and the shared render path completes it.
 */
export async function persistAiClip(params: { generationId: string; clip: AiClipVideoResult }): Promise<VideoGenerationScene[]> {
  const row = await loadClip(params.generationId);
  const scenes = [aiClipScene(params.clip, row.settings, row.prompt)];
  const db = createAdminClient();
  if (params.clip.needsTrim) {
    const { error } = await db.from("video_generations").update({ scenes, current_step: "rendering" }).eq("id", params.generationId);
    if (error) throw new Error(`Failed to save the AI Clip for ${params.generationId}: ${error.message}`);
    return scenes;
  }
  const { error } = await db.from("video_generations").update({
    scenes,
    video_url: params.clip.videoUrl,
    video_object_key: params.clip.objectKey,
    video_size_bytes: params.clip.sizeBytes,
    video_duration_secs: params.clip.seconds ?? params.clip.generatedSeconds,
    status: "completed",
    current_step: null,
    completed_at: new Date().toISOString(),
  }).eq("id", params.generationId);
  if (error) throw new Error(`Failed to complete the AI Clip ${params.generationId}: ${error.message}`);
  // Best-effort: never throws, so a telemetry problem can't fail the clip.
  await recordGenerationProviderCost(params.generationId);
  return scenes;
}
