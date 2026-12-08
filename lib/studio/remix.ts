/**
 * "Make one like this" (R4 · W3, W-D3): what the Create box or a preset's
 * sheet starts with when opened from a shared video. Pure and browser-safe.
 * The idea is filled in only when the seed carries it (the owner shared it).
 * A tier the visitor's plan doesn't have drops to Better, as saved defaults do.
 */
import { tierUnlocked, type StudioAspect, type StudioCaption, type StudioEntry, type StudioFormat, type StudioLength, type StudioLook, type StudioTier, type StudioVisuals } from "./catalog";
import type { StudioPreset } from "./presets";
import type { RemixSeed } from "./share";

export type BoxPrefill = {
  entry: StudioEntry;
  mode: "idea" | "script";
  prompt: string;
  format: StudioFormat;
  look: StudioLook;
  length: StudioLength;
  aspect: StudioAspect;
  tier: StudioTier;
  music: boolean;
  captions: StudioCaption;
  visuals: StudioVisuals;
};

const tierFor = (tier: StudioTier, planId: string | null) => (tierUnlocked(tier, planId) ? tier : "better");

export function boxPrefill(seed: RemixSeed, planId: string | null): BoxPrefill {
  return {
    entry: seed.format === "episode" ? "series" : "anything",
    mode: seed.idea?.mode ?? "idea",
    prompt: seed.idea?.text ?? "",
    format: seed.format,
    look: seed.look,
    length: seed.length,
    aspect: seed.aspect,
    tier: tierFor(seed.tier, planId),
    music: seed.music,
    captions: seed.captionStyle,
    visuals: seed.visuals,
  };
}

export type SheetSettings = { look: StudioLook; length: StudioLength; aspect: StudioAspect; tier: StudioTier; captionStyle: StudioCaption; visuals: StudioVisuals; music: boolean };
export type SheetPrefill = { text: string; chips: Record<string, string>; settings: SheetSettings };

/** A preset's sheet from a seed of that preset: its chip picks (unknown ones fall back to the default), the settings, and the idea if shared. */
export function sheetPrefill(preset: StudioPreset, seed: RemixSeed, planId: string | null): SheetPrefill {
  const picked = seed.preset?.id === preset.id ? seed.preset.choices : {};
  const chips = Object.fromEntries(preset.inputs.flatMap((i) => (i.kind === "chips" ? [[i.id, i.options.some((o) => o.id === picked[i.id]) ? picked[i.id] : i.default]] : [])));
  const textInput = preset.inputs.find((i) => i.kind === "text");
  return {
    text: textInput && seed.idea ? seed.idea.text.slice(0, textInput.max) : "",
    chips,
    settings: { look: seed.look, length: seed.length, aspect: seed.aspect, tier: tierFor(seed.tier, planId), captionStyle: seed.captionStyle, visuals: seed.visuals, music: seed.music },
  };
}

/** Where `/v/<slug>/remix` sends a visitor: Home with the slug, or sign-up first with Home as where to land (W-D3). */
export function remixTarget(slug: string, signedIn: boolean): string {
  const home = `/home?from=${slug}`;
  return signedIn ? home : `/?redirect=${encodeURIComponent(home)}`;
}
