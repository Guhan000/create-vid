"use client";

import { cn } from "@/lib/utils";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type ToastTone = "success" | "danger" | "warning" | "info";

type ToastInput = {
  message: string;
  tone?: ToastTone;
  /** Optional single action, e.g. { label: "Open", href: "/dashboard/history" }. */
  action?: { label: string; href?: string; onClick?: () => void };
  /** ms; default 4000. Danger toasts stay until dismissed. */
  duration?: number;
};

type ToastState = ToastInput & { id: number };

const ToastContext = createContext<((toast: ToastInput) => void) | null>(null);

const icons = { success: CheckCircle2, danger: XCircle, warning: AlertTriangle, info: Info } as const;
const iconTone = { success: "text-cv-success", danger: "text-cv-danger", warning: "text-cv-warning", info: "text-cv-info" } as const;

/** One toast at a time: a new one replaces the current. Bottom-right desktop, top on mobile. */
export function ToastProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const [toast, setToast] = useState<ToastState | null>(null);
  const counter = useRef(0);

  const show = useCallback((input: ToastInput) => {
    counter.current += 1;
    setToast({ ...input, id: counter.current });
  }, []);

  const dismiss = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const tone = toast.tone ?? "success";
    if (tone === "danger" && toast.duration === undefined) return;
    const timer = window.setTimeout(dismiss, toast.duration ?? 4000);
    return () => window.clearTimeout(timer);
  }, [toast, dismiss]);

  const tone = toast?.tone ?? "success";
  const Icon = icons[tone];

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        aria-live={tone === "danger" ? "assertive" : "polite"}
        className="pointer-events-none fixed inset-x-4 top-4 z-toast flex justify-center sm:inset-x-auto sm:bottom-6 sm:right-6 sm:top-auto"
      >
        {toast ? (
          <div
            key={toast.id}
            role={tone === "danger" ? "alert" : "status"}
            className="cv-animate-fade-up pointer-events-auto flex w-full max-w-[420px] items-center gap-3 rounded-lg border border-cv-border-strong bg-cv-bg-elevated py-3 pl-4 pr-2 shadow-popover"
          >
            <Icon className={cn("size-4 shrink-0", iconTone[tone])} aria-hidden />
            <p className="min-w-0 flex-1 text-body text-cv-text-primary">{toast.message}</p>
            {toast.action ? (
              toast.action.href ? (
                <Link
                  href={toast.action.href}
                  onClick={dismiss}
                  className="shrink-0 rounded-sm px-2 py-1 text-label font-semibold text-cv-accent hover:text-cv-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                >
                  {toast.action.label}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    toast.action?.onClick?.();
                    dismiss();
                  }}
                  className="shrink-0 rounded-sm px-2 py-1 text-label font-semibold text-cv-accent hover:text-cv-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                >
                  {toast.action.label}
                </button>
              )
            ) : null}
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss notification"
              className="flex size-8 shrink-0 items-center justify-center rounded-sm text-cv-text-tertiary transition-colors duration-fast hover:bg-cv-bg-card hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): (toast: ToastInput) => void {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast must be used inside <ToastProvider>");
  return show;
}
