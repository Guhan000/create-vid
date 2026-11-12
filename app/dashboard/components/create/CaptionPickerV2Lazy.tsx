"use client";

import { Skeleton } from "@/app/components/ui/Skeleton";
import dynamic from "next/dynamic";
import { useEffect } from "react";

// The v2 caption picker draws live previews with the Remotion caption renderer
// (~100KB of JavaScript). It only shows inside the Captions modal, so it is
// loaded separately instead of with every create page, and preloaded once the
// page is idle so the first open is still instant.

const loadCaptionPickerV2 = () => import("./CaptionPickerV2").then((mod) => mod.CaptionPickerV2);

export const CaptionPickerV2Lazy = dynamic(loadCaptionPickerV2, {
  loading: () => (
    <div aria-busy="true" className="flex min-h-80 flex-col gap-4">
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-10 w-2/3" />
    </div>
  ),
});

/** Preloads the picker after the page has gone idle (no effect when `enabled` is false). */
export function usePreloadCaptionPickerV2(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const preload = (): void => {
      void loadCaptionPickerV2().catch(() => undefined);
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(preload, { timeout: 5000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(preload, 2500);
    return () => window.clearTimeout(timer);
  }, [enabled]);
}
