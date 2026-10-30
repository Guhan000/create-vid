"use client";

import type { BillingAccess } from "@/lib/billing/access";
import { PaymentButton } from "./PaymentButton";
import { ResumeSubscriptionButton } from "./ResumeSubscriptionButton";
import { DashboardToast } from "../components/DashboardToast";
import {
  getBillingPlan,
  planTermCredits,
  type BillingInterval,
  type BillingPlanId,
} from "@/lib/billing/credits";
import { upgradeOffer } from "@/lib/billing/upgrade-policy";
import type { CreditAccountRow } from "@/lib/types/database";
import { buttonClasses } from "@/app/components/ui/Button";
import {
  BillingIntervalToggle,
  PRICING_PLAN_IDS,
  PricingPlanCard,
  PricingPlanGrid,
  intervalSummary,
  planTitle,
} from "@/app/components/pricing/PricingPlans";
import { cn } from "@/lib/utils";
import { CoinIcon, CrownIcon } from "@/app/components/icons/BrandIcons";
import { BadgeCheck, CalendarClock, CalendarRange, CreditCard } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

const TERMINAL_SUBSCRIPTION_STATUSES = new Set(["cancelled", "failed", "expired"]);

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(iso));
}

/** Display only: the same quote PaymentButton confirms before checkout. */
function upgradeQuote(fromPlanId: BillingPlanId, toPlanId: BillingPlanId, interval: BillingInterval) {
  try {
    return upgradeOffer(fromPlanId, toPlanId, interval, interval);
  } catch {
    return null;
  }
}

function BillingPlanCard({
  planId,
  featured,
  interval,
  currentPlanId,
  upgradesBlocked,
  pendingPlanId,
}: {
  planId: BillingPlanId;
  featured?: boolean;
  interval: BillingInterval;
  currentPlanId: string | null;
  upgradesBlocked: boolean;
  pendingPlanId?: string | null;
}): React.ReactElement | null {
  const basePlan = getBillingPlan(planId);
  if (!basePlan) return null;
  const isCurrentBase = currentPlanId === basePlan.id;
  const currentPlan = getBillingPlan(currentPlanId);
  const isLower = currentPlan !== null && basePlan.credits < currentPlan.credits;
  const offer = currentPlan && !isCurrentBase && !isLower ? upgradeQuote(currentPlan.id, basePlan.id, interval) : null;

  return (
    <PricingPlanCard
      planId={basePlan.id}
      interval={interval}
      badge={isCurrentBase ? "current" : featured ? "popular" : null}
      action={
        isCurrentBase ? (
          <p className="flex h-10 items-center justify-center gap-1.5 rounded-md border border-cv-gold-muted bg-cv-bg-deep/50 text-body font-semibold text-cv-accent">
            <BadgeCheck className="h-4 w-4" aria-hidden />
            Your current plan
          </p>
        ) : isLower ? (
          <p className="flex h-10 items-center justify-center rounded-md border border-cv-border text-caption text-cv-text-tertiary">
            Downgrades unavailable
          </p>
        ) : (
          <PaymentButton plan={basePlan.id} interval={interval} upgradeFrom={currentPlan?.id}
            disabled={upgradesBlocked || Boolean(pendingPlanId && pendingPlanId !== basePlan.id)} resume={pendingPlanId === basePlan.id}
            className={buttonClasses({ variant: featured || currentPlan ? "primary" : "secondary", size: "md", className: "w-full" })} />
        )
      }
      note={
        offer ? (
          <>
            <span className="whitespace-nowrap">
              <span className="font-mono tabular-nums text-cv-text-secondary">${(offer.amount / 100).toLocaleString()}</span> today + tax ·
            </span>{" "}
            <span className="whitespace-nowrap">
              <span className="font-mono tabular-nums text-cv-text-secondary">+{offer.extraCredits.toLocaleString()}</span> credits
            </span>
          </>
        ) : currentPlan ? null : undefined
      }
    />
  );
}

function BillingPlanGrid({
  interval,
  currentPlanId,
  upgradesBlocked = false,
  pendingPlanId,
}: {
  interval: BillingInterval;
  currentPlanId: string | null;
  upgradesBlocked?: boolean;
  pendingPlanId?: string | null;
}): React.ReactElement {
  return (
    <PricingPlanGrid>
      {PRICING_PLAN_IDS.map((planId) => (
        <BillingPlanCard
          key={planId}
          planId={planId}
          featured={getBillingPlan(planId)?.featured}
          interval={interval}
          currentPlanId={currentPlanId}
          upgradesBlocked={upgradesBlocked}
          pendingPlanId={pendingPlanId}
        />
      ))}
    </PricingPlanGrid>
  );
}

