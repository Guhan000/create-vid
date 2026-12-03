import { getBillingPlan } from "@/lib/billing/credits";
import {
  addMonthsUtc, addTransaction, getBillingAccess, notReversed, refreshIn, toIso, withAccount,
  type LedgerOptions,
} from "@/lib/credits/ledger";

/**
 * D1 ports of the Supabase billing functions that aren't pure credit moves:
 * begin_billing_checkout, sync_billing_subscription,
 * record_subscription_payment_state, begin_topup_checkout, get_topup_state,
 * begin_subscription_upgrade, apply_paid_subscription_upgrade +
 * apply_native_subscription_upgrade. Each per-user write runs through the
 * ledger's withAccount (one atomic, retried batch per user), which also stands
 * in for the Postgres advisory locks.
 */

import { BillingUserError } from "../store/types";
export { BillingUserError };

const HOUR = 3_600_000;
const iso = (d: Date) => d.toISOString();
const planCredits = (planId: string) => getBillingPlan(planId)?.credits ?? null;

/** billing_plan_price_cents: monthly price = monthly credits (100 credits per $1); yearly is a fixed table. */
const YEARLY_PRICE_CENTS: Record<string, number> = {
  starter: 28800, creator: 50400, standard: 38400, pro: 98400, ultra_pro: 230400, ultra_meter_1: 338400,
};
export function planPriceCents(planId: string, interval: string): number | null {
  if (interval === "monthly") return planCredits(planId);
  if (interval === "yearly") return YEARLY_PRICE_CENTS[planId] ?? null;
  return null;
}

// ------------------------------------------------------------ checkout

export type CheckoutAttempt = {
  provider: string; user_id: string; request_id: string; product_id: string;
  session_id: string | null; checkout_url: string | null; expires_at: string;
};

export function beginBillingCheckout(d1: D1Database, provider: string, userId: string, productId: string, opts: LedgerOptions = {}): Promise<CheckoutAttempt> {
  return withAccount(d1, userId, async (ctx) => {
    await refreshIn(ctx);
    const now = iso(ctx.now);
    const active = await d1.prepare("SELECT 1 AS x FROM billing_paid_terms WHERE user_id = ? AND revoked_at IS NULL AND ends_at > ? LIMIT 1").bind(userId, now).first();
    if (active) throw new BillingUserError("An existing paid term is still active. Manage your subscription instead.");
    const a = await d1.prepare("SELECT * FROM billing_checkout_attempts WHERE provider = ? AND user_id = ?").bind(provider, userId).first<CheckoutAttempt>();
    if (a && a.expires_at > now) {
      if (a.product_id !== productId) throw new BillingUserError("A checkout for another plan is already open. Resume it or wait for it to expire.");
      return a;
    }
    const row: CheckoutAttempt = {
      provider, user_id: userId, request_id: crypto.randomUUID(), product_id: productId,
      session_id: null, checkout_url: null, expires_at: iso(new Date(ctx.now.getTime() + 25 * HOUR)),
    };
    ctx.tx.upsert("billing_checkout_attempts", row, ["provider", "user_id"], ["product_id", "request_id", "session_id", "checkout_url", "expires_at"]);
    return row;
  }, opts);
}

// ------------------------------------------------------------ subscriptions

export type SubscriptionSnapshot = {
  provider: string; subscription_id: string; customer_id: string; product_id: string; status: string;
  cancel_at_period_end: boolean; period_start: string; period_end: string; observed_at: string;
  plan_id: string | null; billing_interval: string | null;
};

