// D1 versions of the billing functions. Each runs as one atomic operation (lib/db/d1/runtime.ts).
// Lock keys mirror the Postgres locks:
//   credit:<user>               select ... for update on credit_accounts (every refresh)
//   pay:<provider>:<payment>    pg_advisory_xact_lock(provider || ':' || payment)
//   topups:<user>               pg_advisory_xact_lock('topup:' || user) and the top-up row locks
import type { Row } from "../client";
import {
  billingAccess, Ledger, planCredits, planPriceCents, type Account, type BillingAccess, type Subscription, type Term,
} from "./ledger";
import {
  addMonths, DAY_MS, HOUR_MS, isoTime, MINUTE_MS, raise, runWork, timeMs, trimSpaces,
  type D1DatabaseLike, type Work, type WorkOptions,
} from "./runtime";

type Topup = Row<"billing_topups">;
type PlanChange = Row<"billing_plan_changes">;
type CheckoutAttempt = Row<"billing_checkout_attempts">;

const ms = (value: string | null | undefined): number => timeMs(value) ?? Number.NaN;
const blank = (value: string | null | undefined): boolean => value == null || trimSpaces(value) === "";

async function reversalExists(work: Work, provider: string, paymentId: string): Promise<boolean> {
  return (await work.first("SELECT 1 AS x FROM billing_payment_reversals WHERE provider = ? AND payment_id = ?", provider, paymentId)) != null;
}

/** A paid term by its payment, from the owner's ledger (so changes made earlier in this operation count). */
async function termByPayment(work: Work, provider: string, reference: string): Promise<{ term: Term; ledger: Ledger } | null> {
  for (const value of work.memo.values()) {
    if (!(value instanceof Ledger)) continue;
    const term = value.terms.find((t) => t.provider === provider && t.payment_reference === reference);
    if (term) return { term, ledger: value };
  }
  const row = await work.first<{ user_id: string }>(
    "SELECT user_id FROM billing_paid_terms WHERE provider = ? AND payment_reference = ?", provider, reference);
  if (!row) return null;
  const ledger = await Ledger.load(work, row.user_id);
  const term = ledger.terms.find((t) => t.provider === provider && t.payment_reference === reference);
  return term ? { term, ledger } : null;
}

// ---------------------------------------------------------------------------------------------
// Paid terms

/** record_paid_credit_term */
export async function recordPaidCreditTermIn(
  work: Work, userId: string, provider: string, reference: string, planId: string, interval: string, startsAt: string, endsAt: string,
): Promise<string> {
  if (userId == null || blank(provider) || blank(reference) || startsAt == null || endsAt == null || ms(endsAt) <= ms(startsAt)) {
    raise("Invalid paid term");
  }
  const starts = isoTime(startsAt);
  const ends = isoTime(endsAt);
  const credits = planCredits(planId);
  const months = interval === "monthly" ? 1 : interval === "yearly" ? 12 : null;
  if (credits == null || months == null) raise("Unknown plan or interval");
  if (Math.abs(ms(ends) - ms(addMonths(starts, months))) > DAY_MS) raise("Paid term duration does not match interval");
  const ledger = await Ledger.load(work, userId);
  ledger.refresh();
  const existing = await termByPayment(work, provider, reference);
  if (existing) {
    const t = existing.term;
    if (t.user_id !== userId || t.plan_id !== planId || t.billing_interval !== interval || ms(t.starts_at) !== ms(starts) || ms(t.ends_at) !== ms(ends)) {
      raise("Payment reference already used with different details");
    }
    return t.id;
  }
  if (ledger.terms.some((t) => t.revoked_at == null && ms(t.starts_at) < ms(ends) && ms(t.ends_at) > ms(starts))) {
    raise("Paid terms overlap; schedule plan changes at the paid term end");
  }
  const term = ledger.addTerm({
    user_id: userId, provider, payment_reference: reference, plan_id: planId, billing_interval: interval as Term["billing_interval"], starts_at: starts,
    ends_at: ends, monthly_credits: credits, credit_schedule: months === 12 ? "upfront" : "monthly",
  });
  ledger.addPeriod({ term_id: term.id, starts_at: starts, ends_at: ends, allowance: credits * months });
  ledger.refresh();
  return term.id;
}

