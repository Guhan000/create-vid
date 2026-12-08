/**
 * Timeline edits (R4 · E1): pure functions on an EDL, the only way the
 * editor changes a timeline. Each takes an EDL and returns a new one that
 * is still valid:
 * - the main track (clips and graphics) plays back to back, no gaps
 * - the video's length is recomputed, the music runs to the end
 * - overlays, lines, captions and speech windows follow their clip ("linked")
 * - the end card stays last
 *
 * Runs in the browser (the editor) and on the server (save checks, the
 * engine's swap of a remade clip), so no server imports. Bad input throws
 * EdlEditError with a message for people.
 */
import { EDL_SIZES, type Edl, type EdlAspect, type EdlAudio, type EdlCaptionPosition, type EdlCaptionSize, type EdlCaptionStyle, type EdlCard, type EdlClip, type EdlClipType, type EdlFit, type EdlMotion, type EdlOverlay, type EdlOverlayKind, type EdlSpeech, type EdlWord } from "../engine/edl-types";
import { checkTemplate, templateHeadline, type PlanTemplate } from "../engine/templates";

export class EdlEditError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EdlEditError";
  }
}

export const MIN_CLIP_SECONDS = 0.5;
export const MAX_CLIP_SECONDS = 60;
export const MAX_VIDEO_SECONDS = 3600;
export const MAX_MAIN_ITEMS = 200;
export const MIN_OVERLAY_SECONDS = 0.3;
export const EDL_ASPECTS: EdlAspect[] = ["9:16", "16:9", "1:1", "4:5"];

export type EditOpts = { linked?: boolean };
type PlanLike = { beats: { id: string; source: string; narration?: string; summary?: string }[] };

/** One item on the main track: a clip or a graphic card (never the end card). */
export type MainItem = { id: string; kind: "clip" | "card"; from: number; length: number; clip?: EdlClip; card?: EdlCard };

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const clone = (edl: Edl): Edl => JSON.parse(JSON.stringify(edl)) as Edl;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

const clipLength = (c: EdlClip) => r3(c.seconds + (c.hold ?? 0));
/** A video clip (not a still, not a looping stock clip): its picture can run out. */
const isVideo = (c: EdlClip) => c.kind !== "image" && !c.loop;

export function mainTrack(edl: Edl): MainItem[] {
  const items: MainItem[] = [
    ...edl.clips.map((c) => ({ id: c.id, kind: "clip" as const, from: c.from, length: clipLength(c), clip: c })),
    ...edl.cards.filter((c) => c.kind !== "end").map((c) => ({ id: c.id, kind: "card" as const, from: c.from, length: c.seconds, card: c })),
  ];
  return items.sort((a, b) => a.from - b.from || (a.kind === b.kind ? 0 : a.kind === "clip" ? -1 : 1));
}

export function clipTypeOf(item: MainItem): EdlClipType {
  if (item.card) return "graphic";
  const c = item.clip!;
  return c.type ?? (c.kind === "image" ? "still" : c.loop ? "stock" : "ai");
}

/** A new id not used by anything in the EDL. */
export function freshId(edl: Edl, prefix: string): string {
  const used = new Set([...edl.clips.map((c) => c.id), ...edl.cards.map((c) => c.id), ...edl.overlays.map((o) => o.id), ...edl.audio.map((a) => a.id)]);
  const base = prefix.replace(/[^a-z0-9-]/gi, "").slice(0, 24) || "x";
  for (let i = 1; ; i++) if (!used.has(`${base}-${i}`)) return `${base}-${i}`;
}

function itemAt(items: MainItem[], t: number): MainItem | undefined {
  return items.find((i) => t >= i.from - 0.001 && t < i.from + i.length - 0.001) ?? (t >= 0 && items.length ? items[items.length - 1] : undefined);
}

function find(edl: Edl, id: string): MainItem {
  const item = mainTrack(edl).find((i) => i.id === id);
  if (!item) throw new EdlEditError("That clip isn't on the timeline any more.");
  return item;
}

// ----------------------------------------------------------------- normalize
/**
 * Fills in what the editor needs on an older timeline (R1–R3): each clip's
 * beat and type, each overlay, line, caption word and speech window's clip,
 * the narration's text and length, the source shape. Idempotent.
 */
