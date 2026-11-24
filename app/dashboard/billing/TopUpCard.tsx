"use client";

import { buttonClasses } from "@/app/components/ui/Button";
import { useToast } from "@/app/components/ui/Toast";
import { captureEvent } from "@/lib/analytics/track";
import { MIN_GENERATION_CREDITS } from "@/lib/billing/credits";
import { TOPUP_MAX_UNITS, topupOptions, type TopupState } from "@/lib/billing/topup";
import { cn } from "@/lib/utils";
import { ArrowRight, Check, Lock, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

const OPTIONS = topupOptions();

function formatResetTime(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(date) + " UTC";
}

/** One-time credit top-up for active subscribers. The server re-checks
 * eligibility and the daily cap; this card only reflects them. */
export function TopUpCard({ state, balance, className }: { state: TopupState; balance: number; className?: string }): React.ReactElement {
  // No active plan: the slider still works as a price preview, but buying needs a plan.
  const previewOnly = !state.eligible && state.reason === "subscription";
  const maxUnits = state.eligible ? state.maxUnitsNow : previewOnly ? TOPUP_MAX_UNITS : 0;
  const [quantity, setQuantity] = useState(1);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const sliderId = useId();
  const selected = OPTIONS.find((option) => option.quantity === quantity) ?? OPTIONS[0];
  const canBuy = state.eligible && maxUnits >= 1 && quantity <= maxUnits;

  useEffect(() => {
    if (!confirming) return;
    const previousOverflow = document.body.style.overflow;
    const trigger = triggerRef.current;
    document.body.style.overflow = "hidden";
    confirmButtonRef.current?.focus();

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

  async function openCheckout() {
    if (pending || !canBuy) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/billing/topup", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountUsd: selected.amountUsd }),
      });
      const data = await response.json() as { url?: string; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error || "Unable to open checkout. Please try again.");
      captureEvent("billing_checkout_started", { billing_flow: "topup", plan: "topup", interval: "one_time", amount_usd: selected.amountUsd });
      window.location.assign(data.url);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to open checkout.";
      setError(message);
      if (!confirming) toast({ tone: "danger", message });
      setPending(false);
    }
  }

  const resetAt = formatResetTime(state.resetsAt);

  const fill = ((quantity - 1) / (TOPUP_MAX_UNITS - 1)) * 100;
  const limit = maxUnits >= TOPUP_MAX_UNITS ? 100 : Math.max(0, ((maxUnits - 1) / (TOPUP_MAX_UNITS - 1)) * 100);
  const outOfCredits = balance < MIN_GENERATION_CREDITS[30];

  return (
    <section id="top-up" aria-labelledby="billing-topup-heading" className={cn("flex scroll-mt-24 flex-col gap-5", className ?? "border-b border-cv-border pb-8")}>
      <div className="min-w-0">
        <p className="text-label font-semibold text-cv-accent">{outOfCredits ? "Out of credits?" : "Need more credits?"}</p>
        <h2 id="billing-topup-heading" className="mt-1 font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">
          Top up anytime
        </h2>
      </div>

      <div className="rounded-xl border border-cv-border bg-cv-bg-surface p-5 sm:p-6">
          {!state.eligible ? (
            <p className="mb-5 flex items-start gap-2 rounded-lg bg-cv-bg-deep/60 px-3.5 py-3 text-pretty text-body text-cv-text-secondary">
              <Lock className="mt-1 h-4 w-4 shrink-0 text-cv-accent" aria-hidden />
              <span>
                {previewOnly
                  ? "Top-ups are available with an active plan. Pick a plan, then add credits anytime."
                  : state.message ?? "Credit top-ups are unavailable right now."}
                {state.reason === "daily_limit" && resetAt ? ` You can top up again after ${resetAt}.` : null}
              </span>
            </p>
          ) : null}
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <label htmlFor={sliderId} className="text-label text-cv-text-tertiary">Credits to add</label>
              <p className="mt-1 flex items-baseline gap-2" aria-hidden>
                <span className="font-mono text-stat font-semibold tabular-nums text-cv-text-primary">{selected.credits.toLocaleString("en-US")}</span>
                <span className="text-body text-cv-text-secondary">credits</span>
              </p>
            </div>
            <div className="text-right" aria-hidden>
              <p className="text-label text-cv-text-tertiary">You pay</p>
              <p className="mt-1 flex items-baseline justify-end gap-1.5">
                <span className="font-mono text-stat font-semibold tabular-nums text-cv-accent">${selected.amountUsd}</span>
                <span className="text-caption text-cv-text-tertiary">+ tax</span>
              </p>
            </div>
          </div>

          <div className="mt-5">
            <input
              id={sliderId}
              type="range"
              min={1}
              max={TOPUP_MAX_UNITS}
              step={1}
              value={quantity}
              disabled={pending || maxUnits < 1}
              onChange={(event) => setQuantity(Math.max(1, Math.min(Number(event.target.value), maxUnits)))}
              aria-valuetext={`${selected.credits.toLocaleString("en-US")} credits for $${selected.amountUsd}`}
              className="cv-range-lg block"
              style={{ "--cv-range-fill": `${fill}%`, "--cv-range-limit": `${limit}%` } as React.CSSProperties}
            />
            {/* Ticks sit under the thumb's real position (it travels 12px in from each end). */}
            <div className="relative mt-1 h-5 font-mono text-caption tabular-nums text-cv-text-tertiary" aria-hidden>
              {OPTIONS.map((option) => (
                <button
                  key={option.quantity}
                  type="button"
                  tabIndex={-1}
                  disabled={pending || option.quantity > maxUnits}
                  onClick={() => setQuantity(option.quantity)}
                  className={cn(
                    "absolute top-0 -translate-x-1/2 rounded-xs px-0.5 transition-colors duration-fast hover:text-cv-text-primary disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:text-cv-text-tertiary",
                    option.quantity === quantity && "text-cv-accent hover:text-cv-accent",
                    // Phones show four evenly spaced ticks ($50, $200, $350, $500) so labels never collide.
                    (option.quantity - 1) % 3 !== 0 && "hidden sm:block",
                  )}
                  style={{ left: `calc(12px + (100% - 24px) * ${(option.quantity - 1) / (TOPUP_MAX_UNITS - 1)})` }}
                >
                  ${option.amountUsd}
                </button>
              ))}
            </div>
            {state.eligible && maxUnits < TOPUP_MAX_UNITS ? (
              <p className="mt-2 text-caption text-cv-text-tertiary">
                Daily limit: you can add up to <span className="font-mono tabular-nums text-cv-text-secondary">${maxUnits * 50}</span> more today.
              </p>
            ) : null}
          </div>

          <div className="mt-6 flex flex-col gap-4 border-t border-cv-border pt-5 lg:flex-row lg:items-center lg:justify-between">
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-label text-cv-text-secondary">
              {["Never expires", "Stays if you cancel", "Plan credits used first"].map((perk) => (
                <li key={perk} className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 shrink-0 text-cv-accent" aria-hidden />
                  {perk}
                </li>
              ))}
            </ul>
            {previewOnly ? (
              <a href="#billing-plans" className={buttonClasses({ variant: "primary", size: "lg", className: "w-full shrink-0 lg:w-auto" })}>
                Choose a plan to top up
              </a>
            ) : (
              <button
                ref={triggerRef}
                type="button"
                disabled={!canBuy || pending}
                aria-busy={pending}
                onClick={() => setConfirming(true)}
                className={buttonClasses({ variant: "primary", size: "lg", className: "w-full shrink-0 lg:w-auto" })}
              >
                {pending ? "Opening secure payment…" : `Buy ${selected.credits.toLocaleString("en-US")} credits · $${selected.amountUsd}`}
              </button>
            )}
          </div>
      </div>

      {confirming && createPortal(
        <div className="fixed inset-0 z-modal flex items-end justify-center sm:items-center sm:p-4">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close top-up confirmation"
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
              <p className="text-caption font-medium text-cv-text-tertiary">Credit top-up</p>
              <h2 id={titleId} className="mt-1 font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">
                Add {selected.credits.toLocaleString("en-US")} credits
              </h2>
            </div>

            <p id={descriptionId} className="mt-4 text-body text-cv-text-secondary">
              You’ll pay <strong className="font-semibold text-cv-text-primary">${selected.amountUsd} plus applicable tax</strong>, one time. Dodo will show the final total before payment.
            </p>
            <p className="mt-3 text-body text-cv-text-secondary">
              Once payment is confirmed, the credits are added to your balance. They never expire and stay usable even if you cancel your plan.{" "}
              <strong className="font-semibold text-cv-text-primary">Top-ups are non-refundable.</strong>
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
                ref={confirmButtonRef}
                type="button"
                disabled={pending}
                aria-busy={pending}
                onClick={() => void openCheckout()}
                className={buttonClasses({ variant: "primary", size: "md", className: "disabled:cursor-wait" })}
              >
                {pending ? "Opening secure payment…" : "Pay and continue"}
                {!pending && <ArrowRight className="h-4 w-4" aria-hidden />}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </section>
  );
}
