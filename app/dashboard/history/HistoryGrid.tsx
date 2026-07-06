"use client";

import { cn } from "@/lib/utils";
import { Clapperboard, PlusCircle, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { listMyVideoHistory } from "./actions";
import type { VideoHistoryItem } from "./types";
import { VideoHistoryCard } from "./VideoHistoryCard";

/** How often to re-poll while at least one row is `running`. */
const POLL_INTERVAL_MS = 4_000;

type StatusFilter = "all" | "completed" | "running" | "failed";

const filters: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "completed", label: "Ready" },
  { id: "running", label: "Rendering" },
  { id: "failed", label: "Failed" },
];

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
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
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

  const runningCount = items.filter((it) => it.status === "running").length;

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (filter !== "all" && it.status !== filter) return false;
      if (!q) return true;
      return (
        (it.title ?? "").toLowerCase().includes(q) ||
        it.prompt.toLowerCase().includes(q)
      );
    });
  }, [items, filter, query]);

  if (items.length === 0) {
    return <EmptyState />;
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 py-5">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {filters.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                aria-pressed={active}
                className={cn(
                  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-[15px] py-2 text-[12.5px] transition",
                  active
                    ? "border border-cv-gold-bright bg-cv-gold-wash font-semibold text-cv-text-primary"
                    : "border border-cv-border-strong font-medium text-cv-text-secondary hover:text-cv-text-primary",
                )}
              >
                {f.label}
                {f.id === "all" ? (
                  <span className="font-mono text-[11px] text-cv-text-tertiary">
                    {items.length}
                  </span>
                ) : null}
                {f.id === "running" && runningCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-cv-gold-bright">
                    <span className="relative inline-flex h-1.5 w-1.5">
                      <span className="absolute inset-0 animate-ping rounded-full bg-cv-gold-bright/60" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-cv-gold-bright" />
                    </span>
                    {runningCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <label className="flex min-w-[220px] items-center gap-2 rounded-[10px] border border-cv-border-strong bg-cv-bg-surface px-[13px] py-[9px] transition focus-within:border-cv-gold-muted">
          <Search className="h-3.5 w-3.5 text-cv-text-tertiary" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects…"
            className="w-full bg-transparent text-[13px] text-cv-text-primary placeholder:text-cv-text-tertiary focus:outline-none"
          />
        </label>
      </div>

      {visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-cv-border bg-cv-bg-surface/50 px-6 py-14 text-center">
          <p className="text-sm font-medium text-cv-text-secondary">
            No videos match this filter.
          </p>
          <p className="mt-1 text-[13px] text-cv-text-tertiary">
            Try a different status or clear the search.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-[18px] pb-10">
          {visibleItems.map((item) => (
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
      )}
    </div>
  );
}

function EmptyState(): React.ReactElement {
  return (
    <div className="mt-6 rounded-2xl border border-dashed border-cv-border bg-cv-bg-surface/50 px-6 py-16 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-cv-gold-subtle text-cv-gold-bright">
        <Clapperboard className="h-6 w-6" aria-hidden />
      </div>
      <h2 className="font-display text-base font-semibold text-cv-text-primary">
        No videos yet
      </h2>
      <p className="mt-2 text-sm text-cv-text-tertiary">
        Generated videos show up here. Each one keeps its script, voiceover,
        captions, and scene images attached.
      </p>
      <Link
        href="/dashboard/create/faceless"
        className="mt-5 inline-flex items-center gap-2 rounded-[10px] bg-cv-accent px-4 py-2 text-xs font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover"
      >
        <PlusCircle className="h-4 w-4" aria-hidden />
        Create your first video
      </Link>
    </div>
  );
}