function CadenceBadge({ interval }: { interval: BillingInterval | null }): React.ReactElement {
  if (!interval) {
    return (
      <span className="inline-flex h-7 items-center rounded-full border border-cv-border px-3 text-label font-medium text-cv-text-secondary">
        Billing interval unavailable
      </span>
    );
  }
  const yearly = interval === "yearly";
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-label font-semibold",
        yearly ? "border-cv-gold-muted bg-cv-accent-wash text-cv-accent" : "border-cv-border-strong bg-cv-bg-card text-cv-text-primary",
      )}
    >
      {yearly ? <CalendarRange className="h-3.5 w-3.5" aria-hidden /> : <CalendarClock className="h-3.5 w-3.5" aria-hidden />}
      {yearly ? "Yearly billing" : "Monthly billing"}
    </span>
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
  // The interval actually on record; `interval` above falls back to the toggle.
  const subscribedInterval = canStartNewSubscription ? null : access.interval ?? account?.billing_interval ?? null;
  // Yearly terms hold all twelve months of credits, so measure against the yearly total.
  const planCredits = currentPlan ? planTermCredits(currentPlan, subscribedInterval ?? "monthly") : 0;
  const usagePct = planCredits > 0
    ? Math.min(100, Math.round((balance / planCredits) * 100))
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
                : "Pick a plan to keep generating. Monthly plans refill credits every month; yearly plans add all 12 months of credits at once. Secure checkout is provided by Dodo Payments."}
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
          <>
            {/* Current plan: what they pay, how often, and their balance */}
            <section aria-label="Current plan" className="overflow-hidden rounded-xl border border-cv-border bg-cv-bg-surface">
              <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-center">
                <div className="min-w-0">
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 items-center justify-center rounded-md border border-cv-gold-muted bg-cv-accent-wash text-cv-accent">
                      <CrownIcon className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-caption text-cv-text-tertiary">Current plan</p>
                      <p className="truncate font-display text-page-title font-semibold tracking-[-0.02em] text-cv-text-primary">
                        {currentPlan ? planTitle(currentPlan.id) : currentPlanId ?? "Paid plan"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
                    <CadenceBadge interval={subscribedInterval} />
                    {currentPlan && subscribedInterval ? (
                      <span className="font-mono text-label tabular-nums text-cv-text-secondary">
                        {subscribedInterval === "yearly"
                          ? `$${(currentPlan.annualMonthlyPrice * 12).toLocaleString()} once a year · $${currentPlan.annualMonthlyPrice}/mo`
                          : `$${currentPlan.monthlyPrice} every month`}
                      </span>
                    ) : null}
                  </div>
                  {subscribedInterval ? (
                    <p className="mt-2 max-w-[60ch] text-label text-cv-text-secondary">
                      {subscribedInterval === "yearly"
                        ? "Paid for 12 months up front. All 12 months of credits were added at once and stay available until this credit period ends."
                        : "Charged every month. Your credits refill each billing month."}
                    </p>
                  ) : null}
                </div>

                <div className="rounded-lg border border-cv-border bg-cv-bg-deep/60 p-4">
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
                      <div className="h-1.5 overflow-hidden rounded-full bg-cv-bg-card">
                        <div
                          className="h-full rounded-full bg-cv-accent"
                          style={{ width: `${usagePct}%` }}
                        />
                      </div>
                      <p className="mt-2 text-caption text-cv-text-tertiary">
                        of {planCredits.toLocaleString()} {subscribedInterval === "yearly" ? "yearly" : "monthly"} plan credits
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-col gap-4 border-t border-cv-border bg-cv-bg-deep/40 px-5 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
                <dl className="grid grid-cols-1 gap-x-8 gap-y-3 text-caption sm:grid-cols-3">
                  <div>
                    <dt className="text-cv-text-tertiary">Billing interval</dt>
                    <dd className="mt-0.5 font-medium capitalize text-cv-text-primary">
                      {subscribedInterval ?? "-"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-cv-text-tertiary">Credit period ends</dt>
                    <dd className="mt-0.5 font-medium text-cv-text-primary">
                      {formatDate(account?.current_period_ends_at ?? null)}
                    </dd>
                  </div>
                  {access.renewalAt && <div><dt className="text-cv-text-tertiary">{access.cancelAtPeriodEnd ? "Paid access ends" : "Payment renewal"}</dt><dd className="mt-0.5 font-medium text-cv-text-primary">{formatDate(access.renewalAt)}</dd></div>}
                </dl>
                {currentPlan ? (
                  <PaymentButton portal className={buttonClasses({ variant: "secondary", size: "md", className: "w-full lg:w-auto" })} />
                ) : null}
              </div>
            </section>

            {/* Upgrade options, priced on the subscriber's own interval */}
            <section aria-labelledby="billing-plans-heading" className="pt-2">
              <div className="mb-2 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-cv-text-tertiary" aria-hidden />
                    <h2 id="billing-plans-heading" className="font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">
                      Plans
                    </h2>
                  </div>
                  <p className="mt-1 max-w-[62ch] text-label text-cv-text-secondary">
                    {interval === "yearly"
                      ? "Showing yearly prices. Upgrades stay on yearly billing and start a new billing cycle."
                      : "Showing monthly prices. Upgrades stay on monthly billing and start a new billing cycle."}
                  </p>
                </div>
                <div className="self-start">
                  <CadenceBadge interval={interval} />
                </div>
              </div>
              <BillingPlanGrid
                interval={interval}
                currentPlanId={currentPlanId}
                pendingPlanId={pendingPlanId}
                upgradesBlocked={Boolean(syncError) || access.blocked || Boolean(access.cancelAtPeriodEnd) || (Boolean(access.subscriptionId) && access.status !== "active")}
              />
            </section>

          </>
        ) : (
          <section className="space-y-6">
            {/* No-plan summary */}
            <div className="flex flex-col gap-4 rounded-xl border border-cv-border bg-cv-bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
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
              <div className="flex flex-col items-start gap-2 sm:items-end">
                <BillingIntervalToggle interval={interval} onChange={setInterval} />
                <p className="text-caption text-cv-text-tertiary" aria-live="polite">{intervalSummary(interval)}</p>
              </div>
            </div>

            <BillingPlanGrid
              interval={interval}
              currentPlanId={null}
              upgradesBlocked={Boolean(syncError)}
            />

          </section>
        )}
        </div>
      </div>
    </>
  );
}
