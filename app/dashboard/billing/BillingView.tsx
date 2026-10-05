"use client";

import type { BillingAccess } from "@/lib/billing/access";
import { PaymentButton } from "./PaymentButton";
import { ResumeSubscriptionButton } from "./ResumeSubscriptionButton";
import { DashboardToast } from "../components/DashboardToast";
import {
  getBillingPlan,
  type BillingInterval,
  type BillingPlanId,
} from "@/lib/billing/credits";
import type { CreditAccountRow } from "@/lib/types/database";
import { buttonClasses } from "@/app/components/ui/Button";
import { cn } from "@/lib/utils";
import { CoinIcon, CrownIcon } from "@/app/components/icons/BrandIcons";
import { BadgeCheck, CreditCard } from "lucide-react";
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

const TERMINAL_SUBSCRIPTION_STATUSES = new Set(["cancelled", "failed", "expired"]);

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
      className="inline-flex items-center gap-0.5 rounded-md border border-cv-border bg-cv-bg-deep p-[3px]"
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
            "flex h-8 items-center gap-1.5 rounded-sm px-3 text-label font-medium transition-colors duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
            interval === value
              ? "bg-cv-bg-elevated text-cv-text-primary shadow-[inset_0_0_0_1px_var(--cv-border-strong)]"
              : "text-cv-text-secondary hover:text-cv-text-primary",
          )}
        >
          {value === "monthly" ? "Monthly" : "Yearly"}
          {value === "yearly" ? (
            <span
              className={cn(
                "rounded-full border border-cv-success/30 bg-cv-success/12 px-1.5 text-caption font-medium text-cv-success",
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
        "relative flex flex-col rounded-lg border p-5",
        isCurrentGroup
          ? "border-cv-gold-muted bg-cv-accent-wash"
          : featured
            ? "border-cv-gold-muted bg-cv-bg-card"
            : "border-cv-border bg-cv-bg-card",
      )}
    >
      {isCurrentGroup ? (
        <span className="absolute -top-[11px] left-4 inline-flex h-[22px] items-center gap-1 rounded-full border border-cv-gold-muted bg-cv-bg-deep px-2 text-caption font-medium text-cv-accent">
          <BadgeCheck className="h-3 w-3" aria-hidden />
          Current plan
        </span>
      ) : featured ? (
        <span className="absolute -top-[11px] left-4 inline-flex h-[22px] items-center rounded-full border border-cv-border-strong bg-cv-bg-deep px-2 text-caption font-medium text-cv-text-primary">
          Most popular
        </span>
      ) : null}

      <p className="text-title font-semibold text-cv-text-primary">{title}</p>
      <div className="mt-2 flex items-baseline gap-1">
        <span className="font-mono text-stat font-semibold tabular-nums text-cv-text-primary">
          ${price}
        </span>
        <span className="text-caption text-cv-text-tertiary">
          /mo{interval === "yearly" ? " · billed yearly" : ""}
        </span>
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-label font-medium text-cv-text-primary">
        <CoinIcon className="size-4" />
        <span className="font-mono tabular-nums">{basePlan.credits.toLocaleString()}</span> credits/mo
      </p>
      <p className="mt-1 text-caption text-cv-text-tertiary">
        {interval === "yearly" ? `$${(basePlan.annualMonthlyPrice * 12).toLocaleString()} billed yearly. ` : ""}
      </p>

      <div className="mt-auto pt-5">
        {isCurrentBase ? (
          <PaymentButton portal className={buttonClasses({ variant: "secondary", size: "md", className: "w-full" })} />
        ) : isLower ? (
          <p className="flex h-10 items-center justify-center text-caption text-cv-text-tertiary">Downgrades unavailable</p>
        ) : (
          <PaymentButton plan={basePlan.id} interval={interval} upgradeFrom={currentPlan?.id}
            disabled={upgradesBlocked || Boolean(pendingPlanId && pendingPlanId !== basePlan.id)} resume={pendingPlanId === basePlan.id}
            className={buttonClasses({ variant: "primary", size: "md", className: "w-full" })} />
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
    <ul className={cn("grid items-stretch gap-4 pt-3", columnsClassName)}>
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
  const canStartNewSubscription = Boolean(
    access.subscriptionId &&
    !account?.plan_id &&
    access.status &&
    TERMINAL_SUBSCRIPTION_STATUSES.has(access.status),
  );
  const interval = canStartNewSubscription
    ? selectedInterval
    : access.interval ?? account?.billing_interval ?? selectedInterval;
  const currentPlanId = canStartNewSubscription
    ? null
    : access.planId ?? account?.plan_id ?? null;
  const noCreditsNotice = searchParams.get("notice") === "no-credits";
  const confirming = searchParams.get("billing") === "confirming";
  const [noCreditsToastDismissed, setNoCreditsToastDismissed] = useState(false);
  const isSubscribed = !canStartNewSubscription && Boolean(access.subscriptionId || account?.plan_id);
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
      <div className="cv-scrollbar-dashboard -mx-[var(--cv-gutter,0px)] -mt-[var(--cv-gutter-top,0px)] min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--cv-gutter,0px)] pt-[var(--cv-gutter-top,0px)]">
        <div className="mx-auto flex w-full max-w-page flex-col gap-6 pb-12">
          <div className="border-b border-cv-border pb-4">
            <h1 className="font-display text-page-title font-semibold tracking-[-0.02em] text-cv-text-primary">
              {isSubscribed ? "Credits & plan" : "Choose your plan"}
            </h1>
            <p className="mt-0.5 max-w-[60ch] text-body text-cv-text-secondary">
              {isSubscribed
                ? "Your current credit balance and active subscription plan."
                : "Pick a plan to keep generating. Every plan refills credits monthly. Secure checkout is provided by Dodo Payments."}
            </p>
            {syncError && <div role="alert" className="mt-4 rounded-lg border border-cv-warning/30 bg-cv-warning/8 p-4 text-body text-cv-text-secondary"><p>{syncError}</p><button type="button" onClick={() => router.refresh()} className="mt-2 rounded-xs font-semibold text-cv-text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent">Refresh billing status</button></div>}
            {pendingPlanId && <p role="status" className="mt-4 rounded-lg border border-cv-gold-muted bg-cv-accent-wash p-4 text-body text-cv-text-primary">Upgrade to {getBillingPlan(pendingPlanId)?.name ?? "your selected plan"} pending. Complete its checkout, or refresh if payment already succeeded. Credits update after verification.</p>}
            {canStartNewSubscription ? (
              <p role="status" className="mt-4 rounded-lg border border-cv-info/30 bg-cv-info/8 p-4 text-body text-cv-text-secondary">
                Your previous subscription has ended. Choose a plan below to start a new billing term when payment is confirmed.
              </p>
            ) : access.blocked ? (
              <p role="alert" className="mt-4 rounded-lg border border-cv-danger/30 bg-cv-danger/8 p-4 text-body text-cv-danger">{access.message}</p>
            ) : null}
            {access.subscriptionId && !currentPlan && !canStartNewSubscription ? <div className="mt-4"><PaymentButton portal /></div> : null}
            {access.cancelAtPeriodEnd ? (
              <div role="status" className="mt-4 flex flex-col gap-4 rounded-lg border border-cv-warning/30 bg-cv-warning/8 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-body font-semibold text-cv-text-primary">Cancellation scheduled</p>
                  <p className="mt-1 max-w-[65ch] text-body text-cv-text-secondary">
                    Your {currentPlan?.name ?? "current"} plan remains active until {formatDate(access.renewalAt ?? null)}. Resume now to keep the same plan renewing on that date; you won’t be charged today.
                  </p>
                </div>
                <ResumeSubscriptionButton disabled={Boolean(syncError)} />
              </div>
            ) : null}
            {confirming && <p role="status" className="mt-4 rounded-lg border border-cv-info/30 bg-cv-info/8 p-4 text-body text-cv-text-secondary">
              {!access.blocked && (searchParams.get("upgrade") ? currentPlanId === searchParams.get("upgrade") : Boolean(account?.plan_id)) ? "Your paid plan is active." : "We’re waiting for payment confirmation. Credits appear after your payment is verified; this can take several minutes. You can refresh this page later."}
            </p>}
            {searchParams.get("billing") === "cancelled" && <p role="status" className="mt-4 rounded-lg border border-cv-border bg-cv-bg-card p-4 text-body text-cv-text-secondary">Checkout was closed. No new credits have been added.</p>}
          </div>

        {isSubscribed ? (
          <section className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
            {/* Balance + plan details */}
            <div className="flex flex-col self-start rounded-lg border border-cv-border bg-cv-bg-surface p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep text-cv-accent">
                  <CoinIcon className="size-6" />
                </span>
                <div>
                  <p className="text-caption text-cv-text-tertiary">
                    Available credits
                  </p>
                  <p className="font-mono text-stat font-semibold tabular-nums text-cv-accent">
                    {balance.toLocaleString()}
                  </p>
                </div>
              </div>

              {currentPlan ? (
                <div className="mt-4">
                  <div className="h-1.5 overflow-hidden rounded-full bg-cv-bg-deep">
                    <div
                      className="h-full rounded-full bg-cv-accent"
                      style={{ width: `${usagePct}%` }}
                    />
                  </div>
                  <p className="mt-2 text-caption text-cv-text-tertiary">
                    of {currentPlan.credits.toLocaleString()} monthly plan credits
                  </p>
                </div>
              ) : null}

              <dl className="mt-5 space-y-2 rounded-sm border border-cv-border bg-cv-bg-deep/50 p-3 text-caption">
                <div className="flex justify-between gap-3">
                  <dt className="text-cv-text-tertiary">Plan</dt>
                  <dd className="flex items-center gap-1.5 font-medium text-cv-text-primary">
                    <CrownIcon className="size-3.5" />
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
            <div className="rounded-lg border border-cv-border bg-cv-bg-surface p-5">
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-cv-text-tertiary" aria-hidden />
                  <h2 className="font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">
                    Plans
                  </h2>
                </div>
                <span className="text-caption text-cv-text-tertiary">{interval === "yearly" ? "Yearly billing" : "Monthly billing"} · upgrades start a new billing cycle</span>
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
          <section className="space-y-6">
            {/* No-plan summary */}
            <div className="flex flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep text-cv-text-secondary">
                  <CrownIcon className="size-5" />
                </span>
                <div>
                  <p className="text-title font-semibold text-cv-text-primary">
                    No active plan
                  </p>
                  <p className="text-body text-cv-text-secondary">
                    <span className="font-mono font-semibold tabular-nums text-cv-accent">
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
              upgradesBlocked={Boolean(syncError)}
              columnsClassName="sm:grid-cols-2 xl:grid-cols-4"
            />
          </section>
        )}
        </div>
      </div>
    </>
  );
}
