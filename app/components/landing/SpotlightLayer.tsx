"use client";

import { useEffect, useRef } from "react";

/**
 * Drop inside any `relative` card: tracks the pointer over the parent and
 * paints a soft light under it. Pure decoration — no pointer events, and it
 * stays put (centered at the top) for touch and reduced-motion visitors.
 */
export function SpotlightLayer(): React.ReactElement {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    const onMove = (event: PointerEvent): void => {
      if (event.pointerType !== "mouse") return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = parent.getBoundingClientRect();
        el.style.setProperty("--cv-spot-x", `${event.clientX - rect.left}px`);
        el.style.setProperty("--cv-spot-y", `${event.clientY - rect.top}px`);
      });
    };
    parent.addEventListener("pointermove", onMove);
    return () => {
      cancelAnimationFrame(frame);
      parent.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div
      ref={ref}
      className="cv-spotlight pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-slow group-hover:opacity-100"
      aria-hidden
    />
  );
}
