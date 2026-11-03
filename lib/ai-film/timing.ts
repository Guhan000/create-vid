/**
 * AI Film shot timing (pure). Shots are whole seconds within Pruna Pro's
 * 5-15s clip limits and always sum exactly to the film's 30/60/90s target.
 * Dialogue budgets come from the Phase 0 test (2026-11-02): native speech ran
 * ~1.55-1.65 words/s with up to ~1.5s of lead-in/out inside a clip.
 */
import { PRO_MAX_CLIP_SECONDS, PRO_MIN_CLIP_SECONDS } from "@/lib/replicate/pruna-v2";

export const AI_FILM_MIN_SHOT_SECONDS = PRO_MIN_CLIP_SECONDS;
export const AI_FILM_MAX_SHOT_SECONDS = PRO_MAX_CLIP_SECONDS;
export const AI_FILM_WORDS_PER_SECOND = 1.6;
export const AI_FILM_SPEECH_MARGIN_SECONDS = 1.5;

/** Most words one spoken line may have in a shot of this length. */
export function dialogueWordBudget(shotSeconds: number): number {
  return Math.max(0, Math.floor(AI_FILM_WORDS_PER_SECOND * (shotSeconds - AI_FILM_SPEECH_MARGIN_SECONDS)));
}

export function shotCountRange(totalSeconds: number): { min: number; max: number } {
  return {
    min: Math.ceil(totalSeconds / AI_FILM_MAX_SHOT_SECONDS),
    max: Math.floor(totalSeconds / AI_FILM_MIN_SHOT_SECONDS),
  };
}

/** Default rhythm: ~7s shots (30s → 4, 60s → 9, 90s → 13). */
export function defaultShotCount(totalSeconds: number): number {
  const { min, max } = shotCountRange(totalSeconds);
  return Math.min(max, Math.max(min, Math.round(totalSeconds / 7)));
}

/**
 * Fit proposed shot lengths to whole seconds in [5, 15] that sum exactly to
 * `totalSeconds`, keeping their proportions as closely as possible. Throws if
 * the shot count can't fit the total at all.
 */
export function fitShotDurations(proposed: readonly number[], totalSeconds: number): number[] {
  const count = proposed.length;
  const { min, max } = shotCountRange(totalSeconds);
  if (count < min || count > max) throw new Error(`${count} shots can't fill ${totalSeconds}s.`);
  const weights = proposed.map((value) => (Number.isFinite(value) && value > 0 ? value : 1));
  const weightSum = weights.reduce((sum, value) => sum + value, 0);
  const clamp = (value: number) => Math.min(AI_FILM_MAX_SHOT_SECONDS, Math.max(AI_FILM_MIN_SHOT_SECONDS, value));
  const durations = weights.map((weight) => clamp(Math.round((weight / weightSum) * totalSeconds)));
  // Nudge one second at a time, always on the shot furthest from its ideal share.
  const ideal = weights.map((weight) => (weight / weightSum) * totalSeconds);
  let diff = totalSeconds - durations.reduce((sum, value) => sum + value, 0);
  while (diff !== 0) {
    const step = diff > 0 ? 1 : -1;
    let best = -1;
    let bestGap = -Infinity;
    for (let i = 0; i < count; i += 1) {
      const next = durations[i] + step;
      if (next < AI_FILM_MIN_SHOT_SECONDS || next > AI_FILM_MAX_SHOT_SECONDS) continue;
      const gap = step > 0 ? ideal[i] - durations[i] : durations[i] - ideal[i];
      if (gap > bestGap) {
        bestGap = gap;
        best = i;
      }
    }
    if (best < 0) throw new Error(`Shot lengths can't fill ${totalSeconds}s.`);
    durations[best] += step;
    diff -= step;
  }
  return durations;
}

/** Even split for `count` shots (the deterministic fallback). */
export function evenShotDurations(totalSeconds: number, count = defaultShotCount(totalSeconds)): number[] {
  return fitShotDurations(new Array(count).fill(1), totalSeconds);
}
