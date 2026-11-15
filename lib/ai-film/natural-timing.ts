/**
 * AI Film quality v2: natural timing (pure; Worker-safe). Used only for plans
 * stamped `quality: "v2"`. Older plans keep `timing.ts` exactly as before.
 *
 * - A1: each dialogue clip plays from just before its first word to just after
 *   its last one. This cuts the model's ~1.5–3s silent lead-in, which made
 *   about half of every film dead air (2026-11-15 audit).
 * - A3: each shot is generated long enough for its own line (the 5–15s model
 *   limits still apply). The film's total is a ceiling, never padding, so
 *   length follows the script (owner decision: natural duration).
 */
import { countDialogueUnits, dialogueBudget, isEnglish } from "./language";
import { AI_FILM_MAX_SHOT_SECONDS, AI_FILM_MIN_SHOT_SECONDS, dialogueWordBudget } from "./timing";

/** Part of a generated clip that plays in the film (seconds into the clip). */
export type AiFilmPlayWindow = {
  startSec: number;
  endSec: number;
  /** First and last spoken word inside the clip, for music ducking. */
  speechStartSec: number;
  speechEndSec: number;
};

/** Kept before the first word, so the cut doesn't clip a breath or the mouth opening. */
export const SPEECH_PREROLL_SECONDS = 0.3;
/** Kept after the last word, for a beat of reaction. */
export const SPEECH_TAIL_SECONDS = 0.7;
/** The final shot holds longer after its last word, so the film doesn't end abruptly. */
export const FINAL_SPEECH_TAIL_SECONDS = 1.5;
/** A trimmed shot never plays shorter than this. */
export const MIN_PLAY_SECONDS = 2.5;
/** A head trim smaller than this isn't worth a cut. */
const MIN_HEAD_TRIM_SECONDS = 0.15;

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * The window of a dialogue clip to play, or null to play it untrimmed. Null
 * when there are no usable word timings, the clip length is unknown, or the
 * words don't fit inside the clip.
 */
export function shotPlayWindow(params: {
  clipSeconds: number | null | undefined;
  words: ReadonlyArray<{ start: number; end: number; type: string; text?: string }>;
  finalShot?: boolean;
}): AiFilmPlayWindow | null {
  const clip = Number(params.clipSeconds);
  if (!Number.isFinite(clip) || clip <= 0) return null;
  const spoken = params.words.filter((word) => word.type === "word"
    && (word.text === undefined || word.text.trim())
    && Number.isFinite(word.start) && Number.isFinite(word.end)
    && word.start >= 0 && word.end > word.start && word.start < clip);
  if (!spoken.length) return null;
  const speechStart = Math.min(...spoken.map((word) => word.start));
  const speechEnd = Math.min(clip, Math.max(...spoken.map((word) => word.end)));
  if (!(speechEnd > speechStart)) return null;

  let start = Math.max(0, speechStart - SPEECH_PREROLL_SECONDS);
  if (start < MIN_HEAD_TRIM_SECONDS) start = 0;
  let end = Math.min(clip, speechEnd + (params.finalShot ? FINAL_SPEECH_TAIL_SECONDS : SPEECH_TAIL_SECONDS));
  // Too short to read as a shot: extend the tail first, then the head.
  const minimum = Math.min(MIN_PLAY_SECONDS, clip);
  if (end - start < minimum) end = Math.min(clip, start + minimum);
  if (end - start < minimum) start = Math.max(0, end - minimum);
  return { startSec: round2(start), endSec: round2(end), speechStartSec: round2(speechStart), speechEndSec: round2(speechEnd) };
}

// ---------- A3: shot lengths that fit their lines ----------

function englishOrUnset(language?: string | null): boolean {
  return !language || isEnglish(language);
}

/** Spoken units of a line, counted the way its shot budget counts them. */
export function lineUnits(line: string, language?: string | null): number {
  if (englishOrUnset(language)) return line.replace(/\s+/g, " ").trim().split(" ").filter(Boolean).length;
  return countDialogueUnits(line, language);
}

/** Most units one line may have in a shot of this length (the existing per-language rule). */
export function lineBudget(seconds: number, language?: string | null): number {
  return englishOrUnset(language) ? dialogueWordBudget(seconds) : dialogueBudget(seconds, language);
}

