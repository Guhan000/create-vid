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
