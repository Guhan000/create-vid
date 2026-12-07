"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MakeView } from "@/lib/studio/make-view";
import type { Stage } from "@/lib/studio/make";

export type RunKind = "export" | "remake";
export type RunInfo = {
  id: string;
  kind: RunKind;
  /** What it's doing, for the banner ("Exporting", "Making clip 3 again"). */
  label: string;
  state: "running" | "done" | "failed";
  message: string | null;
  stages: Stage[];
  /** The finished video, when this run made one. */
  output: string | null;
};

const POLL_MS = 4000;

/**
 * A run the editor started (Export, Make again): followed with the Make
 * page's status poll until the episode stops rendering (E8, E5).
 */
export function useRun(episodeId: string, onFinish: (run: RunInfo) => void) {
  const [run, setRun] = useState<RunInfo | null>(null);
  const finish = useRef(onFinish);
  useEffect(() => {
    finish.current = onFinish;
  });

  const start = useCallback((id: string, kind: RunKind, label: string) => setRun({ id, kind, label, state: "running", message: null, stages: [], output: null }), []);
  const clear = useCallback(() => setRun(null), []);

  const running = run?.state === "running" ? run : null;
  useEffect(() => {
    if (!running) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (stop) return;
      const view = await fetch(`/api/studio/episodes/${episodeId}${running.id ? `?run=${encodeURIComponent(running.id)}` : ""}`, { cache: "no-store" })
        .then((r) => (r.ok ? (r.json() as Promise<MakeView>) : null))
        .catch(() => null);
      if (stop) return;
      if (view && view.episode.status !== "rendering") {
        const failed = view.run?.state === "failed" || (view.run?.id === running.id && view.run.state !== "done") || view.episode.status === "failed";
        const done: RunInfo = {
          ...running,
          state: failed ? "failed" : "done",
          message: view.run?.message ?? null,
          stages: view.run?.stages ?? running.stages,
          output: view.output && view.output.runId === running.id ? view.output.url : null,
        };
        setRun(done);
        finish.current(done);
        return;
      }
      if (view?.run?.stages) setRun((r) => (r && r.id === running.id ? { ...r, stages: view.run!.stages } : r));
      timer = setTimeout(tick, POLL_MS);
    };
    timer = setTimeout(tick, POLL_MS);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [episodeId, running]);

  return { run, start, clear };
}
