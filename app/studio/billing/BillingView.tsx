"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowsClockwise, Check, Coins, LockSimple } from "@phosphor-icons/react";

export type BillingPlanView = {
  id: string;
  name: string;
  monthly: number;
  yearlyMonthly: number;
  credits: number;
  featured: boolean;
  tiers: { label: string; model: string; included: boolean }[];
};
export type HistoryRow = { id: string; at: string; amount: number; balanceAfter: number; description: string };
type Current = {
  id: string;
  name: string;
  interval: "monthly" | "yearly" | null;
  status: string | null;
  renewsAt: string | null;
  cancelAtPeriodEnd: boolean;
  blockedMessage: string | null;
};

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60";
const solid = `h-10 rounded-full bg-st-text px-5 text-[14px] font-semibold text-st-bg transition-opacity hover:opacity-90 disabled:opacity-40 ${focus}`;
const ghost = `h-10 rounded-full border border-st-line px-5 text-[14px] text-st-text transition-colors hover:border-st-line-strong disabled:opacity-40 ${focus}`;

const fmtDate = (v: string | null) => (v ? new Date(v).toLocaleDateString("en-US", { dateStyle: "medium" }) : "—");

export function BillingView({
  balance,
  planCredits,
  current,
  active,
  plans,
  topup,
  history,
}: {
  balance: number;
  planCredits: number;
  current: Current | null;
  active: boolean;
  plans: BillingPlanView[];
  topup: { unitUsd: number; unitCredits: number; maxUnits: number; message: string | null };
  history: HistoryRow[];
}) {
  const router = useRouter();
  const [interval, setInterval] = useState<"monthly" | "yearly">(current?.interval ?? "yearly");
  const [units, setUnits] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function post(key: string, path: string, body?: unknown) {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (res.ok && data.url) return window.location.assign(data.url);
      if (res.ok) return router.refresh();
      setError(data.error ?? `Request failed (${res.status})`);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(null);
    }
  }

  const yearlyOff = plans.length ? Math.round(Math.max(...plans.map((p) => 1 - p.yearlyMonthly / p.monthly)) * 100) : 0;

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-14 px-4 py-10 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-st-serif text-[40px] leading-none">Billing</h1>
        <button type="button" onClick={() => router.refresh()} aria-label="Refresh" className={`grid size-10 place-items-center rounded-full border border-st-line text-st-text-2 hover:text-st-text ${focus}`}>
          <ArrowsClockwise size={18} weight="light" />
        </button>
      </div>

      {error ? (
        <p role="alert" className="-mt-8 rounded-xl border border-st-danger/30 bg-st-danger/10 px-4 py-3 text-[14px] text-st-danger">
          {error}
        </p>
      ) : null}

      {/* Balance + current plan */}
      <section aria-label="Your plan" className="grid gap-4 md:grid-cols-[1fr_1.4fr]">
        <div className="flex flex-col justify-between gap-6 rounded-3xl border border-st-line bg-st-surface p-6">
          <span className="flex items-center gap-2 text-[13px] text-st-text-2">
            <Coins size={18} weight="light" className="text-st-gold" />
            Credits
          </span>
          <div>
            <div className="font-mono text-[44px] leading-none tabular-nums">{balance.toLocaleString()}</div>
            {current ? <div className="mt-2 font-mono text-[12px] text-st-text-3">{planCredits.toLocaleString()} from plan this period</div> : null}
          </div>
        </div>

        <div className="flex flex-col justify-between gap-6 rounded-3xl border border-st-line bg-st-surface p-6">
          {current ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div className="font-st-serif text-[32px] leading-none">{current.name}</div>
                <div className="font-mono text-[12px] uppercase tracking-[0.08em] text-st-text-3">
                  {[current.interval, current.status].filter(Boolean).join(" · ")}
                </div>
              </div>
              <div className="text-[14px] text-st-text-2">
                {current.blockedMessage ? (
                  <span className="text-st-danger">{current.blockedMessage}</span>
                ) : current.cancelAtPeriodEnd ? (
                  <>Ends {fmtDate(current.renewsAt)}</>
                ) : (
                  <>Renews {fmtDate(current.renewsAt)}</>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {current.blockedMessage ? (
                  <button type="button" className={solid} disabled={busy !== null} onClick={() => post("recover", "/api/billing/recover")}>
                    {busy === "recover" ? "Opening…" : "Fix payment"}
                  </button>
                ) : null}
                {current.cancelAtPeriodEnd ? (
                  <button type="button" className={solid} disabled={busy !== null} onClick={() => post("resume", "/api/billing/resume")}>
                    {busy === "resume" ? "Resuming…" : "Resume"}
                  </button>
                ) : null}
                <button type="button" className={ghost} disabled={busy !== null} onClick={() => post("portal", "/api/billing/portal")}>
                  {busy === "portal" ? "Opening…" : "Manage billing"}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="font-st-serif text-[32px] leading-none">No plan</div>
              <div className="text-[14px] text-st-text-2">Pick a plan below to start creating.</div>
            </>
          )}
        </div>
      </section>

      {/* Plans */}
      <section aria-labelledby="plans-h" className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="plans-h" className="font-st-serif text-[28px]">Plans</h2>
          <div role="radiogroup" aria-label="Billing interval" className="flex gap-1 rounded-full border border-st-line p-1">
            {(["monthly", "yearly"] as const).map((i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={interval === i}
                onClick={() => setInterval(i)}
                className={`h-8 rounded-full px-4 text-[13px] capitalize transition-colors ${focus} ${interval === i ? "bg-st-text text-st-bg" : "text-st-text-2 hover:text-st-text"}`}
              >
                {i}
                {i === "yearly" && yearlyOff > 0 ? <span className={`ml-1.5 font-mono text-[11px] ${interval === i ? "text-st-bg/70" : "text-st-gold"}`}>−{yearlyOff}%</span> : null}
              </button>
            ))}
          </div>
        </div>

        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {plans.map((p) => {
            const isCurrent = current?.id === p.id && current.interval === interval && active;
            const price = interval === "monthly" ? p.monthly : p.yearlyMonthly;
            const credits = interval === "yearly" ? p.credits * 12 : p.credits;
            return (
              <li
                key={p.id}
                className={`flex flex-col gap-6 rounded-3xl border p-6 ${p.featured ? "border-st-gold/40 bg-st-elevated" : "border-st-line bg-st-surface"}`}
              >
                <div className="flex flex-col gap-3">
                  <div className="text-[15px] text-st-text-2">{p.name}</div>
                  <div className="flex items-baseline gap-1">
                    <span className="font-st-serif text-[44px] leading-none">${price}</span>
                    <span className="text-[13px] text-st-text-3">/mo</span>
                  </div>
                  <div className="font-mono text-[12px] text-st-text-2">
                    {credits.toLocaleString()} credits{interval === "yearly" ? " up front" : " / mo"}
                  </div>
                </div>
                <ul className="flex flex-col gap-2 text-[13px]">
                  {p.tiers.map((t) => (
                    <li key={t.label} className={`flex items-center gap-2 ${t.included ? "text-st-text" : "text-st-text-3"}`}>
                      {t.included ? <Check size={14} className="text-st-gold" /> : <LockSimple size={14} weight="light" />}
                      {t.label} · {t.model}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={busy !== null || isCurrent}
                  onClick={() => post(`plan-${p.id}`, active ? "/api/billing/upgrade" : "/api/billing/subscribe", { plan: p.id, interval })}
                  className={`mt-auto ${p.featured ? solid : ghost}`}
                >
                  {isCurrent ? "Current" : busy === `plan-${p.id}` ? "Opening…" : active ? "Switch" : "Choose"}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Top-ups */}
      <section aria-labelledby="topup-h" className="flex flex-col gap-4">
        <h2 id="topup-h" className="font-st-serif text-[28px]">Top up</h2>
        <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-st-line bg-st-surface p-5">
          <label htmlFor="topup-units" className="sr-only">
            Amount
          </label>
          <select
            id="topup-units"
            value={units}
            disabled={topup.maxUnits < 1}
            onChange={(e) => setUnits(Number(e.target.value))}
            className={`h-10 rounded-full border border-st-line bg-st-bg px-4 font-mono text-[13px] text-st-text disabled:opacity-40 ${focus}`}
          >
            {Array.from({ length: Math.max(topup.maxUnits, 1) }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                ${n * topup.unitUsd} · {(n * topup.unitCredits).toLocaleString()} credits
              </option>
            ))}
          </select>
          <button type="button" className={solid} disabled={busy !== null || topup.maxUnits < 1} onClick={() => post("topup", "/api/billing/topup", { amountUsd: units * topup.unitUsd })}>
            {busy === "topup" ? "Opening…" : "Buy credits"}
          </button>
          {topup.message ? <span className="text-[13px] text-st-text-3">{topup.message}</span> : null}
        </div>
      </section>

      {/* Credit history */}
      <section aria-labelledby="history-h" className="flex flex-col gap-4">
        <h2 id="history-h" className="font-st-serif text-[28px]">Credit history</h2>
        {history.length ? (
          <div className="overflow-x-auto rounded-3xl border border-st-line">
            <table className="w-full min-w-[520px] text-left text-[14px]">
              <thead>
                <tr className="border-b border-st-line text-[12px] uppercase tracking-[0.08em] text-st-text-3">
                  <th scope="col" className="px-5 py-3 font-normal">Date</th>
                  <th scope="col" className="px-5 py-3 font-normal">Activity</th>
                  <th scope="col" className="px-5 py-3 text-right font-normal">Credits</th>
                  <th scope="col" className="px-5 py-3 text-right font-normal">Balance</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className="border-b border-st-line last:border-0">
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-[12px] text-st-text-3">{fmtDate(h.at)}</td>
                    <td className="px-5 py-3 text-st-text-2">{h.description}</td>
                    <td className={`px-5 py-3 text-right font-mono tabular-nums ${h.amount > 0 ? "text-st-success" : "text-st-text"}`}>
                      {h.amount > 0 ? "+" : ""}
                      {h.amount.toLocaleString()}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-st-text-3">{h.balanceAfter.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-[14px] text-st-text-3">No activity yet.</p>
        )}
      </section>
    </div>
  );
}
