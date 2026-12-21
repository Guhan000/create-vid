import { captureServerEvents } from "@/lib/analytics/server-capture";
import { VIDEO_PRICE_PER_SECOND } from "@/lib/billing/provider-prices";
import { computeProviderCost, type ProviderCostInput, type ProviderCostReport } from "@/lib/billing/provider-costs";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVideoGenerationFields, updateVideoGeneration } from "@/lib/db/video-generations";
import { listVideoJobModels } from "@/lib/db/video-jobs";
import type { VideoGenerationRow } from "@/lib/types/database";

type CostRow = Pick<
  VideoGenerationRow,
  | "user_id"
  | "generator_family"
  | "video_type"
  | "duration_seconds"
  | "credit_cost"
  | "scenes"
  | "voice_character_count"
  | "voice_tts_model"
  | "transcript"
  | "music_audio_url"
  | "music_duration_secs"
  | "music_generation"
  | "video_duration_secs"
> & { pipeline_version?: number | null };

type JobRow = { job_key: string; model_id: string | null; provider: string };

/** UGC product images (composite frames, shot stills) are always made at 2 MP. */
const PRODUCT_IMAGE_MEGAPIXELS = 2;
/** UGC product shots: 5s P-Video 2 Pro Reference clips with ~3 billed reference images. */
const PRODUCT_SHOT_SECONDS = 5;
const PRODUCT_SHOT_REFERENCE_IMAGES = 3;

/**
 * UGC product shot clips live in product_reference, not in scenes, so they
 * are counted from their recorded jobs (an upscale job = billed at 1080p).
 */
export function productShotClipsFromJobs(jobs: JobRow[]): { clips: ProviderCostInput["videoClips"]; referenceImages: number } {
  const upscaled = new Set(jobs.filter((job) => job.job_key.startsWith("upscale:product-shot:"))
    .map((job) => job.job_key.slice("upscale:product-shot:".length)));
  const shots = jobs.filter((job) => job.provider === "replicate" && /^product:shot:s\d+:a\d+:video$/.test(job.job_key) && job.model_id);
  return {
    clips: shots.map((job) => ({
      modelId: job.model_id!,
      resolution: upscaled.has(job.job_key.slice("product:shot:".length, -":video".length)) ? "1080p" : "768p",
      billedSeconds: PRODUCT_SHOT_SECONDS,
    })),
    referenceImages: shots.length * PRODUCT_SHOT_REFERENCE_IMAGES,
  };
}

/** FLUX 2 at the opt-in resolution is billed by megapixel. */
function fluxMegapixels(modelId: string): number {
  if (!modelId.startsWith("black-forest-labs/flux-2")) return 1;
  const match = /([\d.]+)\s*mp/i.exec(process.env.VIDEO_FLUX2_RESOLUTION ?? "");
  const value = match ? Number(match[1]) : 1;
  return Number.isFinite(value) && value > 0 ? value : 1;
}

/** Build the pure cost input from a finished row and its recorded jobs. */
export function providerCostInputFromRow(row: CostRow, jobs: JobRow[]): ProviderCostInput {
  const scenes = row.scenes ?? [];
  const videoClips = scenes.flatMap((scene) =>
    [scene.video, ...(scene.videoParts ?? [])].flatMap((video) => {
      // Stock and gameplay footage are free; only generated clips are billed
      // (Pruna clips, and any other priced model such as the AI Clip lineup).
      if (!video || video.provider || !video.modelId) return [];
      if (!video.modelId.startsWith("prunaai/") && !(video.modelId in VIDEO_PRICE_PER_SECOND)) return [];
      return [{
        modelId: video.modelId,
        resolution: video.providerMode ? `${video.resolution}-${video.providerMode}` : video.resolution,
        billedSeconds: video.sourceDurationSeconds ?? video.durationSeconds,
      }];
    }));
  // Every recorded image job is one paid prediction (quality replacements
  // included); fall back to the scene images when no jobs were recorded.
  const imageJobs = jobs.filter((job) => job.provider === "replicate"
    && job.model_id?.startsWith("black-forest-labs/"));
  const images = imageJobs.length
    ? imageJobs.map((job) => ({ modelId: job.model_id!,
        megapixels: job.job_key.startsWith("product:") ? PRODUCT_IMAGE_MEGAPIXELS : fluxMegapixels(job.model_id!) }))
    : [...new Map(scenes.flatMap((scene) => scene.image?.modelId
        ? [[scene.image.predictionId, scene.image.modelId] as const] : [])).values()]
        .map((modelId) => ({ modelId, megapixels: fluxMegapixels(modelId) }));
  // Reference images are billed per image at the clip's mode rate (cost vs speed).
  const referenceImages = scenes.reduce((sum, scene) => sum
    + [scene.video, ...(scene.videoParts ?? [])].reduce((n, clip) => n + (clip && !clip.providerMode ? clip.referenceImages ?? 0 : 0), 0), 0);
  const referenceImagesSpeed = scenes.reduce((sum, scene) => sum
    + [scene.video, ...(scene.videoParts ?? [])].reduce((n, clip) => n + (clip?.providerMode ? clip.referenceImages ?? 0 : 0), 0), 0);
  const product = productShotClipsFromJobs(jobs);
  return {
    videoClips: [...videoClips, ...product.clips],
    images,
    referenceImages: referenceImages + product.referenceImages,
    ...(referenceImagesSpeed ? { referenceImagesSpeed } : {}),
    voice: row.voice_character_count
      ? { characters: row.voice_character_count, modelId: row.voice_tts_model }
      : null,
    transcribedSeconds: row.transcript?.audioDurationSecs ?? 0,
    // Library tracks are free (no composition metadata); composed music is billed.
    musicSeconds: row.music_audio_url && row.music_generation !== null ? row.music_duration_secs ?? 0 : 0,
    outputSeconds: row.video_duration_secs ?? 0,
  };
}

