import { SHOWCASE } from "@/app/components/landing/showcase-samples";

/**
 * Placeholder media for Studio Home until the owner supplies preset and
 * "made with" clips: the existing showcase renders (R2, 9:16).
 */
export type StudioClip = { video: string; poster: string; label: string };

export const HERO_REEL: StudioClip[] = [
  SHOWCASE.hero.film,
  SHOWCASE.hero.character,
  SHOWCASE.hero.aiClip,
  SHOWCASE.hero.productAd,
  SHOWCASE.hero.moving,
];

/** The planned trend presets (docs/presets), each with a stand-in clip and the prompt it starts from. */
export const PRESET_CARDS: (StudioClip & { name: string; prompt: string; format: "clip" | "drama" | "narrated" })[] = [
  { ...SHOWCASE.modes.film, name: "Micro Drama", format: "drama", prompt: "A micro drama: two coworkers secretly competing for the same promotion, a twist at the end" },
  { ...SHOWCASE.modes.aiClip, name: "Brainrot Creature", format: "clip", prompt: "A brainrot creature made of ___ and ___ that ___" },
  { ...SHOWCASE.modes.character, name: "Your Pet, Starring In…", format: "clip", prompt: "My pet as the hero of an action movie trailer" },
  { ...SHOWCASE.modes.moving, name: "What If…", format: "narrated", prompt: "What if the moon disappeared for one night?" },
  { ...SHOWCASE.hero.productAd, name: "Product Ad", format: "clip", prompt: "A luxury commercial for my product, slow cinematic reveal" },
  { ...SHOWCASE.modes.stock, name: "Realistic POV", format: "clip", prompt: "POV: you wake up 500 years in the future" },
];