/** Shortest whole-second shot (5–15) whose budget fits the line, or null when even 15s is too short. */
export function secondsForLine(line: string, language?: string | null): number | null {
  const units = lineUnits(line, language);
  for (let seconds = AI_FILM_MIN_SHOT_SECONDS; seconds <= AI_FILM_MAX_SHOT_SECONDS; seconds += 1) {
    if (lineBudget(seconds, language) >= units) return seconds;
  }
  return null;
}

const SENTENCE_BREAK = /(?<=[.!?…。！？])\s*/u;
const CLAUSE_BREAK = /(?<=[,;:،、，；])\s*/u;

/** Split text at `pattern` into the two halves closest to even (by units), or null. */
function splitNearMiddle(line: string, pattern: RegExp, language?: string | null): [string, string] | null {
  const pieces = line.split(pattern).map((piece) => piece.trim()).filter(Boolean);
  if (pieces.length < 2) return null;
  const total = lineUnits(line, language);
  let best: [string, string] | null = null;
  let bestGap = Infinity;
  for (let i = 1; i < pieces.length; i += 1) {
    const first = pieces.slice(0, i).join(" ");
    const gap = Math.abs(lineUnits(first, language) - total / 2);
    if (gap < bestGap) {
      bestGap = gap;
      best = [first, pieces.slice(i).join(" ")];
    }
  }
  return best;
}

/**
 * A line too long for one 15s shot, split into consecutive parts that each
 * fit, preferring sentence ends, then clause breaks, then the middle word
 * (spaced languages only). At most `maxParts`. A line that can't be split
 * cleanly comes back as one part and is trimmed to its shot later, as before.
 */
export function splitLongLine(line: string, language?: string | null, maxParts = 3): string[] {
  const clean = line.replace(/\s+/g, " ").trim();
  if (!clean || secondsForLine(clean, language) !== null || maxParts < 2) return [clean];
  const halves = splitNearMiddle(clean, SENTENCE_BREAK, language)
    ?? splitNearMiddle(clean, CLAUSE_BREAK, language)
    ?? (() => {
      const words = clean.split(" ");
      if (words.length < 4) return null;
      const middle = Math.ceil(words.length / 2);
      return [words.slice(0, middle).join(" "), words.slice(middle).join(" ")] as [string, string];
    })();
  if (!halves) return [clean];
  const [first, second] = halves;
  const left = splitLongLine(first, language, Math.max(1, maxParts - 1));
  const right = splitLongLine(second, language, Math.max(1, maxParts - left.length));
  const parts = [...left, ...right];
  return parts.length <= maxParts ? parts : [clean];
}

/**
 * Natural shot lengths (whole seconds, 5–15):
 * - a dialogue shot gets at least what its line needs;
 * - a silent beat keeps the planner's length.
 * The sum never exceeds `maxTotalSeconds` (the picked 30/60/90). It may be
 * shorter: a short script makes a short film. Over the ceiling, silent beats
 * shrink first, then dialogue shots down to what their lines need, then
 * everything toward 5s (a line that no longer fits is trimmed as before).
 * Throws when the shot count can't fit at all (the caller falls back).
 */
export function naturalShotDurations(shots: ReadonlyArray<{ proposed: number; line: string | null }>,
  maxTotalSeconds: number, language?: string | null): number[] {
  const min = AI_FILM_MIN_SHOT_SECONDS;
  const max = AI_FILM_MAX_SHOT_SECONDS;
  if (!shots.length || shots.length * min > maxTotalSeconds) throw new Error(`${shots.length} shots can't fit ${maxTotalSeconds}s.`);
  const clamp = (value: number) => Math.min(max, Math.max(min, Math.round(value)));
  const needs = shots.map((shot) => (shot.line ? secondsForLine(shot.line, language) ?? max : min));
  const durations = shots.map((shot, i) => {
    const proposed = Number.isFinite(shot.proposed) && shot.proposed > 0 ? clamp(shot.proposed) : min;
    return shot.line ? Math.max(proposed, needs[i]) : proposed;
  });
  let total = durations.reduce((sum, value) => sum + value, 0);
  const shrink = (floor: (i: number) => number, eligible: (i: number) => boolean) => {
    while (total > maxTotalSeconds) {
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
  shrink(() => min, (i) => !shots[i].line);
  shrink((i) => needs[i], (i) => Boolean(shots[i].line));
  shrink(() => min, () => true);
  return durations;
}
