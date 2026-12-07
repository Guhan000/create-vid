"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUUpLeft,
  ArrowUUpRight,
  CaretDown,
  CheckCircle,
  CircleNotch,
  ClosedCaptioning,
  CloudArrowUp,
  FilmStrip,
  Microphone,
  MusicNotes,
  TextT,
  WarningCircle,
} from "@phosphor-icons/react";
import type { EdlAspect } from "@/lib/engine/edl-types";
import type { EditorView } from "@/lib/studio/editor";
import { cropWarning, setShape, setTitle } from "@/lib/studio/timeline-edit";
import { cn } from "@/lib/utils";
import { OptionMenu } from "../../_components/OptionMenu";
import { Segmented } from "../../_components/Segmented";
import { SharePanel, ShareButton } from "../../_components/Share";
import { btnGhost, btnSecondary, focusRing } from "../../_components/ui";
import { EditorProvider, useEditor, type EditorCtx, type PanelId } from "./context";
import { Playhead } from "./playhead";
import { ScenesPanel } from "./ScenesPanel";
import { TextPanel } from "./TextPanel";
import { CaptionsPanel } from "./CaptionsPanel";
import { VoicePanel } from "./VoicePanel";
import { AudioPanel } from "./AudioPanel";
import { Timeline, useEditorKeys } from "./Timeline";
import { ExportButton } from "./ExportButton";
import { useTimeline, type SaveState } from "./useTimeline";
import { useRun, type RunInfo } from "./useRun";
import { editorBeatsAction } from "../actions";

/** The player and the composition's fonts load in the browser only. */
const Preview = dynamic(() => import("./Preview").then((m) => m.Preview), {
  ssr: false,
  loading: () => <div className="size-full max-h-[60dvh] max-w-[60%] animate-pulse rounded-xl bg-st-hover" />,
});

const SHAPES: { id: EdlAspect; label: string; hint: string }[] = [
  { id: "9:16", label: "Tall", hint: "9:16" },
  { id: "16:9", label: "Wide", hint: "16:9" },
  { id: "1:1", label: "Square", hint: "1:1" },
  { id: "4:5", label: "Portrait", hint: "4:5" },
];

const RAIL: { id: PanelId; label: string; icon: typeof FilmStrip }[] = [
  { id: "scenes", label: "Scenes", icon: FilmStrip },
  { id: "text", label: "Text", icon: TextT },
  { id: "captions", label: "Captions", icon: ClosedCaptioning },
  { id: "voice", label: "Voice", icon: Microphone },
  { id: "audio", label: "Audio", icon: MusicNotes },
];

const PANELS: Record<PanelId, React.FC> = {
  scenes: ScenesPanel,
  text: TextPanel,
  captions: CaptionsPanel,
  voice: VoicePanel,
  audio: AudioPanel,
};

