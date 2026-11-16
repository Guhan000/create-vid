/**
 * AI Film quality v3 (C1): shot lengths that fill the customer's length
 * exactly. Pure; Worker-safe.
 *
 * Owner decision 2026-11-16: the film matches the picked 30/60/90 (a brief
 * prompt is developed until it fills it; a long script is fitted into it).
 *
 * Shots are whole seconds of 5–14. Pruna returns about 14.4s for a 15s
 * request, so 14 is the longest length that comes back in full. The total is
 * always exactly the target. Clips play in full, so the finished film is the
 * target plus the model's small tail (owner: "close to 60s is fine").
 */
import { lineBudget, lineUnits as lineUnitsFor } from "./natural-timing";

export const V3_MIN_SHOT_SECONDS = 5;
export const V3_MAX_SHOT_SECONDS = 14;

/** How many shots can fill `target` at 5–14s each. */
export function v3ShotCountRange(target: number): { min: number; max: number; suggested: number } {
  const min = Math.ceil(target / V3_MAX_SHOT_SECONDS);
  const max = Math.floor(target / V3_MIN_SHOT_SECONDS);
  return { min, max, suggested: Math.min(max, Math.max(min, Math.round(target / 7))) };
}

/** Shortest whole-second shot (5–14) whose dialogue budget fits the line, or null when even 14s is too short. */
export function v3SecondsForLine(line: string, language?: string | null): number | null {
  const words = line.replace(/\s+/g, " ").trim();
  if (!words) return V3_MIN_SHOT_SECONDS;
  for (let seconds = V3_MIN_SHOT_SECONDS; seconds <= V3_MAX_SHOT_SECONDS; seconds += 1) {
    if (lineBudget(seconds, language) >= lineUnitsFor(words, language)) return seconds;
  }
  return null;
}

/**
 * Whole-second lengths (5–14) summing to exactly `target`:
 * - a spoken shot gets at least what its line needs;
 * - a silent beat keeps the planner's length.
 * Over the target: silent beats shrink first, then spoken shots down to what
 * their lines need, then everything toward 5s (an over-long line is trimmed
 * later, as before). Under the target: silent beats grow first, because extra
 * seconds inside a line become silence, then spoken shots, the shortest first.
 * Throws when the count can't fill the target at all (the caller fixes the
 * count first).
 */
export function exactShotDurations(shots: ReadonlyArray<{ proposed: number; line: string | null }>,
  target: number, language?: string | null): number[] {
  const { min, max } = v3ShotCountRange(target);
  if (shots.length < min || shots.length > max) throw new Error(`${shots.length} shots can't fill ${target}s.`);
  const clamp = (value: number) => Math.min(V3_MAX_SHOT_SECONDS, Math.max(V3_MIN_SHOT_SECONDS, Math.round(value)));
  const needs = shots.map((shot) => (shot.line ? v3SecondsForLine(shot.line, language) ?? V3_MAX_SHOT_SECONDS : V3_MIN_SHOT_SECONDS));
  const durations = shots.map((shot, i) => {
    const proposed = Number.isFinite(shot.proposed) && shot.proposed > 0 ? clamp(shot.proposed) : V3_MIN_SHOT_SECONDS;
    return shot.line ? Math.max(proposed, needs[i]) : proposed;
  });
  let total = durations.reduce((sum, value) => sum + value, 0);

  const shrink = (floor: (i: number) => number, eligible: (i: number) => boolean) => {
    while (total > target) {
      let best = -1;
      for (let i = 0; i < durations.length; i += 1) {
        if (!eligible(i) || durations[i] <= floor(i)) continue;
        if (best < 0 || durations[i] - floor(i) > durations[best] - floor(best)) best = i;
      }
      if (best < 0) return;
      durations[best] -= 1;
      total -= 1;
    }
  };
  const grow = (eligible: (i: number) => boolean) => {
    while (total < target) {
      let best = -1;
      for (let i = 0; i < durations.length; i += 1) {
        if (!eligible(i) || durations[i] >= V3_MAX_SHOT_SECONDS) continue;
        if (best < 0 || durations[i] < durations[best]) best = i;
      }
      if (best < 0) return;
      durations[best] += 1;
      total += 1;
    }
  };
  shrink(() => V3_MIN_SHOT_SECONDS, (i) => !shots[i].line);
  shrink((i) => needs[i], (i) => Boolean(shots[i].line));
  shrink(() => V3_MIN_SHOT_SECONDS, () => true);
  grow((i) => !shots[i].line);
  grow(() => true);
  if (total !== target) throw new Error(`Shot lengths can't fill ${target}s.`);
  return durations;
}
