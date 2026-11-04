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

/** Animated preview of a transition preset. */
export function transitionPreviewSrc(id: string): string {
  return dashboardAssetUrl(`transitions/${id}.gif`);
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
