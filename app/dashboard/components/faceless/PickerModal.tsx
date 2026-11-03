"use client";

import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import { useCallback, useEffect, useId, useRef } from "react";

const DISMISS_DISTANCE_PX = 96;
const DISMISS_VELOCITY_PX_PER_MS = 0.6;

/**
 * Swipe-down-to-close for the phone bottom sheet. Bind the returned handlers
 * to the handle/header; the panel follows the finger and either closes (far or
 * fast enough) or springs back. Mouse and sm+ (centered dialog) are ignored.
 */
function useSheetDrag(
  panelRef: React.RefObject<HTMLDivElement | null>,
  onClose: () => void,
): Pick<React.HTMLAttributes<HTMLDivElement>, "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel"> {
  const drag = useRef<{ startY: number; startT: number; dy: number } | null>(null);

  function end(cancelled: boolean): void {
    const state = drag.current;
    const panel = panelRef.current;
    drag.current = null;
    if (!state || !panel) return;
    const velocity = state.dy / Math.max(1, performance.now() - state.startT);
    panel.style.transition = "transform var(--cv-duration-base) var(--cv-ease-out)";
    if (!cancelled && (state.dy > DISMISS_DISTANCE_PX || velocity > DISMISS_VELOCITY_PX_PER_MS)) {
      panel.style.transform = "translateY(100%)";
      window.setTimeout(onClose, 160);
    } else {
      panel.style.transform = "";
    }
  }

  return {
    onPointerDown(event) {
      if (event.pointerType === "mouse" || window.matchMedia("(min-width: 640px)").matches) return;
      if ((event.target as HTMLElement).closest("button, a, input")) return;
      const panel = panelRef.current;
      if (!panel) return;
      // The entrance animation's fill would override the inline transform.
      panel.style.animation = "none";
      panel.style.transition = "none";
      drag.current = { startY: event.clientY, startT: performance.now(), dy: 0 };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove(event) {
      const state = drag.current;
      if (!state || !panelRef.current) return;
      state.dy = Math.max(0, event.clientY - state.startY);
      panelRef.current.style.transform = `translateY(${state.dy}px)`;
    },
    onPointerUp() {
      end(false);
    },
    onPointerCancel() {
      end(true);
    },
  };
}

/**
 * Sticky picker footer (summary left, primary action right). Negative
 * offsets cancel the scroll body's padding so the bar sits flush with the
 * dialog edge. The single source for every picker's footer.
 */
export const PICKER_FOOTER_CLASS =
  "sticky -bottom-4 -mx-4 -mb-4 mt-6 flex items-center justify-between gap-4 border-t border-cv-border bg-cv-bg-elevated px-4 py-3 sm:-bottom-5 sm:-mx-6 sm:-mb-5 sm:px-6 sm:py-4";

export function PickerFooter({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}): React.ReactElement {
  return <div className={cn(PICKER_FOOTER_CLASS, className)}>{children}</div>;
}

type PickerModalProps = {
  open: boolean;
  title: string;
  description?: string;
  size?: "default" | "wide";
  /**
   * "sheet" (default): full-height panel from the right (bottom sheet on
   * phones) for pickers. "dialog": centered, for short confirmations.
   */
  variant?: "sheet" | "dialog";
  /** Accepted for compatibility; picker headers no longer show an icon. */
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  onClose: () => void;
  children: React.ReactNode;
};

export function PickerModal({
  open,
  title,
  description,
  size = "default",
  variant = "sheet",
  onClose,
  children,
}: PickerModalProps): React.ReactElement | null {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const dragHandlers = useSheetDrag(panelRef, onClose);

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
    // Remember what opened the picker so focus goes back there on close.
    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const t = window.setTimeout(() => {
      panelRef.current?.querySelector<HTMLElement>("button[data-autofocus]")?.focus();
    }, 50);
    return () => {
      window.clearTimeout(t);
      const target = returnFocusRef.current;
      returnFocusRef.current = null;
      if (target?.isConnected) window.setTimeout(() => target.focus(), 0);
    };
  }, [open]);

  if (!open) return null;

  const sheet = variant === "sheet";

  return (
    <div
      className={cn(
        "fixed inset-0 z-modal flex items-end justify-center p-0",
        sheet ? "sm:items-stretch sm:justify-end" : "sm:items-center sm:p-4 lg:p-6",
      )}
    >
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
        aria-labelledby={titleId}
        className={cn(
          "relative mx-0 flex w-full max-w-full flex-col overflow-hidden rounded-t-xl border border-cv-border-strong bg-cv-bg-elevated shadow-modal",
          "max-h-[92dvh] pb-[max(0.75rem,env(safe-area-inset-bottom))]",
          sheet
            ? cn(
                "cv-animate-side-sheet-in sm:h-dvh sm:max-h-none sm:rounded-none sm:rounded-l-xl sm:border-y-0 sm:border-r-0 sm:pb-0",
                size === "wide" ? "sm:w-[min(48rem,100vw)]" : "sm:w-[min(36rem,100vw)]",
              )
            : cn(
                "cv-animate-sheet-in sm:mx-auto sm:max-h-[min(82dvh,640px)] sm:max-w-lg sm:rounded-xl sm:pb-0",
                size === "wide" && "sm:max-h-[88dvh] sm:max-w-[860px]",
              ),
        )}
      >
        <div
          className="flex shrink-0 touch-none justify-center pb-1 pt-2.5 sm:hidden"
          aria-hidden
          {...dragHandlers}
        >
          <span className="h-1 w-10 rounded-full bg-cv-border-strong" />
        </div>
        <div
          className="flex shrink-0 items-start justify-between gap-4 border-b border-cv-border px-4 py-4 max-sm:touch-none sm:px-6 sm:py-5"
          {...dragHandlers}
        >
          <div className="min-w-0 flex-1 self-center">
            <h2
              id={titleId}
              className="font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary"
            >
              {title}
            </h2>
            {description ? (
              <p className="mt-0.5 text-body text-cv-text-tertiary">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            className="cv-hit relative -mr-1.5 -mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-cv-text-secondary transition-colors duration-fast hover:bg-cv-bg-card hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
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