/** The timeline editor at /studio/[id] (R4 · E3). */
export function Editor({ initial, balance: startBalance }: { initial: EditorView & { timeline: NonNullable<EditorView["timeline"]> }; balance: number | null }) {
  const [view, setViewState] = useState(initial);
  const tl = useTimeline(initial.episode.id, initial.timeline);
  const [playhead] = useState(() => new Playhead(initial.timeline.edl.fps || 30));
  const [selected, setSelected] = useState<string[]>([]);
  const [linked, setLinked] = useState(true);
  const [panel, setPanel] = useState<PanelId>("scenes");
  const [balance, setBalance] = useState(startBalance);

  const select = useCallback((ids: string[], add?: boolean) => {
    setSelected((cur) => (add ? [...cur.filter((x) => !ids.includes(x)), ...ids.filter((x) => !cur.includes(x))] : ids));
  }, []);
  const setView = useCallback((fn: (v: EditorView) => EditorView) => setViewState((v) => ({ ...v, ...fn(v) }) as typeof v), []);
  const refreshBeats = useCallback(async () => {
    const r = await editorBeatsAction(initial.episode.id);
    if (r.ok)
      setViewState((v) => ({
        ...v,
        beats: r.beats,
        versions: r.versions,
        output: r.output ?? v.output,
      }));
  }, [initial.episode.id]);

  const onFinish = useCallback(
    (r: RunInfo) => {
      if (r.kind === "remake") {
        tl.lock(null);
        void tl.reload();
        void refreshBeats();
        if (r.state === "failed") tl.setNotice(r.message ?? "That didn't work. Credits for anything not made went back.");
      } else if (r.state === "done" && r.output) {
        setViewState((v) => ({ ...v, output: r.output }));
      }
    },
    [tl, refreshBeats],
  );
  const { run, start: startRun, clear: clearRun } = useRun(initial.episode.id, onFinish);

  // Opened while the video is being made: wait for that run before editing.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || initial.episode.status !== "rendering") return;
    opened.current = true;
    tl.lock("This video is being made. Edits open when it's done.");
    startRun("", "remake", "This video is being made");
  }, [initial.episode.status, tl, startRun]);

  const ctx: EditorCtx = useMemo(
    () => ({
      view,
      tl,
      playhead,
      selected,
      select,
      linked,
      setLinked,
      panel,
      openPanel: setPanel,
      balance,
      setBalance,
      setView,
      refreshBeats,
      run,
      startRun,
      clearRun,
    }),
    [view, tl, playhead, selected, select, linked, panel, balance, setView, refreshBeats, run, startRun, clearRun],
  );
  const Panel = PANELS[panel];
  const wide = useWide();

  return (
    <EditorProvider value={ctx}>
      {wide ? (
        <div className="flex h-[calc(100dvh-3.5rem-5rem)] min-h-[560px] flex-col md:h-[calc(100dvh-1rem)]">
          <TopBar />
          <Banners />
          <div className="flex min-h-0 flex-1">
            <nav aria-label="Editor panels" className="flex w-[68px] flex-none flex-col items-center gap-1 border-r border-st-line py-3">
              {RAIL.map((r) => {
                const I = r.icon;
                const on = panel === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setPanel(r.id)}
                    className={`flex w-14 flex-col items-center gap-1 rounded-xl py-2 text-[11px] transition-colors ${focusRing} ${on ? "bg-st-active text-st-text" : "text-st-text-3 hover:bg-st-hover hover:text-st-text"}`}
                  >
                    <I size={20} weight="fill" className={on ? "text-st-gold" : ""} />
                    {r.label}
                  </button>
                );
              })}
            </nav>
            <aside aria-label={RAIL.find((r) => r.id === panel)?.label} className="w-[340px] flex-none overflow-y-auto border-r border-st-line">
              <Panel />
            </aside>
            <PreviewArea />
          </div>
          <Timeline />
          <Keys />
        </div>
      ) : (
        <PhoneEditor />
      )}
    </EditorProvider>
  );
}

/** Saving, a run, or a message, under the top bar. */
function Banners() {
  const { tl, run } = useEditor();
  return (
    <>
      {tl.state === "conflict" ? (
        <div role="alert" className="flex items-center gap-3 border-b border-st-line bg-st-danger/10 px-4 py-2 text-[13.5px]">
          <WarningCircle size={18} weight="fill" className="text-st-danger" />
          <span className="flex-1">Changed elsewhere, reload. Edits made here since the last save won&apos;t be kept.</span>
          <button type="button" onClick={() => void tl.reload()} className={cn(btnSecondary, "h-8")}>
            Reload
          </button>
        </div>
      ) : run?.state === "running" ? (
        <div role="status" className="flex items-center gap-3 border-b border-st-line px-4 py-2 text-[13.5px] text-st-text-2">
          <CircleNotch size={16} weight="bold" className="animate-spin text-st-gold" />
          <span className="flex-1">
            {run.label}. {run.kind === "remake" ? "Edits open again when it's done." : "You can keep editing."}
          </span>
        </div>
      ) : tl.notice ? (
        <div role="status" className="flex items-center gap-3 border-b border-st-line px-4 py-2 text-[13.5px] text-st-text-2">
          <WarningCircle size={16} weight="fill" className="text-st-gold" />
          <span className="flex-1">{tl.notice}</span>
          <button type="button" onClick={() => tl.setNotice(null)} className={cn(btnGhost, "h-7 px-2 text-[12.5px]")}>
            Dismiss
          </button>
        </div>
      ) : null}
    </>
  );
}

