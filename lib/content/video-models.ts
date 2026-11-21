import { AI_CLIP_MODELS, type AiClipModel } from "../ai-clip/models";
import { VIDEO_PRICE_PER_SECOND } from "../billing/provider-prices";

// The six video models in CreatVid's AI Clip, for /blog/best-ai-video-models.
// Specs (length, resolutions, image inputs, provider, best for) come from the
// model registry (lib/ai-clip/models.ts), so the post can't disagree with the
// product. The rank, verdicts and samples are editorial. Samples are real
// outputs already on R2 (landing showcase web copies and the fruit drama
// clip): the Kling 4.0 ones were animated from a FLUX 2 Max start frame
// (scripts/showcase/slots.mjs, DEFAULT_CLIP_MODEL), so their labels say so.
// No per-video prices (user, 2026-11-21): cost shows as a relative tier only.

export type CostTier = "Lowest" | "Low" | "Mid" | "Highest";

export type VideoModelSample = { video: string; poster: string; label: string; sound?: boolean };

export type VideoModelEntry = {
  model: AiClipModel;
  tag: string;
  verdict: string;
  strengths: string[];
  watchOut: string;
  /** Speaks dialogue written in quotes (documented for this model in CreatVid). */
  speaks: string;
  cost: CostTier;
  /** Paths under tools-assets/ (lib/content/assets.ts). */
  sample?: VideoModelSample;
};

/** Relative cost at 720p (480p where that's the model's lowest), from the provider price table. */
function costTier(id: string): CostTier {
  const prices = VIDEO_PRICE_PER_SECOND[id] ?? {};
  const perSecond = prices["720p"] ?? prices["480p"] ?? 0;
  if (perSecond >= 0.18) return "Highest";
  if (perSecond >= 0.1) return "Mid";
  if (perSecond >= 0.04) return "Low";
  return "Lowest";
}

function model(id: string): AiClipModel {
  const m = AI_CLIP_MODELS.find((x) => x.id === id);
  if (!m) throw new Error(`Unknown AI Clip model: ${id}`);
  return m;
}

type Editorial = Omit<VideoModelEntry, "model" | "cost">;

