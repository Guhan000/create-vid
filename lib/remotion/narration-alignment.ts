import type { VideoGenerationTranscript } from "../types/database";

export type NarrationSegment = { index: number; text: string };
export type NarrationAlignment = {
  method: "matched" | "estimated";
  reason: "matched" | "missing_words" | "invalid_timestamps" | "low_coverage" | "ambiguous_boundary" | "input_limit" | "disabled";
  coverage: number;
  sourceDurationSeconds: number;
  segments: { index: number; startSec: number; endSec: number }[];
};
type TimedToken = { text: string; start: number; end: number };

function tokens(text: string): string[] {
  const normalized = text.normalize("NFKC").toLowerCase().replace(/[’']/gu, "");
  const result: string[] = [];
  for (const part of new Intl.Segmenter("und", { granularity: "word" }).segment(normalized)) {
    if (!part.isWordLike) continue;
    // CJK providers use different word segmentation. Retain original word timestamps
    // even when matching individual characters; never invent intra-word timestamps.
    if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(part.segment)) result.push(...Array.from(part.segment));
    else result.push(part.segment);
  }
  return result;
}

export function narrationSourceDuration(transcript: VideoGenerationTranscript): number {
  const lastWord = transcript.words.reduce((max, word) =>
    Number.isFinite(word.end) && word.end > max ? word.end : max, 0);
  const reported = transcript.audioDurationSecs;
  return reported && Number.isFinite(reported) && reported > 0 ? reported : lastWord;
}

/** Bounded, monotonic exact-token LCS tolerates STT insertions/omissions. */
function matchTokens(expected: string[], actual: TimedToken[]): Map<number, number> {
  const width = actual.length + 1;
  const table = new Uint16Array((expected.length + 1) * width);
  for (let i = expected.length - 1; i >= 0; i--) {
    for (let j = actual.length - 1; j >= 0; j--) {
      table[i * width + j] = expected[i] === actual[j].text
        ? 1 + table[(i + 1) * width + j + 1]
        : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  const matches = new Map<number, number>();
  let i = 0, j = 0;
  while (i < expected.length && j < actual.length) {
    if (expected[i] === actual[j].text) matches.set(i++, j++);
    else if (table[(i + 1) * width + j] > table[i * width + j + 1]) i++;
    else j++;
  }
  return matches;
}

const OVERLAP_TOLERANCE_SECONDS = 0.05;
const END_TOLERANCE_SECONDS = 0.1;

/** Pure shared implementation for Worker clip budgets, persisted diagnostics and rendering. */
export function alignNarrationSegments(segments: NarrationSegment[], transcript: VideoGenerationTranscript): NarrationAlignment {
  const duration = narrationSourceDuration(transcript);
  const parts = segments.map((segment) => tokens(segment.text));
  const expected = parts.flat();
  let previousEnd = 0;
  let invalid = false;
  const actual: TimedToken[] = [];
  for (const word of transcript.words) {
    if (word.type !== "word") continue;
    // STT jitter of a few tens of milliseconds (a slight overlap, a last word
    // ending just past the reported duration) is clamped, matching the 50 ms
    // tolerance the quality preflight uses. Larger disorder is still rejected.
    if (!Number.isFinite(word.start) || !Number.isFinite(word.end) || word.start < 0
      || word.end > duration + END_TOLERANCE_SECONDS
      || word.start < previousEnd - OVERLAP_TOLERANCE_SECONDS) { invalid = true; continue; }
    const start = Math.max(word.start, previousEnd);
    const end = Math.min(word.end, duration);
    // Zero-length tokens carry no timing evidence; skip them rather than
    // discarding every timestamp in the narration.
    if (end <= start) continue;
    previousEnd = end;
    for (const text of tokens(word.text)) actual.push({ text, start, end });
  }
  const fallback = (reason: NarrationAlignment["reason"], coverage = 0): NarrationAlignment => {
    const weights = parts.map((part) => Math.max(1, part.length));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    let used = 0;
    const boundaries = [0];
    for (let i = 0; i < segments.length - 1; i++) { used += weights[i]; boundaries.push(duration * used / total); }
    boundaries.push(duration);
    // Snap estimates to distinct word starts where possible. Proportional guesses
    // are always labelled estimated, even when they land on a measured timestamp.
    const starts = [...new Set(actual.map((word) => word.start))].filter((start) => start > 0 && start < duration);
    if (!invalid && starts.length >= segments.length - 1) {
      let cursor = 0;
      for (let i = 1; i < segments.length; i++) {
        const max = starts.length - (segments.length - i);
        let best = cursor;
        for (let j = cursor; j <= max; j++) if (Math.abs(starts[j] - boundaries[i]) < Math.abs(starts[best] - boundaries[i])) best = j;
        boundaries[i] = starts[best]; cursor = best + 1;
      }
    }
    return { method: "estimated", reason, coverage, sourceDurationSeconds: duration,
      segments: segments.map((segment, i) => ({ index: segment.index, startSec: boundaries[i], endSec: boundaries[i + 1] })) };
  };
  // This pure alignment helper also runs inside the Cloudflare Workflow, where
  // Node's `process` global does not exist unless Node compatibility is enabled.
  if (typeof process !== "undefined" && process.env.VIDEO_EXACT_ALIGNMENT_ENABLED === "false") return fallback("disabled");
  if (!segments.length) return fallback("missing_words");
  if (invalid) return fallback("invalid_timestamps");
  if (!actual.length || parts.some((part) => !part.length)) return fallback("missing_words");
  if (expected.length > 2000 || actual.length > 2000 || (expected.length + 1) * (actual.length + 1) > 1_000_000) return fallback("input_limit");
  const matches = matchTokens(expected, actual);
  const coverage = matches.size / Math.max(expected.length, actual.length);
  if (coverage < 0.75) return fallback("low_coverage", coverage);
  const boundaries = [0];
  let offset = 0;
  for (let i = 0; i < parts.length; i++) {
    let count = 0;
    for (let j = offset; j < offset + parts[i].length; j++) if (matches.has(j)) count++;
    if (count / parts[i].length < 0.65) return fallback("low_coverage", coverage);
    if (i > 0) {
      const left = matches.get(offset - 1), right = matches.get(offset);
      if (left === undefined || right === undefined || actual[left].end > actual[right].start
        || actual[right].start <= boundaries[boundaries.length - 1] || actual[right].start >= duration) return fallback("ambiguous_boundary", coverage);
      boundaries.push(actual[right].start);
    }
    offset += parts[i].length;
  }
  boundaries.push(duration);
  return { method: "matched", reason: "matched", coverage, sourceDurationSeconds: duration,
    segments: segments.map((segment, i) => ({ index: segment.index, startSec: boundaries[i], endSec: boundaries[i + 1] })) };
}
