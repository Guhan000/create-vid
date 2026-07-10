"use client";

import { cn } from "@/lib/utils";
import { AlertCircle, X } from "lucide-react";

export function DashboardToast({
  message,
  open,
  onDismiss,
}: {
  message: string;
  open: boolean;
  onDismiss?: () => void;
}): React.ReactElement | null {
  if (!open) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 top-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] items-start gap-3 rounded-xl border border-cv-gold-muted bg-cv-bg-surface px-4 py-3 text-sm text-cv-text-primary shadow-[0_18px_50px_rgba(0,0,0,0.45)]"
    >
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cv-gold-subtle text-cv-gold-bright">
        <AlertCircle className="h-4 w-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1 pt-1 font-semibold leading-snug">
        {message}
      </span>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-cv-text-tertiary transition",
            "hover:bg-cv-bg-elevated hover:text-cv-text-primary",
          )}
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
