/**
 * Studio create options shown in the UI (R1b). The engine (R1a) reads the
 * same ids. Model tiers: one model each, named openly. `minPlan` is the
 * cheapest plan that unlocks a tier (null = every paid plan); the owner sets
 * the final gates with the new plan prices.
 */
import type { BillingPlanId } from "@/lib/billing/credits";

/** Caption styles (Create box and Make page). `hint` says what each looks like. */
export const STUDIO_CAPTIONS = [
  { id: "auto", label: "Auto", hint: "Big words for narration, subtitles for dialogue" },
  { id: "word-pop", label: "Big words", hint: "1–3 bold words at a time, the spoken one in gold" },
  { id: "phrase", label: "Highlight", hint: "A short phrase with the spoken word highlighted" },
  { id: "subtitles", label: "Subtitles", hint: "Full sentences in a box at the bottom" },
  { id: "none", label: "Off", hint: "No captions" },
] as const;
export type StudioCaption = (typeof STUDIO_CAPTIONS)[number]["id"];

/** Background music moods (the planner picks one; the Make page can change it). */
export const STUDIO_MUSIC_MOODS = ["Cinematic", "Suspense", "Dramatic", "Inspirational", "Cozy", "Quirky", "Action", "Lofi"] as const;

export const STUDIO_ENTRIES = [
  { id: "anything", label: "Anything" },
  { id: "presets", label: "Presets" },
  { id: "series", label: "Series & Film" },
] as const;
export type StudioEntry = (typeof STUDIO_ENTRIES)[number]["id"];

export const STUDIO_FORMATS = [
  { id: "auto", label: "Auto" },
  { id: "clip", label: "Clip" },
  { id: "drama", label: "Drama" },
  { id: "narrated", label: "Narrated" },
  { id: "explainer", label: "Explainer" },
  { id: "motion", label: "Motion graphics" },
  { id: "episode", label: "Episode" },
  { id: "film", label: "Long film" },
] as const;
export type StudioFormat = (typeof STUDIO_FORMATS)[number]["id"];

/** Visual look; "auto" lets the planner pick from the idea. */
export const STUDIO_LOOKS = [
  { id: "auto", label: "Auto" },
  { id: "cinematic", label: "Cinematic" },
  { id: "3d-animated", label: "3D animated" },
  { id: "anime", label: "Anime" },
  { id: "noir", label: "Noir" },
  { id: "documentary", label: "Documentary" },
  { id: "vhs", label: "Retro VHS" },
  { id: "claymation", label: "Claymation" },
  { id: "2d-cartoon", label: "2D cartoon" },
  { id: "storybook", label: "Storybook" },
  { id: "comic", label: "Comic" },
] as const;
export type StudioLook = (typeof STUDIO_LOOKS)[number]["id"];

/**
 * What the clips are made of (R2a · D3). On Auto the planner picks per clip
 * (drama and characters: AI video; narration and explainers: a mix). The
 * user's choice wins over the format's own mix, except that a clip where
 * someone speaks a line is always AI video.
 */
export const STUDIO_VISUALS = [
  { id: "auto", label: "Auto", hint: "Picked for each clip" },
  { id: "ai_video", label: "AI video", hint: "Every clip made by the video model" },
  { id: "stills", label: "Animated stills", hint: "Pictures with camera moves, cheaper" },
  { id: "graphics", label: "Graphics & stock", hint: "Text, charts and real footage, cheapest" },
] as const;
export type StudioVisuals = (typeof STUDIO_VISUALS)[number]["id"];

export const STUDIO_LENGTHS = [
  { id: "15", label: "15s" },
  { id: "30", label: "30s" },
  { id: "60", label: "60s" },
  { id: "90", label: "90s" },
  { id: "long", label: "3–10 min" },
] as const;
export type StudioLength = (typeof STUDIO_LENGTHS)[number]["id"];

export const STUDIO_ASPECTS = [
  { id: "9:16", label: "9:16" },
  { id: "16:9", label: "16:9" },
  { id: "1:1", label: "1:1" },
  { id: "4:5", label: "4:5" },
] as const;
export type StudioAspect = (typeof STUDIO_ASPECTS)[number]["id"];

/**
 * `creditsPerSecond` follows the approved formula (lib/engine/credits.ts:
 * 70% margin at the $50 = 4,000 credits top-up rate) on each tier's default
 * model at its primary-route price: Pruna 768p $0.025/s, MAGI-2 1080p
 * $0.08/s, Seedance 2.5 Flash 720p $0.1693/s (Atlas). tests/engine checks
 * they agree. Final plan prices may still change the gates.
 */
export const STUDIO_TIERS = [
  { id: "good", label: "Good", model: "Pruna", resolution: "768p", creditsPerSecond: 7, minPlan: null },
  { id: "better", label: "Better", model: "MAGI-2", resolution: "1080p", creditsPerSecond: 22, minPlan: null },
  { id: "best", label: "Best", model: "Seedance 2.5 Flash", resolution: "720p", creditsPerSecond: 46, minPlan: "pro" },
] as const satisfies readonly { id: string; label: string; model: string; resolution: string; creditsPerSecond: number; minPlan: BillingPlanId | null }[];

/**
 * Overhead credits per finished second (planning, cast images, first frames,
 * voice, captions, putting it together): one hold per run. The engine uses
 * this same number (lib/engine/credits.ts); the lab measures the real cost.
 */
export const OVERHEAD_CREDITS_PER_SECOND = 4;

/** Seconds a length choice stands for in estimates ("long" = a 3-minute film). */
export function lengthSeconds(length: StudioLength): number {
  return length === "long" ? 180 : Number(length);
}

export function estimateCredits(tier: StudioTier, length: StudioLength): number {
  const t = STUDIO_TIERS.find((x) => x.id === tier) ?? STUDIO_TIERS[1];
  return Math.round(t.creditsPerSecond * lengthSeconds(length));
}
export type StudioTier = (typeof STUDIO_TIERS)[number]["id"];

/** Plans in upgrade order, used to compare against a tier's `minPlan`. */
const PLAN_ORDER: BillingPlanId[] = ["starter", "standard", "creator", "pro", "ultra_pro", "ultra_meter_1"];

/** True when `planId` is `min` or a plan above it. */
export function planAtLeast(planId: string | null | undefined, min: BillingPlanId): boolean {
  const have = PLAN_ORDER.indexOf(planId as BillingPlanId);
  return have >= 0 && have >= PLAN_ORDER.indexOf(min);
}

/** R7 · L-D1: long videos (all three kinds) need this plan or higher. */
export const LONG_MIN_PLAN: BillingPlanId = "pro";
/** R7 · L-D2: long explainer and story film lengths, minutes. */
export const LONG_MINUTES = [3, 5, 10] as const;
export type LongMinutes = (typeof LONG_MINUTES)[number];
/** R7 · L-D6: the formats a 3–10 min video can be (Clip, Motion graphics and Episode aren't offered). */
export const LONG_FORMATS = ["auto", "explainer", "narrated", "drama", "film"] as const;
/** R7 · L-D4: Best isn't offered for long videos. */
export const LONG_TIERS = ["good", "better"] as const;

export function tierUnlocked(tier: StudioTier, planId: string | null | undefined): boolean {
  const min = STUDIO_TIERS.find((t) => t.id === tier)?.minPlan ?? null;
  if (!min) return true;
  const have = PLAN_ORDER.indexOf(planId as BillingPlanId);
  return have >= 0 && have >= PLAN_ORDER.indexOf(min);
}
