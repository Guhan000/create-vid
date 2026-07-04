"use client";

import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";

type PickerModalProps = {
  open: boolean;
  title: string;
  description?: string;
  size?: "default" | "wide";
  onClose: () => void;
  children: React.ReactNode;
};

export function PickerModal({
  open,
  title,
  description,
  size = "default",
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
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-4 lg:p-6">
      <button
        type="button"
        className="absolute inset-0 bg-black/60"
        aria-label="Close dialog"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="picker-modal-title"
        className={cn(
          "relative z-10 mx-0 flex w-full max-w-full flex-col overflow-hidden rounded-t-xl border border-cv-border-strong bg-cv-bg-surface",
          "shadow-[0_-12px_48px_rgba(0,0,0,0.55)]",
          "max-h-[min(78dvh,600px)] pb-[max(0.75rem,env(safe-area-inset-bottom))]",
          size === "wide"
            ? "sm:mx-auto sm:max-h-[min(82dvh,640px)] sm:max-w-3xl sm:rounded-xl sm:pb-0 sm:shadow-2xl"
            : "sm:mx-auto sm:max-h-[min(82dvh,640px)] sm:max-w-lg sm:rounded-xl sm:pb-0 sm:shadow-2xl",
          "lg:max-h-[min(85dvh,720px)]",
        )}
      >
        <div
          className="pointer-events-none flex shrink-0 justify-center pt-2 sm:hidden"
          aria-hidden
        >
          <span className="h-1 w-10 rounded-full bg-cv-text-tertiary/40" />
        </div>
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-cv-border px-4 py-3 sm:px-5">
          <div className="min-w-0 flex-1">
            <h2
              id="picker-modal-title"
              className="text-sm font-semibold tracking-tight text-cv-text-primary sm:text-base"
            >
              {title}
            </h2>
            {description ? (
              <p className="mt-0.5 truncate text-xs leading-relaxed text-cv-text-tertiary">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-cv-text-tertiary transition-colors hover:bg-cv-bg-elevated hover:text-cv-text-primary"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto px-3 py-2 sm:px-4 sm:py-4">
          {children}
        </div>
      </div>
    </div>
  );
}
