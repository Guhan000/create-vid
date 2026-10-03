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
      className="cv-animate-fade-up fixed inset-x-4 top-4 z-toast flex items-center gap-3 rounded-lg border border-cv-border-strong bg-cv-bg-elevated py-3 pl-4 pr-2 text-body text-cv-text-primary shadow-popover sm:inset-x-auto sm:right-6 sm:w-[min(26rem,calc(100vw-3rem))]"
    >
      <AlertCircle className="h-4 w-4 shrink-0 text-cv-warning" aria-hidden />
      <span className="min-w-0 flex-1">
        {message}
      </span>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-sm text-cv-text-tertiary transition-colors duration-fast",
            "hover:bg-cv-bg-card hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
          )}
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
