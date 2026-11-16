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
import { dialogueUnitsPerSecond } from "./language";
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

// ---------- D1: scene clips (several lines per clip, never cut) ----------
/** Seconds between two lines inside one clip (a breath, a look). */
export const CLIP_LINE_GAP_SECONDS = 0.6;
/** Lead-in plus tail the model adds around speech in every clip. */
export const CLIP_SPEECH_MARGIN_SECONDS = 1.5;
/** Time an opening action or a closing reaction takes on screen. */
export const CLIP_OPENING_SECONDS = 0.8;
export const CLIP_CLOSING_SECONDS = 1;
/**
 * The most a film may run past its target when its lines genuinely need it.
 * The owner accepts "close to the length"; no line is ever cut to hit it exactly.
 */
export const CLIP_MAX_OVERRUN_SECONDS = 5;

/** How far past its target a film may run to keep its lines whole: +20%, at least +5s (30s → 36s, 60s → 72s). */
export function allowedOverrunSeconds(target: number): number {
  return Math.max(CLIP_MAX_OVERRUN_SECONDS, Math.round(target * 0.2));
}

/**
 * How many scene clips fill `target`: about one per 10s.
 * 30s → 3 (3–4), 60s → 6 (5–9), 90s → 9 (7–13).
 */
export function clipCountRange(target: number): { min: number; max: number; suggested: number } {
  const min = Math.ceil(target / V3_MAX_SHOT_SECONDS);
  const max = Math.max(min, Math.round(target / 7));
  return { min, max, suggested: Math.min(max, Math.max(min, Math.round(target / 10))) };
}

/** Seconds the spoken lines of one clip take, with the pauses between them. */
export function clipSpeechSeconds(lines: ReadonlyArray<{ line: string }>, language?: string | null): number {
  if (!lines.length) return 0;
  const rate = dialogueUnitsPerSecond(language);
  const speech = lines.reduce((sum, item) => sum + lineUnitsFor(item.line, language) / rate, 0);
  return speech + CLIP_LINE_GAP_SECONDS * (lines.length - 1);
}

/** Whole seconds a clip needs to fit its opening, every line and its reaction (at least 5). */
export function clipNeedSeconds(clip: { lines: ReadonlyArray<{ line: string }>; opening?: string | null; closing?: string | null },
  language?: string | null): number {
  const speech = clipSpeechSeconds(clip.lines, language);
  const needed = (speech > 0 ? speech + CLIP_SPEECH_MARGIN_SECONDS : 0)
    + (clip.opening?.trim() ? CLIP_OPENING_SECONDS : 0)
    + (clip.closing?.trim() ? CLIP_CLOSING_SECONDS : 0);
  return Math.max(V3_MIN_SHOT_SECONDS, Math.ceil(needed));
}

/**
 * Whole-second clip lengths (5–14) summing to `target`:
 * - every clip gets at least what its lines need (lines are never cut);
 * - over the target, silent clips shrink first, then spoken clips down to their need;
 * - under it, silent clips grow first (extra time inside a line is just silence), then spoken ones.
 * When the needs alone exceed the target, the film runs up to
 * CLIP_MAX_OVERRUN_SECONDS long instead of cutting a line. It throws past that
 * (the caller re-plans with fewer lines) or when the clips can't reach the target.
 */
export function exactClipDurations(clips: ReadonlyArray<{ proposed: number; need: number; spoken: boolean }>, target: number,
  maxOverrun = CLIP_MAX_OVERRUN_SECONDS): number[] {
  if (!clips.length) throw new Error("No clips to time.");
  const clamp = (value: number) => Math.min(V3_MAX_SHOT_SECONDS, Math.max(V3_MIN_SHOT_SECONDS, Math.round(value)));
  const needs = clips.map((clip) => clamp(clip.need));
  if (clips.some((clip) => clip.need > V3_MAX_SHOT_SECONDS)) throw new Error("A clip needs more than 14s; split it first.");
  const durations = clips.map((clip, i) => Math.max(needs[i], Number.isFinite(clip.proposed) && clip.proposed > 0 ? clamp(clip.proposed) : needs[i]));
  let total = durations.reduce((sum, value) => sum + value, 0);
  const shrink = (eligible: (i: number) => boolean) => {
    while (total > target) {
      let best = -1;
      for (let i = 0; i < durations.length; i += 1) {
        if (!eligible(i) || durations[i] <= needs[i]) continue;
        if (best < 0 || durations[i] - needs[i] > durations[best] - needs[best]) best = i;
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
  shrink((i) => !clips[i].spoken);
  shrink(() => true);
  grow((i) => !clips[i].spoken);
  grow(() => true);
  if (total < target) throw new Error(`${clips.length} clips can't fill ${target}s.`);
  if (total > target + maxOverrun) throw new Error(`The lines need ${total}s, more than ${target}s allows.`);
  return durations;
}