export function normalizeEdl(input: Edl, plan?: PlanLike | null): Edl {
  const edl = clone(input);
  const beats = new Map((plan?.beats ?? []).map((b) => [b.id, b]));
  for (const c of edl.clips) {
    if (!c.beatId && beats.has(c.id)) c.beatId = c.id;
    if (!c.type) {
      const src = c.beatId ? beats.get(c.beatId)?.source : undefined;
      c.type = src === "still" || c.kind === "image" ? "still" : src === "stock" || c.loop ? "stock" : "ai";
    }
    // A video's own length; older timelines played every clip from 0 for its slot.
    if (isVideo(c) && !finite(c.sourceSeconds)) c.sourceSeconds = r3(c.trimStart + c.seconds);
  }
  for (const c of edl.cards) if (c.kind !== "end" && !c.beatId && beats.has(c.id)) c.beatId = c.id;
  edl.source ??= { aspect: edl.aspect };
  edl.fit ??= "crop";
  const items = mainTrack(edl);
  const ownerOf = (id: string, t: number) => items.find((i) => id.startsWith(`${i.id}-`))?.id ?? itemAt(items, t)?.id;
  for (const o of edl.overlays) {
    o.clipId ??= ownerOf(o.id, o.from);
    o.lane ??= 0;
  }
  for (const o of edl.overlays) {
    if (o.lane === 0 && edl.overlays.some((x) => x !== o && x.lane === 0 && x.from < o.until && o.from < x.until && edl.overlays.indexOf(x) < edl.overlays.indexOf(o))) o.lane = 1;
  }
  const narration = edl.audio.filter((a) => a.kind === "narration").sort((a, b) => a.from - b.from);
  for (const a of edl.audio) if (a.kind !== "music") a.clipId ??= ownerOf(a.id, a.from);
  // Each narration line's end: its own length, else the speech window it starts in.
  const lineEnd = (a: EdlAudio) => {
    if (finite(a.duration)) return a.from + a.duration;
    const w = edl.duck.find(([s, e]) => a.from >= s - 0.01 && a.from <= e);
    return w ? w[1] - 0.2 : a.from;
  };
  for (const [i, a] of narration.entries()) {
    if (!a.text && a.clipId) {
      const beat = beats.get(edl.clips.find((c) => c.id === a.clipId)?.beatId ?? a.clipId);
      if (beat?.narration?.trim()) a.text = beat.narration.trim();
    }
    if (!finite(a.duration)) {
      const end = lineEnd(a);
      if (end > a.from) a.duration = r3(end - a.from);
    }
    const next = narration[i + 1]?.from ?? Infinity;
    for (const w of edl.captions.words) {
      if (w.line || w.start < a.from - 0.05 || w.start >= next || w.start > lineEnd(a) + 0.05) continue;
      w.line = a.id;
      w.clipId ??= a.clipId;
    }
  }
  for (const w of edl.captions.words) w.clipId ??= itemAt(items, w.start)?.id;
  if (!edl.speech) {
    edl.speech = edl.duck.map(([start, end]) => {
      const line = narration.find((a) => a.from >= start - 0.01 && a.from <= end);
      return { start, end, ...(line?.clipId ? { clipId: line.clipId } : itemAt(items, start + 0.2) ? { clipId: itemAt(items, start + 0.2)!.id } : {}), ...(line ? { line: line.id } : {}) };
    });
  }
  return edl;
}

// -------------------------------------------------------------------- layout
type Children = { overlays: EdlOverlay[]; audio: EdlAudio[]; words: EdlWord[]; speech: EdlSpeech[] };
function owned(edl: Edl, id: string): Children {
  return {
    overlays: edl.overlays.filter((o) => o.clipId === id),
    audio: edl.audio.filter((a) => a.kind !== "music" && a.clipId === id),
    words: edl.captions.words.filter((w) => w.clipId === id),
    speech: (edl.speech ?? []).filter((s) => s.clipId === id),
  };
}

function shift(ch: Children, d: number) {
  if (!d) return;
  for (const o of ch.overlays) {
    o.from = r3(o.from + d);
    o.until = r3(o.until + d);
  }
  for (const a of ch.audio) a.from = r3(a.from + d);
  for (const w of ch.words) {
    w.start = r3(w.start + d);
    w.end = r3(w.end + d);
  }
  for (const s of ch.speech) {
    s.start = r3(s.start + d);
    s.end = r3(s.end + d);
  }
}

/** Merge overlapping windows (no padding: speech windows already carry it). */
function merge(windows: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (const w of [...windows].sort((a, b) => a[0] - b[0])) {
    const last = out[out.length - 1];
    if (last && w[0] <= last[1]) last[1] = Math.max(last[1], w[1]);
    else out.push([w[0], w[1]]);
  }
  return out.map(([a, b]) => [r3(a), r3(b)]);
}

/**
 * Lays the main track out back to back in `order`; with `linked`, each
 * item's overlays, lines, words and speech move by as much as it did. Then
 * the end card goes last, the length and music are recomputed, and anything
 * past the end is cut.
 */
function relayout(edl: Edl, order: string[], linked = true): Edl {
  const items = new Map(mainTrack(edl).map((i) => [i.id, i]));
  if (order.length !== items.size || order.some((id) => !items.has(id))) throw new EdlEditError("The timeline changed under that edit. Try again.");
  if (!order.length) throw new EdlEditError("A video needs at least one clip.");
  if (order.length > MAX_MAIN_ITEMS) throw new EdlEditError(`A video can have up to ${MAX_MAIN_ITEMS} clips.`);
  const moves: [string, number][] = [];
  let t = 0;
  for (const id of order) {
    const item = items.get(id)!;
    const d = r3(t - item.from);
    if (item.clip) item.clip.from = r3(t);
    else item.card!.from = r3(t);
    if (d) moves.push([id, d]);
    t = r3(t + item.length);
  }
  // Children move after every item has its place (an owner's children never move twice).
  if (linked) {
    const groups = moves.map(([id, d]) => [owned(edl, id), d] as const);
    for (const [ch, d] of groups) shift(ch, d);
  }
  const end = edl.cards.find((c) => c.kind === "end");
  if (end) {
    end.from = t;
    t = r3(t + end.seconds);
  }
  if (t > MAX_VIDEO_SECONDS) throw new EdlEditError("A video can be up to an hour long.");
  edl.seconds = t;
  edl.clips.sort((a, b) => a.from - b.from);
  edl.cards.sort((a, b) => (a.kind === "end" ? 1 : b.kind === "end" ? -1 : a.from - b.from));
  // Nothing outlives the video.
  edl.overlays = edl.overlays
    .filter((o) => o.from < t - 0.05)
    .map((o) => ({ ...o, from: Math.max(0, o.from), until: r3(Math.min(o.until, t)) }))
    .filter((o) => o.until - o.from >= 0.1)
    .sort((a, b) => a.from - b.from);
  edl.audio = edl.audio.filter((a) => a.kind === "music" || (a.from < t - 0.05 && a.from > -0.05)).map((a) => (a.kind === "music" ? { ...a, from: 0, seconds: t } : a));
  edl.captions.words = edl.captions.words.filter((w) => w.start < t && w.start >= -0.01).sort((a, b) => a.start - b.start);
  edl.speech = (edl.speech ?? []).filter((s) => s.start < t && s.end > 0).map((s) => ({ ...s, start: r3(Math.max(0, s.start)), end: r3(Math.min(s.end, t)) }));
  edl.duck = merge(edl.speech.map((s) => [s.start, s.end]));
  return edl;
}

