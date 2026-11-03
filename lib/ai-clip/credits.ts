/**
 * AI Clip credits. Kept out of lib/billing/credits.ts so that file stays free
 * of runtime imports (billing tests load it directly with Node).
 */
import { CREDIT_RATE_VERSION_AI, type CreditEstimate, type CreditLine } from "@/lib/billing/credits";
import { VIDEO_PRICE_PER_SECOND } from "@/lib/billing/provider-prices";

/** AI Clip: credits per provider dollar (≈70% margin at the lowest credit value, $0.0083). */
export const AI_CLIP_CREDITS_PER_USD = 400;
export const AI_CLIP_MIN_CREDITS = 50;
/** Extra render that trims a clip generated at the model's minimum down to the picked length. */
export const AI_CLIP_TRIM_CREDITS = 10;

/**
 * AI Clip credits: the model's per-second price × the seconds it generates
 * (`billedSeconds` = max(picked length, model minimum)) × 400, rounded up to
 * 5, with a 50-credit floor. Images never change the price.
 */
export function estimateAiClipCredits(input: {
  modelId: string;
  modelLabel: string;
  resolution: string;
  billedSeconds: number;
  /** Picked length; below `billedSeconds` the clip is trimmed (extra line). */
  pickedSeconds: number;
}): CreditEstimate {
  const usdPerSecond = VIDEO_PRICE_PER_SECOND[input.modelId]?.[input.resolution];
  if (typeof usdPerSecond !== "number") {
    throw new Error(`No price for ${input.modelId} at ${input.resolution}.`);
  }
  if (!Number.isInteger(input.billedSeconds) || input.billedSeconds < 1 || input.billedSeconds > 15) {
    throw new Error("AI Clip length must be 1-15 seconds.");
  }
  if (!Number.isInteger(input.pickedSeconds) || input.pickedSeconds < 1 || input.pickedSeconds > input.billedSeconds) {
    throw new Error("Invalid AI Clip length.");
  }
  const raw = usdPerSecond * input.billedSeconds * AI_CLIP_CREDITS_PER_USD;
  const lines: CreditLine[] = [{
    key: "visual_ai",
    label: "AI clip model",
    detail: `${input.modelLabel} at ${input.resolution}, ${input.billedSeconds}s with its own sound.`,
    credits: Math.max(AI_CLIP_MIN_CREDITS, Math.ceil(Math.round(raw * 1000) / 1000 / 5) * 5),
  }];
  if (input.pickedSeconds < input.billedSeconds) {
    lines.push({
      key: "render",
      label: "Trim to exact length",
      detail: `Generated at ${input.billedSeconds}s (the model's minimum), trimmed to ${input.pickedSeconds}s.`,
      credits: AI_CLIP_TRIM_CREDITS,
    });
  }
  return { total: lines.reduce((sum, line) => sum + line.credits, 0), lines, rateVersion: CREDIT_RATE_VERSION_AI };
}
