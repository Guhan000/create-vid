/**
 * Create-box defaults the user picks in Settings. Kept in the browser for
 * now (R1b); R1a moves them to the account so every device shares them.
 */
import { STUDIO_ASPECTS, STUDIO_LENGTHS, STUDIO_TIERS, type StudioAspect, type StudioLength, type StudioTier } from "./catalog";

export type StudioDefaults = { aspect: StudioAspect; length: StudioLength; tier: StudioTier };

export const FALLBACK_DEFAULTS: StudioDefaults = { aspect: "9:16", length: "30", tier: "better" };
const KEY = "cv-studio-defaults";

export function readDefaults(): StudioDefaults {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Partial<Record<keyof StudioDefaults, string>>;
    return {
      aspect: STUDIO_ASPECTS.some((a) => a.id === raw.aspect) ? (raw.aspect as StudioAspect) : FALLBACK_DEFAULTS.aspect,
      length: STUDIO_LENGTHS.some((l) => l.id === raw.length) ? (raw.length as StudioLength) : FALLBACK_DEFAULTS.length,
      tier: STUDIO_TIERS.some((t) => t.id === raw.tier) ? (raw.tier as StudioTier) : FALLBACK_DEFAULTS.tier,
    };
  } catch {
    return FALLBACK_DEFAULTS;
  }
}

export function writeDefaults(d: StudioDefaults): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    // Storage blocked (private mode): defaults just don't persist.
  }
}