const orderOf = (edl: Edl) => mainTrack(edl).map((i) => i.id);
/** Lays the timeline out again as it is (after a direct change). */
export function settle(edl: Edl, opts: EditOpts = {}): Edl {
  return relayout(clone(edl), orderOf(edl), opts.linked ?? true);
}

// --------------------------------------------------------------- main track
export function reorderClip(input: Edl, id: string, toIndex: number, opts: EditOpts = {}): Edl {
  const edl = clone(input);
  const order = orderOf(edl).filter((x) => x !== id);
  if (order.length === orderOf(edl).length) throw new EdlEditError("That clip isn't on the timeline any more.");
  order.splice(clamp(Math.round(toIndex), 0, order.length), 0, id);
  return relayout(edl, order, opts.linked ?? true);
}

/**
 * Trims one end of a clip by `delta` seconds: at the start, positive cuts
 * and negative brings back (a video only as far as it was cut); at the end,
 * positive lengthens and negative shortens. A video lengthened past its own
 * picture holds its last frame.
 */
export function trimClip(input: Edl, id: string, edge: "start" | "end", delta: number, opts: EditOpts = {}): Edl {
  if (!finite(delta)) throw new EdlEditError("Trim by a number of seconds.");
  const edl = clone(input);
  const item = find(edl, id);
  const linked = opts.linked ?? true;
  if (item.card) {
    const len = clamp(r3(item.card.seconds + (edge === "end" ? delta : -delta)), MIN_CLIP_SECONDS, MAX_CLIP_SECONDS);
    item.card.seconds = len;
    return relayout(edl, orderOf(edl), linked);
  }
  const c = item.clip!;
  if (edge === "start") {
    let d = delta;
    if (isVideo(c)) d = Math.max(d, -c.trimStart);
    d = Math.min(d, c.seconds - MIN_CLIP_SECONDS);
    if (!isVideo(c)) d = Math.max(d, -(MAX_CLIP_SECONDS - clipLength(c)));
    d = r3(d);
    if (!d) return relayout(edl, orderOf(edl), linked);
    if (isVideo(c)) c.trimStart = r3(c.trimStart + d);
    c.seconds = r3(c.seconds - d);
    if (linked) {
      // What was said in the clip moves with its picture; the cut part goes.
      const ch = owned(edl, id);
      const start = c.from;
      const stop = r3(c.from + c.seconds);
      for (const a of ch.audio.filter((x) => x.kind === "voice" || x.kind === "sfx")) {
        a.trimStart = r3(Math.max(0, (a.trimStart ?? 0) + d));
        if (finite(a.seconds)) a.seconds = r3(Math.max(0.1, a.seconds - d));
      }
      edl.captions.words = edl.captions.words.flatMap((w) => {
        if (w.clipId !== id || w.line) return [w];
        const s = r3(w.start - d);
        return s < start - 0.01 || s >= stop ? [] : [{ ...w, start: s, end: r3(Math.min(w.end - d, stop)) }];
      });
      edl.speech = (edl.speech ?? []).flatMap((s) => {
        if (s.clipId !== id || s.line) return [s];
        const a = r3(Math.max(start, s.start - d));
        const b = r3(s.end - d);
        return b - a < 0.1 ? [] : [{ ...s, start: a, end: b }];
      });
    }
    return relayout(edl, orderOf(edl), linked);
  }
  const len = clamp(r3(clipLength(c) + delta), MIN_CLIP_SECONDS, MAX_CLIP_SECONDS);
  if (isVideo(c)) {
    const picture = Math.max(MIN_CLIP_SECONDS, r3((c.sourceSeconds ?? c.trimStart + c.seconds) - c.trimStart));
    c.seconds = r3(Math.min(len, picture));
    const hold = r3(len - c.seconds);
    if (hold > 0.001) c.hold = hold;
    else delete c.hold;
  } else {
    c.seconds = len;
    delete c.hold;
  }
  if (linked) {
    const stop = r3(c.from + c.seconds);
    for (const a of owned(edl, id).audio.filter((x) => x.kind === "voice" || x.kind === "sfx")) if (finite(a.seconds)) a.seconds = r3(Math.max(0.1, Math.min(a.seconds, stop - a.from)));
    edl.captions.words = edl.captions.words.filter((w) => w.clipId !== id || w.line || w.start < stop);
  }
  return relayout(edl, orderOf(edl), linked);
}

