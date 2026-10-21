"use client";

import { useEffect, type RefObject } from "react";

/**
 * Plays a muted, looping <video> only while it is near the viewport, so
 * off-screen sample clips stop using data and battery on phones. Use instead
 * of `autoPlay`, with `muted loop playsInline`. Pass `src` so a source change
 * restarts playback. Under reduced motion it stays paused, unless
 * `playUnderReducedMotion` (for clips with no still fallback: an unplayed
 * video can render as a black frame on iOS).
 */
export function usePlayWhenVisible(
  ref: RefObject<HTMLVideoElement | null>,
  enabled = true,
  src?: string | null,
  playUnderReducedMotion = false,
): void {
  useEffect(() => {
    const video = ref.current;
    if (!video || !enabled) return;
    if (!playUnderReducedMotion && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void video.play().catch(() => undefined);
        else video.pause();
      },
      { rootMargin: "100px" },
    );
    io.observe(video);
    return () => io.disconnect();
  }, [ref, enabled, src, playUnderReducedMotion]);
}
