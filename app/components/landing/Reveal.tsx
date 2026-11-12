"use client";

import { useEffect, useRef } from "react";

/**
 * Scroll-entrance wrapper. Content is visible by default; the hide class is
 * only applied from JS when the element is still below the viewport, so
 * no-JS visitors, reduced-motion users, and headless renderers always see it.
 */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}): React.ReactElement {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let revealObserver: IntersectionObserver | null = null;
    // Where the element starts comes from an observer, not getBoundingClientRect():
    // every Reveal reading layout and then adding a class in its mount effect
    // forced one full-page layout per Reveal during hydration (~1.5s on a
    // throttled phone). The observer's first report needs no forced layout.
    const startObserver = new IntersectionObserver(([start]) => {
      startObserver.disconnect();
      const viewportHeight = start?.rootBounds?.height ?? window.innerHeight;
      // Already on screen (or above it): leave it visible, no entrance animation.
      if (!start || start.boundingClientRect.top <= viewportHeight) return;

      el.classList.add("cv-pre-reveal");
      revealObserver = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) {
            el.classList.add("cv-inview");
            revealObserver?.disconnect();
          }
        },
        { rootMargin: "0px 0px -60px" },
      );
      revealObserver.observe(el);
    });
    startObserver.observe(el);
    return () => {
      startObserver.disconnect();
      revealObserver?.disconnect();
    };
  }, []);

  return (
    <div
      ref={ref}
      className={className}
      style={{ "--cv-reveal-delay": `${delay}s` } as React.CSSProperties}
    >
      {children}
    </div>
  );
}
