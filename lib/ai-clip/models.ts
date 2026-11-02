/**
 * AI Clip model registry: the owner's 6-model lineup with each model's real
 * Replicate inputs (verified 2026-11-02 from the model schemas in
 * docs/ai-clip/model-schemas.json and Grok's / P-Video 2's published inputs).
 * Pure: builders only shape inputs; prices live in lib/billing/provider-prices.
 *
 * Every model makes its own sound. The user's prompt is sent word for word;
 * the only addition is one line that points the model at attached reference
 * images, using that model's own syntax ([Image1] / @image_1).
 */
import type { VideoGenerationAspectId } from "@/lib/types/database";
import type { AiClipModelId, AiClipResolution } from "./settings";

export const AI_CLIP_PROMPT_MAX = 2000;
export const AI_CLIP_MAX_REFERENCES = 3;

export type AiClipImageSupport = {
  start: boolean;
  /** End frame; always needs a start frame. */
  end: boolean;
  /** Most reference images we send (0 = none). */
  references: number;
  /** References can't be combined with start/end frames (Seedance). */
  referencesExclusive: boolean;
};

export type AiClipBuildParams = {
  prompt: string;
  seconds: number;
  resolution: AiClipResolution;
  aspect: VideoGenerationAspectId;
  startUrl: string | null;
  endUrl: string | null;
  referenceUrls: string[];
  seed: number;
};

export type AiClipModel = {
  id: AiClipModelId;
  label: string;
  provider: string;
  /** One line on what it's best at (shown in the picker). */
  bestFor: string;
  minSeconds: number;
  maxSeconds: number;
  /** Offered resolutions, lowest first; 720p is the default where offered. */
  resolutions: AiClipResolution[];
  images: AiClipImageSupport;
  /** With a start frame the model keeps the image's aspect ratio. */
  aspectFollowsStartImage: boolean;
  buildInput: (params: AiClipBuildParams) => Record<string, unknown>;
};

const ALL_ASPECTS: VideoGenerationAspectId[] = ["9:16", "16:9", "1:1"];
export const AI_CLIP_ASPECTS = ALL_ASPECTS;

/** Append a pointer to the reference images unless the prompt already uses the model's syntax. */
function withReferenceHint(prompt: string, tags: string[], syntax: RegExp): string {
  if (!tags.length || syntax.test(prompt)) return prompt;
  return `${prompt}\n\nReference images: ${tags.join(", ")}. Keep the characters, objects and places in them looking exactly the same.`;
}

function seedance(id: AiClipModelId, label: string, resolutions: AiClipResolution[], bestFor: string): AiClipModel {
  return {
    id, label, provider: "ByteDance", bestFor,
    // The schema allows -1 ("model decides"); real clips start at 4s.
    minSeconds: 4, maxSeconds: 15, resolutions,
    images: { start: true, end: true, references: AI_CLIP_MAX_REFERENCES, referencesExclusive: true },
    aspectFollowsStartImage: true,
    buildInput: (p) => {
      const frames = Boolean(p.startUrl);
      const refs = frames ? [] : p.referenceUrls;
      return {
        prompt: withReferenceHint(p.prompt, refs.map((_, i) => `[Image${i + 1}]`), /\[Image\d+\]/i),
        duration: p.seconds,
        resolution: p.resolution,
        aspect_ratio: frames ? "adaptive" : p.aspect,
        generate_audio: true,
        seed: p.seed,
        ...(p.startUrl ? { image: p.startUrl } : {}),
        ...(p.startUrl && p.endUrl ? { last_frame_image: p.endUrl } : {}),
        ...(refs.length ? { reference_images: refs } : {}),
      };
    },
  };
}

