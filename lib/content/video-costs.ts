// Relative import: the blog Remotion bundle (OG cards) imports this file and has no "@/" alias.
import { PUBLIC_BILLING_PLANS, estimateVideoCredits } from "../billing/credits";

// Credit costs quoted on the mode and niche pages. Computed from the billing rate card
// (lib/billing/credits.ts), so the copy can't drift when rates change. Every
// figure is a 60-second 9:16 video with voiceover, music and captions on, priced
// on the pipeline v2 rate card (live for every user since 2026-11-03) with the
// form's default AI-composed music.

const FULL = { pipelineVersion: 2, durationSeconds: 60, aspect: "9:16", hasVoiceover: true, hasMusic: true, hasCaptions: true } as const;

export const COST_60 = {
  stock: estimateVideoCredits({ family: "faceless", videoType: "stock", ...FULL }).total,
  movingLow: estimateVideoCredits({ family: "faceless", videoType: "moving", imageQuality: "low", ...FULL }).total,
  movingHigh: estimateVideoCredits({ family: "faceless", videoType: "moving", imageQuality: "high", ...FULL }).total,
  fullAiHigh: estimateVideoCredits({ family: "faceless", videoType: "full_ai", fullAiQuality: "high", ...FULL }).total,
  fullAiUltra: estimateVideoCredits({ family: "faceless", videoType: "full_ai", fullAiQuality: "ultra_high", ...FULL }).total,
  gameplay: estimateVideoCredits({ family: "gameplay", ...FULL }).total,
  avatarHigh: estimateVideoCredits({ family: "avatar", avatarQuality: "high", ...FULL }).total,
  avatarUltra: estimateVideoCredits({ family: "avatar", avatarQuality: "ultra_high", ...FULL }).total,
  characterHigh: estimateVideoCredits({ family: "talking_character", talkingCharacterQuality: "high", ...FULL }).total,
  characterUltra: estimateVideoCredits({ family: "talking_character", talkingCharacterQuality: "ultra_high", ...FULL }).total,
};

/** AI Film (no voiceover or music; the shots carry their own dialogue and sound), captions on. */
export const AI_FILM_COST = {
  high30: estimateVideoCredits({ family: "ai_film", durationSeconds: 30, aspect: "9:16", aiFilmQuality: "high", hasCaptions: true }).total,
  high60: estimateVideoCredits({ family: "ai_film", durationSeconds: 60, aspect: "9:16", aiFilmQuality: "high", hasCaptions: true }).total,
  ultra60: estimateVideoCredits({ family: "ai_film", durationSeconds: 60, aspect: "9:16", aiFilmQuality: "ultra_high", hasCaptions: true }).total,
};

/** The entry plan the FAQs quote. */
export const STARTER_PLAN = PUBLIC_BILLING_PLANS[0];

/** "1,425" */
export function n(value: number): string {
  return value.toLocaleString("en-US");
}

/** Whole 60-second videos the entry plan's monthly credits cover at this cost. */
export function perMonth(costPerVideo: number): number {
  return Math.floor(STARTER_PLAN.credits / costPerVideo);
}

/** 30-second versions of the cheapest faceless engines, for daily-posting math. */
const SHORT = { ...FULL, durationSeconds: 30 } as const;
export const COST_30 = {
  stock: estimateVideoCredits({ family: "faceless", videoType: "stock", ...SHORT }).total,
  movingLow: estimateVideoCredits({ family: "faceless", videoType: "moving", imageQuality: "low", ...SHORT }).total,
  gameplay: estimateVideoCredits({ family: "gameplay", ...SHORT }).total,
};

/** Smallest plan whose monthly credits cover `credits`, or null when none does. */
export function planFor(credits: number): (typeof PUBLIC_BILLING_PLANS)[number] | null {
  return PUBLIC_BILLING_PLANS.find((p) => p.credits >= credits) ?? null;
}