/** Splits the clip under `at` (timeline seconds) into two. Its own speech, lines and overlays after the cut go with the second half. */
export function splitClip(input: Edl, at: number, opts: EditOpts = {}): Edl {
  const edl = clone(input);
  const items = mainTrack(edl);
  const item = items.find((i) => at > i.from && at < i.from + i.length);
  if (!item) throw new EdlEditError("Put the playhead over a clip to split it.");
  const cut = r3(at - item.from);
  if (cut < MIN_CLIP_SECONDS || item.length - cut < MIN_CLIP_SECONDS) throw new EdlEditError("Too close to the clip's edge to split.");
  const newId = freshId(edl, item.id.replace(/-\d+$/, ""));
  if (item.card) {
    const first = item.card;
    const second: EdlCard = { ...JSON.parse(JSON.stringify(first)), id: newId, from: r3(at), seconds: r3(first.seconds - cut) };
    first.seconds = cut;
    if (first.template?.words?.length) {
      const words = first.template.words;
      first.template.words = words.filter((w) => w.start < cut).map((w) => ({ ...w, end: Math.min(w.end, cut) }));
      second.template!.words = words.filter((w) => w.start >= cut).map((w) => ({ ...w, start: r3(w.start - cut), end: r3(w.end - cut) }));
    }
    edl.cards.push(second);
  } else {
    const first = item.clip!;
    if (cut >= first.seconds) throw new EdlEditError("That part holds the clip's last frame. Split inside the clip.");
    const second: EdlClip = { ...first, id: newId, from: r3(at), seconds: r3(first.seconds - cut), trimStart: isVideo(first) ? r3(first.trimStart + cut) : first.trimStart, transitionIn: "cut" };
    first.seconds = cut;
    delete first.hold;
    edl.clips.push(second);
    // A converted voice (or its effects) under the clip is cut in two as well.
    for (const a of edl.audio.filter((x) => x.clipId === item.id && (x.kind === "voice" || x.kind === "sfx"))) {
      const into = r3(at - a.from);
      if (into <= 0 || (finite(a.seconds) && into >= a.seconds)) continue;
      edl.audio.push({ ...a, id: freshId(edl, `${newId}-${a.kind}`), from: r3(at), trimStart: r3((a.trimStart ?? 0) + into), ...(finite(a.seconds) ? { seconds: r3(a.seconds - into) } : {}), clipId: newId });
      a.seconds = into;
    }
  }
  for (const o of edl.overlays) if (o.clipId === item.id && o.from >= at) o.clipId = newId;
  for (const a of edl.audio) if (a.clipId === item.id && a.from >= at && a.kind === "narration") a.clipId = newId;
  for (const w of edl.captions.words) if (w.clipId === item.id && w.start >= at) w.clipId = newId;
  for (const s of edl.speech ?? []) if (s.clipId === item.id && s.start >= at) s.clipId = newId;
  return relayout(edl, orderOf(edl), opts.linked ?? true);
}

/** A copy right after the clip, with its overlays and what is said in it (not the narration, which would be heard twice). */
export function duplicateClip(input: Edl, id: string, opts: EditOpts = {}): Edl {
  const edl = clone(input);
  const item = find(edl, id);
  const newId = freshId(edl, id.replace(/-\d+$/, ""));
  const d = item.length;
  if (item.card) edl.cards.push({ ...JSON.parse(JSON.stringify(item.card)), id: newId, from: r3(item.from + d) });
  else edl.clips.push({ ...JSON.parse(JSON.stringify(item.clip)), id: newId, from: r3(item.from + d), transitionIn: "cut" });
  const ch = owned(edl, id);
  const order = orderOf(edl).filter((x) => x !== newId);
  order.splice(order.indexOf(id) + 1, 0, newId);
  // Lay out first (the copy pushes the rest along), then add the copy's children at its place.
  const laid = relayout(edl, order, opts.linked ?? true);
  const at = laid.clips.find((c) => c.id === newId)?.from ?? laid.cards.find((c) => c.id === newId)!.from;
  const off = r3(at - item.from);
  ch.overlays.forEach((o, i) => laid.overlays.push({ ...o, id: freshId(laid, `${newId}-o${i}`), clipId: newId, from: r3(o.from + off), until: r3(o.until + off) }));
  for (const a of ch.audio.filter((x) => x.kind === "voice" || x.kind === "sfx")) laid.audio.push({ ...a, id: freshId(laid, `${newId}-${a.kind}`), clipId: newId, from: r3(a.from + off) });
  for (const w of ch.words.filter((x) => !x.line)) laid.captions.words.push({ ...w, clipId: newId, start: r3(w.start + off), end: r3(w.end + off) });
  for (const s of ch.speech.filter((x) => !x.line)) laid.speech!.push({ ...s, clipId: newId, start: r3(s.start + off), end: r3(s.end + off) });
  return relayout(laid, orderOf(laid), false);
}

/** Removes a clip and closes the gap. Linked: its overlays, lines and captions go too; otherwise they stay where they are. */
export function deleteClip(input: Edl, id: string, opts: EditOpts = {}): Edl {
  const edl = clone(input);
  find(edl, id);
  if (mainTrack(edl).length <= 1) throw new EdlEditError("A video needs at least one clip.");
  const linked = opts.linked ?? true;
  edl.clips = edl.clips.filter((c) => c.id !== id);
  edl.cards = edl.cards.filter((c) => c.id !== id);
  if (linked) {
    edl.overlays = edl.overlays.filter((o) => o.clipId !== id);
    edl.audio = edl.audio.filter((a) => a.kind === "music" || a.clipId !== id);
    edl.captions.words = edl.captions.words.filter((w) => w.clipId !== id);
    edl.speech = (edl.speech ?? []).filter((s) => s.clipId !== id);
  } else {
    for (const x of [...edl.overlays, ...edl.audio, ...edl.captions.words, ...(edl.speech ?? [])]) if (x.clipId === id) delete x.clipId;
  }
  if (edl.captions.hidden) edl.captions.hidden = edl.captions.hidden.filter((h) => h !== id);
  return relayout(edl, orderOf(edl), linked);
}

export type ClipSpec =
  | { kind: "graphic"; template: unknown; seconds?: number }
  | { kind: "still"; src: string | null; seconds?: number; motion?: EdlMotion; beatId?: string; label?: string }
  | { kind: "stock"; src: string; sourceSeconds: number; seconds?: number }
  | { kind: "upload"; src: string; media: "video" | "image"; sourceSeconds?: number; seconds?: number }
  | { kind: "ai"; beatId: string; seconds: number; label: string };

