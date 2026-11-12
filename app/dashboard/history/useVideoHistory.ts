"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { listMyVideoHistory } from "./actions";
import type { VideoHistoryItem } from "./types";
import { QUEUED_POLL_INTERVAL_MS } from "@/app/dashboard/components/shared/queue-status";

/** How often to re-poll while at least one row is `running` (and working). */
const POLL_INTERVAL_MS = 4_000;

/**
 * Holds the history list and polls while any generation is still running, so
 * Home and Projects show live pipeline progress without a manual refresh.
 */
export function useVideoHistory(initialItems: VideoHistoryItem[], initialNow: number): {
  items: VideoHistoryItem[];
  setItems: React.Dispatch<React.SetStateAction<VideoHistoryItem[]>>;
  refresh: () => Promise<void>;
  relativeNow: number;
} {
  const [items, setItems] = useState<VideoHistoryItem[]>(initialItems);
  // The serialized server snapshot must also be the browser's first render.
  const [relativeNow, setRelativeNow] = useState(initialNow);
  const inFlight = useRef(false);

  useEffect(() => {
    const initialRefresh = window.setTimeout(() => setRelativeNow(Date.now()), 0);
    const interval = window.setInterval(() => setRelativeNow(Date.now()), 30_000);
    return () => {
      window.clearTimeout(initialRefresh);
      window.clearInterval(interval);
    };
  }, []);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      setItems(await listMyVideoHistory());
    } finally {
      inFlight.current = false;
    }
  }, []);

  const running = items.filter((it) => it.status === "running");
  const hasRunning = running.length > 0;
  // Every running video is waiting in the capacity queue: poll gently.
  const allQueued = hasRunning && running.every((it) => it.queue !== null);
  const interval = allQueued ? QUEUED_POLL_INTERVAL_MS : POLL_INTERVAL_MS;

  useEffect(() => {
    if (!hasRunning) return;
    // A background tab doesn't poll (no Worker request or database read nobody
    // sees); it catches up as soon as it is visible again.
    const tick = (): void => {
      if (document.visibilityState !== "hidden") void refresh();
    };
    const onVisibilityChange = (): void => {
      if (document.visibilityState === "visible") void refresh();
    };
    const id = setInterval(tick, interval);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [hasRunning, interval, refresh]);

  return { items, setItems, refresh, relativeNow };
}

export function displayTitle(item: Pick<VideoHistoryItem, "title" | "prompt">): string {
  const title = item.title?.trim();
  if (title) return title;
  const prompt = item.prompt.trim();
  if (prompt) return prompt.length > 64 ? `${prompt.slice(0, 61).trimEnd()}…` : prompt;
  return "Untitled video";
}

export function formatRelative(iso: string, now: number): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diffSec = Math.round((then - now) / 1000);
  const abs = Math.abs(diffSec);
  // The dashboard is English; an explicit locale avoids server/browser defaults diverging.
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (abs < 60) return rtf.format(diffSec, "second");
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diffSec / 86400), "day");
  if (abs < 86400 * 365) return rtf.format(Math.round(diffSec / (86400 * 30)), "month");
  return rtf.format(Math.round(diffSec / (86400 * 365)), "year");
}
