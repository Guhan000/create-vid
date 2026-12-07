"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUUpLeft,
  ArrowUUpRight,
  ArrowsInLineHorizontal,
  Copy,
  LinkSimple,
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  Pause,
  Play,
  Scissors,
  SkipBack,
  SkipForward,
  Trash,
} from "@phosphor-icons/react";
import type { Edl, EdlAudio } from "@/lib/engine/edl-types";
import { filmstrip } from "@/lib/studio/frames";
import {
  clipTypeOf,
  deleteClip,
  deleteOverlay,
  duplicateClip,
  mainTrack,
  moveOverlay,
  reorderClip,
  retimeWord,
  snapTargets,
  snapTime,
  splitClip,
  stretchOverlay,
  trimClip,
  type MainItem,
} from "@/lib/studio/timeline-edit";
import { focusRing } from "../../_components/ui";
import { useEditor } from "./context";
import { clock, totalFrames, usePlayhead, type Playhead } from "./playhead";
import { TYPE_LABEL } from "./ScenesPanel";
import { Waveform } from "./Waveform";

const PAD = 12;
const LABEL_W = 104;
const LANE_H = 24;
const MAIN_H = 56;
const CAP_H = 26;
const VOICE_H = 32;
const MUSIC_H = 28;
const RULER_H = 22;
const SNAP_PX = 8;
const MAX_PPS = 400;

type Drag =
  | { kind: "scrub" }
  | { kind: "main-move" | "main-trim-start" | "main-trim-end"; id: string; x0: number; y0: number; dx: number; dy: number; shift: boolean }
  | { kind: "ov-move" | "ov-trim-start" | "ov-trim-end"; id: string; x0: number; y0: number; dx: number; dy: number; shift: boolean }
  | { kind: "word-move" | "word-trim-start" | "word-trim-end"; id: string; index: number; x0: number; y0: number; dx: number; dy: number; shift: boolean }
  | { kind: "pick"; id: string; x0: number; y0: number; dx: number; dy: number; shift: boolean };

const audioLength = (a: EdlAudio, edl: Edl) => a.seconds ?? a.duration ?? Math.max(0.5, edl.seconds - a.from);
const AUDIO_LABEL: Record<EdlAudio["kind"], string> = { narration: "Narration", voice: "Line", sfx: "Sound", music: "Music" };

/** Everything the toolbar and the keys do, through the E1 functions. */
export function useTimelineActions() {
  const { tl, playhead, selected, select, linked } = useEditor();
  const opts = { linked };
  return {
    split: () => tl.apply((e) => splitClip(e, playhead.seconds(), opts)),
    duplicate: () => {
      const main = new Set(mainTrack(tl.edl).map((i) => i.id));
      const ids = selected.filter((id) => main.has(id));
      if (!ids.length) return void tl.setNotice("Select a clip to duplicate.");
      tl.apply((e) => ids.reduce((acc, id) => duplicateClip(acc, id, opts), e));
    },
    remove: () => {
      const e0 = tl.edl;
      const main = new Set(mainTrack(e0).map((i) => i.id));
      const overlays = new Set(e0.overlays.map((o) => o.id));
      const ids = selected.filter((id) => main.has(id) || overlays.has(id));
      if (!ids.length) return void tl.setNotice(selected.length ? "Captions and sounds are changed in their panels." : "Select a clip or a text to delete.");
      if (tl.apply((e) => ids.reduce((acc, id) => (overlays.has(id) ? deleteOverlay(acc, id) : deleteClip(acc, id, opts)), e))) select([]);
    },
    step: (frames: number) => {
      playhead.pause();
      playhead.seek(playhead.get().frame + frames, totalFrames(tl.edl) - 1);
    },
  };
}

/** Space, S, ←/→ (Shift: ten frames), Delete, Ctrl/⌘+Z and Shift+Ctrl/⌘+Z (E-D5). Not while typing. */
export function useEditorKeys(enabled: boolean) {
  const { tl, playhead } = useEditor();
  const act = useTimelineActions();
  const ref = useRef({ tl, playhead, act });
  useEffect(() => {
    ref.current = { tl, playhead, act };
  });
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.closest("[role=menu],[role=dialog]"))) return;
      const { tl: T, playhead: P, act: A } = ref.current;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) T.redo();
        else T.undo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        T.redo();
      } else if (mod || e.altKey) {
        return;
      } else if (e.key === " ") {
        e.preventDefault();
        P.toggle();
      } else if (e.key === "s" || e.key === "S") {
        e.preventDefault();
        A.split();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        A.step((e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 10 : 1));
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        A.remove();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}