/** Adds a clip at main-track position `index` (0 = first). `id` is optional (freshId otherwise). */
export function addClip(input: Edl, index: number, spec: ClipSpec, id?: string): Edl {
  const edl = clone(input);
  const newId = id && /^[a-z0-9-]{1,40}$/i.test(id) && !mainTrack(edl).some((i) => i.id === id) ? id : freshId(edl, spec.kind);
  const len = (n: number | undefined, fallback: number) => clamp(r3(finite(n) ? n : fallback), MIN_CLIP_SECONDS, MAX_CLIP_SECONDS);
  const base = { id: newId, from: edl.seconds, trimStart: 0, transitionIn: "cut" as const };
  if (spec.kind === "graphic") {
    const checked = checkTemplate(spec.template);
    if (!checked.ok) throw new EdlEditError(`That graphic doesn't fit: ${checked.reason}`);
    const theme = edl.cards.find((c) => c.template)?.template;
    edl.cards.push({
      id: newId,
      kind: "template",
      text: templateText(checked.template),
      from: edl.seconds,
      seconds: len(spec.seconds, 3),
      template: { id: checked.template.id, props: checked.template.props as Record<string, unknown>, theme: theme?.theme ?? checked.template.theme ?? "dark", ...(theme?.color ? { color: theme.color } : {}) },
    });
  } else if (spec.kind === "still") {
    edl.clips.push({ ...base, kind: "image", type: "still", src: spec.src, seconds: len(spec.seconds, 4), volume: 0, motion: spec.motion ?? "push-in", ...(spec.beatId ? { beatId: spec.beatId } : {}), ...(spec.src ? {} : { label: spec.label ?? "New picture" }) });
  } else if (spec.kind === "stock") {
    const own = Math.max(0.5, spec.sourceSeconds);
    const seconds = len(spec.seconds, Math.min(own, 6));
    edl.clips.push({ ...base, type: "stock", src: spec.src, seconds, volume: 0, ...(own + 0.05 < seconds ? { loop: true } : {}), sourceSeconds: r3(own) });
  } else if (spec.kind === "upload") {
    if (spec.media === "image") edl.clips.push({ ...base, kind: "image", type: "upload", src: spec.src, seconds: len(spec.seconds, 4), volume: 0, motion: "push-in" });
    else {
      const own = clamp(r3(spec.sourceSeconds ?? 5), MIN_CLIP_SECONDS, MAX_CLIP_SECONDS);
      edl.clips.push({ ...base, type: "upload", src: spec.src, seconds: Math.min(own, len(spec.seconds, own)), volume: 1, sourceSeconds: own });
    }
  } else {
    edl.clips.push({ ...base, type: "ai", src: null, seconds: len(spec.seconds, 5), volume: 1, beatId: spec.beatId, label: spec.label });
  }
  const order = orderOf(edl).filter((x) => x !== newId);
  order.splice(clamp(Math.round(index), 0, order.length), 0, newId);
  return relayout(edl, order, true);
}

const templateText = (t: PlanTemplate) => templateHeadline(t);

/** New words for a graphic card (the same checks as a plan's graphic): its props, or a title card's text. */
export function editCard(input: Edl, id: string, template: unknown): Edl {
  const edl = clone(input);
  const card = edl.cards.find((c) => c.id === id && c.kind !== "end");
  if (!card) throw new EdlEditError("That graphic isn't on the timeline any more.");
  if (card.kind === "title") {
    const text = typeof template === "string" ? template.trim() : "";
    if (!text || text.length > 120) throw new EdlEditError("A title needs 1 to 120 characters.");
    card.text = text;
    return edl;
  }
  const checked = checkTemplate({ id: card.template?.id, props: template });
  if (!checked.ok) throw new EdlEditError(`That graphic doesn't fit: ${checked.reason}`);
  card.template = { ...card.template!, props: checked.template.props as Record<string, unknown> };
  card.text = templateText(checked.template);
  return edl;
}

/** The camera move over a still. */
export function setMotion(input: Edl, id: string, motion: EdlMotion): Edl {
  const edl = clone(input);
  const c = edl.clips.find((x) => x.id === id && x.kind === "image");
  if (!c) throw new EdlEditError("Only pictures have a camera move.");
  if (motion === "parallax" && !c.layer) throw new EdlEditError("This picture has no cut-out for depth.");
  c.motion = motion;
  return edl;
}

export type ClipSource = { src: string; kind?: "video" | "image"; sourceSeconds?: number; layer?: string; motion?: EdlMotion; type?: EdlClipType };

/**
 * A new picture in a clip's place (E-D3: another version, or a clip made
 * again): same position and length. A shorter video holds its last frame
 * to fill the slot; a longer one is cut.
 */
export function swapClipSource(input: Edl, id: string, source: ClipSource): Edl {
  const edl = clone(input);
  const c = edl.clips.find((x) => x.id === id);
  if (!c) throw new EdlEditError("That clip isn't on the timeline any more.");
  const length = clipLength(c);
  c.src = source.src;
  delete c.label;
  if (source.type) c.type = source.type;
  if (source.kind === "image") {
    c.kind = "image";
    c.motion = source.motion ?? c.motion ?? "push-in";
    if (source.layer) c.layer = source.layer;
    else delete c.layer;
    if (c.motion === "parallax" && !c.layer) c.motion = "push-in";
    c.seconds = length;
    c.trimStart = 0;
    delete c.hold;
    delete c.loop;
    delete c.sourceSeconds;
    return edl;
  }
  delete c.kind;
  delete c.motion;
  delete c.layer;
  const own = finite(source.sourceSeconds) && source.sourceSeconds > 0 ? r3(source.sourceSeconds) : r3(c.trimStart + c.seconds);
  c.sourceSeconds = own;
  if (c.loop || c.type === "stock") {
    c.trimStart = 0;
    c.seconds = length;
    delete c.hold;
    if (own + 0.05 < length) c.loop = true;
    else delete c.loop;
    return edl;
  }
  c.trimStart = Math.min(c.trimStart, Math.max(0, r3(own - MIN_CLIP_SECONDS)));
  c.seconds = r3(Math.min(length, own - c.trimStart));
  const hold = r3(length - c.seconds);
  if (hold > 0.001) c.hold = hold;
  else delete c.hold;
  return edl;
}

