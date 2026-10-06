"use client";

import { useEffect, useRef } from "react";

/**
 * Wraps a CSS-animated graphic and pauses every animation inside it while it
 * is off screen (data-motion="off", see globals.css). Starts paused, so a
 * graphic far down the page costs nothing until it is scrolled to.
 */
export function InViewMotion({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}): React.ReactElement {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      el.dataset.motion = entry.isIntersecting ? "on" : "off";
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} data-motion="off" className={className}>
      {children}
    </div>
  );
}