function ToolButton({ label, onClick, disabled, children, pressed }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode; pressed?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={`grid size-8 flex-none place-items-center rounded-lg text-st-text-2 transition-colors hover:bg-st-hover hover:text-st-text disabled:pointer-events-none disabled:opacity-35 ${focusRing}`}
    >
      {children}
    </button>
  );
}

function PlayButton({ playhead }: { playhead: Playhead }) {
  const { playing } = usePlayhead(playhead);
  return (
    <ToolButton label={playing ? "Pause (Space)" : "Play (Space)"} onClick={() => playhead.toggle()}>
      {playing ? <Pause size={17} weight="fill" /> : <Play size={17} weight="fill" />}
    </ToolButton>
  );
}

function Clock({ playhead, seconds }: { playhead: Playhead; seconds: number }) {
  const { frame } = usePlayhead(playhead);
  return (
    <span className="whitespace-nowrap font-mono text-[12.5px] tabular-nums text-st-text-2">
      {clock(frame / playhead.fps)} <span className="text-st-text-3">/ {clock(seconds)}</span>
    </span>
  );
}

function PlayheadLine({ playhead, pps, height, scroller }: { playhead: Playhead; pps: number; height: number; scroller: React.RefObject<HTMLDivElement | null> }) {
  const { frame, playing } = usePlayhead(playhead);
  const x = PAD + (frame / playhead.fps) * pps;
  useEffect(() => {
    const el = scroller.current;
    if (!el || !playing) return;
    const view = el.clientWidth - LABEL_W;
    if (x < el.scrollLeft || x > el.scrollLeft + view - 40) el.scrollTo({ left: Math.max(0, x - 40) });
  }, [x, playing, scroller]);
  return (
    <div aria-hidden className="pointer-events-none absolute top-0 z-[6] w-px bg-st-gold" style={{ left: x, height }}>
      <span className="absolute -left-[5px] -top-px size-[11px] rotate-45 rounded-[2px] bg-st-gold" />
    </div>
  );
}

function Ruler({ seconds, pps }: { seconds: number; pps: number }) {
  const steps = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];
  const step = steps.find((s) => s * pps >= 64) ?? 600;
  const ticks: number[] = [];
  for (let t = 0; t <= seconds + 0.001; t += step) ticks.push(Math.round(t * 100) / 100);
  return (
    <div className="relative border-b border-st-line" style={{ height: RULER_H }}>
      {ticks.map((t) => (
        <span key={t} className="absolute top-0 h-full border-l border-st-line pl-1 font-mono text-[10.5px] leading-[20px] text-st-text-3" style={{ left: PAD + t * pps }}>
          {clock(t, step < 1)}
        </span>
      ))}
    </div>
  );
}

function Filmstrip({ item, width, aspect }: { item: MainItem; width: number; aspect: number }) {
  const count = Math.max(1, Math.min(12, Math.ceil(width / (MAIN_H * aspect))));
  const frames = useMemo(() => (item.clip ? filmstrip(item.clip, count, 120) : []), [item.clip, count]);
  if (!frames.length) return <span className="absolute inset-0 bg-[linear-gradient(150deg,var(--st-active),var(--st-elevated))]" />;
  return (
    <span className="pointer-events-none absolute inset-0 flex overflow-hidden opacity-80">
      {frames.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={`${src}-${i}`} src={src} alt="" loading="lazy" draggable={false} className="h-full flex-1 object-cover" style={{ minWidth: 0 }} />
      ))}
    </span>
  );
}

