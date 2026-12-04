"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowsClockwise, CheckCircle, Coins, LockSimple, Receipt } from "@phosphor-icons/react";
import { PageHeader } from "../_components/PageHeader";
import { Segmented } from "../_components/Segmented";
import { block, btnIcon, btnPrimary, btnSecondary, focusRing as focus, pageWrap } from "../_components/ui";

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

const h2 = "text-[17px] font-semibold tracking-[-0.01em]";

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
  const statusOk = current && !current.blockedMessage && !current.cancelAtPeriodEnd;

  return (
    <div className={`${pageWrap} gap-12`}>
      <PageHeader title="Billing" line="Your plan, credits and payments.">
        <button type="button" onClick={() => router.refresh()} aria-label="Refresh" className={btnIcon}>
          <ArrowsClockwise size={17} weight="bold" />
        </button>
      </PageHeader>

      {error ? (
        <p role="alert" className="-mt-6 rounded-xl border border-st-danger/30 bg-st-danger/10 px-4 py-3 text-[14px] text-st-danger">
          {error}
        </p>
      ) : null}

      {/* Balance + current plan */}
      <section aria-label="Your plan" className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <div className={`${block} flex flex-col justify-between gap-8 p-6`}>
          <span className="flex items-center gap-2 text-[13px] text-st-text-2">
            <Coins size={18} weight="fill" className="text-st-gold" />
            Credits
          </span>
          <div className="flex flex-col gap-2">
            <div className="font-mono text-[44px] font-medium leading-none tracking-[-0.03em] tabular-nums">{balance.toLocaleString()}</div>
            {current ? <div className="text-[13px] text-st-text-3">{planCredits.toLocaleString()} from your plan this period</div> : <div className="text-[13px] text-st-text-3">Credits come with a plan or a top-up.</div>}
          </div>
        </div>

        <div className={`${block} flex flex-col justify-between gap-8 p-6`}>
          {current ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[13px] text-st-text-2">Current plan</span>
                  <span className="st-title text-[28px]">{current.name}</span>
                </div>
                <span className={`flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[12px] capitalize ${statusOk ? "border-st-success/25 bg-st-success/10 text-st-success" : "border-st-danger/25 bg-st-danger/10 text-st-danger"}`}>
                  <span aria-hidden className="size-1.5 rounded-full bg-current" />
                  {[current.interval, current.cancelAtPeriodEnd ? "ending" : current.status].filter(Boolean).join(" · ")}
                </span>
              </div>
              <div className="flex flex-wrap items-end justify-between gap-4">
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
                    <button type="button" className={btnPrimary} disabled={busy !== null} onClick={() => post("recover", "/api/billing/recover")}>
                      {busy === "recover" ? "Opening…" : "Fix payment"}
                    </button>
                  ) : null}
                  {current.cancelAtPeriodEnd ? (
                    <button type="button" className={btnPrimary} disabled={busy !== null} onClick={() => post("resume", "/api/billing/resume")}>
                      {busy === "resume" ? "Resuming…" : "Resume"}
                    </button>
                  ) : null}
                  <button type="button" className={btnSecondary} disabled={busy !== null} onClick={() => post("portal", "/api/billing/portal")}>
                    <Receipt size={16} weight="fill" />
                    {busy === "portal" ? "Opening…" : "Manage billing"}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] text-st-text-2">Current plan</span>
                <span className="st-title text-[28px]">No plan</span>
              </div>
              <div className="text-[14px] text-st-text-2">Pick a plan below to start creating.</div>
            </>
          )}
        </div>
      </section>

      {/* Plans */}
      <section aria-labelledby="plans-h" className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="plans-h" className={h2}>
            Plans
          </h2>
          <Segmented
            id="billing-interval"
            label="Billing interval"
            size="sm"
            value={interval}
            onChange={(v) => setInterval(v as "monthly" | "yearly")}
            items={[
              { id: "monthly", label: "Monthly" },
              {
                id: "yearly",
                label: (
                  <>
                    Yearly
                    {yearlyOff > 0 ? <span className="rounded-md bg-st-gold-soft px-1.5 py-0.5 font-mono text-[11px] text-st-gold">−{yearlyOff}%</span> : null}
                  </>
                ),
              },
            ]}
          />
        </div>

        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {plans.map((p, i) => {
            const isCurrent = current?.id === p.id && current.interval === interval && active;
            const price = interval === "monthly" ? p.monthly : p.yearlyMonthly;
            const credits = interval === "yearly" ? p.credits * 12 : p.credits;
            return (
              <li
                key={p.id}
                style={{ "--i": i } as React.CSSProperties}
                className={`st-rise relative flex flex-col gap-6 rounded-2xl border p-5 ${p.featured ? "border-st-gold/40 bg-st-elevated" : "border-st-line bg-st-elevated"} ${isCurrent ? "ring-1 ring-inset ring-st-text/15" : ""}`}
              >
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[15px] font-semibold">{p.name}</span>
                    {isCurrent ? (
                      <span className="rounded-md bg-st-active px-2 py-0.5 text-[11.5px] text-st-text-2">Current</span>
                    ) : p.featured ? (
                      <span className="rounded-md bg-st-gold-soft px-2 py-0.5 text-[11.5px] font-medium text-st-gold">Popular</span>
                    ) : null}
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="st-title text-[38px] leading-none">${price}</span>
                    <span className="text-[13px] text-st-text-3">/mo</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[13px] text-st-text-2">
                    <Coins size={15} weight="fill" className="text-st-gold" />
                    <span className="font-mono tabular-nums">{credits.toLocaleString()}</span>
                    {interval === "yearly" ? "credits up front" : "credits / mo"}
                  </div>
                </div>
                <ul className="flex flex-col gap-2.5 border-t border-st-line pt-5 text-[13px]">
                  {p.tiers.map((t) => (
                    <li key={t.label} className={`flex items-center gap-2 ${t.included ? "text-st-text" : "text-st-text-3"}`}>
                      {t.included ? <CheckCircle size={16} weight="fill" className="flex-none text-st-gold" /> : <LockSimple size={16} weight="fill" className="flex-none" />}
                      {t.label} · {t.model}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={busy !== null || isCurrent}
                  onClick={() => post(`plan-${p.id}`, active ? "/api/billing/upgrade" : "/api/billing/subscribe", { plan: p.id, interval })}
                  className={`mt-auto w-full ${p.featured && !isCurrent ? btnPrimary : btnSecondary}`}
                >
                  {isCurrent ? "Current plan" : busy === `plan-${p.id}` ? "Opening…" : active ? "Switch" : "Choose"}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Top-ups */}
      <section aria-labelledby="topup-h" className="flex flex-col gap-5">
        <h2 id="topup-h" className={h2}>
          Top up
        </h2>
        <div className={`${block} flex flex-wrap items-center gap-3 p-4 sm:p-5`}>
          <label htmlFor="topup-units" className="sr-only">
            Amount
          </label>
          <select
            id="topup-units"
            value={units}
            disabled={topup.maxUnits < 1}
            onChange={(e) => setUnits(Number(e.target.value))}
            className={`h-10 min-w-[240px] rounded-xl border border-st-line bg-st-hover px-3 font-mono text-[13px] text-st-text transition-colors hover:border-st-line-strong disabled:opacity-45 ${focus}`}
          >
            {Array.from({ length: Math.max(topup.maxUnits, 1) }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                ${n * topup.unitUsd} · {(n * topup.unitCredits).toLocaleString()} credits
              </option>
            ))}
          </select>
          <button type="button" className={btnPrimary} disabled={busy !== null || topup.maxUnits < 1} onClick={() => post("topup", "/api/billing/topup", { amountUsd: units * topup.unitUsd })}>
            {busy === "topup" ? "Opening…" : "Buy credits"}
          </button>
          {topup.message ? <span className="text-[13px] text-st-text-3">{topup.message}</span> : null}
        </div>
      </section>

      {/* Credit history */}
      <section aria-labelledby="history-h" className="flex flex-col gap-5">
        <h2 id="history-h" className={h2}>
          Credit history
        </h2>
        {history.length ? (
          <div className={`${block} overflow-x-auto`}>
            <table className="w-full min-w-[560px] text-left text-[14px]">
              <thead>
                <tr className="border-b border-st-line text-[12px] text-st-text-3">
                  <th scope="col" className="px-5 py-3 font-normal">Date</th>
                  <th scope="col" className="px-5 py-3 font-normal">Activity</th>
                  <th scope="col" className="px-5 py-3 text-right font-normal">Credits</th>
                  <th scope="col" className="px-5 py-3 text-right font-normal">Balance</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className="border-b border-st-line transition-colors last:border-0 hover:bg-st-hover/50">
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-[12.5px] text-st-text-3">{fmtDate(h.at)}</td>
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
          <p className={`${block} px-5 py-8 text-center text-[14px] text-st-text-3`}>No credit activity yet.</p>
        )}
      </section>
    </div>
  );
}
