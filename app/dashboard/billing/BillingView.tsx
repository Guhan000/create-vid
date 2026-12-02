"use client";

import type { BillingAccess } from "@/lib/billing/access";
import { PaymentButton } from "./PaymentButton";
import { ResumeSubscriptionButton } from "./ResumeSubscriptionButton";
import { TopUpCard } from "./TopUpCard";
import type { TopupState } from "@/lib/billing/topup";
import {
  getBillingPlan,
  isPurchasablePlan,
  planTermCredits,
  type BillingInterval,
  type BillingPlanId,
} from "@/lib/billing/credits";
import { upgradeOffer } from "@/lib/billing/upgrade-policy";
import type { CreditAccountRow } from "@/lib/types/database";
import { Alert } from "@/app/components/ui/Alert";
import { Button, buttonClasses } from "@/app/components/ui/Button";
import { useToast } from "@/app/components/ui/Toast";
import {
  BillingIntervalToggle,
  PRICING_PLAN_IDS,
  PricingPlanCard,
  PricingPlanGrid,
  intervalSummary,
  planTitle,
} from "@/app/components/pricing/PricingPlans";
import { BadgeCheck, RefreshCw } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const TERMINAL_SUBSCRIPTION_STATUSES = new Set(["cancelled", "failed", "expired"]);

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(iso));
}

function formatDay(iso: string | null): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(iso));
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
              <span className="font-mono tabular-nums text-cv-text-secondary">${(offer.amount / 100).toLocaleString("en-US")}</span> today + tax ·
            </span>{" "}
            <span className="whitespace-nowrap">
              <span className="font-mono tabular-nums text-cv-text-secondary">+{offer.extraCredits.toLocaleString("en-US")}</span> credits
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

