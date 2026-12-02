"use client";

import { buttonClasses } from "@/app/components/ui/Button";
import { useToast } from "@/app/components/ui/Toast";
import { captureEvent } from "@/lib/analytics/track";
import { upgradeOffer } from "@/lib/billing/upgrade-policy";
import { ArrowRight, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getBillingPlan, type BillingInterval, type BillingPlanId } from "@/lib/billing/credits";

export function PaymentButton({ plan, interval, portal = false, recover = false, upgradeFrom, disabled = false, resume = false, label, className }: {
  plan?: BillingPlanId; interval?: BillingInterval; portal?: boolean;
  /** Pay an on-hold subscription with a new card (Dodo's update-payment-method link). */
  recover?: boolean;
  upgradeFrom?: BillingPlanId; disabled?: boolean; resume?: boolean; label?: string; className?: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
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
      const response = await fetch(`/api/billing/${portal ? "portal" : recover ? "recover" : upgradeFrom ? "upgrade" : "subscribe"}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, interval }),
      });
      const data = await response.json() as { url?: string; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error || "Unable to open billing. Please try again.");
      captureEvent("billing_checkout_started", {
        billing_flow: portal ? "portal" : recover ? "recover" : resume ? "resume" : upgradeFrom ? "upgrade" : "subscribe",
        plan: plan ?? "unknown",
        interval: interval ?? "unknown",
      });
      window.location.assign(data.url);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to open billing.";
      setError(message);
      // Inside the upgrade dialog the error shows inline; from a plain button it's a toast.
      if (!confirming) toast({ tone: "danger", message });
      setPending(false);
    }
  }
  const offer = upgradeFrom && plan && interval ? upgradeOffer(upgradeFrom, plan, interval, interval) : null;
  const targetPlan = getBillingPlan(plan);
  return <div>
    <button ref={triggerRef} type="button" onClick={() => upgradeFrom && !resume ? setConfirming(true) : void openPayment()} disabled={pending || disabled} aria-busy={pending}
      className={className ?? buttonClasses({ variant: "secondary", size: "md" })}>
      {pending ? "Opening secure billing…" : label ?? (portal ? "Manage billing" : recover ? "Update card & pay" : resume ? "Continue upgrade" : upgradeFrom ? "Upgrade" : "Choose plan")}
    </button>
    {confirming && offer && createPortal(
      <div className="fixed inset-0 z-modal flex items-end justify-center sm:items-center sm:p-4">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close upgrade confirmation"
          className="cv-animate-overlay-in absolute inset-0 bg-cv-backdrop backdrop-blur-[4px]"
          onClick={() => !pending && setConfirming(false)}
        />
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          className="cv-animate-dialog-in relative w-full rounded-t-xl border border-cv-border-strong bg-cv-bg-elevated p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-modal sm:max-w-[440px] sm:rounded-xl sm:p-6"
        >
          <button
            type="button"
            aria-label="Close"
            disabled={pending}
            onClick={() => setConfirming(false)}
            className="absolute right-4 top-4 inline-flex size-8 items-center justify-center rounded-md text-cv-text-secondary transition-colors duration-fast hover:bg-cv-bg-card hover:text-cv-text-primary disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>

          <div className="pr-10">
            <p className="text-caption font-medium text-cv-text-tertiary">Plan upgrade</p>
            <h2 id={titleId} className="mt-1 font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">
              Upgrade to {targetPlan?.name ?? "selected plan"}
            </h2>
          </div>

          <p id={descriptionId} className="mt-4 text-body text-cv-text-secondary">
            You’ll pay <strong className="font-semibold text-cv-text-primary">${(offer.amount / 100).toLocaleString("en-US")} plus applicable tax today</strong>. Dodo will show the final total before payment.
          </p>
          <p className="mt-3 text-body text-cv-text-secondary">
            Once payment is confirmed, {offer.extraCredits.toLocaleString("en-US")} credits will be added to your current balance. Your new billing cycle starts today, and{" "}
            {interval === "yearly"
              ? `your credits stay available until it ends. Each yearly renewal adds 12 months of ${targetPlan?.name ?? "new"} plan credits at once.`
              : `future monthly refreshes will use the ${targetPlan?.name ?? "new"} plan allowance.`}
          </p>

          {error && (
            <p role="alert" className="mt-4 rounded-lg border border-cv-danger/30 bg-cv-danger/8 px-3 py-2 text-body text-cv-danger">
              {error}
            </p>
          )}

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={pending}
              onClick={() => setConfirming(false)}
              className={buttonClasses({ variant: "ghost", size: "md" })}
            >
              Cancel
            </button>
            <button
              ref={upgradeButtonRef}
              type="button"
              disabled={pending}
              aria-busy={pending}
              onClick={() => void openPayment()}
              className={buttonClasses({ variant: "primary", size: "md", className: "disabled:cursor-wait" })}
            >
              {pending ? "Opening secure payment…" : "Upgrade and continue"}
              {!pending && <ArrowRight className="h-4 w-4" aria-hidden />}
            </button>
          </div>
        </div>
      </div>,
      document.body,
    )}
  </div>;
}
