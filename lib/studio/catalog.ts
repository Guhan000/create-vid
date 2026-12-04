/**
 * Studio create options shown in the UI (R1b). The engine (R1a) reads the
 * same ids. Model tiers: one model each, named openly. `minPlan` is the
 * cheapest plan that unlocks a tier (null = every paid plan); the owner sets
 * the final gates with the new plan prices.
 */
import type { BillingPlanId } from "@/lib/billing/credits";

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
  { id: "episode", label: "Episode" },
  { id: "film", label: "Long film" },
] as const;
export type StudioFormat = (typeof STUDIO_FORMATS)[number]["id"];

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

export const STUDIO_TIERS = [
  { id: "good", label: "Good", model: "Pruna", minPlan: null },
  { id: "better", label: "Better", model: "MAGI-2", minPlan: null },
  { id: "best", label: "Best", model: "Seedance 2.5", minPlan: "pro" },
] as const satisfies readonly { id: string; label: string; model: string; minPlan: BillingPlanId | null }[];
export type StudioTier = (typeof STUDIO_TIERS)[number]["id"];

/** Plans in upgrade order, used to compare against a tier's `minPlan`. */
const PLAN_ORDER: BillingPlanId[] = ["starter", "standard", "creator", "pro", "ultra_pro", "ultra_meter_1"];

export function tierUnlocked(tier: StudioTier, planId: string | null | undefined): boolean {
  const min = STUDIO_TIERS.find((t) => t.id === tier)?.minPlan ?? null;
  if (!min) return true;
  const have = PLAN_ORDER.indexOf(planId as BillingPlanId);
  return have >= 0 && have >= PLAN_ORDER.indexOf(min);
}
