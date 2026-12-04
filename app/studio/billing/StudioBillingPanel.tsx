"use client";

import { useState } from "react";

/**
 * Temporary Studio billing controls (M3 Dodo test-mode run). They call the
 * same /api/billing/* routes as the dashboard; the R-phase billing screen
 * replaces this.
 */
type Plan = { id: string; name: string; monthlyPrice: number; annualMonthlyPrice: number; credits: number };

const field = "h-10 rounded-md border border-cv-border-strong bg-cv-bg-card px-3 text-body text-cv-text-primary";
const button = "h-10 rounded-md bg-cv-accent px-4 text-body font-semibold text-cv-bg-deep transition-opacity duration-fast hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent disabled:opacity-45";
const ghost = "h-10 rounded-md border border-cv-border-strong px-4 text-body font-semibold text-cv-text-primary transition-colors duration-fast hover:bg-cv-bg-card disabled:opacity-45";

export function StudioBillingPanel({ plans, subscribed, topupMaxUnits }: { plans: Plan[]; subscribed: boolean; topupMaxUnits: number }) {
  const [plan, setPlan] = useState(plans[0]?.id ?? "");
  const [interval, setInterval] = useState<"monthly" | "yearly">("monthly");
  const [units, setUnits] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function go(action: string, path: string, body?: unknown) {
    setBusy(action);
    setError(null);
    try {
      const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string; renewalAt?: string };
      if (res.ok && data.url) return window.location.assign(data.url);
      if (res.ok) return window.location.reload();
      setError(data.error ?? `Request failed (${res.status})`);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Plan" className={field} value={plan} onChange={(e) => setPlan(e.target.value)}>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>{p.name} · ${interval === "monthly" ? p.monthlyPrice : p.annualMonthlyPrice}/mo · {p.credits.toLocaleString()} credits</option>
          ))}
        </select>
        <select aria-label="Billing interval" className={field} value={interval} onChange={(e) => setInterval(e.target.value as "monthly" | "yearly")}>
          <option value="monthly">Monthly</option>
          <option value="yearly">Yearly</option>
        </select>
        {subscribed ? (
          <button type="button" className={button} disabled={busy !== null} onClick={() => go("upgrade", "/api/billing/upgrade", { plan, interval })}>
            {busy === "upgrade" ? "Opening…" : "Upgrade"}
          </button>
        ) : (
          <button type="button" className={button} disabled={busy !== null} onClick={() => go("subscribe", "/api/billing/subscribe", { plan, interval })}>
            {busy === "subscribe" ? "Opening…" : "Subscribe"}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Top-up amount" className={field} value={units} onChange={(e) => setUnits(Number(e.target.value))} disabled={topupMaxUnits < 1}>
          {Array.from({ length: Math.max(topupMaxUnits, 1) }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>${n * 50} · {(n * 4000).toLocaleString()} credits</option>
          ))}
        </select>
        <button type="button" className={button} disabled={busy !== null || topupMaxUnits < 1} onClick={() => go("topup", "/api/billing/topup", { amountUsd: units * 50 })}>
          {busy === "topup" ? "Opening…" : "Top up"}
        </button>
        <button type="button" className={ghost} disabled={busy !== null} onClick={() => go("portal", "/api/billing/portal")}>
          {busy === "portal" ? "Opening…" : "Manage billing"}
        </button>
        <button type="button" className={ghost} disabled={busy !== null} onClick={() => window.location.reload()}>
          Refresh
        </button>
      </div>

      {error ? <p role="alert" className="text-body text-cv-danger">{error}</p> : null}
    </div>
  );
}