/** The timeline (R4 · E4): tracks, ruler, playhead, zoom, snapping and every E-D5 edit. */
export function Timeline() {
  const { tl, playhead, selected, select, linked, setLinked } = useEditor();
  const act = useTimelineActions();
  const edl = tl.edl;
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  const [zoom, setZoom] = useState<number | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth - LABEL_W));
    ro.observe(el);
    setWidth(el.clientWidth - LABEL_W);
    return () => ro.disconnect();
  }, []);

  const fit = Math.max(2, (width - PAD * 2) / Math.max(1, edl.seconds));
  const pps = Math.min(MAX_PPS, Math.max(fit * 0.5, zoom ?? fit));
  const items = mainTrack(edl);
  const voice = edl.audio.filter((a) => a.kind !== "music");
  const music = edl.audio.find((a) => a.kind === "music");
  const aspect = edl.width / edl.height;
  const tracksH = RULER_H + LANE_H * 2 + MAIN_H + CAP_H + VOICE_H + MUSIC_H + 10;
  const contentW = PAD * 2 + edl.seconds * pps;
  const sel = new Set(selected);
  const lastFrame = totalFrames(edl) - 1;

  const timeAt = (clientX: number) => {
    const r = content.current!.getBoundingClientRect();
    return Math.max(0, Math.min(edl.seconds, (clientX - r.left - PAD) / pps));
  };
  const snapper = (exclude: number[] = []) => {
    const targets = snapTargets(edl, playhead.seconds()).filter((t) => !exclude.some((x) => Math.abs(x - t) < 0.002));
    return (t: number) => snapTime(t, targets, SNAP_PX / pps);
  };

  const begin = (e: React.PointerEvent, d: Drag) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    content.current?.setPointerCapture(e.pointerId);
    setDrag(d);
    if (d.kind === "scrub") {
      playhead.pause();
      playhead.seekSeconds(timeAt(e.clientX), lastFrame);
    }
  };
  const move = (e: React.PointerEvent) => {
    if (!drag) return;
    if (drag.kind === "scrub") return playhead.seekSeconds(timeAt(e.clientX), lastFrame);
    setDrag({ ...drag, dx: e.clientX - drag.x0, dy: e.clientY - drag.y0 });
  };
  const end = (e: React.PointerEvent) => {
    const d = drag;
    setDrag(null);
    if (!d || d.kind === "scrub") return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    const ds = dx / pps;
    if (Math.abs(dx) < 3 && Math.abs(dy) < 3) {
      // A click: select (Shift adds) and move the playhead there.
      select([d.id], d.shift);
      playhead.pause();
      playhead.seekSeconds(timeAt(e.clientX), lastFrame);
      return;
    }
    const opts = { linked };
    if (d.kind === "main-move") {
      const it = items.find((i) => i.id === d.id);
      if (!it) return;
      const center = it.from + it.length / 2 + ds;
      const index = items.filter((i) => i.id !== d.id && i.from + i.length / 2 < center).length;
      if (index !== items.indexOf(it)) tl.apply((x) => reorderClip(x, d.id, index, opts));
    } else if (d.kind === "main-trim-start" || d.kind === "main-trim-end") {
      const it = items.find((i) => i.id === d.id);
      if (!it) return;
      const edge = d.kind === "main-trim-start" ? it.from : it.from + it.length;
      const t = snapper([edge])(edge + ds);
      if (Math.abs(t - edge) > 0.001) tl.apply((x) => trimClip(x, d.id, d.kind === "main-trim-start" ? "start" : "end", t - edge, opts));
    } else if (d.kind === "ov-move" || d.kind === "ov-trim-start" || d.kind === "ov-trim-end") {
      const o = edl.overlays.find((x) => x.id === d.id);
      if (!o) return;
      const snap = snapper();
      if (d.kind === "ov-move") {
        const lane = Math.max(0, Math.min(1, (o.lane ?? 0) + Math.round(dy / LANE_H))) as 0 | 1;
        tl.apply((x) => moveOverlay(x, d.id, snap(o.from + ds), lane));
      } else if (d.kind === "ov-trim-start") tl.apply((x) => stretchOverlay(x, d.id, snap(o.from + ds), o.until));
      else tl.apply((x) => stretchOverlay(x, d.id, o.from, snap(o.until + ds)));
    } else if (d.kind.startsWith("word-") && "index" in d) {
      const w = edl.captions.words[d.index];
      if (!w) return;
      if (d.kind === "word-move") tl.apply((x) => retimeWord(x, d.index, w.start + ds, w.end + ds));
      else if (d.kind === "word-trim-start") tl.apply((x) => retimeWord(x, d.index, w.start + ds, w.end));
      else tl.apply((x) => retimeWord(x, d.index, w.start, w.end + ds));
    }
  };

  const grab = (kind: Drag["kind"], id: string, extra: Partial<{ index: number }> = {}) => (e: React.PointerEvent) =>
    begin(e, { kind, id, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, shift: e.shiftKey, ...extra } as Drag);

  /** Where a dragged thing is drawn while it moves. */
  const live = (id: string, from: number, len: number): { left: number; width: number; dx: number } => {
    const base = { left: PAD + from * pps, width: Math.max(2, len * pps), dx: 0 };
    if (!drag || drag.kind === "scrub" || drag.kind === "pick" || drag.id !== id) return base;
    if (drag.kind.endsWith("-move")) return { ...base, dx: drag.dx };
    if (drag.kind.endsWith("-trim-start")) return { left: base.left + drag.dx, width: Math.max(4, base.width - drag.dx), dx: 0 };
    return { ...base, width: Math.max(4, base.width + drag.dx) };
  };

  const dropIndex = (() => {
    if (!drag || drag.kind !== "main-move" || Math.abs(drag.dx) < 3) return null;
    const it = items.find((i) => i.id === drag.id);
    if (!it) return null;
    const center = it.from + it.length / 2 + drag.dx / pps;
    const rest = items.filter((i) => i.id !== drag.id);
    const index = rest.filter((i) => i.from + i.length / 2 < center).length;
    return index < rest.length ? rest[index].from : (rest.at(-1) ? rest.at(-1)!.from + rest.at(-1)!.length : 0);
  })();

  const handle = (kind: Drag["kind"], id: string, side: "l" | "r", extra?: { index: number }) => (
    <span
      onPointerDown={grab(kind, id, extra)}
      className={`absolute inset-y-0 z-[2] w-2 cursor-ew-resize ${side === "l" ? "left-0 rounded-l-md" : "right-0 rounded-r-md"} hover:bg-st-gold/70`}
    />
  );

  const labels: [string, number][] = [
    ["Text & graphics", LANE_H * 2],
    ["Main", MAIN_H],
    ["Captions", CAP_H],
    ["Voice", VOICE_H],
    ["Music", MUSIC_H],
  ];

  return (
    <section aria-label="Timeline" className="flex flex-none flex-col border-t border-st-line">
      <div role="toolbar" aria-label="Timeline tools" className="flex h-11 items-center gap-1 overflow-x-auto border-b border-st-line px-2 [scrollbar-width:none]">
        <ToolButton label="Go to start" onClick={() => playhead.seek(0)}>
          <SkipBack size={16} weight="fill" />
        </ToolButton>
        <PlayButton playhead={playhead} />
        <ToolButton label="Go to end" onClick={() => playhead.seek(lastFrame)}>
          <SkipForward size={16} weight="fill" />
        </ToolButton>
        <span className="mx-1">
          <Clock playhead={playhead} seconds={edl.seconds} />
        </span>
        <span className="mx-1 h-5 w-px bg-st-line" />
        <ToolButton label="Undo (Ctrl+Z)" onClick={tl.undo} disabled={!tl.canUndo}>
          <ArrowUUpLeft size={16} weight="bold" />
        </ToolButton>
        <ToolButton label="Redo (Shift+Ctrl+Z)" onClick={tl.redo} disabled={!tl.canRedo}>
          <ArrowUUpRight size={16} weight="bold" />
        </ToolButton>
        <ToolButton label="Split at the playhead (S)" onClick={act.split}>
          <Scissors size={16} weight="fill" />
        </ToolButton>
        <ToolButton label="Duplicate" onClick={act.duplicate} disabled={!selected.length}>
          <Copy size={16} weight="fill" />
        </ToolButton>
        <ToolButton label="Delete (Delete)" onClick={act.remove} disabled={!selected.length}>
          <Trash size={16} weight="fill" />
        </ToolButton>
        <span className="mx-1 h-5 w-px bg-st-line" />
        <button
          type="button"
          role="switch"
          aria-checked={linked}
          onClick={() => setLinked(!linked)}
          title="Linked: a clip's lines, captions and text move with it"
          className={`flex h-8 flex-none items-center gap-1.5 rounded-lg px-2 text-[12.5px] ${focusRing} ${linked ? "text-st-text" : "text-st-text-3"} hover:bg-st-hover`}
        >
          <LinkSimple size={15} weight="fill" className={linked ? "text-st-gold" : ""} />
          Linked
          <span className={`relative h-4 w-7 rounded-full transition-colors ${linked ? "bg-st-gold" : "bg-st-active"}`}>
            <span className={`absolute top-0.5 size-3 rounded-full bg-st-ink transition-[left] ${linked ? "left-[14px]" : "left-0.5 bg-st-text-3"}`} />
          </span>
        </button>
        {selected.length ? <span className="ml-1 whitespace-nowrap text-[12.5px] text-st-text-3">{selected.length} selected</span> : null}
        <span className="ml-auto hidden whitespace-nowrap pr-2 text-[11.5px] text-st-text-3 xl:inline">Space play · S split · ← → frame (Shift: 10) · Delete</span>
        <ToolButton label="Zoom out" onClick={() => setZoom(Math.max(fit * 0.5, pps / 1.5))}>
          <MagnifyingGlassMinus size={16} weight="fill" />
        </ToolButton>
        <ToolButton label="Fit the whole video" onClick={() => setZoom(null)} pressed={zoom === null}>
          <ArrowsInLineHorizontal size={16} weight="fill" />
        </ToolButton>
        <ToolButton label="Zoom in" onClick={() => setZoom(Math.min(MAX_PPS, pps * 1.5))} disabled={pps >= MAX_PPS}>
          <MagnifyingGlassPlus size={16} weight="fill" />
        </ToolButton>
      </div>

      <div ref={scroller} className="relative flex overflow-x-auto overflow-y-hidden" style={{ height: tracksH }}>
        <div className="sticky left-0 z-[8] flex w-[104px] flex-none flex-col border-r border-st-line bg-st-surface" style={{ paddingTop: RULER_H }}>
          {labels.map(([l, h]) => (
            <span key={l} className="flex items-center border-b border-st-line/60 px-3 text-[11.5px] text-st-text-3" style={{ height: h }}>
              {l}
            </span>
          ))}
        </div>

        <div
          ref={content}
          className="relative flex-none touch-none select-none"
          style={{ width: contentW, height: tracksH }}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={() => setDrag(null)}
          onPointerDown={(e) => {
            if (e.button === 0 && !e.shiftKey) select([]);
            begin(e, { kind: "scrub" });
          }}
        >
          <Ruler seconds={edl.seconds} pps={pps} />

          {/* Text & graphics: two lanes */}
          <div className="relative border-b border-st-line/60" style={{ height: LANE_H * 2 }}>
            {edl.overlays.map((o) => {
              const g = live(o.id, o.from, o.until - o.from);
              const lane = drag && "id" in drag && drag.id === o.id && drag.kind === "ov-move" ? Math.max(0, Math.min(1, (o.lane ?? 0) + Math.round(drag.dy / LANE_H))) : (o.lane ?? 0);
              return (
                <div
                  key={o.id}
                  onPointerDown={grab("ov-move", o.id)}
                  title={o.text}
                  className={`absolute flex cursor-grab items-center overflow-hidden rounded-md border px-2 text-[11.5px] text-st-text ${sel.has(o.id) ? "border-st-gold bg-st-gold/25" : "border-st-line-strong bg-st-active"}`}
                  style={{ left: g.left, width: g.width, top: lane * LANE_H + 2, height: LANE_H - 4, transform: `translateX(${g.dx}px)` }}
                >
                  {handle("ov-trim-start", o.id, "l")}
                  <span className="truncate">{o.text}</span>
                  {handle("ov-trim-end", o.id, "r")}
                </div>
              );
            })}
          </div>

          {/* Main: clips and graphics */}
          <div className="relative border-b border-st-line/60" style={{ height: MAIN_H }}>
            {items.map((it, i) => {
              const g = live(it.id, it.from, it.length);
              const type = clipTypeOf(it);
              const moving = drag && "id" in drag && drag.id === it.id && drag.kind === "main-move";
              return (
                <div
                  key={it.id}
                  onPointerDown={grab("main-move", it.id)}
                  className={`absolute top-1 flex overflow-hidden rounded-md border ${moving ? "z-[4] cursor-grabbing opacity-85 shadow-[0_8px_24px_rgba(0,0,0,0.5)]" : "cursor-grab"} ${sel.has(it.id) ? "border-st-gold ring-1 ring-st-gold" : "border-st-line-strong"}`}
                  style={{ left: g.left, width: g.width, height: MAIN_H - 8, transform: `translateX(${g.dx}px)` }}
                >
                  {it.card ? <span className="absolute inset-0 bg-[linear-gradient(150deg,var(--st-active),var(--st-elevated))]" /> : <Filmstrip item={it} width={g.width} aspect={aspect} />}
                  <span className="pointer-events-none relative m-1 h-fit max-w-[calc(100%-8px)] truncate rounded bg-black/60 px-1.5 py-px text-[10.5px] text-white">
                    {i + 1} · {TYPE_LABEL[type]}
                    {it.clip?.hold ? " · held" : ""}
                  </span>
                  {handle("main-trim-start", it.id, "l")}
                  {handle("main-trim-end", it.id, "r")}
                </div>
              );
            })}
            {dropIndex !== null ? <span aria-hidden className="absolute top-0 z-[5] h-full w-0.5 rounded bg-st-gold" style={{ left: PAD + dropIndex * pps - 1 }} /> : null}
            {(() => {
              const endCard = edl.cards.find((c) => c.kind === "end");
              return endCard ? (
                <div className="absolute top-1 flex items-center overflow-hidden rounded-md border border-dashed border-st-line px-2 text-[10.5px] text-st-text-3" style={{ left: PAD + endCard.from * pps, width: Math.max(2, endCard.seconds * pps), height: MAIN_H - 8 }}>
                  <span className="truncate">End card</span>
                </div>
              ) : null;
            })()}
          </div>

          {/* Captions: one chip a word */}
          <div className="relative border-b border-st-line/60" style={{ height: CAP_H }}>
            {edl.captions.style === "none" ? <span className="absolute left-3 top-1 text-[11px] text-st-text-3">Captions are off</span> : null}
            {edl.captions.style !== "none"
              ? edl.captions.words.map((w, i) => {
                  const id = `w${i}`;
                  const g = live(id, w.start, w.end - w.start);
                  const hidden = w.clipId ? edl.captions.hidden?.includes(w.clipId) : false;
                  return (
                    <div
                      key={id}
                      onPointerDown={grab("word-move", id, { index: i })}
                      title={w.text}
                      className={`absolute top-1 flex cursor-grab items-center overflow-hidden rounded border px-1 text-[10.5px] ${hidden ? "opacity-35" : ""} ${sel.has(id) ? "border-st-gold bg-st-gold/25 text-st-text" : "border-st-line bg-st-hover text-st-text-2"}`}
                      style={{ left: g.left, width: g.width, height: CAP_H - 8, transform: `translateX(${g.dx}px)` }}
                    >
                      {g.width > 16 ? <span className="truncate">{w.text}</span> : null}
                      {g.width > 14 ? handle("word-trim-end", id, "r", { index: i }) : null}
                    </div>
                  );
                })
              : null}
          </div>

          {/* Voice: narration, lines and sounds */}
          <div className="relative border-b border-st-line/60" style={{ height: VOICE_H }}>
            {voice.map((a) => {
              const len = Math.min(audioLength(a, edl), edl.seconds - a.from);
              const w = Math.max(2, len * pps);
              return (
                <div
                  key={a.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (e.button === 0) begin(e, { kind: "pick", id: a.id, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, shift: e.shiftKey });
                  }}
                  title={a.text ?? AUDIO_LABEL[a.kind]}
                  className={`absolute top-1 overflow-hidden rounded-md border text-st-gold/70 ${sel.has(a.id) ? "border-st-gold bg-st-gold/15" : "border-st-line bg-st-hover"}`}
                  style={{ left: PAD + a.from * pps, width: w, height: VOICE_H - 8 }}
                >
                  <Waveform src={a.src} offset={a.trimStart ?? 0} seconds={len} width={w} />
                  <span className="pointer-events-none relative px-1.5 text-[10.5px] leading-[24px] text-st-text-2">{w > 60 ? (a.text ?? AUDIO_LABEL[a.kind]) : ""}</span>
                </div>
              );
            })}
          </div>

          {/* Music */}
          <div className="relative" style={{ height: MUSIC_H }}>
            {music ? (
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (e.button === 0) begin(e, { kind: "pick", id: music.id, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, shift: e.shiftKey });
                }}
                className={`absolute top-1 overflow-hidden rounded-md border text-st-text-3 ${sel.has(music.id) ? "border-st-gold" : "border-st-line"} bg-st-hover`}
                style={{ left: PAD, width: Math.max(2, edl.seconds * pps), height: MUSIC_H - 8 }}
              >
                <Waveform src={music.src} seconds={edl.seconds} width={edl.seconds * pps} />
                <span className="pointer-events-none relative px-1.5 text-[10.5px] leading-[20px] text-st-text-2">{edl.music.remake ? `Music: ${edl.music.remake}` : "Music"}</span>
              </div>
            ) : (
              <span className="absolute left-3 top-1.5 text-[11px] text-st-text-3">No music</span>
            )}
          </div>

          <PlayheadLine playhead={playhead} pps={pps} height={tracksH} scroller={scroller} />
        </div>
      </div>
    </section>
  );
}
