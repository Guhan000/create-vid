"use client";

import { upgradeOffer } from "@/lib/billing/upgrade-policy";
import { useState } from "react";
import { getBillingPlan, type BillingInterval, type BillingPlanId } from "@/lib/billing/credits";

export function PaymentButton({ plan, interval, portal = false, upgradeFrom, disabled = false, resume = false, className }: {
  plan?: BillingPlanId; interval?: BillingInterval; portal?: boolean; upgradeFrom?: BillingPlanId; disabled?: boolean; resume?: boolean; className?: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
  return <div>
    <button type="button" onClick={() => upgradeFrom && !resume ? setConfirming(true) : void openPayment()} disabled={pending || disabled} aria-busy={pending}
      className={className ?? "rounded-lg border border-cv-border px-4 py-2 text-sm text-cv-text-primary disabled:opacity-60"}>
      {pending ? "Opening secure billing…" : portal ? "Manage billing" : resume ? "Continue upgrade" : upgradeFrom ? "Upgrade" : "Choose plan"}
    </button>
    {confirming && offer && <div role="group" aria-label="Confirm plan upgrade" className="mt-3 space-y-3 rounded-lg border border-cv-border p-3 text-xs text-cv-text-secondary">
      <p>Upgrade to {getBillingPlan(plan)?.name} for <strong>${(offer.amount / 100).toLocaleString()} plus applicable tax</strong>, paid now.</p>
      <p>Add {offer.extraCredits.toLocaleString()} credits to your current month. Dodo starts a new billing cycle when payment succeeds. Your monthly credit refresh dates follow that new cycle; existing usage stays deducted. Future months receive the higher plan’s allowance.</p>
      <p>The price difference is charged in full, including late in a billing period. Dodo shows the final amount before you pay.</p>
      <button type="button" disabled={pending} onClick={() => void openPayment()} className="rounded-lg bg-cv-accent px-3 py-2 font-semibold text-cv-accent-ink disabled:opacity-60">{pending ? "Opening…" : "Continue to upgrade checkout"}</button>
      <button type="button" disabled={pending} onClick={() => setConfirming(false)} className="ml-2 underline">Cancel</button>
    </div>}
    {error && <p role="alert" className="mt-2 text-xs text-red-500">{error}</p>}
  </div>;
}
