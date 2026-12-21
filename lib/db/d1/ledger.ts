// A user's credit state in one operation: account, credit periods and paid terms, loaded once
// under the user's credit lock (Postgres: `select ... for update` on credit_accounts) and changed
// in memory while the same changes are queued as SQL, in the order the Postgres functions ran them.
import type { Row } from "../client";
import { raise, timeMs, type DbRecord, type Work } from "./runtime";

export type Account = Row<"credit_accounts">;
export type Period = Row<"credit_periods">;
export type Term = Row<"billing_paid_terms">;
export type Transaction = Row<"credit_transactions">;
export type Subscription = Row<"billing_subscriptions">;

export const PLAN_CREDITS: Record<string, number> = {
  starter: 2900, creator: 4900, standard: 3900, pro: 8900, ultra_pro: 19900, ultra_meter_1: 29900,
};
const YEARLY_PRICE_CENTS: Record<string, number> = {
  starter: 28800, creator: 50400, standard: 38400, pro: 98400, ultra_pro: 230400, ultra_meter_1: 338400,
};

/** billing_plan_credits(plan) */
export const planCredits = (plan: string | null | undefined): number | null => (plan ? PLAN_CREDITS[plan] ?? null : null);

/** billing_plan_price_cents(plan, interval) */
export function planPriceCents(plan: string | null | undefined, interval: string | null | undefined): number | null {
  if (interval === "monthly") return planCredits(plan);
  if (interval === "yearly") return plan ? YEARLY_PRICE_CENTS[plan] ?? null : null;
  return null;
}

const before = (a: string | null | undefined, b: string | null | undefined) => a != null && b != null && timeMs(a)! < timeMs(b)!;
const notAfter = (a: string | null | undefined, b: string | null | undefined) => a != null && b != null && timeMs(a)! <= timeMs(b)!;

export class Ledger {
  private readonly transactions = new Map<string, Transaction>();

  private constructor(
    private readonly work: Work,
    readonly userId: string,
    public account: Account | null,
    readonly periods: Period[],
    readonly terms: Term[],
  ) {}

  /** The user's ledger for this operation (loaded once, after taking the user's credit lock). */
  static async load(work: Work, userId: string): Promise<Ledger> {
    const key = `ledger:${userId}`;
    const cached = work.memo.get(key) as Ledger | undefined;
    if (cached) return cached;
    await work.lock(`credit:${userId}`);
    const [account, periods, terms] = await Promise.all([
      work.row<Account>("credit_accounts", "SELECT * FROM credit_accounts WHERE user_id = ?", userId),
      work.rows<Period>("credit_periods", "SELECT * FROM credit_periods WHERE user_id = ?", userId),
      work.rows<Term>("billing_paid_terms", "SELECT * FROM billing_paid_terms WHERE user_id = ?", userId),
    ]);
    const ledger = new Ledger(work, userId, account, periods, terms);
    work.memo.set(key, ledger);
    return ledger;
  }

  term(id: string | null | undefined): Term | null {
    return this.terms.find((t) => t.id === id) ?? null;
  }

  period(id: string | null | undefined): Period | null {
    return this.periods.find((p) => p.id === id) ?? null;
  }

  /** insert into credit_accounts(user_id) values(...) on conflict do nothing */
  ensureAccount(): Account {
    if (this.account) return this.account;
    this.work.insert("credit_accounts", { user_id: this.userId }, "ON CONFLICT DO NOTHING");
    this.account = {
      user_id: this.userId, balance: 0, subscription_balance: 0, plan_id: null, billing_interval: null,
      current_period_started_at: null, current_period_ends_at: null, credit_period_id: null,
      created_at: this.work.nowIso, updated_at: this.work.nowIso,
    } as Account;
    return this.account;
  }

  setAccount(patch: Partial<Account>): Account {
    const account = this.ensureAccount();
    Object.assign(account, patch);
    this.work.update("credit_accounts", { user_id: this.userId }, patch as DbRecord);
    return account;
  }

  /** update profiles set current_plan_id, current_billing_interval (no row, no change) */
  setProfilePlan(patch: { current_plan_id?: string | null; current_billing_interval?: string | null }): void {
    this.work.update("profiles", { id: this.userId }, patch);
  }

  addTransaction(row: Pick<Transaction, "amount" | "balance_after" | "type" | "source"> & Partial<Transaction>): Transaction {
    const tx = {
      id: crypto.randomUUID(), user_id: this.userId, reference_id: null, description: "", metadata: {},
      created_at: this.work.nowIso, charge_state: null, ...row,
    } as Transaction;
    this.work.insert("credit_transactions", tx as unknown as DbRecord);
    this.transactions.set(tx.id, tx);
    return tx;
  }

  setTransaction(tx: Transaction, patch: Partial<Transaction>): void {
    Object.assign(tx, patch);
    this.work.update("credit_transactions", { id: tx.id }, patch as DbRecord);
  }

  /** The debit that reserved credits for a generation (one per user and generation). */
  async generationDebit(generationId: string): Promise<Transaction | null> {
    for (const tx of this.transactions.values()) {
      if (tx.source === "video_generation" && tx.type === "debit" && tx.reference_id === generationId) return tx;
    }
    const tx = await this.work.row<Transaction>("credit_transactions",
      "SELECT * FROM credit_transactions WHERE user_id = ? AND source = 'video_generation' AND type = 'debit' AND reference_id = ?",
      this.userId, generationId);
    if (tx) this.transactions.set(tx.id, tx);
    return tx;
  }