const RANKED: [string, Editorial][] = [
  [
    "bytedance/seedance-2.0",
    {
      tag: "Dialogue, cinematic motion",
      verdict:
        "ByteDance's Seedance 2.0 is the most complete model here for short-form: it speaks a line written in quotes inside the shot, moves the camera like a cinematographer and keeps characters consistent. It's CreatVid's default for AI Clip.",
      strengths: ["Speaks dialogue written in quotes, with the scene's sound", "Strong character consistency across a clip", "Up to 3 reference images, or start and end frames"],
      watchOut: "The most expensive of the six per second, and reference images can't be combined with start and end frames.",
      speaks: "Yes: lines in quotes are spoken in the shot",
    },
  ],
  [
    "kwaivgi/kling-v4.0",
    {
      tag: "Realistic people and physics",
      verdict:
        "Kuaishou's Kling 4.0 is the pick for real-looking people, animals and physics: water, fur, snow and fast motion hold up. It takes start and end frames and reference images together, which the other models here don't.",
      strengths: ["Realistic people, animals and physics", "Start frame, end frame and references in one clip", "Sharp 1080p for product shots"],
      watchOut: "Close to Seedance 2.0 in cost, with no documented quoted-dialogue feature in CreatVid.",
      speaks: "Makes its own sound; quoted dialogue isn't documented",
      sample: {
        video: "niche/ai-animal/koi-dragon-web.mp4",
        poster: "niche/ai-animal/koi-dragon.webp",
        label: "Kling 4.0: a koi leaps from a moonlit pond and turns into a golden dragon (animated from a still image)",
      },
    },
  ],
  [
    "bytedance/seedance-2.0-fast",
    {
      tag: "Seedance, faster and cheaper",
      verdict:
        "Seedance 2.0 Fast keeps most of Seedance's strengths, quoted dialogue included, at a lower price and a quicker render, capped at 720p. On a phone screen the difference from full Seedance is small.",
      strengths: ["Quoted dialogue with sound, like Seedance 2.0", "Cheaper and faster than the full model", "Same reference and frame options"],
      watchOut: "Tops out at 720p, so it's not the one for 16:9 YouTube or a big screen.",
      speaks: "Yes: lines in quotes are spoken in the shot",
      sample: {
        video: "blog/ai-fruit-drama/fruit-drama-episode-1.mp4",
        poster: "blog/ai-fruit-drama/fruit-drama-episode-1.webp",
        label: "Seedance 2.0 Fast: a 3D strawberry confronts an avocado, with the line spoken in the shot (from text alone)",
        sound: true,
      },
    },
  ],
  [
    "alibaba/wan-3",
    {
      tag: "Value, sharp 1080p",
      verdict:
        "Alibaba's Wan 3 gives sharp 1080p for a fraction of the top models' price, which makes it the value pick for B-roll, scenery and anything without dialogue.",
      strengths: ["Sharp 1080p at a low price", "Clips from 2 to 15 seconds", "Start-frame support for animating a photo"],
      watchOut: "No end frame or reference images, so keeping a character identical across clips is harder.",
      speaks: "Makes its own sound; quoted dialogue isn't documented",
    },
  ],
  [
    "xai/grok-imagine-video",
    {
      tag: "Playful clips, music and effects",
      verdict:
        "xAI's Grok Imagine leans playful: expressive, stylized clips with music and effects baked in, good for memes, reactions and trend formats where polish matters less than energy.",
      strengths: ["Expressive, fun output with music and effects", "Clips from 1 second", "Low cost"],
      watchOut: "Capped at 720p, with no end frame or reference images.",
      speaks: "Makes its own sound; quoted dialogue isn't documented",
    },
  ],
  [
    "prunaai/p-video-2",
    {
      tag: "Fastest and cheapest drafts",
      verdict:
        "Pruna's P-Video 2 is the fastest and cheapest model here. Use it to try an idea, a camera move or a prompt before spending more on Seedance or Kling.",
      strengths: ["The lowest cost of the six", "Fast renders for testing prompts", "Start and end frames"],
      watchOut: "Built for speed, so detail and motion trail the top models; no reference images.",
      speaks: "Makes its own sound; quoted dialogue isn't documented",
    },
  ],
];

export const VIDEO_MODELS: VideoModelEntry[] = RANKED.map(([id, e]) => ({ model: model(id), cost: costTier(id), ...e }));

/** "2–15 s" */
export function lengthLabel(m: AiClipModel): string {
  return `${m.minSeconds}–${m.maxSeconds} s`;
}

/** "Start, end, 3 references" */
export function imageInputs(m: AiClipModel): string {
  const parts = [m.images.start ? "start frame" : null, m.images.end ? "end frame" : null, m.images.references ? `${m.images.references} references` : null].filter(Boolean) as string[];
  if (!parts.length) return "Text only";
  const s = parts.join(", ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Other real Kling 4.0 outputs on R2, for the gallery under the cards. */
export const KLING_GALLERY: VideoModelSample[] = [
  { video: "niche/ai-product-video/perfume-commercial-web.mp4", poster: "niche/ai-product-video/perfume-commercial.webp", label: "Kling 4.0: a perfume bottle in a slow-motion splash, a product commercial shot" },
  { video: "niche/ai-animal/fox-snow-web.mp4", poster: "niche/ai-animal/fox-snow.webp", label: "Kling 4.0: a red fox dives into deep snow, wildlife-documentary style" },
  { video: "for/instagram-reels/dragon-egg-web.mp4", poster: "for/instagram-reels/dragon-egg.webp", label: "Kling 4.0: a baby dragon hatches from a golden egg on a wizard's desk" },
];
