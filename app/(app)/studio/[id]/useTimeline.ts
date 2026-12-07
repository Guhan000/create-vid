"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Edl } from "@/lib/engine/edl-types";
import { pushHistory, redoHistory, startHistory, undoHistory, type History } from "@/lib/studio/editor-history";
import { reloadTimelineAction, saveTimelineAction } from "../actions";

export type SaveState = "saved" | "unsaved" | "saving" | "conflict" | "error";

const SAVE_DELAY_MS = 1000;

/**
 * The editor's timeline (E3, E4, E-D12): the EDL with undo and redo, saved
 * about a second after each change with its version number. A save over an
 * older version is refused ("Changed elsewhere, reload") and editing stops
 * until the newer timeline is loaded. Every change goes through `apply` with
 * an E1 function: the UI never edits the EDL itself.
 */
export function useTimeline(episodeId: string, initial: { edl: Edl; version: number }) {
  const [hist, setHist] = useState<History<Edl>>(() => startHistory(initial.edl));
  const [state, setState] = useState<SaveState>("saved");
  const [notice, setNotice] = useState<string | null>(null);
  const version = useRef(initial.version);
  const saved = useRef<Edl>(initial.edl);
  const latest = useRef<Edl>(initial.edl);
  const busy = useRef(false);
  const blocked = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** While the engine changes the timeline (Make again), edits wait: its swap would refuse them. */
  const lockedBy = useRef<string | null>(null);
  const [locked, setLocked] = useState<string | null>(null);

  latest.current = hist.present;

  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (blocked.current) return false;
    if (busy.current) {
      // A save is running: wait for it, then save what changed meanwhile.
      await new Promise((r) => setTimeout(r, 150));
      return flush();
    }
    const edl = latest.current;
    if (edl === saved.current) {
      setState("saved");
      return true;
    }
    busy.current = true;
    setState("saving");
    try {
      const r = await saveTimelineAction(episodeId, edl, version.current);
      if (r.ok) {
        version.current = r.version;
        saved.current = edl;
        if (latest.current === edl) setState("saved");
        else return await flush();
        return true;
      }
      if (r.conflict) {
        blocked.current = true;
        setState("conflict");
        return false;
      }
      setState("error");
      setNotice(r.error);
      return false;
    } catch {
      setState("error");
      setNotice("Couldn't save. Check your connection.");
      return false;
    } finally {
      busy.current = false;
    }
  }, [episodeId]);

  useEffect(() => {
    if (hist.present === saved.current || blocked.current) return;
    setState((s) => (s === "saving" ? s : "unsaved"));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
  }, [hist.present, flush]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (latest.current !== saved.current && !blocked.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  /** One edit. A refused edit (EdlEditError) shows its message and changes nothing. */
  const apply = useCallback((edit: (edl: Edl) => Edl): boolean => {
    if (blocked.current || lockedBy.current) {
      setNotice(lockedBy.current ?? "Changed elsewhere, reload.");
      return false;
    }
    try {
      const next = edit(latest.current);
      latest.current = next;
      setHist((h) => pushHistory(h, next));
      setNotice(null);
      return true;
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "That edit didn't work.");
      return false;
    }
  }, []);

  /** A timeline the server already saved (re-voice, a new AI clip): it becomes the base, and undo can still step back. */
  const adopt = useCallback((edl: Edl, v: number) => {
    version.current = v;
    saved.current = edl;
    latest.current = edl;
    setHist((h) => pushHistory(h, edl));
    setState("saved");
  }, []);

  const undo = useCallback(() => !blocked.current && !lockedBy.current && setHist((h) => undoHistory(h)), []);
  const redo = useCallback(() => !blocked.current && !lockedBy.current && setHist((h) => redoHistory(h)), []);
  const lock = useCallback((why: string | null) => {
    lockedBy.current = why;
    setLocked(why);
  }, []);

  const reload = useCallback(async () => {
    const r = await reloadTimelineAction(episodeId);
    if (!r.ok) {
      setNotice(r.error);
      return;
    }
    blocked.current = false;
    version.current = r.version;
    saved.current = r.edl;
    latest.current = r.edl;
    setHist(startHistory(r.edl));
    setState("saved");
    setNotice(null);
  }, [episodeId]);

  return {
    edl: hist.present,
    canUndo: hist.past.length > 0,
    canRedo: hist.future.length > 0,
    state,
    locked,
    lock,
    notice,
    setNotice,
    version: () => version.current,
    apply,
    adopt,
    undo,
    redo,
    flush,
    reload,
  };
}

export type TimelineApi = ReturnType<typeof useTimeline>;