export function BillingView({
  account,
  access,
  pendingPlanId = null,
  syncError = null,
  topupState = null,
  topupSyncError = null,
  checkoutFailure = null,
  holdReason = null,
}: {
  account: CreditAccountRow | null;
  access: BillingAccess;
  pendingPlanId?: string | null;
  syncError?: string | null;
  /** Null when top-ups are unavailable or could not be read: the card is hidden. */
  topupState?: TopupState | null;
  topupSyncError?: string | null;
  /** Display only: the latest plan checkout failed at the bank (within a week). */
  checkoutFailure?: { planId: BillingPlanId; interval: BillingInterval; message: string } | null;
  /** Display only: why the renewal of an on-hold subscription was declined. */
  holdReason?: string | null;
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
  const toast = useToast();
  const arrivalToastShown = useRef(false);
  const isSubscribed = !canStartNewSubscription && Boolean(access.subscriptionId || account?.plan_id);
  const currentPlan = getBillingPlan(currentPlanId);
  // A failed first checkout replaces both "waiting for confirmation" and "subscription ended".
  const showCheckoutFailed = Boolean(checkoutFailure) && !isSubscribed;
  const onHold = access.blocked && access.status === "on_hold";
  const holdAmount = currentPlan
    ? `$${(access.interval === "yearly" ? currentPlan.annualMonthlyPrice * 12 : currentPlan.monthlyPrice).toLocaleString("en-US")}`
    : null;
  const balance = account?.balance ?? 0;
  // Plan credits expire with the period; the rest (top-ups) never expire.
  const planBalance = Math.min(balance, account?.subscription_balance ?? 0);
  const extraCredits = Math.max(0, balance - planBalance);
  // The interval actually on record; `interval` above falls back to the toggle.
  const subscribedInterval = canStartNewSubscription ? null : access.interval ?? account?.billing_interval ?? null;
  // Yearly terms hold all twelve months of credits, so measure against the yearly total.
  const planCredits = currentPlan ? planTermCredits(currentPlan, subscribedInterval ?? "monthly") : 0;
  const usagePct = planCredits > 0
    ? Math.min(100, Math.round((planBalance / planCredits) * 100))
    : 0;

  // One-off arrival messages are toasts; lasting states stay inline as Alerts.
  const checkoutClosed = searchParams.get("billing") === "cancelled";
  const topupClosed = searchParams.get("topup") === "cancelled";
  const topupConfirming = searchParams.get("topup") === "confirming";
  const canTopUp = Boolean(topupState?.eligible);
  useEffect(() => {
    if (arrivalToastShown.current) return;
    if (noCreditsNotice) {
      arrivalToastShown.current = true;
      toast({
        tone: "warning",
        message: canTopUp
          ? "You're out of credits. Top up or upgrade to keep generating."
          : "You're out of credits. Pick a plan or upgrade to keep generating.",
        duration: 6_000,
      });
    } else if (checkoutClosed || topupClosed) {
      arrivalToastShown.current = true;
      toast({ tone: "info", message: "Checkout was closed. No new credits were added." });
    }
  }, [noCreditsNotice, checkoutClosed, topupClosed, canTopUp, toast]);

  // After a top-up checkout: refresh until the balance grows (or ~2 minutes).
  const arrivalBalance = useRef(balance);
  const topupConfirmed = topupConfirming && (Boolean(topupState?.recentGrant) || balance > arrivalBalance.current);
  useEffect(() => {
    if (!topupConfirming || topupConfirmed) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      router.refresh();
      if (++attempts >= 24) window.clearInterval(timer);
    }, 5_000);
    return () => window.clearInterval(timer);
  }, [topupConfirming, topupConfirmed, router]);

  useEffect(() => {
    const expectedUpgrade = searchParams.get("upgrade");
    if ((!confirming && !pendingPlanId) || (!pendingPlanId && showCheckoutFailed) || (!pendingPlanId && !access.blocked && (expectedUpgrade ? currentPlanId === expectedUpgrade : isSubscribed))) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      router.refresh();
      if (++attempts >= 24) window.clearInterval(timer);
    }, 5_000);
    return () => window.clearInterval(timer);
  }, [confirming, isSubscribed, router, access.blocked, currentPlanId, searchParams, pendingPlanId, showCheckoutFailed]);
  const confirmedActive = !access.blocked && (searchParams.get("upgrade") ? currentPlanId === searchParams.get("upgrade") : Boolean(account?.plan_id));
  const upgradesBlocked = Boolean(syncError) || access.blocked || Boolean(access.cancelAtPeriodEnd) || (Boolean(access.subscriptionId) && access.status !== "active");

  return (
    <div className="cv-scrollbar-dashboard -mx-[var(--cv-gutter,0px)] -mt-[var(--cv-gutter-top,0px)] min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--cv-gutter,0px)] pt-[var(--cv-gutter-top,0px)]">
      <div className="mx-auto flex w-full max-w-page flex-col gap-8 pb-12">
        <header className="flex flex-col gap-4 border-b border-cv-border pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="font-display text-page-title font-semibold tracking-[-0.02em] text-cv-text-primary">
              {isSubscribed ? "Billing" : "Choose your plan"}
            </h1>
            <p className="mt-1 max-w-[62ch] text-pretty text-body text-cv-text-secondary">
              {isSubscribed
                ? "Your plan, credits and renewal. Invoices and payment details live in the billing portal."
                : "Monthly plans refill credits every month; yearly plans add all 12 months at once. Secure checkout by Dodo Payments."}
            </p>
          </div>
          {isSubscribed && currentPlan ? (
            <PaymentButton portal className={buttonClasses({ variant: "secondary", size: "md", className: "w-full sm:w-auto" })} />
          ) : null}
        </header>

        {/* Lasting states, most urgent first. One-off messages are toasts (see effect above). */}
        {syncError || pendingPlanId || canStartNewSubscription || showCheckoutFailed || access.blocked || access.cancelAtPeriodEnd || confirming
          || (access.subscriptionId && !currentPlan && !canStartNewSubscription) || topupSyncError || topupConfirming ? (
          <div className="flex flex-col gap-3">
            {syncError ? (
              <Alert tone="warning" title="We couldn’t sync your latest payment"
                action={<Button variant="secondary" size="sm" icon={<RefreshCw />} onClick={() => router.refresh()}>Refresh</Button>}>
                {syncError}
              </Alert>
            ) : null}
            {onHold && !canStartNewSubscription ? (
              <Alert tone="danger" title="Your last payment didn’t go through"
                action={<PaymentButton recover className={buttonClasses({ variant: "primary", size: "sm" })} />}>
                {holdReason ?? "Your bank declined the payment."} Generation is paused until your plan is paid.
                {" "}Add a card to pay {holdAmount ? `${holdAmount} plus any tax` : "the unpaid amount"} now and get your {currentPlan ? `${currentPlan.name} ` : ""}plan and credits back.
                {" "}A credit card usually works best.
              </Alert>
            ) : access.blocked && !canStartNewSubscription ? (
              <Alert tone="danger" title={access.message ?? "Billing needs attention"}
                action={access.subscriptionId && !currentPlan ? <PaymentButton portal className={buttonClasses({ variant: "secondary", size: "sm" })} /> : undefined} />
            ) : access.subscriptionId && !currentPlan && !canStartNewSubscription ? (
              <Alert tone="info" title="Manage your subscription in the billing portal"
                action={<PaymentButton portal className={buttonClasses({ variant: "secondary", size: "sm" })} />} />
            ) : null}
            {showCheckoutFailed && checkoutFailure ? (
              <Alert tone="danger" title="Your payment didn’t go through"
                action={isPurchasablePlan(checkoutFailure.planId) ? (
                  <PaymentButton plan={checkoutFailure.planId} interval={checkoutFailure.interval} label="Try again"
                    className={buttonClasses({ variant: "primary", size: "sm" })} />
                ) : undefined}>
                {checkoutFailure.message} You haven’t been charged. Try again with a credit card or a different card, or pick another plan below.
              </Alert>
            ) : canStartNewSubscription && access.status !== "failed" ? (
              <Alert tone="info" title="Your previous subscription has ended">
                Choose a plan below to start a new billing term once payment is confirmed.
              </Alert>
            ) : null}
            {pendingPlanId ? (
              <Alert tone="info" title={`Upgrade to ${getBillingPlan(pendingPlanId)?.name ?? "your selected plan"} is pending`}>
                Complete its checkout, or refresh if payment already succeeded. Credits update after verification.
              </Alert>
            ) : null}
            {access.cancelAtPeriodEnd ? (
              <Alert tone="warning" title="Cancellation scheduled" action={<ResumeSubscriptionButton disabled={Boolean(syncError)} />}>
                Your {currentPlan?.name ?? "current"} plan stays active until {formatDate(access.renewalAt ?? null)}. Resume to keep it renewing on that date; you won’t be charged today.
              </Alert>
            ) : null}
            {topupSyncError ? (
              <Alert tone="warning" title="We couldn’t confirm your top-up yet"
                action={<Button variant="secondary" size="sm" icon={<RefreshCw />} onClick={() => router.refresh()}>Refresh</Button>}>
                {topupSyncError}
              </Alert>
            ) : null}
            {topupConfirming ? (
              topupConfirmed ? (
                <Alert tone="success" title="Your top-up credits were added" />
              ) : (
                <Alert tone="info" title="Adding your top-up credits">
                  Credits appear once your payment is verified, which can take a few minutes. This page checks again on its own.
                </Alert>
              )
            ) : null}
            {confirming && !showCheckoutFailed ? (
              confirmedActive ? (
                <Alert tone="success" title="Your paid plan is active" />
              ) : (
                <Alert tone="info" title="Waiting for payment confirmation">
                  Credits appear once your payment is verified, which can take a few minutes. This page checks again on its own.
                </Alert>
              )
            ) : null}
          </div>
        ) : null}

        {isSubscribed ? (
          <section aria-label="Current plan" className="grid gap-x-12 gap-y-8 border-b border-cv-border pb-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
            <div className="min-w-0">
              <p className="text-label text-cv-text-tertiary">Current plan</p>
              <p className="mt-1 truncate font-display text-stat font-semibold tracking-[-0.02em] text-cv-text-primary">
                {currentPlan ? planTitle(currentPlan.id) : currentPlanId ?? "Paid plan"}
              </p>
              {currentPlan && subscribedInterval ? (
                <p className="mt-1.5 text-body text-cv-text-secondary">
                  <span className="font-mono tabular-nums text-cv-text-primary">
                    {subscribedInterval === "yearly"
                      ? `$${(currentPlan.annualMonthlyPrice * 12).toLocaleString("en-US")}`
                      : `$${currentPlan.monthlyPrice}`}
                  </span>
                  {subscribedInterval === "yearly"
                    ? <> a year <span className="text-cv-text-tertiary">· <span className="font-mono tabular-nums">${currentPlan.annualMonthlyPrice}</span>/mo</span></>
                    : " a month"}
                </p>
              ) : null}
              {subscribedInterval ? (
                <p className="mt-3 max-w-[56ch] text-pretty text-label text-cv-text-tertiary">
                  {subscribedInterval === "yearly"
                    ? "Paid for 12 months up front. All 12 months of credits were added at once and stay available until this credit period ends."
                    : "Charged every month. Your credits refill each billing month."}
                </p>
              ) : null}
              <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
                <div>
                  <dt className="text-caption text-cv-text-tertiary">Billing</dt>
                  <dd className="mt-0.5 text-body font-medium capitalize text-cv-text-primary">{subscribedInterval ?? "-"}</dd>
                </div>
                <div>
                  <dt className="text-caption text-cv-text-tertiary">Credit period ends</dt>
                  <dd className="mt-0.5 text-body font-medium text-cv-text-primary" title={formatDate(account?.current_period_ends_at ?? null)}>
                    {formatDay(account?.current_period_ends_at ?? null)}
                  </dd>
                </div>
                {access.renewalAt ? (
                  <div>
                    <dt className="text-caption text-cv-text-tertiary">{access.cancelAtPeriodEnd ? "Paid access ends" : "Renews"}</dt>
                    <dd className="mt-0.5 text-body font-medium text-cv-text-primary" title={formatDate(access.renewalAt)}>
                      {formatDay(access.renewalAt)}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>

            {/* The one figure that matters day to day. A tonal panel, no border, no nested boxes. */}
            <div className="flex flex-col justify-center rounded-lg bg-cv-bg-surface p-5 sm:p-6">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-label text-cv-text-tertiary">Available credits</p>
                {canTopUp ? (
                  <a href="#top-up" className="rounded-xs text-label font-semibold text-cv-accent underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent">
                    Top up
                  </a>
                ) : null}
              </div>
              <p className="mt-1 font-mono text-stat font-semibold tabular-nums text-cv-accent">{balance.toLocaleString("en-US")}</p>
              {currentPlan ? (
                <>
                  <div
                    role="meter"
                    aria-label="Credits left this period"
                    aria-valuemin={0}
                    aria-valuemax={planCredits}
                    aria-valuenow={Math.min(planBalance, planCredits)}
                    className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/8"
                  >
                    <div className="h-full rounded-full bg-cv-accent" style={{ width: `${usagePct}%` }} />
                  </div>
                  <p className="mt-2 text-caption text-cv-text-tertiary">
                    <span className="font-mono tabular-nums text-cv-text-secondary">{planBalance.toLocaleString("en-US")}</span> of <span className="font-mono tabular-nums text-cv-text-secondary">{planCredits.toLocaleString("en-US")}</span> {subscribedInterval === "yearly" ? "yearly" : "monthly"} plan credits left
                  </p>
                </>
              ) : null}
              {extraCredits > 0 ? (
                <p className="mt-1 text-caption text-cv-text-tertiary">
                  + <span className="font-mono tabular-nums text-cv-text-secondary">{extraCredits.toLocaleString("en-US")}</span> top-up credits · never expire
                </p>
              ) : null}
            </div>
          </section>
        ) : null}

        {isSubscribed && topupState ? <TopUpCard state={topupState} balance={balance} /> : null}

        <section id="billing-plans" aria-labelledby="billing-plans-heading" className="flex scroll-mt-24 flex-col gap-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h2 id="billing-plans-heading" className="font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">
                {isSubscribed ? "Upgrade" : "Plans"}
              </h2>
              <p className="mt-0.5 max-w-[62ch] text-pretty text-body text-cv-text-secondary" aria-live="polite">
                {isSubscribed
                  ? `${interval === "yearly" ? "Yearly" : "Monthly"} prices. Upgrades stay on ${interval} billing and start a new billing cycle today.`
                  : intervalSummary(interval)}
              </p>
            </div>
            {!isSubscribed ? (
              <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
                <BillingIntervalToggle interval={interval} onChange={setInterval} />
                <p className="text-caption text-cv-text-tertiary">
                  <span className="font-mono tabular-nums text-cv-text-secondary">{balance.toLocaleString("en-US")}</span> credits left
                  {extraCredits > 0 ? " · they never expire" : null}
                </p>
              </div>
            ) : null}
          </div>
          <BillingPlanGrid
            interval={interval}
            currentPlanId={isSubscribed ? currentPlanId : null}
            pendingPlanId={isSubscribed ? pendingPlanId : undefined}
            upgradesBlocked={isSubscribed ? upgradesBlocked : Boolean(syncError)}
          />
        </section>

        {/* Without a plan the top-up card is a preview under the plans; buying needs a plan. */}
        {!isSubscribed && topupState ? (
          <TopUpCard state={topupState} balance={balance} className="border-t border-cv-border pt-8" />
        ) : null}
      </div>
    </div>
  );
}
