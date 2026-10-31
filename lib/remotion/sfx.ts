// Relative imports only — referenced from build-input-props (server) and types.
import type { VisualTransitionPresetId } from "./transitions";

/**
 * Transition sound effects (pipeline v2).
 *
 * Files live in the public R2 bucket under `sfx/`. They are generated once by
 * the owner with `scripts/generate-transition-sfx.mjs` and uploaded manually,
 * so rendering only references them when `VIDEO_TRANSITION_SFX_ENABLED=true`:
 * a missing file would otherwise fail the whole Lambda render.
 */
export type TransitionSfxId =
  | "whoosh_fast"
  | "whoosh_soft"
  | "impact_flash"
  | "riser_short"
  | "film_flicker"
  | "zoom_swoosh"
  | "warp_shimmer";

export type TransitionSfxAsset = {
  id: TransitionSfxId;
  objectKey: string;
  /** Prompt used to generate the file (kept for regeneration). */
  prompt: string;
  durationSeconds: number;
  /** Mix level relative to full scale, before ducking under speech. */
  volume: number;
  /** Seconds from file start to its loudest point; aligned with the cut. */
  peakOffsetSeconds: number;
};

export const TRANSITION_SFX: Record<TransitionSfxId, TransitionSfxAsset> = {
  whoosh_fast: {
    id: "whoosh_fast",
    objectKey: "sfx/whoosh-fast.mp3",
    prompt: "Fast clean air whoosh swipe for a video transition, short, no music, no voice",
    durationSeconds: 0.8,
    volume: 0.32,
    peakOffsetSeconds: 0.32,
  },
  whoosh_soft: {
    id: "whoosh_soft",
    objectKey: "sfx/whoosh-soft.mp3",
    prompt: "Soft airy cinematic whoosh for a gentle video transition, short, no music, no voice",
    durationSeconds: 1.2,
    volume: 0.26,
    peakOffsetSeconds: 0.55,
  },
  impact_flash: {
    id: "impact_flash",
    objectKey: "sfx/impact-flash.mp3",
    prompt: "Punchy camera flash impact hit with short reverse swell, video transition, no music, no voice",
    durationSeconds: 1,
    volume: 0.3,
    peakOffsetSeconds: 0.38,
  },
  riser_short: {
    id: "riser_short",
    objectKey: "sfx/riser-short.mp3",
    prompt: "Short cinematic riser swell ending in a soft hit, video transition, no music, no voice",
    durationSeconds: 1.2,
    volume: 0.24,
    peakOffsetSeconds: 0.9,
  },
  film_flicker: {
    id: "film_flicker",
    objectKey: "sfx/film-flicker.mp3",
    prompt: "Analog film projector flicker and light burn crackle, short transition, no music, no voice",
    durationSeconds: 1,
    volume: 0.24,
    peakOffsetSeconds: 0.45,
  },
  zoom_swoosh: {
    id: "zoom_swoosh",
    objectKey: "sfx/zoom-swoosh.mp3",
    prompt: "Fast zoom swoosh with subtle bass thump, short video transition, no music, no voice",
    durationSeconds: 0.8,
    volume: 0.3,
    peakOffsetSeconds: 0.36,
  },
  warp_shimmer: {
    id: "warp_shimmer",
    objectKey: "sfx/warp-shimmer.mp3",
    prompt: "Wobbly magical warp shimmer swoosh, short surreal video transition, no music, no voice",
    durationSeconds: 1,
    volume: 0.24,
    peakOffsetSeconds: 0.45,
  },
};

const SFX_BY_PRESET: Record<Exclude<VisualTransitionPresetId, "off">, TransitionSfxId> = {
  whip_slide: "whoosh_fast",
  flash_zoom: "impact_flash",
  cinematic_wipe: "whoosh_soft",
  dreamy_zoom: "riser_short",
  film_burn: "film_flicker",
  cross_zoom: "zoom_swoosh",
  ripple_warp: "warp_shimmer",
};

export function transitionSfxForPreset(
  preset: VisualTransitionPresetId,
): TransitionSfxAsset | null {
  if (preset === "off") return null;
  return TRANSITION_SFX[SFX_BY_PRESET[preset]];
}

/** Public URL for an SFX file, or null when SFX are disabled or unconfigured. */
export function transitionSfxUrl(
  asset: TransitionSfxAsset,
  env: Record<string, string | undefined> = process.env,
): string | null {
  if (env.VIDEO_TRANSITION_SFX_ENABLED !== "true") return null;
  const base = (env.TRANSITION_SFX_BASE_URL || env.R2_PUBLIC_BASE_URL || "").trim();
  if (!base) return null;
  return `${base.replace(/\/+$/, "")}/${asset.objectKey}`;
}
