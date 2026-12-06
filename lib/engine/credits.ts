/**
 * Credit formula, approved by the owner 2026-12-05 (r1a-engine-plan.md §5):
 *   credits = ceil(provider USD ÷ credit value ÷ (1 − margin))
 * Credit value = the top-up rate ($50 = 4,000 credits). The USD is the
 * primary (estimate) route's price, so cheaper routes only widen the margin.
 * The per-second overhead (planning, frames, voice, Remotion) is added with
 * the assembly hold once assembly exists (A5).
 */
import { estimateUsd } from "@/lib/providers/catalog";
import type { MediaRequest } from "@/lib/providers/types";

export const CREDIT_USD = 50 / 4000;
export const TARGET_MARGIN = 0.7;
/** Estimated overhead per finished second (lab measures the real number). */
export const OVERHEAD_CREDITS_PER_SECOND = 4;

export function creditsForUsd(usd: number): number {
  if (!(usd > 0)) return 0;
  // Round the quotient first so float noise (e.g. 1.0000000002) can't add a credit.
  return Math.ceil(Math.round((usd / CREDIT_USD / (1 - TARGET_MARGIN)) * 1e6) / 1e6);
}

export function creditsForRequest(request: MediaRequest): number {
  return creditsForUsd(estimateUsd(request));
}
