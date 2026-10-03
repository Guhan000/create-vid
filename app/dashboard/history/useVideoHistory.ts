"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { listMyVideoHistory } from "./actions";
import type { VideoHistoryItem } from "./types";

/** How often to re-poll while at least one row is `running`. */
const POLL_INTERVAL_MS = 4_000;

/**
 * Holds the history list and polls while any generation is still running, so
 * Home and Projects show live pipeline progress without a manual refresh.
 */
export function useVideoHistory(initialItems: VideoHistoryItem[]): {
  items: VideoHistoryItem[];
  setItems: React.Dispatch<React.SetStateAction<VideoHistoryItem[]>>;
  refresh: () => Promise<void>;
} {
  const [items, setItems] = useState<VideoHistoryItem[]>(initialItems);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      setItems(await listMyVideoHistory());
    } finally {
      inFlight.current = false;
    }
  }, []);

  const hasRunning = items.some((it) => it.status === "running");

  useEffect(() => {
    if (!hasRunning) return;
    const id = setInterval(() => void refresh(), POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [hasRunning, refresh]);

  return { items, setItems, refresh };
}

export function displayTitle(item: Pick<VideoHistoryItem, "title" | "prompt">): string {
  const title = item.title?.trim();
  if (title) return title;
  const prompt = item.prompt.trim();
  if (prompt) return prompt.length > 64 ? `${prompt.slice(0, 61).trimEnd()}…` : prompt;
  return "Untitled video";
}

export function formatRelative(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diffSec = Math.round((then - Date.now()) / 1000);
  const abs = Math.abs(diffSec);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (abs < 60) return rtf.format(diffSec, "second");
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diffSec / 86400), "day");
  if (abs < 86400 * 365) return rtf.format(Math.round(diffSec / (86400 * 30)), "month");
  return rtf.format(Math.round(diffSec / (86400 * 365)), "year");
}
