"use client";

import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

/**
 * One-row tile gallery (video type, genre, style). Tiles keep a fixed width
 * and the row scrolls sideways: swipe on touch, ‹ › arrows in the section
 * header on desktop. Edge fades come from `cv-scroll-fade-x`. The padding +
 * negative margin keeps focus rings from being clipped by the scroller.
 */
export const tileRailClasses =
  "-m-1 flex snap-x snap-mandatory scroll-px-1 gap-2 p-1 cv-scroll-fade-x";

export type TileRail = {
  /** Pass as `ref` on the scrolling row (a callback, so remounted sections reattach). */
  attach: (node: HTMLDivElement | null) => void;
  canPrev: boolean;
  canNext: boolean;
  step: (direction: -1 | 1) => void;
};

export function useTileRail(): TileRail {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const [edges, setEdges] = useState({ canPrev: false, canNext: false });

  const update = useCallback(() => {
    if (!node) return;
    const canPrev = node.scrollLeft > 2;
    const canNext = node.scrollLeft + node.clientWidth < node.scrollWidth - 2;
    setEdges((prev) =>
      prev.canPrev === canPrev && prev.canNext === canNext ? prev : { canPrev, canNext },
    );
  }, [node]);

  useEffect(() => {
    if (!node) return;
    // Start with the chosen tile in view, without moving the page.
    const selected = node.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (selected) {
      const tile = selected.getBoundingClientRect();
      const row = node.getBoundingClientRect();
      if (tile.right > row.right || tile.left < row.left) {
        node.scrollBy({ left: tile.left - row.left - 16, behavior: "instant" });
      }
    }
    // The observer reports once on start, which sets the initial arrow state.
    node.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => {
      node.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [node, update]);

  const step = useCallback(
    (direction: -1 | 1) => {
      if (!node) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      node.scrollBy({ left: direction * node.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
    },
    [node],
  );

  return { attach: setNode, canPrev: edges.canPrev, canNext: edges.canNext, step };
}

const arrowClasses =
  "inline-flex size-7 items-center justify-center rounded-sm border border-cv-border-strong text-cv-text-secondary transition-colors duration-fast ease-cv hover:bg-cv-bg-elevated hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent disabled:pointer-events-none disabled:opacity-35";

/** Count + ‹ › arrows for a section header. Arrows hide on touch and when the row fits. */
export function TileRailArrows({
  rail,
  label,
  count,
}: {
  rail: TileRail;
  /** Plural noun for the arrow labels, e.g. "styles". */
  label: string;
  /** e.g. "20 styles" */
  count?: string;
}): React.ReactElement {
  const scrollable = rail.canPrev || rail.canNext;
  return (
    <div className="flex items-center gap-1.5">
      {count ? (
        <span className="mr-1 font-mono text-caption tabular-nums text-cv-text-tertiary">{count}</span>
      ) : null}
      <div className={cn("flex gap-1.5 max-sm:hidden pointer-coarse:hidden", !scrollable && "hidden")}>
        <button
          type="button"
          onClick={() => rail.step(-1)}
          disabled={!rail.canPrev}
          aria-label={`Previous ${label}`}
          className={arrowClasses}
        >
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => rail.step(1)}
          disabled={!rail.canNext}
          aria-label={`More ${label}`}
          className={arrowClasses}
        >
          <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
