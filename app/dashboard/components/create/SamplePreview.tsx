"use client";

import { VideoPreviewPanel, type PreviewExampleKey } from "@/app/dashboard/components/faceless/VideoPreviewPanel";
import type { AspectRatioId } from "@/app/dashboard/components/faceless/constants";
import { Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

/**
 * Sample video on the right of a create form (xl and up): the same sticky
 * "Preview" rail as the Faceless form, a portrait player as tall as the
 * screen allows.
 */
export function SampleRail({
  aspect,
  exampleKey,
  label,
}: {
  aspect: AspectRatioId;
  exampleKey: PreviewExampleKey;
  label: string;
}): React.ReactElement {
  const titleId = useId();
  return (
    <aside className="sticky top-0 hidden self-start pb-6 xl:block" aria-labelledby={titleId}>
      <h2 id={titleId} className="mb-3 flex items-baseline justify-between gap-3">
        <span className="text-title font-semibold text-cv-text-primary">Preview</span>
        <span className="truncate text-caption text-cv-text-tertiary">{label}</span>
      </h2>
      <VideoPreviewPanel variant="rail" aspect={aspect} durationSeconds={30} exampleKey={exampleKey} />
    </aside>
  );
}

/** Opens the sample drawer; used by the Generate bar's Preview button below xl. */
export function openSamplePreview(): void {
  window.dispatchEvent(new Event("cv:open-preview"));
}

/**
 * Sample slide-over below xl, opened by the "cv:open-preview" event (the
 * Generate bar's Preview button). Same drawer, keyboard and focus behaviour
 * as the other create forms.
 */
export function SamplePreviewDrawer({
  aspect,
  exampleKey,
}: {
  aspect: AspectRatioId;
  exampleKey: PreviewExampleKey;
}): React.ReactElement | null {
  const [open, setOpen] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const close = useCallback((): void => {
    setOpen(false);
    window.setTimeout(() => {
      returnFocusRef.current?.focus();
      returnFocusRef.current = null;
    }, 0);
  }, []);

  useEffect(() => {
    const onOpen = (): void => {
      returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setOpen(true);
    };
    window.addEventListener("cv:open-preview", onOpen);
    return () => window.removeEventListener("cv:open-preview", onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 50);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
    };
  }, [close, open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-modal">
      <div className="cv-animate-overlay-in absolute inset-0 bg-cv-backdrop backdrop-blur-[4px]" onClick={close} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Video preview"
        className="cv-animate-drawer-in-right absolute inset-y-0 right-0 flex w-full max-w-[440px] flex-col border-l border-cv-border-strong bg-cv-bg-elevated shadow-modal"
      >
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-cv-border px-4 sm:px-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-cv-text-tertiary" aria-hidden />
            <h2 className="text-title font-semibold text-cv-text-primary">Preview</h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={close}
            aria-label="Close preview"
            className="inline-flex size-10 items-center justify-center rounded-md text-cv-text-secondary transition-colors duration-fast hover:bg-cv-bg-card hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </header>
        <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto">
          <VideoPreviewPanel aspect={aspect} durationSeconds={30} exampleKey={exampleKey} />
        </div>
      </aside>
    </div>
  );
}
