"use client";

import { createContext, useContext } from "react";
import type { EditorView } from "@/lib/studio/editor";
import type { Playhead } from "./playhead";
import type { TimelineApi } from "./useTimeline";
import type { RunInfo, RunKind } from "./useRun";

export type PanelId = "scenes" | "text" | "captions" | "voice" | "audio";

/** What every part of the editor shares: the timeline, the playhead, the selection and the Linked switch. */
export type EditorCtx = {
  view: EditorView;
  tl: TimelineApi;
  playhead: Playhead;
  /** Ids on the timeline: clips, cards, overlays, sounds, or `w<index>` for a caption word. */
  selected: string[];
  select: (ids: string[], add?: boolean) => void;
  linked: boolean;
  setLinked: (on: boolean) => void;
  panel: PanelId;
  openPanel: (p: PanelId) => void;
  balance: number | null;
  setBalance: (n: number | null) => void;
  /** Lets a panel know which beat's takes and prices are current after a pick or a remake. */
  setView: (fn: (v: EditorView) => EditorView) => void;
  /** Fresh words, takes and prices for the clips (after a new clip or a remake). */
  refreshBeats: () => Promise<void>;
  /** The run the editor started (Export, Make again), followed until it ends. */
  run: RunInfo | null;
  startRun: (id: string, kind: RunKind, label: string) => void;
  clearRun: () => void;
};

const Ctx = createContext<EditorCtx | null>(null);
export const EditorProvider = Ctx.Provider;

export function useEditor(): EditorCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useEditor outside the editor");
  return c;
}

/** Hairline section inside a panel. */
export function PanelSection({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-b border-st-line px-4 py-4 last:border-b-0">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[12.5px] font-medium uppercase tracking-[0.08em] text-st-text-3">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