/** apply_provider_paid_term: records the term unless the payment was already reversed (then null). */
export function applyProviderPaidTerm(
  db: D1DatabaseLike,
  args: { p_user_id: string; p_provider: string; p_payment_reference: string; p_plan_id: string; p_interval: string; p_starts_at: string; p_ends_at: string },
  options?: WorkOptions,
): Promise<string | null> {
  return runWork(db, async (w) => {
    await w.lock(`pay:${args.p_provider}:${args.p_payment_reference}`);
    if (await reversalExists(w, args.p_provider, args.p_payment_reference)) return null;
    return recordPaidCreditTermIn(w, args.p_user_id, args.p_provider, args.p_payment_reference, args.p_plan_id, args.p_interval,
      args.p_starts_at, args.p_ends_at);
  }, options);
}

/** revoke_paid_credit_term */
async function revokePaidCreditTermIn(work: Work, provider: string, reference: string): Promise<void> {
  const found = await termByPayment(work, provider, reference);
  if (!found) raise("Unknown payment; retry after the paid event is recorded");
  const { term, ledger } = found;
  ledger.refresh();
  ledger.setTerm(term, { revoked_at: term.revoked_at ?? work.nowIso });
  ledger.refresh();
}

/** reverse_provider_payment: refund or chargeback. Revokes the term it paid for and claws back a top-up. */
export function reverseProviderPayment(
  db: D1DatabaseLike, args: { p_provider: string; p_payment_id: string; p_reason: string }, options?: WorkOptions,
): Promise<void> {
  return runWork(db, async (w) => {
    const { p_provider: provider, p_payment_id: paymentId, p_reason: reason } = args;
    await w.lock(`pay:${provider}:${paymentId}`);
    w.insert("billing_payment_reversals", { provider, payment_id: paymentId, reason }, "ON CONFLICT DO NOTHING");
    if (await termByPayment(w, provider, paymentId)) await revokePaidCreditTermIn(w, provider, paymentId);
    const change = await w.row<PlanChange>("billing_plan_changes",
      "SELECT * FROM billing_plan_changes WHERE provider = ? AND payment_id = ?", provider, paymentId);
    if (change) {
      const ledger = await Ledger.load(w, change.user_id);
      const t = ledger.term(change.term_id);
      if (!t) raise("Unknown payment; retry after the paid event is recorded");
      await revokePaidCreditTermIn(w, t.provider, t.payment_reference);
    }
    const found = await w.first<{ user_id: string }>("SELECT user_id FROM billing_topups WHERE provider = ? AND payment_id = ?", provider, paymentId);
    if (!found) return;
    await w.lock(`topups:${found.user_id}`);
    const tp = await w.row<Topup>("billing_topups", "SELECT * FROM billing_topups WHERE provider = ? AND payment_id = ?", provider, paymentId);
    if (!tp || tp.status !== "granted") return;
    const ledger = await Ledger.load(w, tp.user_id);
    let a = ledger.refresh();
    const clawback = Math.min(tp.credits, Math.max(a.balance - a.subscription_balance, 0));
    if (clawback > 0) {
      a = ledger.setAccount({ balance: a.balance - clawback });
      ledger.addTransaction({
        amount: -clawback, balance_after: a.balance, type: "adjustment", source: "topup_reversal", reference_id: tp.id,
        description: "Credit top-up reversed", metadata: { paymentId, reason, credits: tp.credits, clawedBack: clawback },
      });
    }
    w.update("billing_topups", { id: tp.id }, { status: "reversed", reversed_at: w.nowIso, clawed_back: clawback });
  }, options);
}

// ---------------------------------------------------------------------------------------------
// Subscriptions

export type SubscriptionSnapshot = {
  provider: string; subscription_id: string; customer_id: string; product_id: string; status: string;
  cancel_at_period_end: boolean | string; period_start: string; period_end: string; observed_at: string;
  plan_id?: string | null; billing_interval?: string | null;
};

