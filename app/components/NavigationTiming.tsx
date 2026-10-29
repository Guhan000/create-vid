"use client";

import { captureEvent } from "@/lib/analytics/track";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

// Speed baseline (perf plan, Phase 0). Web vitals only cover full page loads;
// this times in-app navigations from the tap that started them.
const MAX_TAP_AGE_MS = 15_000;
const MAX_READY_WAIT_MS = 30_000;
// Dashboard loading.tsx skeletons ("Loading", "Loading schedule").
const LOADING_SKELETON = 'main [role="status"][aria-label^="Loading"]';

type Tap = { at: number; trigger: "link" | "button" | "other" };

function tapFrom(event: Event): Tap {
  const target = event.target instanceof Element ? event.target.closest("a, button") : null;
  return {
    at: performance.now(),
    trigger: target?.tagName === "A" ? "link" : target ? "button" : "other",
  };
}

/** Resolves with the time the loading skeleton disappeared, or null on timeout. */
function whenContentShown(isCancelled: () => boolean): Promise<number | null> {
  return new Promise((resolve) => {
    const startedAt = performance.now();
    const check = (): void => {
      if (isCancelled()) return resolve(null);
      if (!document.querySelector(LOADING_SKELETON)) return resolve(performance.now());
      if (performance.now() - startedAt > MAX_READY_WAIT_MS) return resolve(null);
      window.setTimeout(check, 100);
    };
    check();
  });
}

/**
 * Sends `navigation_timing` for each in-app navigation that followed a tap:
 * `commit_ms` until the new page (or its loading skeleton) is painted, and
 * `ready_ms` until the skeleton is gone and the content is shown.
 */
export function NavigationTiming(): null {
  const pathname = usePathname();
  const lastTap = useRef<Tap | null>(null);
  const previousPath = useRef<string | null>(null);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent): void => {
      lastTap.current = tapFrom(event);
    };
    // Keyboard activation (Enter/Space) fires click without a pointerdown.
    const onClick = (event: MouseEvent): void => {
      if (event.detail === 0) lastTap.current = tapFrom(event);
    };
    document.addEventListener("pointerdown", onPointerDown, { capture: true, passive: true });
    document.addEventListener("click", onClick, { capture: true, passive: true });
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, { capture: true });
      document.removeEventListener("click", onClick, { capture: true });
    };
  }, []);

  useEffect(() => {
    const from = previousPath.current;
    previousPath.current = pathname;
    const tap = lastTap.current;
    lastTap.current = null;
    // First render is a full page load (web vitals cover it); back/forward has no tap.
    if (from === null || from === pathname || !tap) return;
    if (performance.now() - tap.at > MAX_TAP_AGE_MS) return;

    let cancelled = false;
    const isCancelled = (): boolean => cancelled;
    // Two frames: the new route has been painted.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (cancelled) return;
        const committedAt = performance.now();
        void whenContentShown(isCancelled).then((readyAt) => {
          if (cancelled) return;
          captureEvent("navigation_timing", {
            from,
            to: pathname,
            trigger: tap.trigger,
            commit_ms: Math.round(committedAt - tap.at),
            ready_ms: Math.round((readyAt ?? committedAt) - tap.at),
            ready_timed_out: readyAt === null,
          });
        });
      }),
    );
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  return null;
}
