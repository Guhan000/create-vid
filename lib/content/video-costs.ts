import { BILLING_PLANS, estimateVideoCredits } from "@/lib/billing/credits";

// Credit costs quoted on the mode and niche pages. Computed from the billing rate card
// (lib/billing/credits.ts), so the copy can't drift when rates change. Every
// figure is a 60-second 9:16 video with voiceover, music and captions on.

const FULL = { durationSeconds: 60, aspect: "9:16", hasVoiceover: true, hasMusic: true, hasCaptions: true } as const;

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

/** The entry plan the FAQs quote. */
export const STARTER_PLAN = BILLING_PLANS[0];

/** "1,425" */
export function n(value: number): string {
  return value.toLocaleString("en-US");
}

/** Whole 60-second videos the entry plan's monthly credits cover at this cost. */
export function perMonth(costPerVideo: number): number {
  return Math.floor(STARTER_PLAN.credits / costPerVideo);
}
