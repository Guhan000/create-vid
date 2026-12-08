/**
 * The join (R7 · L2), pure and tested: the stored timelines of a long
 * video's chapters (or a series' episodes, for a season cut) become one EDL,
 * in order. Shared by all three kinds of long video.
 *
 * - each chapter's clips, cards, overlays, sounds and caption words move by
 *   its start time (ids get a `c<number>-` prefix, so they stay unique)
 * - each chapter's own end card and "Previously on" card are dropped
 * - a 2 s chapter card ("Chapter 2 · The Storm") starts each chapter (L-D11)
 * - each chapter keeps its music, crossfaded over 1 s at each join (L-D8)
 * - one end card at the end, if a chapter had one
 * - where each chapter starts, for the YouTube chapters list (L-D12)
 *
 * The result must pass R4's `edlProblems`. A chapter with no finished video
 * stops the join ("Chapter 3 isn't made yet").
 */
import { END_CARD_SECONDS } from "./edl";
import type { Edl, EdlAudio, EdlChapter, EdlSpeech, EdlWord } from "./edl-types";
import { PREVIOUSLY_BEAT } from "./series";
import { CHAPTER_CARD_SECONDS, cutSeconds } from "../studio/long-kind";
import { deleteClip, edlProblems, mainTrack, normalizeEdl, setEndCard, setShape } from "../studio/timeline-edit";

export { CHAPTER_CARD_SECONDS, cutSeconds };
export const CROSSFADE_SECONDS = 1;

export type JoinChapter = {
  number: number;
  title: string;
  /** The chapter's stored timeline; null when it has none yet. */
  edl: Edl | null;
  /** The chapter has a finished video. */
  ready: boolean;
};

export type JoinOptions = {
  /** "Chapter" for a long video, "Episode" for a season cut. */
  label: "Chapter" | "Episode";
  title: string;
  /** Chapter cards on (default, L-D11). */
  cards?: boolean;
  /** Season cut: Wide for YouTube (16:9 with a blurred fit, L-D13). */
  wide?: boolean;
};

export type JoinResult = { ok: true; edl: Edl } | { ok: false; message: string };

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const clean = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max).trim();

/** The chapter card's words: "Chapter 2 · The Storm" (or just "Chapter 2"). */
export function chapterCardText(label: string, number: number, title: string): string {
  const t = clean(title, 60);
  return t ? `${label} ${number} · ${t}` : `${label} ${number}`;
}

/** A chapter's timeline without its own end card and "Previously on" card. Returns the end card's words too. */
function trimmed(input: Edl): { edl: Edl; endText: string | null } {
  let edl = normalizeEdl(input);
  const previously = mainTrack(edl).find((i) => i.id === PREVIOUSLY_BEAT || i.card?.beatId === PREVIOUSLY_BEAT || i.clip?.beatId === PREVIOUSLY_BEAT);
  if (previously && mainTrack(edl).length > 1) edl = deleteClip(edl, previously.id);
  const end = edl.cards.find((c) => c.kind === "end");
  const endText = end?.text.trim() || null;
  if (end) edl = setEndCard(edl, false);
  return { edl, endText };
}

/** A chapter's seconds once joined: without its end card and "Previously on" card (its chapter card not counted). */
export function chapterSeconds(edl: Edl): number {
  return trimmed(edl).edl.seconds;
}

