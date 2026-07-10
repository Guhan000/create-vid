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
    if (el.getBoundingClientRect().top <= window.innerHeight) return;

    el.classList.add("cv-pre-reveal");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add("cv-inview");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -60px" },
    );
    io.observe(el);
    return () => io.disconnect();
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
