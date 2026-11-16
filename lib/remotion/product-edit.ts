// Relative imports only: lib/remotion is pulled into the Remotion bundle.
import type { TimedWord } from "./v2-effects";

/**
 * UGC product reference, Phase 7 (pure, tested): how the product shows up in
 * the edit of a presenter take.
 *
 * 1. Reframes keep the product in frame: every crop of the take is limited
 *    so the face + product box stays inside the picture.
 * 2. Cutaways: each 3D product shot (or its 2.5D card) replaces the take's
 *    picture for 1.5–3s inside its scene's line, while the take's voice keeps
 *    playing. Never in the first 2.5s (hook on the creator) or the last 2s
 *    (CTA on the creator), never overlapping, at most 30% of the runtime, and
 *    moved over a moment where the held product warped when there is one.
 */

export type NormalizedBox = { x: number; y: number; w: number; h: number };

export type ProductRenderShot = {
  sceneIndex: number;
  videoUrl: string | null;
  fallback: "card" | null;
  durationSeconds: number | null;
  textStart: number;
  textLength: number;
  textTotal: number;
};

export type ProductRenderInput = {
  imageUrl: string;
  name: string;
  endCard: boolean;
  faceBox: NormalizedBox | null;
  productBox: NormalizedBox | null;
  shots: ProductRenderShot[];
  /** Take seconds where the judge saw the held product warp. */
  warpedSeconds: number[];
};

export type ProductCutaway = {
  startFrame: number;
  /** Exclusive. */
  endFrame: number;
  sceneIndex: number;
  videoUrl: string | null;
  card: boolean;
  clipSeconds: number | null;
};

export const CUTAWAY_MIN_SECONDS = 1.5;
export const CUTAWAY_MAX_SECONDS = 3;
export const CARD_SECONDS = 2.2;
export const CUTAWAY_HEAD_SECONDS = 2.5;
export const CUTAWAY_TAIL_SECONDS = 2;
export const CUTAWAY_MAX_SHARE = 0.3;
const CUTAWAY_GAP_SECONDS = 1;
/** Let the line start on the creator before cutting away. */
const CUTAWAY_LEAD_IN_SECONDS = 0.3;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Union of the face and product boxes, or null when either is unknown. */
export function keepInFrameBox(product: Pick<ProductRenderInput, "faceBox" | "productBox"> | null | undefined): NormalizedBox | null {
  const a = product?.faceBox, b = product?.productBox;
  if (!a || !b) return null;
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  const right = Math.max(a.x + a.w, b.x + b.w), bottom = Math.max(a.y + a.h, b.y + b.h);
  return { x: clamp(x, 0, 1), y: clamp(y, 0, 1), w: clamp(right, 0, 1) - clamp(x, 0, 1), h: clamp(bottom, 0, 1) - clamp(y, 0, 1) };
}

/**
 * Largest crop ≤ `wanted` (scaled about the box centre) that keeps `box`
 * inside the picture with a small margin. `transform-origin` at the focal
 * point maps p → f + s(p − f), so each box edge bounds s.
 */
export function reframeKeeping(box: NormalizedBox, wanted: number, margin = 0.04): { scale: number; focalX: number; focalY: number } {
  const fx = clamp(box.x + box.w / 2, 0, 1), fy = clamp(box.y + box.h / 2, 0, 1);
  const bounds: number[] = [wanted];
  const edge = (p: number, f: number) => {
    if (p < f && f > margin) bounds.push((f - margin) / (f - p));
    if (p > f && f < 1 - margin) bounds.push((1 - margin - f) / (p - f));
  };
  edge(box.x, fx); edge(box.x + box.w, fx); edge(box.y, fy); edge(box.y + box.h, fy);
  const scale = Math.max(1, Math.min(...bounds));
  return { scale: Math.round(scale * 1000) / 1000, focalX: Math.round(fx * 1000) / 1000, focalY: Math.round(fy * 1000) / 1000 };
}

type SpokenWord = { start: number; end: number; chars: number };

function spokenWords(words: TimedWord[], timingScale: number): SpokenWord[] {
  return words
    .filter((w) => (w.type === undefined || w.type === "word") && Number.isFinite(w.start) && Number.isFinite(w.end))
    .sort((a, b) => a.start - b.start)
    .map((w) => ({ start: w.start * timingScale, end: w.end * timingScale, chars: Math.max(1, w.text.trim().length) + 1 }));
}

/** Time window of a script line, mapped proportionally (by characters) onto the take's words. */
export function lineWindowSeconds(shot: Pick<ProductRenderShot, "textStart" | "textLength" | "textTotal">, words: SpokenWord[]): { start: number; end: number } | null {
  if (!words.length || !(shot.textTotal > 0)) return null;
  const total = words.reduce((sum, w) => sum + w.chars, 0);
  const at = (fraction: number) => {
    const target = clamp(fraction, 0, 1) * total;
    let seen = 0;
    for (let i = 0; i < words.length; i++) {
      seen += words[i].chars;
      if (seen >= target) return i;
    }
    return words.length - 1;
  };
  const first = at(shot.textStart / shot.textTotal + 1e-9);
  const last = Math.max(first, at((shot.textStart + shot.textLength) / shot.textTotal));
  return { start: words[first].start, end: words[last].end };
}

