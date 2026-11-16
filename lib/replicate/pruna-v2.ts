/**
 * Pruna v2 model inputs (pipeline v2). Pure builders, unit-tested; schemas
 * from docs.api.pruna.ai (checked 2026-10-31). Prices: lib/billing/provider-prices.ts.
 */
import type { VideoGenerationAspectId } from "../types/database";

export const P_VIDEO_2_PRO_MODEL_ID = "prunaai/p-video-2-pro" as const;
export const P_VIDEO_2_PRO_AVATAR_MODEL_ID = "prunaai/p-video-2-pro-avatar" as const;
export const P_VIDEO_UPSCALE_MODEL_ID = "prunaai/p-video-upscale" as const;

export type PromptUpsampler = "off" | "turbo" | "max";
/**
 * Pruna Pro generation mode. "cost" is the default for every caller. AI Film
 * v3 asks for "speed" (High) or "quality" (Ultra, p-video-2-pro only; the
 * reference model has no quality mode).
 */
export type PrunaProMode = "cost" | "speed" | "quality";

/** Pro family prompt rewriting; on by default, never affects price. */
export function promptUpsampler(env: Record<string, string | undefined> = process.env): PromptUpsampler {
  const value = env.VIDEO_PRO_PROMPT_UPSAMPLER?.trim();
  return value === "off" || value === "max" ? value : "turbo";
}

/** Stable per-generation seed so a retried clip reproduces its look. */
export function stableSeed(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 2_147_483_647;
}

export const PRO_MIN_CLIP_SECONDS = 5;
export const PRO_MAX_CLIP_SECONDS = 15;

/** p-video-2-pro: image-to-video, 768p, cost mode, 5–15s whole seconds. */
export function buildPVideo2ProInput(params: {
  prompt: string;
  imageUrl: string;
  lastFrameImageUrl?: string | null;
  durationSeconds: number;
  aspect: VideoGenerationAspectId;
  seed?: number;
  env?: Record<string, string | undefined>;
  /** Per-call override (AI Film "Expressive" dialogue turns it off); default from env. */
  promptUpsampler?: PromptUpsampler;
  /** Generation mode; default "cost" (unchanged for every caller that doesn't ask). */
  mode?: PrunaProMode;
}): Record<string, unknown> {
  const duration = Math.round(params.durationSeconds);
  if (!Number.isFinite(duration) || duration < PRO_MIN_CLIP_SECONDS || duration > PRO_MAX_CLIP_SECONDS) {
    throw new Error(`P-Video 2 Pro duration must be ${PRO_MIN_CLIP_SECONDS}-${PRO_MAX_CLIP_SECONDS} seconds.`);
  }
  if (!params.imageUrl.startsWith("https://")) throw new Error("P-Video 2 Pro needs an HTTPS first frame.");
  return {
    prompt: params.prompt,
    image: params.imageUrl,
    ...(params.lastFrameImageUrl ? { last_frame_image: params.lastFrameImageUrl } : {}),
    duration,
    resolution: "768p",
    mode: params.mode ?? "cost",
    aspect_ratio: params.aspect,
    prompt_upsampler: params.promptUpsampler ?? promptUpsampler(params.env),
    ...(typeof params.seed === "number" ? { seed: params.seed } : {}),
    enable_safety_filter: true,
  };
}

/** Pruna's 10 native speech languages (exact enum strings). */
export const PRUNA_VOICE_LANGUAGES = [
  "English (US)", "English (UK)", "Spanish", "French", "German",
  "Italian", "Portuguese (Brazil)", "Japanese", "Korean", "Hindi",
] as const;
export type PrunaVoiceLanguage = (typeof PRUNA_VOICE_LANGUAGES)[number];

export type ProAvatarSpeech =
  | { kind: "audio"; audioUrl: string }
  | { kind: "script"; text: string; voice: string; language: PrunaVoiceLanguage; deliveryPrompt: string };

/**
 * p-video-2-pro-avatar: ONE take for the whole narration (up to 3 min). Either
 * drives our audio, or speaks the script with Pruna's own voice.
 */