/**
 * Phones and narrow windows (E-D13): the preview, Captions, Music and
 * Export. The timeline needs a bigger screen and says so; a tablet held
 * sideways (1024 px and up) gets the full editor.
 */
function PhoneEditor() {
  const [tab, setTab] = useState<"captions" | "music">("captions");
  return (
    <div className="flex flex-col">
      <TopBar compact />
      <Banners />
      <div className="flex justify-center bg-st-bg p-3">
        <div className="flex max-h-[52dvh] w-full justify-center">
          <PreviewOnly />
        </div>
      </div>
      <p className="border-y border-st-line px-4 py-2.5 text-[12.5px] text-st-text-3">The timeline needs a bigger screen. Open this video on a computer, or turn a tablet sideways, to edit clips.</p>
      <div className="px-4 pt-3">
        <Segmented
          id="phone-panel"
          label="Edit"
          size="sm"
          value={tab}
          onChange={(v) => setTab(v as "captions" | "music")}
          items={[
            { id: "captions", label: "Captions" },
            { id: "music", label: "Music" },
          ]}
        />
      </div>
      {tab === "captions" ? <CaptionsPanel /> : <AudioPanel musicOnly />}
      <div className="sticky bottom-20 z-[5] border-t border-st-line bg-st-surface/95 p-3 backdrop-blur md:bottom-0">
        <ExportButton compact shareSlot={<ExportShare />} />
      </div>
    </div>
  );
}

function PreviewOnly() {
  const { tl, playhead } = useEditor();
  return <Preview edl={tl.edl} playhead={playhead} className={tl.edl.width >= tl.edl.height ? "w-full" : "h-[52dvh]"} />;
}

/** Keyboard shortcuts, inside the provider. */
function Keys() {
  useEditorKeys(true);
  return null;
}