/** sync_billing_subscription: upsert the provider's view; an older snapshot never overwrites a newer one. Returns the user id. */
export async function syncBillingSubscription(d1: D1Database, snap: SubscriptionSnapshot, opts: LedgerOptions = {}): Promise<string> {
  const c = await d1.prepare("SELECT user_id FROM billing_customers WHERE provider = ? AND customer_id = ?").bind(snap.provider, snap.customer_id).first<{ user_id: string }>();
  if (!c) throw new Error("Unknown billing customer");
  await withAccount(d1, c.user_id, async (ctx) => {
    await refreshIn(ctx);
    ctx.tx.upsert(
      "billing_subscriptions",
      {
        provider: snap.provider, subscription_id: snap.subscription_id, user_id: c.user_id, customer_id: snap.customer_id,
        product_id: snap.product_id, status: snap.status, cancel_at_period_end: snap.cancel_at_period_end ? 1 : 0,
        period_start: toIso(snap.period_start), period_end: toIso(snap.period_end), observed_at: toIso(snap.observed_at),
        plan_id: snap.plan_id, billing_interval: snap.billing_interval,
      },
      ["provider", "subscription_id"],
      ["product_id", "status", "cancel_at_period_end", "period_start", "period_end", "observed_at", "plan_id", "billing_interval"],
      "billing_subscriptions.observed_at <= excluded.observed_at",
    );
  }, opts);
  return c.user_id;
}

/** record_subscription_payment_state: last paid / last failed marks that drive billing access. */
export async function recordSubscriptionPaymentState(
  d1: D1Database,
  input: { provider: string; subscriptionId: string; paymentId: string; createdAt: string; success: boolean },
  opts: LedgerOptions = {},
): Promise<void> {
  const s0 = await d1.prepare("SELECT user_id FROM billing_subscriptions WHERE provider = ? AND subscription_id = ?").bind(input.provider, input.subscriptionId).first<{ user_id: string }>();
  if (!s0) throw new Error("Unknown subscription");
  const created = toIso(input.createdAt);
  await withAccount(d1, s0.user_id, async (ctx) => {
    await refreshIn(ctx);
    const s = await d1.prepare("SELECT period_start, last_paid_at, last_failed_at FROM billing_subscriptions WHERE provider = ? AND subscription_id = ?")
      .bind(input.provider, input.subscriptionId).first<{ period_start: string; last_paid_at: string | null; last_failed_at: string | null }>();
    if (!s) throw new Error("Unknown subscription");
    const where = { sql: "provider = ? AND subscription_id = ?", args: [input.provider, input.subscriptionId] };
    if (input.success) {
      const term = await d1.prepare("SELECT 1 AS x FROM billing_paid_terms WHERE provider = ? AND payment_reference = ? AND revoked_at IS NULL").bind(input.provider, input.paymentId).first();
      const change = await d1.prepare("SELECT 1 AS x FROM billing_plan_changes WHERE provider = ? AND payment_id = ? AND status = 'applied'").bind(input.provider, input.paymentId).first();
      if (!term && !change) throw new Error("Payment has no verified entitlement");
      ctx.tx.update("billing_subscriptions", { last_paid_at: s.last_paid_at && s.last_paid_at > created ? s.last_paid_at : created }, where);
    } else if (created >= iso(new Date(new Date(s.period_start).getTime() - 5 * 60_000))) {
      // A delayed failed event from an older period must not suspend a paid renewal.
      ctx.tx.update("billing_subscriptions", { last_failed_at: s.last_failed_at && s.last_failed_at > created ? s.last_failed_at : created }, where);
    }
  }, opts);
}

// ------------------------------------------------------------ top-ups

export const TOPUP_DAILY_CAP_CENTS = 200_000;
export type TopupRow = {
  id: string; provider: string; user_id: string; quantity: number; credits: number; amount_cents: number; status: string;
  session_id: string | null; checkout_url: string | null; payment_id: string | null; clawed_back: number | null;
  created_at: string; expires_at: string; granted_at: string | null; reversed_at: string | null;
};
export type TopupStateResult = {
  eligible: boolean; reason: "billing" | "subscription" | "unavailable" | "daily_limit" | null; message: string | null;
  usedCents: number; remainingCents: number; maxUnitsNow: number; resetsAt: string | null; recentGrant: boolean;
};