/** sync_billing_subscription: newest provider snapshot wins (by observed_at). Returns the user id. */
export function syncBillingSubscription(db: D1DatabaseLike, args: { p_snapshot: SubscriptionSnapshot }, options?: WorkOptions): Promise<string> {
  return runWork(db, async (w) => {
    const s = args.p_snapshot;
    const customer = await w.first<{ user_id: string }>(
      "SELECT user_id FROM billing_customers WHERE provider = ? AND customer_id = ?", s.provider ?? null, s.customer_id ?? null);
    if (!customer) raise("Unknown billing customer");
    (await Ledger.load(w, customer.user_id)).refresh();
    const time = (v: string | null | undefined) => (v == null ? null : isoTime(v));
    const cancel = s.cancel_at_period_end == null ? null : s.cancel_at_period_end === true || s.cancel_at_period_end === "true";
    w.insert("billing_subscriptions", {
      provider: s.provider, subscription_id: s.subscription_id, user_id: customer.user_id, customer_id: s.customer_id,
      product_id: s.product_id, status: s.status, cancel_at_period_end: cancel, period_start: time(s.period_start),
      period_end: time(s.period_end), observed_at: time(s.observed_at), plan_id: s.plan_id ?? null, billing_interval: s.billing_interval ?? null,
    }, `ON CONFLICT (provider, subscription_id) DO UPDATE SET product_id = excluded.product_id, status = excluded.status,
      cancel_at_period_end = excluded.cancel_at_period_end, period_start = excluded.period_start, period_end = excluded.period_end,
      observed_at = excluded.observed_at, plan_id = excluded.plan_id, billing_interval = excluded.billing_interval
      WHERE billing_subscriptions.observed_at <= excluded.observed_at`);
    return customer.user_id;
  }, options);
}

/** record_subscription_payment_state */
export function recordSubscriptionPaymentState(
  db: D1DatabaseLike,
  args: { p_provider: string; p_subscription_id: string; p_payment_id: string; p_created_at: string; p_success: boolean },
  options?: WorkOptions,
): Promise<void> {
  return runWork(db, async (w) => {
    const s = await w.row<Subscription>("billing_subscriptions",
      "SELECT * FROM billing_subscriptions WHERE provider = ? AND subscription_id = ?", args.p_provider, args.p_subscription_id);
    if (!s) raise("Unknown subscription");
    (await Ledger.load(w, s.user_id)).refresh();
    const createdAt = isoTime(args.p_created_at);
    const latest = (column: "last_paid_at" | "last_failed_at") =>
      `UPDATE billing_subscriptions SET ${column} = CASE WHEN ${column} IS NULL OR ${column} < ?1 THEN ?1 ELSE ${column} END
       WHERE provider = ?2 AND subscription_id = ?3`;
    if (args.p_success) {
      const term = await termByPayment(w, args.p_provider, args.p_payment_id);
      const change = await w.first("SELECT 1 AS x FROM billing_plan_changes WHERE provider = ? AND payment_id = ? AND status = 'applied'",
        args.p_provider, args.p_payment_id);
      if ((!term || term.term.revoked_at != null) && !change) raise("Payment has no verified entitlement");
      w.write(latest("last_paid_at"), createdAt, args.p_provider, args.p_subscription_id);
    } else if (ms(createdAt) >= ms(s.period_start) - 5 * MINUTE_MS) {
      w.write(latest("last_failed_at"), createdAt, args.p_provider, args.p_subscription_id);
    }
  }, options);
}

/** get_billing_access */
export function getBillingAccess(db: D1DatabaseLike, args: { p_user_id: string }, options?: WorkOptions): Promise<BillingAccess> {
  return runWork(db, (w) => billingAccess(w, args.p_user_id), options);
}

// ---------------------------------------------------------------------------------------------
// Top-ups

export type TopupState = {
  eligible: boolean; reason: string | null; message: string | null; usedCents: number; remainingCents: number;
  maxUnitsNow: number; resetsAt: string | null; recentGrant: boolean;
};

async function userTopups(work: Work, userId: string): Promise<Topup[]> {
  const key = `topups:${userId}`;
  const cached = work.memo.get(key) as Topup[] | undefined;
  if (cached) return cached;
  await work.lock(key);
  const rows = await work.rows<Topup>("billing_topups", "SELECT * FROM billing_topups WHERE user_id = ?", userId);
  work.memo.set(key, rows);
  return rows;
}

function setTopup(work: Work, topup: Topup, patch: Partial<Topup>): void {
  Object.assign(topup, patch);
  work.update("billing_topups", { id: topup.id }, patch);
}

