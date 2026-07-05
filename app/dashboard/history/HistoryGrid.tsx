"use client";

import { Clapperboard, PlusCircle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { listMyVideoHistory } from "./actions";
import type { VideoHistoryItem } from "./types";
import { VideoHistoryCard } from "./VideoHistoryCard";

/** How often to re-poll while at least one row is `running`. */
const POLL_INTERVAL_MS = 4_000;

/**
 * Holds the cached history list, polls while any row is still generating, and
 * fades down the highlight on the just-created card after a few seconds.
 */
export function HistoryGrid({
  initialItems,
}: {
  initialItems: VideoHistoryItem[];
}): React.ReactElement {
  const [items, setItems] = useState<VideoHistoryItem[]>(initialItems);
  const searchParams = useSearchParams();
  const highlightId = searchParams.get("new");
  const [highlightActive, setHighlightActive] = useState(Boolean(highlightId));
  const [retryHighlightId, setRetryHighlightId] = useState<string | null>(null);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const next = await listMyVideoHistory();
      setItems(next);
    } finally {
      inFlight.current = false;
    }
  }, []);

  // Poll while any row is still running.
  useEffect(() => {
    const hasRunning = items.some((it) => it.status === "running");
    if (!hasRunning) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }
    if (intervalRef.current) return;
    intervalRef.current = setInterval(() => {
      void refresh();
    }, POLL_INTERVAL_MS);
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [items, refresh]);

  // If we landed here from a fresh "Generate", the row was just inserted —
  // do an immediate refresh in case the initial server fetch raced the insert.
  useEffect(() => {
    if (!highlightId) return;
    if (!items.some((it) => it.id === highlightId)) {
      void refresh();
    }
  }, [highlightId, items, refresh]);

  useEffect(() => {
    if (!highlightActive) return;
    const t = setTimeout(() => setHighlightActive(false), 6_000);
    return () => clearTimeout(t);
  }, [highlightActive]);

  useEffect(() => {
    if (!retryHighlightId) return;
    const t = setTimeout(() => setRetryHighlightId(null), 6_000);
    return () => clearTimeout(t);
  }, [retryHighlightId]);

  if (items.length === 0) {
    return <EmptyState />;
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((item) => (
        <VideoHistoryCard
          key={item.id}
          item={item}
          highlight={
            (highlightActive && item.id === highlightId) ||
            item.id === retryHighlightId
          }
          onRetryStarted={(generationId) => {
            setRetryHighlightId(generationId);
            void refresh();
          }}
        />
      ))}
    </div>
  );
}

function EmptyState(): React.ReactElement {
  return (
    <div className="rounded-2xl border border-dashed border-cv-border bg-cv-bg-surface/50 px-6 py-16 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-cv-gold-subtle text-cv-gold-bright">
        <Clapperboard className="h-6 w-6" aria-hidden />
      </div>
      <h2 className="text-base font-semibold text-cv-text-primary">No videos yet</h2>
      <p className="mt-2 text-sm text-cv-text-tertiary">
        Generated videos show up here. Each one keeps its script, voiceover,
        captions, and scene images attached.
      </p>
      <Link
        href="/dashboard/create/faceless"
        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-cv-accent px-4 py-2 text-xs font-semibold text-cv-accent-ink shadow-[0_0_16px_var(--cv-gold-glow)] transition hover:bg-cv-accent-hover"
      >
        <PlusCircle className="h-4 w-4" aria-hidden />
        Create your first video
      </Link>
    </div>
  );
}