/** get_topup_state: who may buy now and how much of the rolling $2,000/24h cap is left. */
export async function getTopupState(d1: D1Database, userId: string, opts: LedgerOptions = {}): Promise<TopupStateResult> {
  const nowD = opts.now ?? new Date();
  const now = iso(nowD);
  const dayAgo = iso(new Date(nowD.getTime() - 24 * HOUR));
  const access = await getBillingAccess(d1, userId, { now: nowD });
  const { results } = await d1.prepare(
    `SELECT status, amount_cents, granted_at, expires_at FROM billing_topups WHERE user_id = ? AND (
       (status = 'granted' AND granted_at > ?) OR (status IN ('pending', 'superseded') AND expires_at > ?))`,
  ).bind(userId, dayAgo, now).all<{ status: string; amount_cents: number; granted_at: string | null; expires_at: string }>();
  const used = results.reduce((sum, r) => sum + r.amount_cents, 0);
  const resetTimes = results.map((r) => (r.status === "granted" ? iso(new Date(new Date(r.granted_at!).getTime() + 24 * HOUR)) : r.expires_at));
  const resets = resetTimes.length ? resetTimes.sort()[0] : null;
  const remaining = Math.max(0, TOPUP_DAILY_CAP_CENTS - used);

  let code: TopupStateResult["reason"] = null;
  let msg: string | null = null;
  const activeTerm = await d1.prepare("SELECT 1 AS x FROM billing_paid_terms WHERE user_id = ? AND revoked_at IS NULL AND starts_at <= ? AND ends_at > ? LIMIT 1").bind(userId, now, now).first();
  if (access.blocked) {
    code = "billing"; msg = access.message ?? "Resolve your billing issue in Manage billing first.";
  } else if ((access.status ?? "") !== "active" || !activeTerm) {
    code = "subscription"; msg = "Credit top-ups are available with an active subscription.";
  } else if (await d1.prepare("SELECT 1 AS x FROM billing_topups WHERE user_id = ? AND status = 'reversed' LIMIT 1").bind(userId).first()) {
    code = "unavailable"; msg = "Credit top-ups are unavailable on this account. Contact support.";
  } else if (remaining < 5000) {
    code = "daily_limit"; msg = "You have reached the $2,000 daily top-up limit.";
  }
  const recent = await d1.prepare("SELECT 1 AS x FROM billing_topups WHERE user_id = ? AND status = 'granted' AND granted_at > ? LIMIT 1")
    .bind(userId, iso(new Date(nowD.getTime() - 30 * 60_000))).first();
  return {
    eligible: code === null, reason: code, message: msg, usedCents: used, remainingCents: remaining,
    maxUnitsNow: code === null ? Math.min(10, Math.floor(remaining / 5000)) : 0,
    resetsAt: code === "daily_limit" ? resets : null,
    recentGrant: !!recent,
  };
}