/** get_topup_state, inside an operation. */
async function topupStateIn(work: Work, userId: string): Promise<TopupState> {
  const access = await billingAccess(work, userId);
  const now = ms(work.nowIso);
  const counted = (await userTopups(work, userId)).filter((t) =>
    (t.status === "granted" && ms(t.granted_at) > now - 24 * HOUR_MS)
    || ((t.status === "pending" || t.status === "superseded") && ms(t.expires_at) > now));
  const used = counted.reduce((sum, t) => sum + t.amount_cents, 0);
  const resets = counted.map((t) => (t.status === "granted" ? ms(t.granted_at) + 24 * HOUR_MS : ms(t.expires_at)))
    .reduce<number | null>((min, v) => (min == null || v < min ? v : min), null);
  const remaining = Math.max(0, 200000 - used);
  const ledger = await Ledger.load(work, userId);
  let code: string | null = null;
  let message: string | null = null;
  if (access.blocked) {
    code = "billing";
    message = access.message ?? "Resolve your billing issue in Manage billing first.";
  } else if ((access.status ?? "") !== "active" || !ledger.terms.some((t) => t.revoked_at == null && ms(t.starts_at) <= now && ms(t.ends_at) > now)) {
    code = "subscription";
    message = "Credit top-ups are available with an active subscription.";
  } else if ((await userTopups(work, userId)).some((t) => t.status === "reversed")) {
    code = "unavailable";
    message = "Credit top-ups are unavailable on this account. Contact support.";
  } else if (remaining < 5000) {
    code = "daily_limit";
    message = "You have reached the $2,000 daily top-up limit.";
  }
  return {
    eligible: code == null, reason: code, message, usedCents: used, remainingCents: remaining,
    maxUnitsNow: code == null ? Math.min(10, Math.floor(remaining / 5000)) : 0,
    resetsAt: code === "daily_limit" && resets != null ? new Date(resets).toISOString() : null,
    recentGrant: (await userTopups(work, userId)).some((t) => t.status === "granted" && ms(t.granted_at) > now - 30 * MINUTE_MS),
  };
}

export function getTopupState(db: D1DatabaseLike, args: { p_user_id: string }, options?: WorkOptions): Promise<TopupState> {
  return runWork(db, (w) => topupStateIn(w, args.p_user_id), options);
}

/** begin_topup_checkout: reuse the open checkout for the same amount, or open a new one within the daily cap. */
export function beginTopupCheckout(
  db: D1DatabaseLike, args: { p_provider: string; p_user_id: string; p_quantity: number }, options?: WorkOptions,
): Promise<Topup> {
  return runWork(db, async (w) => {
    const { p_provider: provider, p_user_id: userId, p_quantity: quantity } = args;
    if (blank(provider) || userId == null) raise("Invalid top-up request");
    if (quantity == null || quantity < 1 || quantity > 10) raise("Choose a top-up between $50 and $500");
    const topups = await userTopups(w, userId);
    const now = ms(w.nowIso);
    for (const t of topups.filter((t) => t.status === "pending" && ms(t.expires_at) <= now)) setTopup(w, t, { status: "closed" });
    const state = await topupStateIn(w, userId);
    if (state.reason === "billing" || state.reason === "subscription" || state.reason === "unavailable") raise(state.message ?? "");
    const open = topups
      .filter((t) => t.provider === provider && t.status === "pending" && ms(t.expires_at) > now && t.quantity === quantity && t.session_id != null)
      .sort((a, b) => ms(b.created_at) - ms(a.created_at))[0];
    if (open) return { ...open };
    for (const t of topups.filter((t) => t.status === "pending")) setTopup(w, t, { status: "superseded" });
    if (quantity * 5000 > state.remainingCents) {
      raise(`That amount is over your $2,000 daily top-up limit. You can add up to $${Math.floor(state.remainingCents / 5000) * 50} right now.`);
    }
    const row: Topup = {
      id: crypto.randomUUID(), provider, user_id: userId, quantity, credits: quantity * 4000, amount_cents: quantity * 5000,
      status: "pending", session_id: null, checkout_url: null, payment_id: null, clawed_back: null, created_at: w.nowIso,
      expires_at: w.at(2 * HOUR_MS), granted_at: null, reversed_at: null,
    };
    w.insert("billing_topups", row);
    topups.push(row);
    return { ...row };
  }, options);
}