/** Clip sound: the clip's own, or its converted voice when it has one. 0 mutes. */
export function setClipVolume(input: Edl, id: string, volume: number): Edl {
  const edl = clone(input);
  const c = edl.clips.find((x) => x.id === id);
  if (!c) throw new EdlEditError("That clip isn't on the timeline any more.");
  const v = r3(clamp(finite(volume) ? volume : 1, 0, 2));
  const voice = edl.audio.filter((a) => a.clipId === id && a.kind === "voice");
  if (voice.length) for (const a of voice) a.volume = v;
  else c.volume = v;
  return edl;
}

export function setAudioVolume(input: Edl, audioId: string, volume: number): Edl {
  const edl = clone(input);
  const a = edl.audio.find((x) => x.id === audioId);
  if (!a) throw new EdlEditError("That sound isn't on the timeline any more.");
  a.volume = r3(clamp(finite(volume) ? volume : 1, 0, 2));
  return edl;
}

// ------------------------------------------------------------------ overlays
export const OVERLAY_KINDS: EdlOverlayKind[] = ["caption_card", "lower_third", "chat", "counter", "title"];

export function addOverlay(input: Edl, o: { kind: EdlOverlayKind; text: string; from: number; seconds?: number; lane?: 0 | 1; id?: string }): Edl {
  const edl = clone(input);
  const text = o.text.trim();
  if (!OVERLAY_KINDS.includes(o.kind) && o.kind !== "phone") throw new EdlEditError("Pick a kind of text.");
  if (!text || text.length > 300) throw new EdlEditError("Text needs 1 to 300 characters.");
  const from = r3(clamp(finite(o.from) ? o.from : 0, 0, Math.max(0, edl.seconds - MIN_OVERLAY_SECONDS)));
  const until = r3(Math.min(edl.seconds, from + (finite(o.seconds) ? Math.max(MIN_OVERLAY_SECONDS, o.seconds) : 2.5)));
  const id = o.id && /^[a-z0-9-]{1,40}$/i.test(o.id) && !edl.overlays.some((x) => x.id === o.id) ? o.id : freshId(edl, "text");
  edl.overlays.push({ id, kind: o.kind, text, from, until, lane: o.lane === 1 ? 1 : 0, clipId: itemAt(mainTrack(edl), from)?.id });
  edl.overlays.sort((a, b) => a.from - b.from);
  return edl;
}

function overlay(edl: Edl, id: string): EdlOverlay {
  const o = edl.overlays.find((x) => x.id === id);
  if (!o) throw new EdlEditError("That text isn't on the timeline any more.");
  return o;
}

/** Moves an overlay (same length), optionally to the other lane. It now belongs to the clip it starts over. */
export function moveOverlay(input: Edl, id: string, from: number, lane?: 0 | 1): Edl {
  const edl = clone(input);
  const o = overlay(edl, id);
  const len = r3(o.until - o.from);
  o.from = r3(clamp(finite(from) ? from : o.from, 0, Math.max(0, edl.seconds - len)));
  o.until = r3(Math.min(edl.seconds, o.from + len));
  if (lane === 0 || lane === 1) o.lane = lane;
  o.clipId = itemAt(mainTrack(edl), o.from)?.id;
  edl.overlays.sort((a, b) => a.from - b.from);
  return edl;
}

export function stretchOverlay(input: Edl, id: string, from: number, until: number): Edl {
  const edl = clone(input);
  const o = overlay(edl, id);
  const a = r3(clamp(finite(from) ? from : o.from, 0, edl.seconds - MIN_OVERLAY_SECONDS));
  const b = r3(clamp(finite(until) ? until : o.until, a + MIN_OVERLAY_SECONDS, edl.seconds));
  o.from = a;
  o.until = b;
  o.clipId = itemAt(mainTrack(edl), a)?.id;
  edl.overlays.sort((x, y) => x.from - y.from);
  return edl;
}

export function editOverlay(input: Edl, id: string, patch: { text?: string; kind?: EdlOverlayKind }): Edl {
  const edl = clone(input);
  const o = overlay(edl, id);
  if (patch.text !== undefined) {
    const text = patch.text.trim();
    if (!text || text.length > 300) throw new EdlEditError("Text needs 1 to 300 characters.");
    o.text = text;
  }
  if (patch.kind && (OVERLAY_KINDS.includes(patch.kind) || patch.kind === "phone")) o.kind = patch.kind;
  return edl;
}

export function deleteOverlay(input: Edl, id: string): Edl {
  const edl = clone(input);
  overlay(edl, id);
  edl.overlays = edl.overlays.filter((o) => o.id !== id);
  return edl;
}

// ------------------------------------------------------------------ captions
/** A typo fix: the word's text changes, its timing stays. */
export function editWord(input: Edl, index: number, text: string): Edl {
  const edl = clone(input);
  const w = edl.captions.words[index];
  if (!w) throw new EdlEditError("That caption word isn't there any more.");
  const t = text.trim().replace(/\s+/g, " ");
  if (!t || t.length > 40) throw new EdlEditError("A caption word needs 1 to 40 characters.");
  w.text = t;
  return edl;
}

/** Moves or stretches one caption word, kept between its neighbors. */
export function retimeWord(input: Edl, index: number, start: number, end: number): Edl {
  const edl = clone(input);
  const words = edl.captions.words;
  const w = words[index];
  if (!w) throw new EdlEditError("That caption word isn't there any more.");
  const lo = index > 0 ? words[index - 1].end : 0;
  const hi = index < words.length - 1 ? words[index + 1].start : edl.seconds;
  const a = r3(clamp(finite(start) ? start : w.start, lo, hi - 0.1));
  const b = r3(clamp(finite(end) ? end : w.end, a + 0.1, hi));
  w.start = a;
  w.end = b;
  w.clipId = itemAt(mainTrack(edl), a)?.id ?? w.clipId;
  return edl;
}

