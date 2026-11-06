import { dashboardAssetUrl } from "@/app/dashboard/components/create/dashboard-assets";
import {
  AUTO_TRANSITION_BY_MODE,
  AUTO_TRANSITION_ID,
  type TransitionGenerationMode,
} from "@/lib/remotion/transitions";

/**
 * Display-only helpers for the Voice / Music / Captions / Motion preview
 * cards, shared by every create form so the cards look the same everywhere.
 */

/**
 * Cache-buster for the Motion previews (scripts/generate-motion-previews.mjs).
 * Bump it after uploading new files: browsers and the CDN edge can keep an old
 * copy, or an old 404, under the same URL.
 */
export const MOTION_PREVIEW_VERSION = 2;

const motionAsset = (path: string): string => `${dashboardAssetUrl(path)}?v=${MOTION_PREVIEW_VERSION}`;

/** Animated GIF preview of a transition preset (the small Motion card on every form). */
export function transitionPreviewSrc(id: string): string {
  return motionAsset(`transitions/${id}.gif`);
}

export type MotionPreviewMedia = { video: string; image: string; fallbackImage: string };

/**
 * Motion modal tiles: an MP4 rendered with the real composition, its still as
 * the poster, and the GIF if either is missing.
 */
export function transitionPreviewMedia(id: string): MotionPreviewMedia {
  return {
    video: motionAsset(`transitions/${id}.mp4`),
    image: motionAsset(`transitions/${id}.webp`),
    fallbackImage: transitionPreviewSrc(id),
  };
}

/** Same for an image-movement (transform) preset. */
export function transformPreviewMedia(id: string): MotionPreviewMedia {
  return {
    video: motionAsset(`transforms/${id}.mp4`),
    image: motionAsset(`transforms/${id}.webp`),
    fallbackImage: motionAsset(`transforms/${id}.gif`),
  };
}

/** The preset the Motion card previews: Auto shows the mode's default, Off shows nothing. */
export function motionPreviewIdFor(selection: string, mode: TransitionGenerationMode): string | null {
  if (selection === AUTO_TRANSITION_ID) return AUTO_TRANSITION_BY_MODE[mode];
  if (selection === "off") return null;
  return selection;
}

/** Stable "album art" for a track: one of the mode gradient tokens, picked from its id. */
const TRACK_ART = [
  "bg-cv-mode-ai-film",
  "bg-cv-mode-avatar",
  "bg-cv-mode-gameplay",
  "bg-cv-mode-talking-character",
  "bg-cv-mode-ai-clip",
  "bg-cv-mode-faceless",
] as const;

export function trackArtClass(id: string): string {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TRACK_ART[hash % TRACK_ART.length];
}
