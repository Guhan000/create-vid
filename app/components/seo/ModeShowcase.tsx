"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { HoverVideo } from "../landing/HoverVideo";
import type { ModePageContent, ShowcaseShape } from "./mode-pages";

/** Tile shape classes (static strings so Tailwind generates them). Height is fixed, width follows the shape. */
const SHAPE: Record<ShowcaseShape, string> = {
  "9:16": "aspect-[9/16]",
  "9:14": "aspect-[9/14]",
  "4:5": "aspect-[4/5]",
  "1:1": "aspect-square",
  "16:9": "aspect-video",
};

/**
 * Example clips for the mode, right under the hero: a filmstrip of equal-height
 * tiles in each clip's own shape (tall shorts next to square and wide ones).
 * Hover (or tap the play button) to watch; scroll sideways or use the arrows.
 */
export function ModeShowcase({ content }: { content: ModePageContent }): React.ReactElement {
  const { showcase } = content;
  const rail = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ prev: false, next: false });

  const update = useCallback(() => {
    const el = rail.current;
    if (!el) return;
    const prev = el.scrollLeft > 4;
    const next = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setEdges((e) => (e.prev === prev && e.next === next ? e : { prev, next }));
  }, []);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [update]);

  const step = (dir: -1 | 1): void => {
    const el = rail.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <section id="examples" className="scroll-mt-24 py-16 sm:py-20" aria-labelledby="examples-heading">
      <div className="mx-auto flex max-w-content flex-col gap-4 px-4 sm:px-6 md:flex-row md:items-end md:justify-between lg:px-10">
        <div className="max-w-[620px]">
          <h2
            id="examples-heading"
            className="font-display text-[clamp(1.9rem,4.5vw,2.65rem)] font-bold leading-[1.1] tracking-tight text-cv-text-primary [text-wrap:balance]"
          >
            {showcase.title}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-cv-text-secondary [text-wrap:pretty]">{showcase.lead}</p>
        </div>
        <div className="hidden shrink-0 gap-2 md:flex">
          {([-1, 1] as const).map((dir) => (
            <button
              key={dir}
              type="button"
              onClick={() => step(dir)}
              disabled={dir < 0 ? !edges.prev : !edges.next}
              aria-label={dir < 0 ? "Previous examples" : "Next examples"}
              className="flex size-10 items-center justify-center rounded-full border border-cv-border-strong text-cv-text-secondary transition-colors duration-base hover:border-cv-gold-muted hover:text-cv-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-cv-accent disabled:pointer-events-none disabled:opacity-35"
            >
              {dir < 0 ? <ChevronLeft className="size-4" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}
            </button>
          ))}
        </div>
      </div>

      <ul
        ref={rail}
        className="mt-8 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 [scrollbar-width:none] sm:gap-4 sm:scroll-px-6 sm:px-6 lg:scroll-px-[max(2.5rem,calc((100vw-70rem)/2))] lg:px-[max(2.5rem,calc((100vw-70rem)/2))] [&::-webkit-scrollbar]:hidden"
        aria-label={showcase.title}
      >
        {showcase.items.map((item) => (
          <li key={item.sample.video} className="shrink-0 snap-start">
            <figure className="group flex w-min flex-col gap-2.5">
              <HoverVideo
                sample={item.sample}
                className={cn(
                  "h-[320px] w-auto max-w-[86vw] rounded-xl border border-cv-border transition-[border-color] duration-base hover:border-cv-border-strong sm:h-[380px] lg:h-[440px]",
                  SHAPE[item.shape],
                )}
              />
              <figcaption className="px-0.5 text-label text-cv-text-secondary">{item.caption}</figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
