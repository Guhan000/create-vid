"use client";

import { upgradeOffer } from "@/lib/billing/upgrade-policy";
import { ArrowRight, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getBillingPlan, type BillingInterval, type BillingPlanId } from "@/lib/billing/credits";

export function PaymentButton({ plan, interval, portal = false, upgradeFrom, disabled = false, resume = false, className }: {
  plan?: BillingPlanId; interval?: BillingInterval; portal?: boolean; upgradeFrom?: BillingPlanId; disabled?: boolean; resume?: boolean; className?: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const upgradeButtonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!confirming) return;

    const previousOverflow = document.body.style.overflow;
    const trigger = triggerRef.current;
    document.body.style.overflow = "hidden";
    upgradeButtonRef.current?.focus();

    function handleDialogKeys(event: KeyboardEvent) {
      if (event.key === "Escape" && !pending) setConfirming(false);
      if (event.key !== "Tab") return;

      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        "button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])",
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleDialogKeys);
    return () => {
      document.removeEventListener("keydown", handleDialogKeys);
      document.body.style.overflow = previousOverflow;
      trigger?.focus();
    };
  }, [confirming, pending]);

  async function openPayment() {
    if (pending || disabled) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch(`/api/billing/${portal ? "portal" : upgradeFrom ? "upgrade" : "subscribe"}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, interval }),
      });
      const data = await response.json() as { url?: string; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error || "Unable to open billing. Please try again.");
      window.location.assign(data.url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to open billing.");
      setPending(false);
    }
  }
  const offer = upgradeFrom && plan && interval ? upgradeOffer(upgradeFrom, plan, interval, interval) : null;
  const targetPlan = getBillingPlan(plan);
  return <div>
    <button ref={triggerRef} type="button" onClick={() => upgradeFrom && !resume ? setConfirming(true) : void openPayment()} disabled={pending || disabled} aria-busy={pending}
      className={className ?? "rounded-lg border border-cv-border px-4 py-2 text-sm text-cv-text-primary disabled:opacity-60"}>
      {pending ? "Opening secure billing…" : portal ? "Manage billing" : resume ? "Continue upgrade" : upgradeFrom ? "Upgrade" : "Choose plan"}
    </button>
    {confirming && offer && createPortal(
      <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close upgrade confirmation"
          className="absolute inset-0 bg-cv-bg-deep/80 backdrop-blur-sm"
          onClick={() => !pending && setConfirming(false)}
        />
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          className="cv-animate-pop relative z-10 w-full rounded-t-2xl border border-cv-border-strong bg-cv-bg-elevated p-5 shadow-xl sm:max-w-md sm:rounded-2xl sm:p-6"
        >
          <button
            type="button"
            aria-label="Close"
            disabled={pending}
            onClick={() => setConfirming(false)}
            className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-cv-border text-cv-text-secondary transition-colors hover:border-cv-border-strong hover:bg-cv-bg-card hover:text-cv-text-primary disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>

          <div className="pr-10">
            <p className="text-sm font-medium text-cv-gold-bright">Plan upgrade</p>
            <h2 id={titleId} className="mt-1 font-display text-xl font-semibold tracking-tight text-cv-text-primary">
              Upgrade to {targetPlan?.name ?? "selected plan"}
            </h2>
          </div>

          <p id={descriptionId} className="mt-4 text-sm leading-relaxed text-cv-text-secondary">
            You’ll pay <strong className="font-semibold text-cv-text-primary">${(offer.amount / 100).toLocaleString()} plus applicable tax today</strong>. Dodo will show the final total before payment.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-cv-text-secondary">
            Once payment is confirmed, {offer.extraCredits.toLocaleString()} credits will be added to your current balance. Your new billing cycle starts today, and future monthly refreshes will use the {targetPlan?.name ?? "new"} plan allowance.
          </p>

          {error && (
            <p role="alert" className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {error}
            </p>
          )}

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={pending}
              onClick={() => setConfirming(false)}
              className="rounded-lg border border-cv-border px-4 py-2.5 text-sm font-semibold text-cv-text-secondary transition-colors hover:border-cv-border-strong hover:text-cv-text-primary disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              ref={upgradeButtonRef}
              type="button"
              disabled={pending}
              aria-busy={pending}
              onClick={() => void openPayment()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-cv-accent px-4 py-2.5 text-sm font-semibold text-cv-accent-ink transition-colors hover:bg-cv-accent-hover disabled:cursor-wait disabled:opacity-60"
            >
              {pending ? "Opening secure payment…" : "Upgrade and continue"}
              {!pending && <ArrowRight className="h-4 w-4" aria-hidden />}
            </button>
          </div>
        </div>
      </div>,
      document.body,
    )}
    {error && !confirming && <p role="alert" className="mt-2 text-xs text-red-500">{error}</p>}
  </div>;
}
