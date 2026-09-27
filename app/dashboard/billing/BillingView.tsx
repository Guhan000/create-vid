"use client";

import type { BillingAccess } from "@/lib/billing/access";
import { PaymentButton } from "./PaymentButton";
import { DashboardToast } from "../components/DashboardToast";
import {
  getBillingPlan,
  type BillingInterval,
  type BillingPlanId,
} from "@/lib/billing/credits";
import type { CreditAccountRow } from "@/lib/types/database";
import { cn } from "@/lib/utils";
import { BadgeCheck, Coins, CreditCard, Sparkles } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

const planGroups: {
  planIds: BillingPlanId[];
  featured?: boolean;
}[] = [
  { planIds: ["standard"] },
  { planIds: ["pro"], featured: true },
  { planIds: ["ultra_pro"] },
  { planIds: ["ultra_meter_1"] },
];

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(iso));
}

function IntervalToggle({
  interval,
  onChange,
}: {
  interval: BillingInterval;
  onChange: (interval: BillingInterval) => void;
}): React.ReactElement {
  return (
    <div
      className="inline-flex items-center rounded-full border border-cv-border bg-cv-bg-elevated p-1"
      role="group"
      aria-label="Billing interval"
    >
      {(["monthly", "yearly"] as const).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={interval === value}
          onClick={() => onChange(value)}
          className={cn(
            "flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
            interval === value
              ? "bg-cv-accent text-cv-accent-ink"
              : "text-cv-text-secondary hover:text-cv-text-primary",
          )}
        >
          {value === "monthly" ? "Monthly" : "Yearly"}
          {value === "yearly" ? (
            <span
              className={cn(
                "rounded-full px-1.5 py-px font-mono text-[9px] font-bold",
                interval === "yearly"
                  ? "bg-cv-accent-ink/15 text-cv-accent-ink"
                  : "bg-cv-gold-wash text-cv-gold-bright",
              )}
            >
              Up to 18% off
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

function PlanCard({
  planIds,
  featured,
  interval,
  currentPlanId,
  upgradesBlocked,
  pendingPlanId,
}: {
  planIds: BillingPlanId[];
  featured?: boolean;
  interval: BillingInterval;
  currentPlanId: string | null;
  upgradesBlocked: boolean;
  pendingPlanId?: string | null;
}): React.ReactElement | null {
  const basePlan = getBillingPlan(planIds[0]);
  if (!basePlan) return null;
  const isCurrentGroup = currentPlanId !== null && planIds.includes(currentPlanId as BillingPlanId);
  const isCurrentBase = currentPlanId === basePlan.id;
  const currentPlan = getBillingPlan(currentPlanId);
  const isLower = currentPlan !== null && basePlan.credits < currentPlan.credits;
  const price = interval === "monthly" ? basePlan.monthlyPrice : basePlan.annualMonthlyPrice;
  const title = basePlan.id === "ultra_meter_1" ? "Ultra Meter" : basePlan.name;

  return (
    <li
      className={cn(
        "relative flex flex-col rounded-2xl border p-4",
        isCurrentGroup
          ? "border-cv-gold-muted bg-cv-gold-subtle"
          : featured
            ? "border-cv-border-strong bg-cv-bg-elevated/60"
            : "border-cv-border bg-cv-bg-elevated/40",
      )}
    >
      {isCurrentGroup ? (
        <span className="absolute -top-[10px] left-4 flex items-center gap-1 rounded-md bg-cv-accent px-2 py-1 font-mono text-[9.5px] font-semibold tracking-[0.08em] text-cv-accent-ink">
          <BadgeCheck className="h-3 w-3" aria-hidden />
          CURRENT PLAN
        </span>
      ) : featured ? (
        <span className="absolute -top-[10px] left-4 rounded-md border border-cv-gold-muted bg-cv-bg-deep px-2 py-1 font-mono text-[9.5px] font-semibold tracking-[0.08em] text-cv-gold-bright">
          POPULAR
        </span>
      ) : null}

      <p className="text-sm font-semibold text-cv-text-primary">{title}</p>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="text-2xl font-semibold tracking-tight text-cv-text-primary">
          ${price}
        </span>
        <span className="text-xs text-cv-text-tertiary">
          /mo{interval === "yearly" ? " · billed yearly" : ""}
        </span>
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-cv-gold-bright">
        <Coins className="h-3.5 w-3.5" aria-hidden />
        {basePlan.credits.toLocaleString()} credits/mo
      </p>
      <p className="mt-1 text-xs text-cv-text-tertiary">
        {interval === "yearly" ? `$${(basePlan.annualMonthlyPrice * 12).toLocaleString()} billed yearly. ` : ""}
        Credits refresh monthly and do not roll over.
      </p>

      <div className="mt-auto pt-4">
        {isCurrentBase ? (
          <PaymentButton portal className="flex w-full items-center justify-center rounded-[10px] border border-cv-gold-muted px-3 py-2 text-xs font-semibold text-cv-gold-bright" />
        ) : isLower ? (
          <p className="py-2 text-center text-xs text-cv-text-tertiary">Downgrades unavailable</p>
        ) : (
          <PaymentButton plan={basePlan.id} interval={interval} upgradeFrom={currentPlan?.id}
            disabled={upgradesBlocked || Boolean(pendingPlanId && pendingPlanId !== basePlan.id)} resume={pendingPlanId === basePlan.id}
            className="flex w-full items-center justify-center rounded-[10px] bg-cv-accent px-3 py-2 text-xs font-semibold text-cv-accent-ink disabled:opacity-60" />
        )}
      </div>
    </li>
  );
}

function PlanGrid({
  interval,
  currentPlanId,
  columnsClassName,
  upgradesBlocked = false,
  pendingPlanId,
}: {
  interval: BillingInterval;
  currentPlanId: string | null;
  columnsClassName: string;
  upgradesBlocked?: boolean;
  pendingPlanId?: string | null;
}): React.ReactElement {
  return (
    <ul className={cn("grid items-stretch gap-4 pt-2", columnsClassName)}>
      {planGroups.map((group) => (
        <PlanCard
          key={group.planIds[0]}
          planIds={group.planIds}
          featured={group.featured}
          interval={interval}
          currentPlanId={currentPlanId}
          upgradesBlocked={upgradesBlocked}
          pendingPlanId={pendingPlanId}
        />
      ))}
    </ul>
  );
}

export function BillingView({
  account,
  access,
  pendingPlanId = null,
  syncError = null,
}: {
  account: CreditAccountRow | null;
  access: BillingAccess;
  pendingPlanId?: string | null;
  syncError?: string | null;
}): React.ReactElement {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [selectedInterval, setInterval] = useState<BillingInterval>(searchParams.get("interval") === "yearly" ? "yearly" : "monthly");
  const interval = access.interval ?? account?.billing_interval ?? selectedInterval;
  const currentPlanId = access.planId ?? account?.plan_id ?? null;
  const noCreditsNotice = searchParams.get("notice") === "no-credits";
  const confirming = searchParams.get("billing") === "confirming";
  const [noCreditsToastDismissed, setNoCreditsToastDismissed] = useState(false);
  const isSubscribed = Boolean(access.subscriptionId || account?.plan_id);
  const currentPlan = getBillingPlan(currentPlanId);
  const balance = account?.balance ?? 0;
  const usagePct = currentPlan
    ? Math.min(100, Math.round((balance / currentPlan.credits) * 100))
    : 0;

  useEffect(() => {
    if (!noCreditsNotice || noCreditsToastDismissed) return;
    const timeout = window.setTimeout(() => {
      setNoCreditsToastDismissed(true);
    }, 4_000);
    return () => window.clearTimeout(timeout);
  }, [noCreditsNotice, noCreditsToastDismissed]);

  useEffect(() => {
    const expectedUpgrade = searchParams.get("upgrade");
    if ((!confirming && !pendingPlanId) || (!pendingPlanId && !access.blocked && (expectedUpgrade ? currentPlanId === expectedUpgrade : isSubscribed))) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      router.refresh();
      if (++attempts >= 24) window.clearInterval(timer);
    }, 5_000);
    return () => window.clearInterval(timer);
  }, [confirming, isSubscribed, router, access.blocked, currentPlanId, searchParams, pendingPlanId]);
  const showNoCreditsToast = noCreditsNotice && !noCreditsToastDismissed;

  return (
    <>
      <DashboardToast
        open={showNoCreditsToast}
        message="No credits available."
        onDismiss={() => setNoCreditsToastDismissed(true)}
      />
      <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
        <div className="space-y-6 pb-6">
          <div className="border-b border-cv-border pb-5">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cv-text-tertiary">
              Billing
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-cv-text-primary">
              {isSubscribed ? "Credits & plan" : "Choose your plan"}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-cv-text-secondary">
              {isSubscribed
                ? "Your current credit balance and active subscription plan."
                : "Pick a plan to keep generating. Every plan refills credits monthly. Secure checkout is provided by Dodo Payments."}
            </p>
            {syncError && <div role="alert" className="mt-3 rounded-lg border border-cv-border p-3 text-sm text-cv-text-secondary"><p>{syncError}</p><button type="button" onClick={() => router.refresh()} className="mt-2 font-semibold underline">Refresh billing status</button></div>}
            {pendingPlanId && <p role="status" className="mt-3 text-sm text-cv-gold-bright">Upgrade to {getBillingPlan(pendingPlanId)?.name ?? "your selected plan"} pending. Complete its checkout, or refresh if payment already succeeded. Credits update after verification.</p>}
            {access.blocked && <p role="alert" className="mt-3 text-sm text-red-500">{access.message}</p>}
            {access.subscriptionId && !currentPlan && <div className="mt-4"><PaymentButton portal /></div>}
            {access.cancelAtPeriodEnd && <p className="mt-3 text-sm text-cv-text-secondary">Cancellation is scheduled. Your paid access continues until {formatDate(access.renewalAt ?? null)}. Resume renewal in Manage billing before upgrading.</p>}
            {confirming && <p role="status" className="mt-3 text-sm text-cv-text-secondary">
              {!access.blocked && (searchParams.get("upgrade") ? currentPlanId === searchParams.get("upgrade") : Boolean(account?.plan_id)) ? "Your paid plan is active." : "We’re waiting for payment confirmation. Credits appear after your payment is verified; this can take several minutes. You can refresh this page later."}
            </p>}
            {searchParams.get("billing") === "cancelled" && <p role="status" className="mt-3 text-sm text-cv-text-secondary">Checkout was closed. No new credits have been added.</p>}
          </div>

        {isSubscribed ? (
          <section className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
            {/* Balance + plan details */}
            <div className="flex flex-col rounded-2xl border border-cv-border bg-cv-bg-surface/80 p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-cv-border bg-cv-gold-subtle text-cv-gold-bright">
                  <Coins className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-cv-text-tertiary">
                    Available credits
                  </p>
                  <p className="font-mono text-3xl font-semibold tabular-nums text-cv-text-primary">
                    {balance.toLocaleString()}
                  </p>
                </div>
              </div>

              {currentPlan ? (
                <div className="mt-4">
                  <div className="h-1.5 overflow-hidden rounded-full bg-cv-bg-deep">
                    <div
                      className="h-full rounded-full bg-cv-gold-bright"
                      style={{ width: `${usagePct}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-cv-text-tertiary">
                    of {currentPlan.credits.toLocaleString()} monthly plan credits
                  </p>
                </div>
              ) : null}

              <dl className="mt-4 space-y-2 rounded-xl border border-cv-border bg-cv-bg-deep/45 p-3 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-cv-text-tertiary">Plan</dt>
                  <dd className="flex items-center gap-1.5 font-medium text-cv-gold-bright">
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
                    {currentPlan?.name ?? currentPlanId}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-cv-text-tertiary">Interval</dt>
                  <dd className="font-medium capitalize text-cv-text-secondary">
                    {interval}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-cv-text-tertiary">Credit period ends</dt>
                  <dd className="text-right font-medium text-cv-text-secondary">
                    {formatDate(account?.current_period_ends_at ?? null)}
                  </dd>
                </div>
                {access.renewalAt && <div className="flex justify-between gap-3"><dt className="text-cv-text-tertiary">{access.cancelAtPeriodEnd ? "Paid access ends" : "Payment renewal"}</dt><dd className="text-right text-cv-text-secondary">{formatDate(access.renewalAt)}</dd></div>}
              </dl>
            </div>

            {/* Upgrade / add credits */}
            <div className="rounded-2xl border border-cv-border bg-cv-bg-surface/80 p-5">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-cv-gold-bright" aria-hidden />
                  <h2 className="text-sm font-semibold text-cv-text-primary">
                    Plans
                  </h2>
                </div>
                <span className="text-xs text-cv-text-secondary">{interval === "yearly" ? "Yearly billing" : "Monthly billing"} · upgrades start a new billing cycle</span>
              </div>
              <PlanGrid
                interval={interval}
                currentPlanId={currentPlanId}
                pendingPlanId={pendingPlanId}
                upgradesBlocked={Boolean(syncError) || access.blocked || Boolean(access.cancelAtPeriodEnd) || (Boolean(access.subscriptionId) && access.status !== "active")}
                columnsClassName="sm:grid-cols-2 2xl:grid-cols-4"
              />
            </div>
          </section>
        ) : (
          <section className="space-y-5">
            {/* Free plan summary */}
            <div className="flex flex-col gap-3 rounded-2xl border border-cv-border bg-cv-bg-surface/80 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cv-border bg-cv-gold-subtle text-cv-gold-bright">
                  <Sparkles className="h-4 w-4" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold text-cv-text-primary">
                    Free plan
                  </p>
                  <p className="text-xs text-cv-text-secondary">
                    <span className="font-mono font-semibold tabular-nums text-cv-gold-bright">
                      {balance.toLocaleString()}
                    </span>{" "}
                    credits remaining
                  </p>
                </div>
              </div>
              <IntervalToggle interval={interval} onChange={setInterval} />
            </div>

            <PlanGrid
              interval={interval}
              currentPlanId={null}
              columnsClassName="sm:grid-cols-2 xl:grid-cols-4"
            />
          </section>
        )}
        </div>
      </div>
    </>
  );
}
