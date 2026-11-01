// Relative imports only — this module is bundled by Remotion.
import type { CSSProperties } from "react";
import type { VisualTransitionPresetId } from "./transitions";

/**
 * Paired scene transitions (pipeline v2).
 *
 * The outgoing and incoming scenes are styled from the SAME progress value `p`
 * (0 → 1) over one overlap window, so both layers move together, like an
 * editor's transition, instead of two unrelated fades. The incoming layer is
 * always stacked above the outgoing one; the outgoing layer stays opaque so a
 * transition never dips to black.
 *
 * Pure functions: no React rendering, unit-tested in tests/video-script.
 */
export type TransitionLayerStyle = Pick<
  CSSProperties,
  "opacity" | "transform" | "filter" | "clipPath" | "transformOrigin"
>;

export type TransitionPair = {
  exit: TransitionLayerStyle;
  enter: TransitionLayerStyle;
};

const IDENTITY: TransitionLayerStyle = {};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/** Smooth start and stop; symmetric around 0.5. */
export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/** 0 at both ends of the transition, 1 at its midpoint. */
function peak(t: number): number {
  return Math.sin(Math.PI * clamp01(t));
}

/** Crossfade that happens in the middle of the window (keeps motion visible). */
function midFade(t: number, from = 0.3, to = 0.7): number {
  return easeInOutCubic((clamp01(t) - from) / (to - from));
}

function round(value: number, digits = 4): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function filters(parts: Array<[string, number, string]>): string | undefined {
  const active = parts.filter(([name, value]) =>
    name === "blur" ? value > 0.01 : Math.abs(value - (name === "sepia" ? 0 : 1)) > 0.001,
  );
  if (!active.length) return undefined;
  return active.map(([name, value, unit]) => `${name}(${round(value, 3)}${unit})`).join(" ");
}

/**
 * Styles for both layers at progress `p`. `p` is linear time through the
 * overlap; each preset applies its own easing.
 */
export function transitionPairAt(
  preset: VisualTransitionPresetId,
  progress: number,
): TransitionPair {
  const p = clamp01(progress);
  const e = easeInOutCubic(p);
  const k = peak(p);

  switch (preset) {
    case "off":
      return { exit: IDENTITY, enter: IDENTITY };

    case "whip_slide": {
      // Both frames travel together like a fast camera pan, with motion blur
      // peaking mid-swing.
      const blur = k * 14;
      return {
        exit: {
          transform: `translate3d(${round(-e * 100)}%, 0, 0) scale(${round(1 + k * 0.04)})`,
          filter: filters([["blur", blur, "px"]]),
        },
        enter: {
          transform: `translate3d(${round((1 - e) * 100)}%, 0, 0) scale(${round(1 + k * 0.04)})`,
          filter: filters([["blur", blur, "px"]]),
        },
      };
    }

    case "flash_zoom": {
      // Punch into the outgoing frame, white-hot flash at the cut, settle out
      // of a zoom on the incoming frame.
      const flash = 1 + k * 1.6;
      return {
        exit: {
          transform: `scale(${round(1 + e * 0.22)})`,
          filter: filters([["brightness", flash, ""], ["saturate", 1 + k * 0.2, ""]]),
        },
        enter: {
          opacity: round(midFade(p, 0.4, 0.6)),
          transform: `scale(${round(1.22 - e * 0.22)})`,
          filter: filters([["brightness", flash, ""], ["saturate", 1 + k * 0.2, ""]]),
        },
      };
    }

    case "cinematic_wipe": {
      // Incoming frame is revealed left → right while the outgoing frame
      // drifts slightly against it (parallax).
      const revealedFromRight = round((1 - e) * 100, 2);
      return {
        exit: {
          transform: `translate3d(${round(-e * 8)}%, 0, 0) scale(1.02)`,
          filter: filters([["brightness", 1 - e * 0.25, ""]]),
        },
        enter: {
          clipPath: p >= 1 ? undefined : `inset(0 ${revealedFromRight}% 0 0)`,
          transform: `translate3d(${round((1 - e) * 6)}%, 0, 0) scale(1.02)`,
        },
      };
    }

    case "dreamy_zoom": {
      // Soft push through: the outgoing frame blooms and pushes in, the
      // incoming frame resolves from a soft, slightly larger frame.
      return {
        exit: {
          transform: `scale(${round(1 + e * 0.14)})`,
          filter: filters([["blur", e * 7, "px"], ["brightness", 1 + k * 0.18, ""]]),
        },
        enter: {
          opacity: round(midFade(p, 0.15, 0.75)),
          transform: `scale(${round(1.14 - e * 0.14)})`,
          filter: filters([["blur", (1 - e) * 7, "px"], ["brightness", 1 + k * 0.18, ""]]),
        },
      };
    }

    case "film_burn": {
      // Warm overexposed flare across the cut, like a light leak on film.
      const burn = k;
      const warm = filters([
        ["brightness", 1 + burn * 1.1, ""],
        ["sepia", burn * 0.45, ""],
        ["saturate", 1 + burn * 0.5, ""],
      ]);
      return {
        exit: { transform: `scale(${round(1 + e * 0.04)})`, filter: warm },
        enter: {
          opacity: round(midFade(p, 0.35, 0.65)),
          transform: `scale(${round(1.04 - e * 0.04)})`,
          filter: warm,
        },
      };
    }

    case "cross_zoom": {
      // Fast zoom into the outgoing frame and out of the incoming one, with a
      // radial-feeling blur at the swap.
      const blur = k * 12;
      return {
        exit: {
          transform: `scale(${round(1 + e * 0.9)})`,
          filter: filters([["blur", blur, "px"]]),
        },
        enter: {
          opacity: round(midFade(p, 0.42, 0.58)),
          transform: `scale(${round(1.9 - e * 0.9)})`,
          filter: filters([["blur", blur, "px"]]),
        },
      };
    }

    case "ripple_warp": {
      // Wobbling warp that hands one frame to the next; strongest mid-swap.
      const wobble = Math.sin(p * Math.PI * 3) * k;
      return {
        exit: {
          transform: `translate3d(${round(-e * 6)}%, 0, 0) rotate(${round(wobble * 2.2)}deg) skewX(${round(wobble * 6)}deg) scale(${round(1 + k * 0.08)})`,
          filter: filters([["blur", k * 5, "px"], ["saturate", 1 + k * 0.35, ""]]),
        },
        enter: {
          opacity: round(midFade(p, 0.3, 0.7)),
          transform: `translate3d(${round((1 - e) * 6)}%, 0, 0) rotate(${round(-wobble * 2.2)}deg) skewX(${round(-wobble * 6)}deg) scale(${round(1 + k * 0.08)})`,
          filter: filters([["blur", k * 5, "px"], ["saturate", 1 + k * 0.35, ""]]),
        },
      };
    }
  }
}

/**
 * Overlap length for a transition between two scenes. Centred on the cut, it
 * never consumes more than a third of either neighbouring scene, so short
 * scenes stay readable.
 */
export function transitionOverlapFrames(params: {
  presetFrames: number;
  previousSceneFrames: number;
  nextSceneFrames: number;
}): number {
  const limit = Math.floor(
    (2 * Math.min(params.previousSceneFrames, params.nextSceneFrames)) / 3,
  );
  const frames = Math.min(Math.max(0, Math.round(params.presetFrames)), limit);
  // Keep it even so the window splits cleanly around the cut frame.
  return frames - (frames % 2);
}