/** Wide enough for the timeline (1024 px and up). */
function useWide(): boolean {
  return useSyncExternalStore(
    (fn) => {
      const m = window.matchMedia("(min-width: 1024px)");
      m.addEventListener("change", fn);
      return () => m.removeEventListener("change", fn);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => true,
  );
}

function SaveBadge({ state }: { state: SaveState }) {
  const map: Record<SaveState, { text: string; icon: React.ReactNode }> = {
    saved: {
      text: "Saved",
      icon: <CheckCircle size={15} weight="fill" className="text-st-text-3" />,
    },
    unsaved: {
      text: "Saving soon",
      icon: <CloudArrowUp size={15} weight="fill" className="text-st-text-3" />,
    },
    saving: {
      text: "Saving",
      icon: <CloudArrowUp size={15} weight="fill" className="animate-pulse text-st-gold" />,
    },
    conflict: {
      text: "Not saved",
      icon: <WarningCircle size={15} weight="fill" className="text-st-danger" />,
    },
    error: {
      text: "Not saved",
      icon: <WarningCircle size={15} weight="fill" className="text-st-danger" />,
    },
  };
  const s = map[state];
  return (
    <span aria-live="polite" className="hidden items-center gap-1.5 text-[12.5px] text-st-text-3 lg:flex">
      {s.icon}
      {s.text}
    </span>
  );
}

/** Share (W2), kept in the editor's view so the top bar and the Export panel agree. */
function useShare() {
  const { view, setView } = useEditor();
  return { value: view.share, onChange: (share: EditorView["share"]) => setView((v) => ({ ...v, share })) };
}

function ExportShare() {
  const { view } = useEditor();
  const share = useShare();
  return (
    <div className="border-t border-st-line pt-3">
      <SharePanel kind="video" id={view.episode.id} {...share} />
    </div>
  );
}

function TopBar({ compact }: { compact?: boolean }) {
  const { tl, view } = useEditor();
  const share = useShare();
  const [title, setTitleText] = useState(tl.edl.title || view.episode.title);
  const shape = SHAPES.find((s) => s.id === tl.edl.aspect) ?? SHAPES[0];
  const commitTitle = () => {
    if (title.trim() === (tl.edl.title ?? "")) return;
    if (!tl.apply((e) => setTitle(e, title))) setTitleText(tl.edl.title ?? "");
  };
  return (
    <header className="flex h-14 flex-none items-center gap-2 border-b border-st-line px-3">
      <Link href={`/make/${view.episode.id}`} aria-label="Back to the video" className={cn(btnGhost, "size-9 px-0")}>
        <ArrowLeft size={18} weight="bold" />
      </Link>
      <input
        aria-label="Title"
        value={title}
        maxLength={120}
        onChange={(e) => setTitleText(e.target.value)}
        onBlur={commitTitle}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") {
            setTitleText(tl.edl.title ?? "");
            (e.target as HTMLInputElement).blur();
          }
        }}
        className={`st-title h-9 min-w-0 max-w-[340px] flex-1 truncate rounded-lg border border-transparent bg-transparent px-2 text-[16px] outline-none hover:border-st-line focus:border-st-line-strong focus:bg-st-hover`}
      />
      {compact ? null : (
        <OptionMenu label="Shape" value={tl.edl.aspect} options={SHAPES} onChange={(a) => tl.apply((e) => setShape(e, a))}>
          <button type="button" className={`flex h-8 items-center gap-1.5 rounded-full border border-st-line px-3 text-[13px] text-st-text-2 hover:bg-st-hover ${focusRing}`}>
            {shape.label} <span className="font-mono text-[11.5px] text-st-text-3">{shape.hint}</span>
            <CaretDown size={12} weight="bold" />
          </button>
        </OptionMenu>
      )}
      <div className="ml-auto flex items-center gap-1">
        <SaveBadge state={tl.state} />
        <button type="button" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!tl.canUndo} onClick={tl.undo} className={cn(btnGhost, "size-9 px-0")}>
          <ArrowUUpLeft size={18} weight="bold" />
        </button>
        <button type="button" aria-label="Redo" title="Redo (Shift+Ctrl+Z)" disabled={!tl.canRedo} onClick={tl.redo} className={cn(btnGhost, "size-9 px-0")}>
          <ArrowUUpRight size={18} weight="bold" />
        </button>
        {compact || !view.output ? null : <ShareButton kind="video" id={view.episode.id} {...share} className="ml-1 h-9 px-3" />}
        {compact ? null : (
          <span className="ml-1">
            <ExportButton shareSlot={<ExportShare />} />
          </span>
        )}
      </div>
    </header>
  );
}

function PreviewArea() {
  const { tl, playhead } = useEditor();
  const edl = tl.edl;
  const reshaped = (edl.source?.aspect ?? edl.aspect) !== edl.aspect;
  return (
    <section aria-label="Preview" className="flex min-w-0 flex-1 flex-col items-center justify-center gap-3 p-4">
      <div className="flex min-h-0 w-full flex-1 items-center justify-center">
        <Preview edl={edl} playhead={playhead} className={edl.width >= edl.height ? "w-full" : "h-full"} />
      </div>
      {reshaped ? (
        <div className="flex flex-wrap items-center justify-center gap-2 text-[13px] text-st-text-2">
          <span>Fill the new shape:</span>
          {(["crop", "blur"] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={(edl.fit ?? "crop") === f}
              onClick={() => tl.apply((e) => setShape(e, e.aspect, f))}
              className={`h-8 rounded-full border px-3 ${focusRing} ${(edl.fit ?? "crop") === f ? "border-st-gold/60 text-st-text" : "border-st-line text-st-text-3 hover:text-st-text"}`}
            >
              {f === "crop" ? "Crop to fill" : "Fit with blurred background"}
            </button>
          ))}
          {cropWarning(edl) ? <span className="w-full text-center text-[12.5px] text-st-gold">Cropping cuts more than a third of the picture.</span> : null}
        </div>
      ) : null}
    </section>
  );
}