/**
 * UGC product outcome for the lifecycle events (analytics only). Read
 * separately and swallowed on any error, so it can never affect a video or
 * the cost record (works before the product migration too).
 */
async function productEventProperties(generationId: string): Promise<Record<string, string | number | boolean | null>> {
  try {
    const { data, error } = await getVideoGenerationFields(createAdminClient(), generationId, ["product_reference"]);
    const product = error ? null : data?.product_reference;
    if (!product) return {};
    return {
      product_attached: true,
      product_pose: product.composite?.interaction ?? product.interaction,
      product_composite: Boolean(product.composite),
      product_composite_attempt: product.composite?.attempt ?? null,
      product_shots: product.shots.filter((shot) => shot.videoUrl).length,
      product_cards: product.shots.filter((shot) => shot.fallback === "card").length,
      product_take_warped: product.takeCheck ? product.takeCheck.warped.length : null,
      product_fallbacks: product.fallbacks.map((f) => f.stage).join(",") || null,
      product_end_card: product.endCard,
    };
  } catch {
    return {};
  }
}

/**
 * Measure and store what a completed generation cost us, then report it to
 * PostHog together with a `video_generation_completed` / `_failed` event.
 * Best-effort: any failure is logged and swallowed so it can never fail a
 * finished video. The lifecycle event is still sent when the cost can't be
 * measured.
 */
export async function recordGenerationProviderCost(
  generationId: string,
  status: "completed" | "failed" = "completed",
): Promise<ProviderCostReport | null> {
  let costRow: CostRow | null = null;
  let report: ProviderCostReport | null = null;
  try {
    const supabase = createAdminClient();
    const [{ data: row, error }, { data: jobs, error: jobsError }] = await Promise.all([
      getVideoGenerationFields(supabase, generationId, ["user_id", "generator_family", "video_type", "duration_seconds", "credit_cost", "scenes", "voice_character_count", "voice_tts_model", "transcript", "music_audio_url", "music_duration_secs", "music_generation", "video_duration_secs", "pipeline_version"]),
      listVideoJobModels(supabase, generationId),
    ]);
    if (error || !row) throw new Error(error?.message ?? "generation not found");
    if (jobsError) throw new Error(jobsError.message);
    costRow = row as unknown as CostRow;
    const measured = computeProviderCost(providerCostInputFromRow(costRow, (jobs ?? []) as JobRow[]));
    const { error: updateError } = await updateVideoGeneration(supabase, generationId, { provider_cost_usd: measured.totalUsd });
    if (updateError) throw new Error(updateError.message);
    report = measured;
  } catch (error) {
    console.error("Could not record provider cost", {
      generationId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
  if (!costRow) return report;
  const shared = {
    generation_id: generationId,
    generator_family: costRow.generator_family,
    video_type: costRow.video_type ?? null,
    duration_seconds: costRow.duration_seconds,
    credit_cost: costRow.credit_cost,
    pipeline_version: costRow.pipeline_version ?? 1,
    ...(costRow.generator_family === "avatar" ? await productEventProperties(generationId) : {}),
  };
  // Never throws and waits at most a few seconds.
  await captureServerEvents({
    distinctId: costRow.user_id,
    events: [
      { event: status === "completed" ? "video_generation_completed" : "video_generation_failed", properties: shared },
      ...(report ? [{
        event: "video_generation_cost",
        properties: {
          ...shared,
          status,
          provider_cost_usd: report.totalUsd,
          rate_version: report.rateVersion,
          unpriced_models: report.unpricedModels.join(",") || null,
          ...Object.fromEntries(report.lines.map((line) => [`cost_${line.key}`, line.costUsd])),
        },
      }] : []),
    ],
  });
  return report;
}