/** begin_topup_checkout: reuse the open checkout for the same amount, otherwise open one within the cap. */
export function beginTopupCheckout(d1: D1Database, provider: string, userId: string, quantity: number, opts: LedgerOptions = {}): Promise<TopupRow> {
  if (!provider?.trim() || !userId) throw new Error("Invalid top-up request");
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) throw new BillingUserError("Choose a top-up between $50 and $500");
  return withAccount(d1, userId, async (ctx) => {
    const now = iso(ctx.now);
    ctx.tx.update("billing_topups", { status: "closed" }, { sql: "user_id = ? AND status = 'pending' AND expires_at <= ?", args: [userId, now] });
    const state = await getTopupState(d1, userId, { now: ctx.now });
    if (state.reason === "billing" || state.reason === "subscription" || state.reason === "unavailable") throw new BillingUserError(state.message ?? "Top-ups are unavailable.");
    const open = await d1.prepare(
      `SELECT * FROM billing_topups WHERE user_id = ? AND provider = ? AND status = 'pending' AND expires_at > ?
         AND quantity = ? AND session_id IS NOT NULL ORDER BY created_at DESC LIMIT 1`,
    ).bind(userId, provider, now, quantity).first<TopupRow>();
    if (open) return open;
    ctx.tx.update("billing_topups", { status: "superseded" }, { sql: "user_id = ? AND status = 'pending' AND expires_at > ?", args: [userId, now] });
    if (quantity * 5000 > state.remainingCents) {
      throw new BillingUserError(`That amount is over your $2,000 daily top-up limit. You can add up to $${Math.floor(state.remainingCents / 5000) * 50} right now.`);
    }
    const row: TopupRow = {
      id: crypto.randomUUID(), provider, user_id: userId, quantity, credits: quantity * 4000, amount_cents: quantity * 5000,
      status: "pending", session_id: null, checkout_url: null, payment_id: null, clawed_back: null,
      created_at: now, expires_at: iso(new Date(ctx.now.getTime() + 2 * HOUR)), granted_at: null, reversed_at: null,
    };
    ctx.tx.insert("billing_topups", row);
    return row;
  }, opts);
}

// ------------------------------------------------------------ upgrades

export type PlanChangeRow = {
  id: string; provider: string; subscription_id: string; user_id: string; term_id: string; from_plan_id: string; to_plan_id: string;
  product_id: string; billing_interval: "monthly" | "yearly"; amount: number; status: string; payment_id: string | null; payment_url: string | null;
  provider_period_start: string | null; provider_period_end: string | null; expires_at: string; created_at: string; applied_at: string | null;
};
type TermRow = { id: string; plan_id: string; billing_interval: string; monthly_credits: number; credit_schedule: string; starts_at: string; ends_at: string; revoked_at: string | null };

/** begin_subscription_upgrade: one pending upgrade per subscription, priced as the plan price difference. */
export function beginSubscriptionUpgrade(
  d1: D1Database,
  input: { provider: string; subscriptionId: string; userId: string; planId: string; interval: string; productId: string },
  opts: LedgerOptions = {},
): Promise<PlanChangeRow> {
  return withAccount(d1, input.userId, async (ctx) => {
    await refreshIn(ctx);
    const now = iso(ctx.now);
    if ((await getBillingAccess(d1, input.userId, { now: ctx.now })).blocked) throw new BillingUserError("Resolve your billing issue before upgrading");
    const s = await d1.prepare("SELECT status, cancel_at_period_end FROM billing_subscriptions WHERE provider = ? AND subscription_id = ? AND user_id = ?")
      .bind(input.provider, input.subscriptionId, input.userId).first<{ status: string; cancel_at_period_end: number }>();
    if (!s || s.status !== "active" || s.cancel_at_period_end) throw new BillingUserError("An active renewing subscription is required");
    const t = await d1.prepare("SELECT * FROM billing_paid_terms WHERE provider = ? AND user_id = ? AND revoked_at IS NULL AND starts_at <= ? AND ends_at > ? ORDER BY starts_at DESC LIMIT 1")
      .bind(input.provider, input.userId, now, now).first<TermRow>();
    if (!t) throw new BillingUserError("Wait for your subscription payment to be confirmed");
    if (input.interval !== t.billing_interval) throw new BillingUserError("Keep the current billing interval when upgrading");
    const credits = planCredits(input.planId);
    if (input.planId === "standard" || credits === null || credits <= t.monthly_credits) throw new BillingUserError("Only upgrades to a higher plan are allowed");
    const pending = await d1.prepare("SELECT * FROM billing_plan_changes WHERE provider = ? AND subscription_id = ? AND status = 'pending'")
      .bind(input.provider, input.subscriptionId).first<PlanChangeRow>();
    if (pending) {
      if (pending.to_plan_id !== input.planId) throw new BillingUserError("Another upgrade is pending. Finish or cancel its payment first");
      return pending;
    }
    if (t.ends_at <= iso(new Date(ctx.now.getTime() + 10 * 60_000))) throw new BillingUserError("Please wait for renewal before upgrading");
    const oldPrice = planPriceCents(t.plan_id, input.interval);
    const newPrice = planPriceCents(input.planId, input.interval);
    if (oldPrice === null || newPrice === null) throw new BillingUserError("Unknown plan or interval");
    const in23h = iso(new Date(ctx.now.getTime() + 23 * HOUR));
    const row: PlanChangeRow = {
      id: crypto.randomUUID(), provider: input.provider, subscription_id: input.subscriptionId, user_id: input.userId, term_id: t.id,
      from_plan_id: t.plan_id, to_plan_id: input.planId, product_id: input.productId, billing_interval: input.interval as "monthly" | "yearly",
      amount: newPrice - oldPrice, status: "pending", payment_id: null, payment_url: null, provider_period_start: null, provider_period_end: null,
      expires_at: in23h < t.ends_at ? in23h : t.ends_at, created_at: now, applied_at: null,
    };
    ctx.tx.insert("billing_plan_changes", row);
    return row;
  }, opts);
}