/** Joins the chapters, in the order given. */
export function joinChapters(chapters: JoinChapter[], opts: JoinOptions): JoinResult {
  if (!chapters.length) return { ok: false, message: `Pick at least one ${opts.label.toLowerCase()} to put together.` };
  for (const c of chapters) {
    if (!c.ready || !c.edl || !Array.isArray(c.edl.clips)) return { ok: false, message: `${opts.label} ${c.number} isn't made yet.` };
  }
  const cards = opts.cards !== false;
  const parts = chapters.map((c) => ({ ...c, ...trimmed(c.edl!) }));
  const first = parts[0].edl;
  const out: Edl = {
    version: 1,
    fps: first.fps,
    width: first.width,
    height: first.height,
    aspect: first.aspect,
    seconds: 0,
    title: clean(opts.title, 120) || first.title,
    clips: [],
    cards: [],
    audio: [],
    overlays: [],
    captions: {
      style: first.captions.style,
      language: first.captions.language,
      words: [],
      ...(first.captions.position ? { position: first.captions.position } : {}),
      ...(first.captions.size ? { size: first.captions.size } : {}),
    },
    duck: [],
    music: { level: first.music.level, ducked: first.music.ducked },
    fit: first.fit ?? "crop",
    source: first.source ?? { aspect: first.aspect },
    speech: [],
    chapters: [],
  };
  const hidden: string[] = [];
  const music: { src: string; volume: number; loop?: boolean; from: number; to: number }[] = [];
  let t = 0;
  for (const [i, part] of parts.entries()) {
    const e = part.edl;
    const p = `c${part.number}-`;
    const start = r3(t);
    out.chapters!.push({ at: start, label: `${opts.label} ${part.number}`, title: clean(part.title, 60) });
    if (cards) {
      out.cards.push({ id: `${p}card`, kind: "title", text: chapterCardText(opts.label, part.number, part.title), from: start, seconds: CHAPTER_CARD_SECONDS });
      t = r3(t + CHAPTER_CARD_SECONDS);
    }
    const d = t;
    const mv = (n: number) => r3(n + d);
    const own = (id: string | undefined) => (id ? `${p}${id}` : undefined);
    for (const c of e.clips) out.clips.push({ ...c, id: `${p}${c.id}`, from: mv(c.from) });
    for (const c of e.cards) if (c.kind !== "end") out.cards.push({ ...c, id: `${p}${c.id}`, from: mv(c.from) });
    for (const o of e.overlays) out.overlays.push({ ...o, id: `${p}${o.id}`, from: mv(o.from), until: mv(o.until), ...(o.clipId ? { clipId: own(o.clipId) } : {}) });
    for (const a of e.audio) {
      if (a.kind === "music") continue;
      out.audio.push({ ...a, id: `${p}${a.id}`, from: mv(a.from), ...(a.clipId ? { clipId: own(a.clipId) } : {}) });
    }
    const word = (w: EdlWord): EdlWord => ({ ...w, start: mv(w.start), end: mv(w.end), ...(w.clipId ? { clipId: own(w.clipId) } : {}), ...(w.line ? { line: own(w.line) } : {}) });
    out.captions.words.push(...e.captions.words.map(word));
    const sp = (s: EdlSpeech): EdlSpeech => ({ ...s, start: mv(s.start), end: mv(s.end), ...(s.clipId ? { clipId: own(s.clipId) } : {}), ...(s.line ? { line: own(s.line) } : {}) });
    out.speech!.push(...(e.speech ?? []).map(sp));
    out.duck.push(...e.duck.map(([a, b]) => [mv(a), mv(b)] as [number, number]));
    hidden.push(...(e.captions.hidden ?? []).map((h) => `${p}${h}`));
    t = r3(t + e.seconds);
    const track = e.audio.find((a) => a.kind === "music");
    if (track) music.push({ src: track.src, volume: track.volume, ...(track.loop !== undefined ? { loop: track.loop } : {}), from: start, to: t });
    if (i === parts.length - 1 && e.fadeOut) out.fadeOut = true;
  }
  const endText = [...parts].reverse().find((x) => x.endText)?.endText ?? null;
  if (endText) {
    out.cards.push({ id: "end", kind: "end", text: endText, from: r3(t), seconds: END_CARD_SECONDS });
    t = r3(t + END_CARD_SECONDS);
  }
  out.seconds = r3(t);
  // Music: each chapter's own track, the last one under the end card, 1 s crossfades where two chapters meet.
  const half = CROSSFADE_SECONDS / 2;
  music.forEach((m, i) => {
    const prevJoins = i > 0 && Math.abs(music[i - 1].to - m.from) < 0.01;
    const nextJoins = i < music.length - 1 && Math.abs(music[i + 1].from - m.to) < 0.01;
    const from = r3(Math.max(0, prevJoins ? m.from - half : m.from));
    const to = r3(Math.min(out.seconds, i === music.length - 1 ? Math.max(m.to, endText ? out.seconds : m.to) : nextJoins ? m.to + half : m.to));
    const a: EdlAudio = { id: `music-${i + 1}`, kind: "music", src: m.src, from, seconds: r3(to - from), volume: m.volume, ...(m.loop !== undefined ? { loop: m.loop } : {}) };
    if (music.length > 1) {
      if (prevJoins) a.fadeIn = CROSSFADE_SECONDS;
      if (nextJoins) a.fadeOut = CROSSFADE_SECONDS;
    }
    if (music.length === 1) {
      // One track: it runs the whole video, like any other timeline.
      a.id = "music";
      a.from = 0;
      a.seconds = out.seconds;
    }
    out.audio.push(a);
  });
  out.captions.words.sort((a, b) => a.start - b.start);
  if (hidden.length) out.captions.hidden = hidden;
  out.speech!.sort((a, b) => a.start - b.start);
  out.duck = mergeWindows(out.duck);
  let edl = out;
  if (opts.wide && edl.aspect !== "16:9") edl = setShape(edl, "16:9", "blur");
  const problems = edlProblems(edl);
  if (problems.length) return { ok: false, message: `The ${opts.label.toLowerCase()}s couldn't be put together: ${problems[0]}.` };
  return { ok: true, edl };
}

function mergeWindows(windows: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (const w of [...windows].sort((a, b) => a[0] - b[0])) {
    const last = out[out.length - 1];
    if (last && w[0] <= last[1]) last[1] = Math.max(last[1], w[1]);
    else out.push([w[0], w[1]]);
  }
  return out.map(([a, b]) => [r3(a), r3(b)]);
}

/** "1:05" or "1:02:03". */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** YouTube's rules (L-D12): the first at 0:00, at least 3 chapters, each 10 s or longer. */
export function youtubeChaptersOk(chapters: EdlChapter[], seconds: number): boolean {
  if (chapters.length < 3 || chapters[0].at !== 0) return false;
  return chapters.every((c, i) => (i + 1 < chapters.length ? chapters[i + 1].at : seconds) - c.at >= 10);
}

/** The YouTube chapters list ("0:00 Chapter 1 · The Harbor", one per line), or null when YouTube wouldn't take it. */
export function youtubeChapters(edl: Pick<Edl, "chapters" | "seconds">): string | null {
  const list = edl.chapters ?? [];
  if (!youtubeChaptersOk(list, edl.seconds)) return null;
  return list.map((c) => `${clock(c.at)} ${c.label}${c.title ? ` · ${c.title}` : ""}`).join("\n");
}