/** grant_topup_credits: 'granted', 'already_granted' or 'reversed'. Top-up credits never expire. */
export function grantTopupCredits(
  db: D1DatabaseLike,
  args: { p_provider: string; p_payment_id: string; p_topup_id: string; p_user_id: string; p_quantity: number; p_amount_cents: number },
  options?: WorkOptions,
): Promise<string> {
  return runWork(db, async (w) => {
    const { p_provider: provider, p_payment_id: paymentId, p_topup_id: topupId, p_user_id: userId } = args;
    if (provider == null || blank(paymentId) || topupId == null || userId == null) raise("Invalid top-up grant");
    await w.lock(`pay:${provider}:${paymentId}`);
    const owner = await w.first<{ user_id: string }>("SELECT user_id FROM billing_topups WHERE id = ?", topupId);
    const r = owner ? (await userTopups(w, owner.user_id)).find((t) => t.id === topupId) : undefined;
    if (!r || r.provider !== provider || r.user_id !== userId) raise("Unknown top-up");
    if (r.quantity !== args.p_quantity || r.amount_cents !== args.p_amount_cents) raise("Top-up payment does not match its checkout");
    if (r.payment_id != null && r.payment_id !== paymentId) raise("Top-up was already paid by another payment");
    if (r.status === "granted") return "already_granted";
    if (r.status === "reversed") return "reversed";
    if (await reversalExists(w, provider, paymentId)) {
      setTopup(w, r, { status: "reversed", payment_id: paymentId, reversed_at: w.nowIso, clawed_back: 0 });
      return "reversed";
    }
    const ledger = await Ledger.load(w, userId);
    let a = ledger.refresh();
    a = ledger.setAccount({ balance: a.balance + r.credits });
    ledger.addTransaction({
      amount: r.credits, balance_after: a.balance, type: "grant", source: "topup", reference_id: r.id, description: "Credit top-up",
      metadata: { paymentId, quantity: r.quantity, amountCents: r.amount_cents },
    });
    setTopup(w, r, { status: "granted", payment_id: paymentId, granted_at: w.nowIso });
    return "granted";
  }, options);
}

// ---------------------------------------------------------------------------------------------
// Checkout and upgrades

/** begin_billing_checkout: one open checkout per user and provider. */
export function beginBillingCheckout(
  db: D1DatabaseLike, args: { p_provider: string; p_user_id: string; p_product_id: string }, options?: WorkOptions,
): Promise<CheckoutAttempt> {
  return runWork(db, async (w) => {
    const { p_provider: provider, p_user_id: userId, p_product_id: productId } = args;
    const ledger = await Ledger.load(w, userId);
    ledger.refresh();
    if (ledger.terms.some((t) => t.revoked_at == null && ms(t.ends_at) > ms(w.nowIso))) {
      raise("An existing paid term is still active. Manage your subscription instead.");
    }
    const a = await w.row<CheckoutAttempt>("billing_checkout_attempts",
      "SELECT * FROM billing_checkout_attempts WHERE provider = ? AND user_id = ?", provider, userId);
    if (a && ms(a.expires_at) > ms(w.nowIso)) {
      if (a.product_id !== productId) raise("A checkout for another plan is already open. Resume it or wait for it to expire.");
      return a;
    }
    const row: CheckoutAttempt = {
      provider, user_id: userId, request_id: crypto.randomUUID(), product_id: productId, session_id: null, checkout_url: null,
      expires_at: w.at(25 * HOUR_MS),
    };
    w.insert("billing_checkout_attempts", row, `ON CONFLICT (provider, user_id) DO UPDATE SET product_id = excluded.product_id,
      request_id = excluded.request_id, session_id = NULL, checkout_url = NULL, expires_at = excluded.expires_at`);
    return row;
  }, options);
}

