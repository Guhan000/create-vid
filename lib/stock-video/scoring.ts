import type { StockVideoCandidate, StockVideoSearchInput } from "./types";
import { targetAspectRatio } from "./types";

function durationScore(durationSeconds: number, targetDurationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return -100;
  }
  const delta = Math.abs(durationSeconds - targetDurationSeconds);
  const coversScene = durationSeconds >= targetDurationSeconds;
  return (coversScene ? 35 : 15) - delta * (coversScene ? 0.7 : 2.5);
}

function aspectScore(candidate: StockVideoCandidate, input: StockVideoSearchInput): number {
  if (!candidate.width || !candidate.height) {
    return -50;
  }
  const ratio = candidate.width / candidate.height;
  const target = targetAspectRatio(input.aspect);
  return Math.max(-60, 40 - Math.abs(ratio - target) * 70);
}

function resolutionScore(candidate: StockVideoCandidate): number {
  const longEdge = Math.max(candidate.width, candidate.height);
  const shortEdge = Math.min(candidate.width, candidate.height);
  if (longEdge >= 1920 || shortEdge >= 1080) return 25;
  if (longEdge >= 1280 || shortEdge >= 720) return 18;
  if (longEdge >= 854 || shortEdge >= 480) return 8;
  return -10;
}

export function scoreStockCandidate(
  candidate: StockVideoCandidate,
  input: StockVideoSearchInput,
): number {
  const duplicatePenalty = input.excludeSourceIds?.has(candidate.sourceId) ? -100 : 0;
  return (
    aspectScore(candidate, input) +
    durationScore(candidate.durationSeconds, input.targetDurationSeconds) +
    resolutionScore(candidate) +
    duplicatePenalty
  );
}

/** False when centre-cropping would throw away most of the frame (e.g. 16:9 into 9:16). */
export function stockAspectFits(
  candidate: StockVideoCandidate,
  input: StockVideoSearchInput,
): boolean {
  return aspectScore(candidate, input) >= 0;
}

export function pickBestStockCandidate(
  candidates: StockVideoCandidate[],
  input: StockVideoSearchInput,
): StockVideoCandidate | null {
  // Rank every usable result, not just the top one: a clip that is too short
  // or already used must not hide a longer match further down the list.
  const usable = candidates.filter((candidate) =>
    !input.excludeSourceIds?.has(candidate.sourceId) &&
    (input.minimumDurationSeconds === undefined ||
      candidate.durationSeconds >= input.minimumDurationSeconds));
  const sorted = usable.sort(
    (a, b) => scoreStockCandidate(b, input) - scoreStockCandidate(a, input),
  );
  return sorted.find((candidate) => stockAspectFits(candidate, input)) ?? sorted[0] ?? null;
}