export const AI_CLIP_MODELS: readonly AiClipModel[] = [
  seedance("bytedance/seedance-2.0", "Seedance 2.0", ["480p", "720p", "1080p"],
    "Cinematic motion, dialogue in quotes, strong character consistency"),
  seedance("bytedance/seedance-2.0-fast", "Seedance 2.0 Fast", ["480p", "720p"],
    "Seedance quality, faster and cheaper"),
  {
    id: "kwaivgi/kling-v4.0", label: "Kling 4.0", provider: "Kuaishou",
    bestFor: "Realistic people and physics, start + end frames with references",
    minSeconds: 3, maxSeconds: 15, resolutions: ["720p", "1080p"],
    images: { start: true, end: true, references: AI_CLIP_MAX_REFERENCES, referencesExclusive: false },
    aspectFollowsStartImage: true,
    buildInput: (p) => {
      const frames = [p.startUrl, p.startUrl ? p.endUrl : null].filter(Boolean).length;
      const tags = p.referenceUrls.map((_, i) => `@image_${frames + i + 1}`);
      return {
        prompt: withReferenceHint(p.prompt, tags, /@image_\d+/i),
        duration: p.seconds,
        resolution: p.resolution,
        // Ignored by the model when a frame is set (it follows the image).
        ...(p.startUrl ? {} : { aspect_ratio: p.aspect }),
        ...(p.startUrl ? { start_image: p.startUrl } : {}),
        ...(p.startUrl && p.endUrl ? { end_image: p.endUrl } : {}),
        ...(p.referenceUrls.length ? { reference_images: p.referenceUrls } : {}),
      };
    },
  },
  {
    id: "alibaba/wan-3", label: "Wan 3", provider: "Alibaba",
    bestFor: "Great value, sharp 1080p",
    minSeconds: 2, maxSeconds: 15, resolutions: ["480p", "720p", "1080p"],
    images: { start: true, end: false, references: 0, referencesExclusive: false },
    aspectFollowsStartImage: true,
    buildInput: (p) => ({
      prompt: p.prompt,
      duration: p.seconds,
      // Always explicit: the model's default is 1080p.
      resolution: p.resolution,
      ...(p.startUrl ? { image: p.startUrl } : { aspect_ratio: p.aspect }),
      seed: p.seed,
    }),
  },
  {
    id: "xai/grok-imagine-video", label: "Grok Imagine", provider: "xAI",
    bestFor: "Playful, expressive clips with music and effects",
    minSeconds: 1, maxSeconds: 15, resolutions: ["480p", "720p"],
    images: { start: true, end: false, references: 0, referencesExclusive: false },
    aspectFollowsStartImage: true,
    buildInput: (p) => ({
      prompt: p.prompt,
      duration: p.seconds,
      resolution: p.resolution,
      aspect_ratio: p.startUrl ? "auto" : p.aspect,
      ...(p.startUrl ? { image: p.startUrl } : {}),
    }),
  },
  {
    id: "prunaai/p-video-2", label: "P-Video 2", provider: "Pruna",
    bestFor: "Fastest and cheapest, good for quick ideas",
    minSeconds: 1, maxSeconds: 15, resolutions: ["720p", "1080p"],
    images: { start: true, end: true, references: 0, referencesExclusive: false },
    aspectFollowsStartImage: true,
    buildInput: (p) => ({
      prompt: p.prompt,
      duration: p.seconds,
      resolution: p.resolution,
      ...(p.startUrl ? { image: p.startUrl } : { aspect_ratio: p.aspect }),
      ...(p.startUrl && p.endUrl ? { last_frame_image: p.endUrl } : {}),
      fps: 24,
      save_audio: true,
      prompt_upsampling: true,
      disable_safety_filter: false,
      seed: p.seed,
    }),
  },
];

export const DEFAULT_AI_CLIP_MODEL_ID: AiClipModelId = "bytedance/seedance-2.0";

export function getAiClipModel(id: string | null | undefined): AiClipModel | null {
  return AI_CLIP_MODELS.find((model) => model.id === id) ?? null;
}

/** 720p when offered, else the model's highest (none of the six lacks 720p today). */
export function defaultAiClipResolution(model: AiClipModel): AiClipResolution {
  return model.resolutions.includes("720p") ? "720p" : model.resolutions[model.resolutions.length - 1];
}

/** Seconds the model actually generates for a picked length (trimmed back afterwards). */
export function aiClipGeneratedSeconds(model: AiClipModel, pickedSeconds: number): number {
  return Math.min(model.maxSeconds, Math.max(model.minSeconds, pickedSeconds));
}

export type AiClipImageChoice = { start: boolean; end: boolean; references: number };

/** Why this set of images can't go to this model, or null when it can. */
export function aiClipImageProblem(model: AiClipModel, images: AiClipImageChoice): string | null {
  if (images.start && !model.images.start) return `${model.label} doesn't take a start frame.`;
  if (images.end && !model.images.end) return `${model.label} doesn't take an end frame.`;
  if (images.end && !images.start) return "Add a start frame to use an end frame.";
  if (images.references > model.images.references) {
    return model.images.references ? `${model.label} takes up to ${model.images.references} reference images.` : `${model.label} doesn't take reference images.`;
  }
  if (model.images.referencesExclusive && images.references && (images.start || images.end)) {
    return `${model.label} takes either start/end frames or reference images, not both.`;
  }
  return null;
}