/** begin_subscription_upgrade: one pending upgrade per subscription. */
export function beginSubscriptionUpgrade(
  db: D1DatabaseLike,
  args: { p_provider: string; p_subscription_id: string; p_user_id: string; p_plan_id: string; p_interval: string; p_product_id: string },
  options?: WorkOptions,
): Promise<PlanChange> {
  return runWork(db, async (w) => {
    const { p_provider: provider, p_subscription_id: subscriptionId, p_user_id: userId, p_plan_id: planId, p_interval: interval } = args;
    const ledger = await Ledger.load(w, userId);
    ledger.refresh();
    if ((await billingAccess(w, userId)).blocked) raise("Resolve your billing issue before upgrading");
    const s = await w.row<Subscription>("billing_subscriptions",
      "SELECT * FROM billing_subscriptions WHERE provider = ? AND subscription_id = ? AND user_id = ?", provider, subscriptionId, userId);
    if (!s || s.status !== "active" || s.cancel_at_period_end) raise("An active renewing subscription is required");
    const now = ms(w.nowIso);
    const t = ledger.terms
      .filter((x) => x.provider === provider && x.revoked_at == null && ms(x.starts_at) <= now && ms(x.ends_at) > now)
      .sort((a, b) => ms(b.starts_at) - ms(a.starts_at))[0];
    if (!t) raise("Wait for your subscription payment to be confirmed");
    if (interval !== t.billing_interval) raise("Keep the current billing interval when upgrading");
    const credits = planCredits(planId);
    if (planId === "standard" || credits == null || credits <= t.monthly_credits) raise("Only upgrades to a higher plan are allowed");
    const pending = await w.row<PlanChange>("billing_plan_changes",
      "SELECT * FROM billing_plan_changes WHERE provider = ? AND subscription_id = ? AND status = 'pending'", provider, subscriptionId);
    if (pending) {
      if (pending.to_plan_id !== planId) raise("Another upgrade is pending. Finish or cancel its payment first");
      return pending;
    }
    if (ms(t.ends_at) <= now + 10 * MINUTE_MS) raise("Please wait for renewal before upgrading");
    const oldPrice = planPriceCents(t.plan_id, interval);
    const newPrice = planPriceCents(planId, interval);
    if (oldPrice == null || newPrice == null) raise("Unknown plan or interval");
    const row: PlanChange = {
      id: crypto.randomUUID(), provider, subscription_id: subscriptionId, user_id: userId, term_id: t.id, from_plan_id: t.plan_id,
      to_plan_id: planId, product_id: args.p_product_id, billing_interval: interval, amount: newPrice - oldPrice, status: "pending",
      payment_id: null, payment_url: null, expires_at: new Date(Math.min(now + 23 * HOUR_MS, ms(t.ends_at))).toISOString(),
      created_at: w.nowIso, applied_at: null, provider_period_start: null, provider_period_end: null,
    };
    w.insert("billing_plan_changes", row);
    return row;
  }, options);
}

/** Reads an upgrade request, takes the payment lock and the user's credit lock, then reads it again. */
async function lockedPlanChange(work: Work, requestId: string, paymentId: string): Promise<{ r: PlanChange; ledger: Ledger; a: Account }> {
  const first = await work.row<PlanChange>("billing_plan_changes", "SELECT * FROM billing_plan_changes WHERE id = ?", requestId);
  if (!first) raise("Unknown upgrade");
  await work.lock(`pay:${first.provider}:${paymentId}`);
  const ledger = await Ledger.load(work, first.user_id);
  const a = ledger.refresh();
  const key = `plan-change:${requestId}`;
  const r = (work.memo.get(key) as PlanChange | undefined)
    ?? await work.row<PlanChange>("billing_plan_changes", "SELECT * FROM billing_plan_changes WHERE id = ?", requestId);
  if (!r) raise("Unknown upgrade");
  work.memo.set(key, r);
  return { r, ledger, a };
}

function setPlanChange(work: Work, r: PlanChange, patch: Partial<PlanChange>): void {
  Object.assign(r, patch);
  work.update("billing_plan_changes", { id: r.id }, patch);
}

/** apply_paid_subscription_upgrade: grants only the tier difference for the rest of the term. */
async function applyPaidSubscriptionUpgradeIn(work: Work, requestId: string, paymentId: string, amount: number): Promise<void> {
  const { r, ledger, a } = await lockedPlanChange(work, requestId, paymentId);
  if (r.status === "applied" && r.payment_id === paymentId) return;
  if (r.status !== "pending" || (r.payment_id != null && r.payment_id !== paymentId) || amount !== r.amount) raise("Invalid upgrade payment");
  if (await reversalExists(work, r.provider, paymentId)) raise("Upgrade payment was reversed");
  const t = ledger.term(r.term_id);
  if (!t || t.revoked_at != null || ms(t.ends_at) <= ms(work.nowIso) || t.plan_id !== r.from_plan_id) raise("Upgrade requires billing reconciliation");
  const allowance = planCredits(r.to_plan_id)!;
  const mult = t.credit_schedule === "upfront" ? 12 : 1;
  const delta = (allowance - t.monthly_credits) * mult;
  if (delta <= 0) raise("Downgrades are not allowed");
  if (!ledger.periods.some((p) => p.id === a.credit_period_id && p.term_id === t.id)) raise("No current funded period");
  ledger.setTerm(t, { plan_id: r.to_plan_id, monthly_credits: allowance });
  for (const p of ledger.periods.filter((p) => p.term_id === t.id && ms(p.ends_at) > ms(work.nowIso))) {
    ledger.setPeriod(p, { allowance: allowance * mult });
  }
  const account = ledger.setAccount({
    balance: ledger.account!.balance + delta, subscription_balance: ledger.account!.subscription_balance + delta, plan_id: r.to_plan_id,
  });
  ledger.setProfilePlan({ current_plan_id: r.to_plan_id });
  ledger.addTransaction({
    amount: delta, balance_after: account.balance, type: "grant", source: "subscription_upgrade", reference_id: r.id,
    description: "Paid plan upgrade credits", metadata: { paymentId, fromPlan: r.from_plan_id, toPlan: r.to_plan_id },
  });
  setPlanChange(work, r, { status: "applied", payment_id: paymentId, applied_at: work.nowIso });
}