export const CAPTION_STYLES: EdlCaptionStyle[] = ["word-pop", "phrase", "subtitles", "none"];

export function setCaptions(input: Edl, patch: { style?: EdlCaptionStyle; position?: EdlCaptionPosition; size?: EdlCaptionSize }): Edl {
  let edl = clone(input);
  if (patch.style && CAPTION_STYLES.includes(patch.style)) {
    if (edl.captions.style === "none" && patch.style !== "none") edl = fillCaptionWords(edl);
    edl.captions.style = patch.style;
  }
  if (patch.position && ["bottom", "middle", "top"].includes(patch.position)) edl.captions.position = patch.position;
  if (patch.size && ["s", "m", "l"].includes(patch.size)) edl.captions.size = patch.size;
  return edl;
}

/**
 * Words for narration lines that have none (a video made with captions
 * off keeps no word times): spread over the line's length by the size of
 * each word. Close enough to read along; Re-voice gives exact times.
 */
export function fillCaptionWords(input: Edl): Edl {
  const edl = clone(input);
  const voiced = new Set(edl.captions.words.map((w) => w.line).filter(Boolean));
  const added: EdlWord[] = [];
  for (const a of edl.audio) {
    if (a.kind !== "narration" || !a.text?.trim() || voiced.has(a.id)) continue;
    const length = Math.min(finite(a.duration) ? a.duration : (a.seconds ?? 0), edl.seconds - a.from);
    const parts = a.text.trim().split(/\s+/).slice(0, 400);
    if (!(length > 0.2) || !parts.length) continue;
    const weight = parts.map((p) => p.length + 1);
    const total = weight.reduce((x, y) => x + y, 0);
    let t = a.from;
    parts.forEach((text, i) => {
      const d = (length * weight[i]) / total;
      added.push({ text: text.slice(0, 40), start: r3(t), end: r3(Math.min(edl.seconds, t + d)), line: a.id, ...(a.clipId ? { clipId: a.clipId } : {}) });
      t += d;
    });
  }
  if (added.length) edl.captions.words = [...edl.captions.words, ...added].sort((x, y) => x.start - y.start);
  return edl;
}

/** Hides (or shows again) the captions over one clip. */
export function hideCaptions(input: Edl, clipId: string, hidden: boolean): Edl {
  const edl = clone(input);
  find(edl, clipId);
  const set = new Set(edl.captions.hidden ?? []);
  if (hidden) set.add(clipId);
  else set.delete(clipId);
  edl.captions.hidden = [...set];
  return edl;
}

// --------------------------------------------------------------------- voice
export type NewLine = { src: string; duration: number; words: { text: string; start: number; end: number }[]; text: string; voiceId?: string };

/**
 * Re-voice (E-D7): a narration line gets its new audio, text and length,
 * and its captions and speech window are made again from the new words
 * (given from the audio's start). Nothing else changes.
 */
export function replaceNarration(input: Edl, audioId: string, line: NewLine): Edl {
  const edl = clone(input);
  const a = edl.audio.find((x) => x.id === audioId && x.kind === "narration");
  if (!a) throw new EdlEditError("That line isn't on the timeline any more.");
  a.src = line.src;
  a.text = line.text;
  a.duration = r3(line.duration);
  if (line.voiceId) a.voiceId = line.voiceId;
  const words: EdlWord[] = line.words.map((w) => ({ text: w.text, start: r3(a.from + w.start), end: r3(a.from + w.end), line: a.id, ...(a.clipId ? { clipId: a.clipId } : {}) }));
  edl.captions.words = [...edl.captions.words.filter((w) => w.line !== a.id), ...(edl.captions.style === "none" ? [] : words)].sort((x, y) => x.start - y.start);
  edl.speech = [...(edl.speech ?? []).filter((s) => s.line !== a.id), { start: r3(Math.max(0, a.from - 0.2)), end: r3(a.from + line.duration + 0.2), line: a.id, ...(a.clipId ? { clipId: a.clipId } : {}) }];
  return relayout(edl, orderOf(edl), true);
}

// --------------------------------------------------------------- audio, look
export function setMusic(input: Edl, patch: { level?: number; ducked?: number; remake?: string | null; src?: string }): Edl {
  const edl = clone(input);
  if (finite(patch.level)) edl.music.level = r3(clamp(patch.level, 0, 1));
  if (finite(patch.ducked)) edl.music.ducked = r3(clamp(patch.ducked, 0, edl.music.level));
  if (edl.music.ducked > edl.music.level) edl.music.ducked = edl.music.level;
  if (patch.remake === null) delete edl.music.remake;
  else if (typeof patch.remake === "string" && patch.remake.trim()) edl.music.remake = patch.remake.trim().slice(0, 40);
  const track = edl.audio.find((a) => a.kind === "music");
  if (track) track.volume = edl.music.level;
  if (patch.src) {
    if (track) track.src = patch.src;
    else edl.audio.push({ id: "music", kind: "music", src: patch.src, from: 0, seconds: edl.seconds, volume: edl.music.level, loop: true });
    delete edl.music.remake;
  }
  return edl;
}

export function setFadeOut(input: Edl, on: boolean): Edl {
  const edl = clone(input);
  if (on) edl.fadeOut = true;
  else delete edl.fadeOut;
  return edl;
}

/** The end card on (with its text) or off. Its text is kept while it is off. */
export function setEndCard(input: Edl, on: boolean, text?: string): Edl {
  const edl = clone(input);
  const card = edl.cards.find((c) => c.kind === "end");
  const t = (text ?? card?.text ?? edl.endText ?? "").trim();
  if (on) {
    if (!t || t.length > 80) throw new EdlEditError("End card text needs 1 to 80 characters.");
    if (card) card.text = t;
    else edl.cards.push({ id: "end", kind: "end", text: t, from: edl.seconds, seconds: 2.5 });
    delete edl.endText;
  } else if (card) {
    edl.cards = edl.cards.filter((c) => c !== card);
    edl.endText = card.text;
  }
  return relayout(edl, orderOf(edl), true);
}

