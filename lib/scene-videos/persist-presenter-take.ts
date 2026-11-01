import { runReplicateVideoModel } from "@/lib/replicate/run-video-model";
import {
  buildPVideo2ProAvatarInput,
  P_VIDEO_2_PRO_AVATAR_MODEL_ID,
  stableSeed,
  type ProAvatarSpeech,
} from "@/lib/replicate/pruna-v2";
import { buildGenerationAssetKey, versionedFilename } from "@/lib/r2/object-keys";
import { isPresenterClipRejection } from "@/lib/video-quality/mp4-duration";
import { findWorkflowJob, forgetWorkflowJob, type WorkflowJobKey } from "@/lib/video-workflow/jobs";
import { countNarrationUnits, narrationProfile } from "@/lib/video-script/locale";
import { fitVideoVoiceSceneText } from "@/lib/video-script/fit-presenter-scene";
import { naturalDurationWindow } from "@/lib/video-workflow/natural-timing";
import type { SceneVideoResult } from "./persist-scene-video";

import { persistPresenterVideo, PRESENTER_RESUME_RESERVE_MS } from "./persist-presenter-video";

/** A 90s take can run for minutes; polling resumes across workflow steps. */
const PRESENTER_TAKE_MAX_WAIT_MS = 1_200_000;

export type PresenterTakeResolution = "768p" | "1080p";

export function presenterQualityToResolution(quality: string | null | undefined): PresenterTakeResolution {
  return quality === "ultra_high" ? "1080p" : "768p";
}

/** Motion direction for one continuous take (UGC creator or 3D character). */
export function composePresenterTakePrompt(params: { kind: "ugc" | "3d"; presetPrompt?: string | null }): string {
  const subject = params.kind === "3d"
    ? "The character talks directly to camera with expressive, animated facial acting and natural lip sync."
    : "The person talks directly to camera like a real creator: natural lip sync, relaxed expressions.";
  return [
    params.presetPrompt?.trim() || null,
    subject,
    "Natural gestures on key lines, subtle head movement and blinking, a clean mouth close after the last word.",
    "Keep the same framing, identity, wardrobe and lighting for the whole take. The background stays still.",
    "No captions, subtitles, text, logos, watermarks, extra people or scene cuts.",
  ].filter(Boolean).join(" ");
}

/**
 * Pipeline v2 UGC and 3D: ONE p-video-2-pro-avatar take for the whole
 * narration. Speech is either our ElevenLabs audio or Pruna's own voice
 * speaking the script. The renderer later cuts this take into reframed shots.
 */
export async function generateAndPersistPresenterTake(params: {
  userId: string;
  generationId: string;
  kind: "ugc" | "3d";
  imageUrl: string;
  speech: ProAvatarSpeech;
  /** Measured length of supplied audio (audio speech only). */
  speechDurationSeconds?: number | null;
  presetPrompt?: string | null;
  resolution: PresenterTakeResolution;
  sourceId?: string;
  searchQuery?: string;
  /** Selected tier: guards a Pruna-voiced script that would overshoot the cap. */
  targetSeconds?: number;
  narrationLocale?: string;
}): Promise<SceneVideoResult> {
  const job: WorkflowJobKey = { generationId: params.generationId, jobKey: "presenter:take" };
  // Cost guard: the model sets the length when it speaks the script itself, so
  // estimate first and rewrite once if it clearly overshoots target + 7s. A
  // resumed take keeps its text (it is already paid for).
  const speech = params.speech.kind === "script" && params.targetSeconds && !(await findWorkflowJob(job))
    ? { ...params.speech, text: await guardSpokenLength(params.speech.text, params.targetSeconds, params.narrationLocale) }
    : params.speech;
  const take = await runReplicateVideoModel({
    modelId: P_VIDEO_2_PRO_AVATAR_MODEL_ID,
    label: "Pruna P-Video 2 Pro Avatar",
    input: buildPVideo2ProAvatarInput({
      imageUrl: params.imageUrl,
      speech,
      prompt: composePresenterTakePrompt({ kind: params.kind, presetPrompt: params.presetPrompt }),
      resolution: params.resolution,
      seed: stableSeed(params.generationId),
    }),
    maxWaitMs: PRESENTER_TAKE_MAX_WAIT_MS,
    intervalMs: 2000,
    job,
    resumeReserveMs: PRESENTER_RESUME_RESERVE_MS,
  });

  const objectKey = buildGenerationAssetKey({
    userId: params.userId,
    generationId: params.generationId,
    filename: versionedFilename(`${params.kind}-presenter-take.mp4`, take.predictionId),
  });
  const audioDriven = speech.kind === "audio";
  const { videoUrl, sourceDurationSeconds } = await persistPresenterVideo({
    sourceUrl: take.videoUrl,
    objectKey,
    label: "Pruna P-Video 2 Pro Avatar",
    speechDurationSeconds: audioDriven ? params.speechDurationSeconds ?? null : null,
    // With its own voice the model sets the length; with our audio it must follow it.
    targetDurationSeconds: audioDriven ? params.speechDurationSeconds ?? null : null,
  }).catch(async (error: unknown) => {
    // A rejected clip should be regenerated on retry, not resumed.
    if (isPresenterClipRejection(error)) await forgetWorkflowJob(job).catch(() => undefined);
    throw error;
  });

  return {
    sceneIndex: 1,
    videoUrl,
    objectKey,
    predictionId: take.predictionId,
    modelId: take.modelId,
    contentType: "video/mp4",
    durationSeconds: sourceDurationSeconds,
    resolution: params.resolution,
    sourceId: params.sourceId,
    sourceUrl: params.imageUrl,
    thumbnailUrl: params.imageUrl,
    sourceDurationSeconds,
    // The take carries the speech; the renderer plays it as the voice track.
    muted: false,
    searchQuery: params.searchQuery,
  };
}

/** Spoken-length estimate (locale speaking rate) for a script the model will speak. */
export function estimatedSpokenSeconds(text: string, locale = "en-US"): number {
  return countNarrationUnits(text, locale) / narrationProfile(locale).unitsPerSecond;
}

async function guardSpokenLength(text: string, targetSeconds: number, locale?: string): Promise<string> {
  if (estimatedSpokenSeconds(text, locale) <= naturalDurationWindow(targetSeconds).max) return text;
  return fitVideoVoiceSceneText({ text, targetDurationSeconds: targetSeconds, narrationLocale: locale });
}

export { presenterTakeSpeech, type PresenterVoiceEngine } from "./presenter-speech";