  addTerm(row: Omit<Term, "id" | "created_at" | "revoked_at">): Term {
    const term = { id: crypto.randomUUID(), revoked_at: null, created_at: this.work.nowIso, ...row } as Term;
    this.work.insert("billing_paid_terms", term as unknown as DbRecord);
    this.terms.push(term);
    return term;
  }

  setTerm(term: Term, patch: Partial<Term>): void {
    Object.assign(term, patch);
    this.work.update("billing_paid_terms", { id: term.id }, patch as DbRecord);
  }

  addPeriod(row: Omit<Period, "id" | "granted_at" | "user_id">): Period {
    const period = { id: crypto.randomUUID(), user_id: this.userId, granted_at: null, ...row } as Period;
    this.work.insert("credit_periods", period as unknown as DbRecord);
    this.periods.push(period);
    return period;
  }

  setPeriod(period: Period, patch: Partial<Period>): void {
    Object.assign(period, patch);
    this.work.update("credit_periods", { id: period.id }, patch as DbRecord);
  }

  /** The newest funded period running now: starts_at <= now < ends_at, term not revoked. */
  currentPeriod(): Period | null {
    const now = this.work.nowIso;
    return this.periods
      .filter((p) => notAfter(p.starts_at, now) && before(now, p.ends_at) && this.term(p.term_id)?.revoked_at == null)
      .sort((a, b) => timeMs(b.starts_at)! - timeMs(a.starts_at)!)[0] ?? null;
  }

  /** refresh_credit_account: expire the ended or revoked allocation, then grant the current period. */
  refresh(): Account {
    const now = this.work.nowIso;
    let a = this.ensureAccount();
    if (a.credit_period_id != null && (notAfter(a.current_period_ends_at, now)
      || this.term(this.period(a.credit_period_id)?.term_id)?.revoked_at != null)) {
      if (a.subscription_balance > 0) {
        this.addTransaction({
          amount: -a.subscription_balance, balance_after: a.balance - a.subscription_balance, type: "adjustment",
          source: "subscription_expiry", reference_id: a.credit_period_id, description: "Unused subscription credits expired",
        });
      }
      a = this.setAccount({
        balance: a.balance - a.subscription_balance, subscription_balance: 0, credit_period_id: null, plan_id: null,
        billing_interval: null, current_period_started_at: null, current_period_ends_at: null,
      });
      this.setProfilePlan({ current_plan_id: null, current_billing_interval: null });
    }
    const p = this.currentPeriod();
    if (p && p.granted_at == null) {
      const t = this.term(p.term_id) ?? raise("Credit period has no paid term");
      a = this.setAccount({
        balance: a.balance + p.allowance, subscription_balance: p.allowance, credit_period_id: p.id, plan_id: t.plan_id,
        billing_interval: t.billing_interval, current_period_started_at: p.starts_at, current_period_ends_at: p.ends_at,
      });
      this.addTransaction({
        amount: p.allowance, balance_after: a.balance, type: "grant", source: "subscription", reference_id: p.id,
        description: t.credit_schedule === "upfront" ? "Yearly subscription credits" : "Monthly subscription credits",
      });
      this.setPeriod(p, { granted_at: now });
      this.setProfilePlan({ current_plan_id: t.plan_id, current_billing_interval: t.billing_interval });
    }
    return { ...a };
  }
}

export type BillingAccess = {
  blocked: boolean;
  message?: string | null;
  subscriptionId?: string;
  status?: string;
  planId?: string | null;
  interval?: string | null;
  renewalAt?: string | null;
  cancelAtPeriodEnd?: boolean;
};

const ENDED = new Set(["cancelled", "expired", "failed"]);

/** get_billing_access */
export async function billingAccess(work: Work, userId: string): Promise<BillingAccess> {
  const s = await work.row<Subscription>("billing_subscriptions", `SELECT * FROM billing_subscriptions WHERE user_id = ?
    ORDER BY (status NOT IN ('cancelled', 'expired', 'failed')) DESC, period_end DESC, observed_at DESC LIMIT 1`, userId);
  if (!s) return { blocked: false };
  const now = work.nowIso;
  const ledger = await Ledger.load(work, userId);
  const t = ledger.terms
    .filter((x) => x.provider === s.provider && notAfter(x.starts_at, now) && before(now, x.ends_at) && x.revoked_at == null)
    .sort((a, b) => timeMs(b.starts_at)! - timeMs(a.starts_at)!)[0] ?? null;
  if (ENDED.has(s.status) && !t) {
    return {
      blocked: false, message: null, subscriptionId: s.subscription_id, status: s.status, planId: null,
      interval: s.billing_interval, renewalAt: s.period_end, cancelAtPeriodEnd: s.cancel_at_period_end,
    };
  }
  let reason: string | null = null;
  if (["past_due", "on_hold", "failed"].includes(s.status)
    || (s.last_failed_at != null && (s.last_paid_at == null || before(s.last_paid_at, s.last_failed_at)))) {
    reason = "Payment failed. Update your payment method in Manage billing to resume generation.";
  } else if (s.status === "paused") {
    reason = "Your subscription is paused. Resume it in Manage billing.";
  } else if (!t) {
    reason = "Generation is paused until a subscription payment is confirmed. Open Manage billing to review your subscription.";
  }
  return {
    blocked: reason != null, message: reason, subscriptionId: s.subscription_id, status: s.status,
    planId: t?.plan_id ?? s.plan_id, interval: t?.billing_interval ?? s.billing_interval,
    renewalAt: t?.ends_at ?? s.period_end, cancelAtPeriodEnd: s.cancel_at_period_end,
  };
}
