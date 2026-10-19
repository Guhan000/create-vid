"use client";

import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";

type PickerModalProps = {
  open: boolean;
  title: string;
  description?: string;
  size?: "default" | "wide";
  /** Header glyph that gives each picker its own identity (voice, music, captions…). */
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  onClose: () => void;
  children: React.ReactNode;
};

export function PickerModal({
  open,
  title,
  description,
  size = "default",
  icon: Icon,
  onClose,
  children,
}: PickerModalProps): React.ReactElement | null {
  const panelRef = useRef<HTMLDivElement>(null);

  const onKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    },
    [onClose],
  );

  useEffect(() => {
    if (!open) return;
    document.addEventListener("keydown", onKeyDown);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prev;
    };
  }, [open, onKeyDown]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      panelRef.current?.querySelector<HTMLElement>("button[data-autofocus]")?.focus();
    }, 50);
    return () => window.clearTimeout(t);
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-modal flex items-end justify-center p-0 sm:items-center sm:p-4 lg:p-6">
      <button
        type="button"
        className="cv-animate-overlay-in absolute inset-0 bg-cv-backdrop backdrop-blur-[4px]"
        aria-label="Close dialog"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="picker-modal-title"
        className={cn(
          "cv-animate-dialog-in relative mx-0 flex w-full max-w-full flex-col overflow-hidden rounded-t-xl border border-cv-border-strong bg-cv-bg-elevated shadow-modal",
          "max-h-[min(78dvh,600px)] pb-[max(0.75rem,env(safe-area-inset-bottom))]",
          size === "wide"
            ? "sm:mx-auto sm:max-h-[88dvh] sm:max-w-[860px] sm:rounded-xl sm:pb-0"
            : "sm:mx-auto sm:max-h-[min(82dvh,640px)] sm:max-w-lg sm:rounded-xl sm:pb-0",
          "lg:max-h-[min(88dvh,760px)]",
        )}
      >
        <div
          className="pointer-events-none flex shrink-0 justify-center pt-2 sm:hidden"
          aria-hidden
        >
          <span className="h-1 w-10 rounded-full bg-cv-border-strong" />
        </div>
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-cv-border px-4 py-4 sm:px-6 sm:py-5">
          {Icon ? (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep text-cv-text-secondary">
              <Icon className="h-4 w-4" aria-hidden />
            </span>
          ) : null}
          <div className="min-w-0 flex-1 self-center">
            <h2
              id="picker-modal-title"
              className="font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary"
            >
              {title}
            </h2>
            {description ? (
              <p className="mt-1 text-body text-cv-text-secondary">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            className="-mr-1.5 -mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-cv-text-secondary transition-colors duration-fast hover:bg-cv-bg-card hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {children}
        </div>
      </div>
    </div>
  );
}