/** Where each product shot cuts in (frames), after every placement rule. */
export function planProductCutaways(params: {
  product: ProductRenderInput;
  words: TimedWord[];
  totalFrames: number;
  fps: number;
  timingScale?: number;
}): ProductCutaway[] {
  const { product, fps, totalFrames } = params;
  const totalSec = totalFrames / fps;
  const words = spokenWords(params.words, params.timingScale ?? 1);
  const earliest = CUTAWAY_HEAD_SECONDS;
  const latest = totalSec - CUTAWAY_TAIL_SECONDS;
  const budget = totalSec * CUTAWAY_MAX_SHARE;
  const cutaways: ProductCutaway[] = [];
  let used = 0;
  let lastEnd = -Infinity;
  for (const shot of [...product.shots].sort((a, b) => a.sceneIndex - b.sceneIndex)) {
    const card = !shot.videoUrl;
    if (card && shot.fallback !== "card") continue;
    const window = lineWindowSeconds(shot, words);
    if (!window) continue;
    const lineStart = Math.max(window.start + CUTAWAY_LEAD_IN_SECONDS, earliest, lastEnd + CUTAWAY_GAP_SECONDS);
    const lineEnd = Math.min(window.end, latest);
    const clip = card ? CARD_SECONDS : Math.min(CUTAWAY_MAX_SECONDS, shot.durationSeconds ?? CUTAWAY_MAX_SECONDS);
    const length = Math.min(clip, CUTAWAY_MAX_SECONDS, lineEnd - lineStart, budget - used);
    if (!(length >= CUTAWAY_MIN_SECONDS)) continue;
    // Cover a warped moment inside this line when there is one.
    const warp = product.warpedSeconds.find((t) => t >= lineStart && t <= lineEnd);
    const start = warp === undefined ? lineStart : clamp(warp - length / 2, lineStart, lineEnd - length);
    const startFrame = Math.round(start * fps);
    const endFrame = Math.min(totalFrames, Math.round((start + length) * fps));
    if (endFrame - startFrame < Math.round(CUTAWAY_MIN_SECONDS * fps)) continue;
    cutaways.push({ startFrame, endFrame, sceneIndex: shot.sceneIndex, videoUrl: shot.videoUrl, card, clipSeconds: card ? null : shot.durationSeconds });
    used += (endFrame - startFrame) / fps;
    lastEnd = endFrame / fps;
  }
  return cutaways;
}

export type TakePiece = { startFrame: number; endFrame: number; reframe: { scale: number; focalX: number; focalY: number } };
export type EditPiece = ({ kind: "take" } & TakePiece) | ({ kind: "cutaway" } & ProductCutaway);

/**
 * Splice cutaways into the take's camera shots. A take sliver shorter than
 * `minFrames` left between cuts is given to the neighbouring cutaway, so no
 * flash frames appear. Pieces stay contiguous and cover [0, totalFrames).
 */
export function spliceCutaways(shots: TakePiece[], cutaways: ProductCutaway[], minFrames: number): EditPiece[] {
  const pieces: EditPiece[] = [];
  for (const shot of shots) {
    let cursor = shot.startFrame;
    for (const cut of cutaways) {
      if (cut.endFrame <= cursor || cut.startFrame >= shot.endFrame) continue;
      if (cut.startFrame > cursor) pieces.push({ kind: "take", ...shot, startFrame: cursor, endFrame: cut.startFrame });
      cursor = Math.max(cursor, Math.min(shot.endFrame, cut.endFrame));
    }
    if (cursor < shot.endFrame) pieces.push({ kind: "take", ...shot, startFrame: cursor, endFrame: shot.endFrame });
  }
  for (const cut of cutaways) pieces.push({ kind: "cutaway", ...cut });
  pieces.sort((a, b) => a.startFrame - b.startFrame || (a.kind === "cutaway" ? -1 : 1));
  // Merge slivers into the adjacent cutaway (or the previous piece).
  const out: EditPiece[] = [];
  for (const piece of pieces) {
    const previous = out.at(-1);
    if (previous && piece.kind === "take" && piece.endFrame - piece.startFrame < minFrames && previous.kind === "cutaway") {
      previous.endFrame = piece.endFrame;
      continue;
    }
    if (previous && previous.kind === "take" && previous.endFrame - previous.startFrame < minFrames && piece.kind === "cutaway") {
      piece.startFrame = previous.startFrame;
      out.pop();
    }
    out.push({ ...piece });
  }
  return out;
}