/** apply_native_subscription_upgrade: applies the upgrade and moves the term onto the provider's new cycle. */
export function applyNativeSubscriptionUpgrade(
  db: D1DatabaseLike,
  args: { p_request_id: string; p_payment_id: string; p_amount: number; p_starts_at: string | null; p_ends_at: string | null },
  options?: WorkOptions,
): Promise<void> {
  return runWork(db, async (w) => {
    const { r, ledger, a } = await lockedPlanChange(w, args.p_request_id, args.p_payment_id);
    if (r.status === "applied") {
      if (r.payment_id != null && r.payment_id !== args.p_payment_id) raise("Upgrade payment mismatch");
      return;
    }
    const months = r.billing_interval === "yearly" ? 12 : 1;
    const now = ms(w.nowIso);
    const starts = args.p_starts_at == null ? null : isoTime(args.p_starts_at);
    const ends = args.p_ends_at == null ? null : isoTime(args.p_ends_at);
    if (starts == null || ends == null || ms(starts) > now + 5 * MINUTE_MS || ms(starts) < ms(r.created_at) - 5 * MINUTE_MS
      || ms(starts) > ms(r.expires_at) || (a.current_period_started_at != null && ms(starts) < ms(a.current_period_started_at))
      || ms(ends) <= now || Math.abs(ms(ends) - ms(addMonths(starts, months))) > DAY_MS) {
      raise("Invalid provider upgrade cycle");
    }
    await applyPaidSubscriptionUpgradeIn(w, args.p_request_id, args.p_payment_id, args.p_amount);
    const term = ledger.term(r.term_id)!;
    const current = ledger.period(a.credit_period_id);
    if (term.credit_schedule === "upfront") {
      if (current) ledger.setPeriod(current, { ends_at: ends });
      ledger.setAccount({ current_period_ends_at: ends });
    } else {
      const firstEnd = months === 1 ? ends : addMonths(starts, 1);
      if (current) ledger.setPeriod(current, { ends_at: firstEnd });
      ledger.setAccount({ current_period_ends_at: firstEnd });
      // Shift only ungranted future periods, latest first (avoids unique (term, starts_at) collisions).
      const future = ledger.periods
        .filter((p) => p.term_id === r.term_id && p.granted_at == null && ms(p.starts_at) > now)
        .sort((x, y) => ms(x.starts_at) - ms(y.starts_at));
      let existingCount = 0;
      for (let i = future.length - 1; i >= 0; i -= 1) {
        const n = i + 1;
        existingCount = Math.max(existingCount, n);
        if (n >= months) raise("Unexpected future credit schedule");
        ledger.setPeriod(future[i], {
          starts_at: addMonths(starts, n), ends_at: n === months - 1 ? ends : addMonths(starts, n + 1),
        });
      }
      for (let i = existingCount + 1; i <= months - 1; i += 1) {
        ledger.addPeriod({
          term_id: r.term_id, starts_at: addMonths(starts, i), ends_at: i === months - 1 ? ends : addMonths(starts, i + 1),
          allowance: planCredits(r.to_plan_id)!,
        });
      }
    }
    ledger.setTerm(term, { ends_at: ends });
    setPlanChange(w, r, { provider_period_start: starts, provider_period_end: ends });
  }, options);
}