export function buildPVideo2ProAvatarInput(params: {
  imageUrl: string;
  speech: ProAvatarSpeech;
  prompt: string;
  resolution: "768p" | "1080p";
  seed?: number;
}): Record<string, unknown> {
  if (!params.imageUrl.startsWith("https://")) throw new Error("Pro avatar needs an HTTPS portrait.");
  const speech = params.speech.kind === "audio"
    ? { audio: params.speech.audioUrl }
    : {
        voice_script: params.speech.text.trim(),
        voice: params.speech.voice,
        voice_language: params.speech.language,
        voice_prompt: params.speech.deliveryPrompt,
      };
  if (params.speech.kind === "script" && !params.speech.text.trim()) throw new Error("Pro avatar needs a script.");
  return {
    image: params.imageUrl,
    ...speech,
    prompt: params.prompt,
    prompt_upsampling: true,
    resolution: params.resolution,
    ...(typeof params.seed === "number" ? { seed: params.seed } : {}),
    // User scripts are spoken by the model: keep moderation on.
    enable_safety_filter: true,
  };
}

/** p-video-upscale: per clip (≤1,200 processed frames at 1080p), keeps fps/audio. */
export function buildPVideoUpscaleInput(params: { videoUrl: string; target: "1080p" }): Record<string, unknown> {
  if (!params.videoUrl.startsWith("https://")) throw new Error("Upscale needs an HTTPS video.");
  return { video: params.videoUrl, target: params.target, turbo: false, enable_safety_filter: false };
}

export const P_VIDEO_2_PRO_REFERENCE_MODEL_ID = "prunaai/p-video-2-pro-reference" as const;
/** Pruna caps references at 9 images, first/last frames included. */
export const PRO_REFERENCE_MAX_IMAGES = 9;

/**
 * p-video-2-pro-reference (continuity): the scene image opens the clip, the
 * character sheet carries identity, and the next scene's image can close it.
 * 768p, cost mode; reference images are billed per image.
 */
export function buildPVideo2ProReferenceInput(params: {
  prompt: string;
  firstFrameUrl: string;
  lastFrameUrl?: string | null;
  referenceImageUrls: string[];
  durationSeconds: number;
  aspect: VideoGenerationAspectId;
  seed?: number;
  env?: Record<string, string | undefined>;
  /**
   * 3D Story speaking shots: one narration slice used as the clip's own
   * soundtrack (keep_audio) so the character lip-syncs to it. At most 15s.
   */
  soundtrackUrl?: string | null;
  /** Per-call override (AI Film "Expressive" dialogue turns it off); default from env. */
  promptUpsampler?: PromptUpsampler;
  /** Generation mode; default "cost". The reference model has no "quality" mode. */
  mode?: Exclude<PrunaProMode, "quality">;
}): Record<string, unknown> {
  const duration = Math.round(params.durationSeconds);
  if (!Number.isFinite(duration) || duration < PRO_MIN_CLIP_SECONDS || duration > PRO_MAX_CLIP_SECONDS) {
    throw new Error(`P-Video 2 Pro Reference duration must be ${PRO_MIN_CLIP_SECONDS}-${PRO_MAX_CLIP_SECONDS} seconds.`);
  }
  if (params.soundtrackUrl && !params.soundtrackUrl.startsWith("https://")) throw new Error("Soundtrack audio must use HTTPS.");
  const urls = [params.firstFrameUrl, params.lastFrameUrl, ...params.referenceImageUrls].filter(Boolean) as string[];
  if (urls.some((url) => !url.startsWith("https://"))) throw new Error("Reference images must use HTTPS.");
  const frames = params.lastFrameUrl ? 2 : 1;
  const references = [...new Set(params.referenceImageUrls)].slice(0, PRO_REFERENCE_MAX_IMAGES - frames);
  if (!references.length) throw new Error("P-Video 2 Pro Reference needs at least one reference image.");
  return {
    prompt: params.prompt,
    image: references,
    first_frame_image: params.firstFrameUrl,
    ...(params.lastFrameUrl ? { last_frame_image: params.lastFrameUrl } : {}),
    duration,
    resolution: "768p",
    mode: params.mode ?? "cost",
    aspect_ratio: params.aspect,
    prompt_upsampler: params.promptUpsampler ?? promptUpsampler(params.env),
    ...(typeof params.seed === "number" ? { seed: params.seed } : {}),
    ...(params.soundtrackUrl ? { audio: [params.soundtrackUrl], keep_audio: true } : {}),
    enable_safety_filter: true,
  };
}

/** Billed reference images for one clip (first/last frames count). */
export function referenceImageCount(input: Record<string, unknown>): number {
  const refs = Array.isArray(input.image) ? input.image.length : 0;
  return refs + (input.first_frame_image ? 1 : 0) + (input.last_frame_image ? 1 : 0);
}
