/**
 * Credit formula, approved by the owner 2026-12-05 (r1a-engine-plan.md §5):
 *   credits = ceil(provider USD ÷ credit value ÷ (1 − margin))
 * Credit value = the top-up rate ($50 = 4,000 credits). The USD is the
 * primary (estimate) route's price, so cheaper routes only widen the margin.
 * The per-second overhead (planning, cast images, first frames, voice,
 * captions, Remotion) is one more hold per run: the assembly hold.
 */
import { estimateUsd } from "@/lib/providers/catalog";
import type { MediaRequest } from "@/lib/providers/types";
import { OVERHEAD_CREDITS_PER_SECOND } from "@/lib/studio/catalog";
import { AUDIO_USD } from "@/lib/audio/elevenlabs";

export { OVERHEAD_CREDITS_PER_SECOND };
export const CREDIT_USD = 50 / 4000;
export const TARGET_MARGIN = 0.7;

export function creditsForUsd(usd: number): number {
  if (!(usd > 0)) return 0;
  // Round the quotient first so float noise (e.g. 1.0000000002) can't add a credit.
  return Math.ceil(Math.round((usd / CREDIT_USD / (1 - TARGET_MARGIN)) * 1e6) / 1e6);
}

export function creditsForRequest(request: MediaRequest): number {
  return creditsForUsd(estimateUsd(request));
}

/** The assembly hold: overhead for every second of the plan's beats. */
export function assemblyCredits(beatSeconds: number[]): number {
  return Math.ceil(OVERHEAD_CREDITS_PER_SECOND * beatSeconds.reduce((a, b) => a + b, 0));
}

/** R4 · E-D7: re-voicing one narration line (text to speech at the ElevenLabs rate), at least 1 credit. */
export function revoiceCredits(text: string): number {
  return Math.max(1, creditsForUsd((text.trim().length / 1000) * AUDIO_USD.speechPer1kChars));
}