/**
 * apply_paid_subscription_upgrade + apply_native_subscription_upgrade, as one
 * batch: grant the tier difference for the rest of the term, then move the
 * term and its periods onto the provider's new billing cycle.
 */
export async function applyNativeSubscriptionUpgrade(
  d1: D1Database,
  input: { requestId: string; paymentId: string; amount: number; startsAt: string; endsAt: string },
  opts: LedgerOptions = {},
): Promise<void> {
  const r0 = await d1.prepare("SELECT user_id, provider FROM billing_plan_changes WHERE id = ?").bind(input.requestId).first<{ user_id: string; provider: string }>();
  if (!r0) throw new Error("Unknown upgrade");
  await withAccount(d1, r0.user_id, async (ctx) => {
    const r = await d1.prepare("SELECT * FROM billing_plan_changes WHERE id = ?").bind(input.requestId).first<PlanChangeRow>();
    if (!r) throw new Error("Unknown upgrade");
    if (r.status === "applied") {
      if (r.payment_id !== input.paymentId) throw new Error("Upgrade payment mismatch");
      return;
    }
    ctx.tx.addGuard(notReversed(r.provider, input.paymentId));
    await refreshIn(ctx);
    const a = ctx.account;
    const now = ctx.now;
    const months = r.billing_interval === "yearly" ? 12 : 1;
    const starts = input.startsAt ? new Date(input.startsAt) : null;
    const ends = input.endsAt ? new Date(input.endsAt) : null;
    const bad = !starts || !ends || Number.isNaN(starts.getTime()) || Number.isNaN(ends.getTime()) ||
      starts.getTime() > now.getTime() + 5 * 60_000 ||
      starts.getTime() < new Date(r.created_at).getTime() - 5 * 60_000 ||
      starts.getTime() > new Date(r.expires_at).getTime() ||
      (a.current_period_started_at !== null && starts.getTime() < new Date(a.current_period_started_at).getTime()) ||
      ends.getTime() <= now.getTime() ||
      Math.abs(ends.getTime() - addMonthsUtc(starts, months).getTime()) > 86_400_000;
    if (bad || !starts || !ends) throw new Error("Invalid provider upgrade cycle");
    const startsIso = iso(starts);
    const endsIso = iso(ends);

    // --- apply_paid_subscription_upgrade
    if (r.status !== "pending" || (r.payment_id !== null && r.payment_id !== input.paymentId) || input.amount !== r.amount) throw new Error("Invalid upgrade payment");
    if (await d1.prepare("SELECT 1 AS x FROM billing_payment_reversals WHERE provider = ? AND payment_id = ?").bind(r.provider, input.paymentId).first()) {
      throw new Error("Upgrade payment was reversed");
    }
    const t = await d1.prepare("SELECT * FROM billing_paid_terms WHERE id = ?").bind(r.term_id).first<TermRow>();
    if (!t || t.revoked_at !== null || t.ends_at <= iso(now) || t.plan_id !== r.from_plan_id) throw new Error("Upgrade requires billing reconciliation");
    const allowance = planCredits(r.to_plan_id);
    if (allowance === null) throw new Error("Unknown plan");
    const mult = t.credit_schedule === "upfront" ? 12 : 1;
    const delta = (allowance - t.monthly_credits) * mult;
    if (delta <= 0) throw new Error("Downgrades are not allowed");
    const funded = a.credit_period_id
      ? await d1.prepare("SELECT 1 AS x FROM credit_periods WHERE id = ? AND term_id = ?").bind(a.credit_period_id, t.id).first()
      : null;
    if (!funded) throw new Error("No current funded period");
    ctx.tx.update("billing_paid_terms", { plan_id: r.to_plan_id, monthly_credits: allowance }, { sql: "id = ?", args: [t.id] });
    ctx.tx.update("credit_periods", { allowance: allowance * mult }, { sql: "term_id = ? AND ends_at > ?", args: [t.id, iso(now)] });
    a.balance += delta;
    a.subscription_balance += delta;
    a.plan_id = r.to_plan_id;
    ctx.tx.update('"user"', { current_plan_id: r.to_plan_id, updated_at: now.getTime() }, { sql: "id = ?", args: [r.user_id] });
    addTransaction(ctx, {
      amount: delta, type: "grant", source: "subscription_upgrade", reference_id: r.id, description: "Paid plan upgrade credits",
      metadata: { paymentId: input.paymentId, fromPlan: r.from_plan_id, toPlan: r.to_plan_id },
    });
    ctx.tx.update("billing_plan_changes", { status: "applied", payment_id: input.paymentId, applied_at: iso(now) }, { sql: "id = ?", args: [r.id] });

    // --- apply_native_subscription_upgrade: follow the provider's cycle
    if (t.credit_schedule === "upfront") {
      ctx.tx.update("credit_periods", { ends_at: endsIso }, { sql: "id = ?", args: [a.credit_period_id] });
      a.current_period_ends_at = endsIso;
    } else {
      const firstEnd = months === 1 ? endsIso : iso(addMonthsUtc(starts, 1));
      ctx.tx.update("credit_periods", { ends_at: firstEnd }, { sql: "id = ?", args: [a.credit_period_id] });
      a.current_period_ends_at = firstEnd;
      const { results: future } = await d1.prepare(
        "SELECT id FROM credit_periods WHERE term_id = ? AND granted_at IS NULL AND starts_at > ? ORDER BY starts_at",
      ).bind(t.id, iso(now)).all<{ id: string }>();
      if (future.length >= months) throw new Error("Unexpected future credit schedule");
      // Descending, like Postgres, so a shifted start never collides with an old one.
      for (let k = future.length; k >= 1; k--) {
        ctx.tx.update("credit_periods", {
          starts_at: iso(addMonthsUtc(starts, k)),
          ends_at: k === months - 1 ? endsIso : iso(addMonthsUtc(starts, k + 1)),
        }, { sql: "id = ?", args: [future[k - 1].id] });
      }
      for (let i = future.length + 1; i <= months - 1; i++) {
        ctx.tx.insert("credit_periods", {
          id: crypto.randomUUID(), user_id: r.user_id, term_id: r.term_id, starts_at: iso(addMonthsUtc(starts, i)),
          ends_at: i === months - 1 ? endsIso : iso(addMonthsUtc(starts, i + 1)), allowance,
        });
      }
    }
    ctx.tx.update("billing_paid_terms", { ends_at: endsIso }, { sql: "id = ?", args: [r.term_id] });
    ctx.tx.update("billing_plan_changes", { provider_period_start: startsIso, provider_period_end: endsIso }, { sql: "id = ?", args: [r.id] });
  }, opts);
}