/** How much of the picture cropping to fill cuts away, 0–1. */
export function cropLoss(from: EdlAspect, to: EdlAspect): number {
  const [fw, fh] = EDL_SIZES[from];
  const [tw, th] = EDL_SIZES[to];
  const a = fw / fh;
  const b = tw / th;
  return r3(1 - Math.min(a / b, b / a));
}

/** E-D11: a new shape, and crop or blurred fit. Cropping more than a third deserves a warning (`cropWarning`). */
export function setShape(input: Edl, aspect: EdlAspect, fit?: EdlFit): Edl {
  if (!EDL_ASPECTS.includes(aspect)) throw new EdlEditError("Pick 9:16, 16:9, 1:1 or 4:5.");
  const edl = clone(input);
  edl.source ??= { aspect: edl.aspect };
  edl.aspect = aspect;
  [edl.width, edl.height] = EDL_SIZES[aspect];
  if (fit === "crop" || fit === "blur") edl.fit = fit;
  return edl;
}

/** The seconds Export charges for (E-D10): everything but the end card, as a render. */
export function mainSeconds(edl: Pick<Edl, "cards" | "seconds">): number {
  const end = edl.cards.find((c) => c.kind === "end");
  return r3(Math.max(0, edl.seconds - (end?.seconds ?? 0)));
}

export function cropWarning(edl: Edl): boolean {
  return (edl.fit ?? "crop") === "crop" && cropLoss(edl.source?.aspect ?? edl.aspect, edl.aspect) > 1 / 3;
}

export function setTitle(input: Edl, title: string): Edl {
  const t = title.trim();
  if (!t || t.length > 120) throw new EdlEditError("A title needs 1 to 120 characters.");
  return { ...clone(input), title: t };
}

// ------------------------------------------------------------------ helpers
/** The nearest edge or the playhead within `tolerance` seconds, else `t`. */
export function snapTime(t: number, targets: number[], tolerance: number): number {
  let best = t;
  let gap = tolerance;
  for (const x of targets) {
    const d = Math.abs(x - t);
    if (d <= gap) {
      gap = d;
      best = x;
    }
  }
  return best;
}

export function snapTargets(edl: Edl, playhead?: number): number[] {
  const out = new Set<number>([0, edl.seconds]);
  for (const i of mainTrack(edl)) {
    out.add(i.from);
    out.add(r3(i.from + i.length));
  }
  if (finite(playhead)) out.add(r3(playhead));
  return [...out];
}

/**
 * Everything an edit must keep true. Empty = valid. Used by the tests and,
 * on the server, by parseEdl.
 */
export function edlProblems(edl: Edl): string[] {
  const problems: string[] = [];
  const items = mainTrack(edl);
  if (!items.length) problems.push("no clips");
  let t = 0;
  for (const i of items) {
    if (Math.abs(i.from - t) > 0.002) problems.push(`gap or overlap before ${i.id} (${i.from} ≠ ${r3(t)})`);
    if (!(i.length >= MIN_CLIP_SECONDS - 0.001)) problems.push(`${i.id} is too short`);
    t = r3(t + i.length);
  }
  const ends = edl.cards.filter((c) => c.kind === "end");
  if (ends.length > 1) problems.push("more than one end card");
  if (ends[0]) {
    if (Math.abs(ends[0].from - t) > 0.002) problems.push("the end card isn't last");
    t = r3(t + ends[0].seconds);
  }
  if (Math.abs(edl.seconds - t) > 0.002) problems.push(`length ${edl.seconds} ≠ ${t}`);
  const ids = [...edl.clips, ...edl.cards, ...edl.overlays, ...edl.audio].map((x) => x.id);
  if (new Set(ids).size !== ids.length) problems.push("ids are not unique");
  for (const o of edl.overlays) if (o.from < -0.001 || o.until > edl.seconds + 0.001 || o.until <= o.from) problems.push(`overlay ${o.id} is outside the video`);
  for (const a of edl.audio) if (a.kind !== "music" && (a.from < -0.001 || a.from >= edl.seconds)) problems.push(`audio ${a.id} is outside the video`);
  const music = edl.audio.filter((a) => a.kind === "music").sort((x, y) => x.from - y.from);
  if (music.length === 1) {
    for (const m of music) if (m.from !== 0 || (finite(m.seconds) && Math.abs(m.seconds - edl.seconds) > 0.002)) problems.push("the music doesn't run to the end");
  } else if (music.length > 1) {
    // R7: a joined video has one track per chapter, crossfading at each join; together they stay inside the video.
    for (const m of music) if (m.from < -0.001 || !finite(m.seconds) || m.seconds <= 0 || m.from + m.seconds > edl.seconds + 0.002) problems.push(`music ${m.id} is outside the video`);
    for (let i = 2; i < music.length; i++) if (music[i].from < music[i - 2].from + (music[i - 2].seconds ?? 0) - 0.002) problems.push("more than two music tracks play at once");
  }
  for (let i = 1; i < edl.captions.words.length; i++) if (edl.captions.words[i].start < edl.captions.words[i - 1].start) problems.push("caption words are out of order");
  for (const w of edl.captions.words) if (w.start < -0.001 || w.start >= edl.seconds) problems.push(`caption "${w.text}" is outside the video`);
  const owners = new Set(items.map((i) => i.id));
  for (const x of [...edl.overlays, ...edl.audio, ...edl.captions.words]) if (x.clipId && !owners.has(x.clipId)) problems.push(`something belongs to a clip that is gone (${x.clipId})`);
  return problems;
}
