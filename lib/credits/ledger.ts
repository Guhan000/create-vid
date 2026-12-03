import { getBillingPlan } from "@/lib/billing/credits";

/**
 * Credit ledger on D1 (M3). A 1:1 port of the Supabase credit functions
 * (refresh_credit_account, reserve/refund_generation_credits, finalize,
 * record/revoke_paid_credit_term, apply_provider_paid_term,
 * grant_topup_credits, reverse_provider_payment, refresh_due_credit_accounts).
 *
 * D1 has no row locks, so every change for one user is one atomic batch:
 *   1. read the account (and whatever the change needs),
 *   2. compute the new state in TypeScript,
 *   3. batch: UPDATE credit_accounts ... WHERE op_token IS <the token we read>
 *      (swapping in a fresh token), then every other write guarded by
 *      "EXISTS account with the fresh token".
 * If another writer got there first, step 3 changes nothing and we retry from
 * step 1. Reversal races (refund/chargeback vs grant) are closed by guarding
 * grants with "NOT EXISTS reversal" inside the same batch.
 *
 * All timestamps are ISO-8601 UTC strings (Date#toISOString), so string
 * comparison is time comparison.
 */

export type LedgerOptions = { now?: Date };

export type CreditAccount = {
  user_id: string;
  balance: number;
  subscription_balance: number;
  plan_id: string | null;
  billing_interval: string | null;
  current_period_started_at: string | null;
  current_period_ends_at: string | null;
  credit_period_id: string | null;
  op_token: string | null;
};

type Row = Record<string, unknown>;
export type Guard = { sql: string; args: unknown[] };

const iso = (d: Date) => d.toISOString();
const json = (v: unknown) => JSON.stringify(v ?? {});
const MAX_ATTEMPTS = 30;

/** Normalizes any timestamp (Supabase "+00:00", microseconds…) to toISOString form. */
export function toIso(value: string | Date): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) throw new Error(`Invalid timestamp: ${String(value)}`);
  return d.toISOString();
}

/** Calendar months in UTC, clamping the day like Postgres (Jan 31 + 1 month = Feb 28/29). */
export function addMonthsUtc(date: Date, months: number): Date {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(date.getUTCDate(), lastDay), date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds()));
}

export const notReversed = (provider: string, paymentId: string): Guard => ({
  sql: "NOT EXISTS (SELECT 1 FROM billing_payment_reversals WHERE provider = ? AND payment_id = ?)",
  args: [provider, paymentId],
});

/** Statements that only run if this batch won the account (see file comment). */
class Tx {
  readonly statements: D1PreparedStatement[] = [];
  readonly extra: Guard[] = [];
  constructor(private d1: D1Database, private userId: string, private token: string) {}

  /**
   * Extra condition for the whole batch (e.g. "payment not reversed"). Add it
   * before queuing writes; if it fails at commit time, nothing is written
   * and the call retries (and re-reads, so it sees why).
   */
  addGuard(g: Guard): void {
    if (this.statements.length) throw new Error("addGuard must come before writes");
    this.extra.push(g);
  }

  private guard(): Guard {
    const parts = ["EXISTS (SELECT 1 FROM credit_accounts WHERE user_id = ? AND op_token = ?)", ...this.extra.map((g) => g.sql)];
    return { sql: parts.join(" AND "), args: [this.userId, this.token, ...this.extra.flatMap((g) => g.args)] };
  }

  insert(table: string, row: Row): void {
    const cols = Object.keys(row);
    const g = this.guard();
    const sql = `INSERT INTO ${table} (${cols.join(", ")}) SELECT ${cols.map(() => "?").join(", ")} WHERE ${g.sql}`;
    this.statements.push(this.d1.prepare(sql).bind(...Object.values(row), ...g.args));
  }

  /** INSERT ... ON CONFLICT (conflict) DO UPDATE SET <update cols> [WHERE onlyIf]. */
  upsert(table: string, row: Row, conflict: string[], update: string[], onlyIf?: string): void {
    const cols = Object.keys(row);
    const g = this.guard();
    const set = update.map((c) => `${c} = excluded.${c}`).join(", ");
    const sql = `INSERT INTO ${table} (${cols.join(", ")}) SELECT ${cols.map(() => "?").join(", ")} WHERE ${g.sql}
      ON CONFLICT (${conflict.join(", ")}) DO UPDATE SET ${set}${onlyIf ? ` WHERE ${onlyIf}` : ""}`;
    this.statements.push(this.d1.prepare(sql).bind(...Object.values(row), ...g.args));
  }

  update(table: string, set: Row, where: Guard): void {
    const g = this.guard();
    const sql = `UPDATE ${table} SET ${Object.keys(set).map((k) => `${k} = ?`).join(", ")} WHERE (${where.sql}) AND ${g.sql}`;
    this.statements.push(this.d1.prepare(sql).bind(...Object.values(set), ...where.args, ...g.args));
  }
}

export type LedgerCtx = {
  d1: D1Database;
  userId: string;
  now: Date;
  /** Working copy: change it; the batch writes it back. */
  account: CreditAccount;
  tx: Tx;
  /** Periods granted earlier in this same batch (the DB doesn't show it yet). */
  granted: Set<string>;
};

async function readAccount(d1: D1Database, userId: string): Promise<CreditAccount> {
  await d1.prepare("INSERT INTO credit_accounts (user_id) VALUES (?) ON CONFLICT DO NOTHING").bind(userId).run();
  const a = await d1.prepare("SELECT * FROM credit_accounts WHERE user_id = ?").bind(userId).first<CreditAccount>();
  if (!a) throw new Error("Credit account missing");
  return a;
}

/**
 * Runs `fn` against a fresh read of the account and commits its writes
 * atomically. Retries when another writer changed the account (or an extra
 * guard, e.g. "payment not reversed", stopped the batch).
 */
export async function withAccount<T>(
  d1: D1Database,
  userId: string,
  fn: (ctx: LedgerCtx) => Promise<T>,
  opts: LedgerOptions = {},
): Promise<T> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const before = await readAccount(d1, userId);
    const now = opts.now ?? new Date();
    const token = crypto.randomUUID();
    const tx = new Tx(d1, userId, token);
    const account = { ...before };
    const result = await fn({ d1, userId, now, account, tx, granted: new Set() });
    const extra = tx.extra;

    const claim = d1
      .prepare(
        `UPDATE credit_accounts SET balance = ?, subscription_balance = ?, plan_id = ?, billing_interval = ?,
           current_period_started_at = ?, current_period_ends_at = ?, credit_period_id = ?, op_token = ?, updated_at = ?
         WHERE user_id = ? AND op_token IS ?${extra.map((g) => ` AND ${g.sql}`).join("")}`,
      )
      .bind(
        account.balance, account.subscription_balance, account.plan_id, account.billing_interval,
        account.current_period_started_at, account.current_period_ends_at, account.credit_period_id, token, iso(now),
        userId, before.op_token, ...extra.flatMap((g) => g.args),
      );
    const results = await d1.batch([claim, ...tx.statements]);
    if (results[0].meta.changes === 1) return result;
    await new Promise((r) => setTimeout(r, Math.floor(Math.random() * 15 * (attempt + 1))));
  }
  throw new Error("Credit ledger busy; try again");
}

export function setUserPlan(ctx: LedgerCtx, planId: string | null, interval: string | null) {
  ctx.tx.update('"user"', { current_plan_id: planId, current_billing_interval: interval, updated_at: ctx.now.getTime() }, { sql: "id = ?", args: [ctx.userId] });
}

export function addTransaction(ctx: LedgerCtx, row: { amount: number; type: string; source: string; reference_id: string | null; description: string; metadata?: unknown; charge_state?: string | null }): string {
  const id = crypto.randomUUID();
  ctx.tx.insert("credit_transactions", {
    id,
    user_id: ctx.userId,
    amount: row.amount,
    balance_after: ctx.account.balance,
    type: row.type,
    source: row.source,
    reference_id: row.reference_id,
    description: row.description,
    metadata: json(row.metadata),
    charge_state: row.charge_state ?? null,
    created_at: iso(ctx.now),
  });
  return id;
}

/**
 * refresh_credit_account: expire the ended (or revoked) subscription
 * allowance, then grant the current period once. `revokedTermIds` lets a
 * caller treat a term it is revoking in this same batch as already revoked.
 */
export async function refreshIn(ctx: LedgerCtx, revokedTermIds: ReadonlySet<string> = new Set()): Promise<void> {
  const { d1, account: a, userId } = ctx;
  const now = iso(ctx.now);
  if (a.credit_period_id) {
    const term = await d1
      .prepare("SELECT bt.id, bt.revoked_at FROM credit_periods cp JOIN billing_paid_terms bt ON bt.id = cp.term_id WHERE cp.id = ?")
      .bind(a.credit_period_id)
      .first<{ id: string; revoked_at: string | null }>();
    const revoked = !!term && (term.revoked_at !== null || revokedTermIds.has(term.id));
    if ((a.current_period_ends_at !== null && a.current_period_ends_at <= now) || revoked) {
      const expired = a.subscription_balance;
      const periodId = a.credit_period_id;
      a.balance -= expired;
      a.subscription_balance = 0;
      if (expired > 0) {
        addTransaction(ctx, { amount: -expired, type: "adjustment", source: "subscription_expiry", reference_id: periodId, description: "Unused subscription credits expired" });
      }
      Object.assign(a, { credit_period_id: null, plan_id: null, billing_interval: null, current_period_started_at: null, current_period_ends_at: null });
      setUserPlan(ctx, null, null);
    }
  }
  const { results } = await d1
    .prepare(
      `SELECT cp.id, cp.term_id, cp.starts_at, cp.ends_at, cp.allowance, cp.granted_at, bt.plan_id, bt.billing_interval, bt.credit_schedule
       FROM credit_periods cp JOIN billing_paid_terms bt ON bt.id = cp.term_id
       WHERE cp.user_id = ? AND cp.starts_at <= ? AND cp.ends_at > ? AND bt.revoked_at IS NULL
       ORDER BY cp.starts_at DESC`,
    )
    .bind(userId, now, now)
    .all<{ id: string; term_id: string; starts_at: string; ends_at: string; allowance: number; granted_at: string | null; plan_id: string; billing_interval: string; credit_schedule: string }>();
  const p = results.find((r) => !revokedTermIds.has(r.term_id));
  if (p && p.granted_at === null && !ctx.granted.has(p.id)) {
    ctx.granted.add(p.id);
    a.balance += p.allowance;
    a.subscription_balance = p.allowance;
    Object.assign(a, { credit_period_id: p.id, plan_id: p.plan_id, billing_interval: p.billing_interval, current_period_started_at: p.starts_at, current_period_ends_at: p.ends_at });
    addTransaction(ctx, {
      amount: p.allowance, type: "grant", source: "subscription", reference_id: p.id,
      description: p.credit_schedule === "upfront" ? "Yearly subscription credits" : "Monthly subscription credits",
    });
    ctx.tx.update("credit_periods", { granted_at: now }, { sql: "id = ? AND granted_at IS NULL", args: [p.id] });
    setUserPlan(ctx, p.plan_id, p.billing_interval);
  }
}

/** Current account after applying any due expiry/grant. */
export function refreshAccount(d1: D1Database, userId: string, opts: LedgerOptions = {}): Promise<CreditAccount> {
  return withAccount(d1, userId, async (ctx) => {
    await refreshIn(ctx);
    return { ...ctx.account };
  }, opts);
}

/** Cron (refresh_due_credit_accounts): accounts whose period ended or whose new period is ungranted. */
export async function refreshDueAccounts(d1: D1Database, limit = 500, opts: LedgerOptions = {}): Promise<number> {
  const now = iso(opts.now ?? new Date());
  const { results } = await d1
    .prepare(
      `SELECT a.user_id FROM credit_accounts a WHERE (a.credit_period_id IS NOT NULL AND a.current_period_ends_at <= ?)
         OR EXISTS (SELECT 1 FROM credit_periods cp JOIN billing_paid_terms bt ON bt.id = cp.term_id
           WHERE cp.user_id = a.user_id AND cp.granted_at IS NULL AND cp.starts_at <= ? AND cp.ends_at > ? AND bt.revoked_at IS NULL)
       ORDER BY a.user_id LIMIT ?`,
    )
    .bind(now, now, now, Math.max(1, Math.min(limit, 1000)))
    .all<{ user_id: string }>();
  for (const r of results) await refreshAccount(d1, r.user_id, opts);
  return results.length;
}

// ---------------------------------------------------------------- spending

export type ReserveResult =
  | { ok: true; transactionId: string; balance: number }
  | { ok: false; balance: number; error: string };

type Debit = { id: string; amount: number; charge_state: string | null; metadata: string };

function findDebit(d1: D1Database, userId: string, source: string, ref: string) {
  return d1
    .prepare("SELECT id, amount, charge_state, metadata FROM credit_transactions WHERE user_id = ? AND source = ? AND type = 'debit' AND reference_id = ?")
    .bind(userId, source, ref)
    .first<Debit>();
}

/**
 * Hold credits for a job (reserve_generation_credits). Idempotent per
 * reference: the same ref and amount returns the same hold.
 */
export function reserveCredits(
  d1: D1Database,
  input: { userId: string; reference: string; amount: number; lines?: unknown; source?: string; rateVersion?: string },
  opts: LedgerOptions = {},
): Promise<ReserveResult> {
  const source = input.source ?? "video_generation";
  if (!Number.isInteger(input.amount) || input.amount <= 0 || !input.reference) throw new Error("Invalid credit reservation");
  return withAccount(d1, input.userId, async (ctx) => {
    await refreshIn(ctx);
    const access = await getBillingAccess(d1, input.userId, { now: ctx.now });
    if (access.blocked) return { ok: false, balance: ctx.account.balance, error: access.message ?? "Billing blocked" };
    const existing = await findDebit(d1, input.userId, source, input.reference);
    if (existing) {
      if (existing.amount !== -input.amount) throw new Error("Reservation amount changed");
      if (existing.charge_state === "refunded") throw new Error("Generation reservation was refunded");
      return { ok: true, transactionId: existing.id, balance: ctx.account.balance };
    }
    const a = ctx.account;
    if (a.balance < input.amount) {
      return { ok: false, balance: a.balance, error: `Not enough credits. This video needs ${input.amount} credits, you have ${a.balance}.` };
    }
    const sub = Math.min(a.subscription_balance, input.amount);
    a.balance -= input.amount;
    a.subscription_balance -= sub;
    const transactionId = addTransaction(ctx, {
      amount: -input.amount, type: "debit", source, reference_id: input.reference, description: "Video generation reservation",
      metadata: { lines: input.lines ?? [], subscriptionAmount: sub, creditPeriodId: a.credit_period_id, ...(input.rateVersion ? { rateVersion: input.rateVersion } : {}) },
      charge_state: "reserved",
    });
    return { ok: true, transactionId, balance: a.balance };
  }, opts);
}

/** Job delivered: the hold becomes a charge (finalize → completed). */
export function settleCredits(d1: D1Database, input: { userId: string; reference: string; source?: string }, opts: LedgerOptions = {}): Promise<void> {
  const source = input.source ?? "video_generation";
  return withAccount(d1, input.userId, async (ctx) => {
    await refreshIn(ctx);
    const t = await findDebit(d1, input.userId, source, input.reference);
    if (!t) return;
    if (t.charge_state === "refunded") throw new Error("Cannot complete a refunded generation");
    ctx.tx.update("credit_transactions", { charge_state: "settled" }, { sql: "id = ?", args: [t.id] });
  }, opts);
}

/**
 * Job failed: give the hold back (refund_generation_credits). Plan credits
 * from a period that has since ended stay expired. Never refunds a settled
 * charge; refunding twice is a no-op.
 */
export function refundCredits(d1: D1Database, input: { userId: string; reference: string; reason: string; source?: string }, opts: LedgerOptions = {}): Promise<void> {
  const source = input.source ?? "video_generation";
  return withAccount(d1, input.userId, async (ctx) => {
    await refreshIn(ctx);
    const t = await findDebit(d1, input.userId, source, input.reference);
    if (!t || t.charge_state === "refunded" || t.charge_state === "settled") return;
    const meta = JSON.parse(t.metadata || "{}") as { subscriptionAmount?: number; creditPeriodId?: string | null };
    const subAmount = meta.subscriptionAmount ?? 0;
    const restoredSub = meta.creditPeriodId && meta.creditPeriodId === ctx.account.credit_period_id ? subAmount : 0;
    const restored = -t.amount - subAmount + restoredSub;
    ctx.account.balance += restored;
    ctx.account.subscription_balance += restoredSub;
    addTransaction(ctx, {
      amount: restored, type: "refund", source: `${source}_refund`, reference_id: input.reference, description: input.reason,
      metadata: { debitId: t.id, expiredCredits: subAmount - restoredSub },
    });
    ctx.tx.update("credit_transactions", { charge_state: "refunded" }, { sql: "id = ?", args: [t.id] });
  }, opts);
}

// ---------------------------------------------------------------- paid terms

export type PaidTermInput = {
  userId: string;
  provider: string;
  paymentReference: string;
  planId: string;
  interval: "monthly" | "yearly" | string;
  startsAt: string | Date;
  endsAt: string | Date;
};

/** record_paid_credit_term: one paid term → one credit period (yearly = 12× upfront). Returns the term id. */
export async function recordPaidTerm(d1: D1Database, input: PaidTermInput, opts: LedgerOptions & { unlessReversed?: boolean } = {}): Promise<string> {
  if (!input.userId || !input.provider?.trim() || !input.paymentReference?.trim()) throw new Error("Invalid paid term");
  const startsAt = toIso(input.startsAt);
  const endsAt = toIso(input.endsAt);
  if (endsAt <= startsAt) throw new Error("Invalid paid term");
  const credits = getBillingPlan(input.planId)?.credits ?? null;
  const months = input.interval === "monthly" ? 1 : input.interval === "yearly" ? 12 : null;
  if (credits === null || months === null) throw new Error("Unknown plan or interval");
  const expected = addMonthsUtc(new Date(startsAt), months).getTime();
  if (Math.abs(new Date(endsAt).getTime() - expected) > 86_400_000) throw new Error("Paid term duration does not match interval");

  const termId = await withAccount(d1, input.userId, async (ctx) => {
    if (opts.unlessReversed) ctx.tx.addGuard(notReversed(input.provider, input.paymentReference));
    await refreshIn(ctx);
    const existing = await d1
      .prepare("SELECT * FROM billing_paid_terms WHERE provider = ? AND payment_reference = ?")
      .bind(input.provider, input.paymentReference)
      .first<{ id: string; user_id: string; plan_id: string; billing_interval: string; starts_at: string; ends_at: string }>();
    if (existing) {
      if (existing.user_id !== input.userId || existing.plan_id !== input.planId || existing.billing_interval !== input.interval ||
        existing.starts_at !== startsAt || existing.ends_at !== endsAt) {
        throw new Error("Payment reference already used with different details");
      }
      return existing.id;
    }
    const overlap = await d1
      .prepare("SELECT 1 AS x FROM billing_paid_terms WHERE user_id = ? AND revoked_at IS NULL AND starts_at < ? AND ends_at > ? LIMIT 1")
      .bind(input.userId, endsAt, startsAt)
      .first();
    if (overlap) throw new Error("Paid terms overlap; schedule plan changes at the paid term end");
    const id = crypto.randomUUID();
    ctx.tx.insert("billing_paid_terms", {
      id, user_id: input.userId, provider: input.provider, payment_reference: input.paymentReference, plan_id: input.planId,
      billing_interval: input.interval, starts_at: startsAt, ends_at: endsAt, monthly_credits: credits,
      credit_schedule: months === 12 ? "upfront" : "monthly", created_at: iso(ctx.now),
    });
    ctx.tx.insert("credit_periods", { id: crypto.randomUUID(), user_id: input.userId, term_id: id, starts_at: startsAt, ends_at: endsAt, allowance: credits * months });
    return id;
  }, opts);
  // Second refresh (own batch) grants the new period if it is current.
  await refreshAccount(d1, input.userId, opts);
  return termId;
}

/** apply_provider_paid_term: like recordPaidTerm, but a reversed payment never creates a term (returns null). */
export async function applyProviderPaidTerm(d1: D1Database, input: PaidTermInput, opts: LedgerOptions = {}): Promise<string | null> {
  const reversed = () =>
    d1.prepare("SELECT 1 AS x FROM billing_payment_reversals WHERE provider = ? AND payment_id = ?").bind(input.provider, input.paymentReference).first();
  if (await reversed()) return null;
  try {
    return await recordPaidTerm(d1, input, { ...opts, unlessReversed: true });
  } catch (err) {
    if (await reversed()) return null;
    throw err;
  }
}

/** revoke_paid_credit_term: unused plan credits of that term expire now. */
export async function revokePaidTerm(d1: D1Database, provider: string, paymentReference: string, opts: LedgerOptions = {}): Promise<void> {
  const t = await d1
    .prepare("SELECT id, user_id FROM billing_paid_terms WHERE provider = ? AND payment_reference = ?")
    .bind(provider, paymentReference)
    .first<{ id: string; user_id: string }>();
  if (!t) throw new Error("Unknown payment; retry after the paid event is recorded");
  await withAccount(d1, t.user_id, async (ctx) => {
    await refreshIn(ctx);
    ctx.tx.update("billing_paid_terms", { revoked_at: iso(ctx.now) }, { sql: "id = ? AND revoked_at IS NULL", args: [t.id] });
    await refreshIn(ctx, new Set([t.id]));
  }, opts);
}

// ---------------------------------------------------------------- top-ups

export type TopupGrantResult = "granted" | "already_granted" | "reversed";

/** grant_topup_credits: top-up credits never expire (balance only). */
export function grantTopupCredits(
  d1: D1Database,
  input: { provider: string; paymentId: string; topupId: string; userId: string; quantity: number; amountCents: number },
  opts: LedgerOptions = {},
): Promise<TopupGrantResult> {
  if (!input.provider || !input.paymentId?.trim() || !input.topupId || !input.userId) throw new Error("Invalid top-up grant");
  return withAccount(d1, input.userId, async (ctx) => {
    const r = await d1.prepare("SELECT * FROM billing_topups WHERE id = ?").bind(input.topupId).first<{
      id: string; provider: string; user_id: string; quantity: number; amount_cents: number; credits: number; status: string; payment_id: string | null;
    }>();
    if (!r || r.provider !== input.provider || r.user_id !== input.userId) throw new Error("Unknown top-up");
    if (r.quantity !== input.quantity || r.amount_cents !== input.amountCents) throw new Error("Top-up payment does not match its checkout");
    if (r.payment_id !== null && r.payment_id !== input.paymentId) throw new Error("Top-up was already paid by another payment");
    if (r.status === "granted") return "already_granted";
    if (r.status === "reversed") return "reversed";
    const reversed = await d1
      .prepare("SELECT 1 AS x FROM billing_payment_reversals WHERE provider = ? AND payment_id = ?")
      .bind(input.provider, input.paymentId)
      .first();
    if (reversed) {
      ctx.tx.update("billing_topups", { status: "reversed", payment_id: input.paymentId, reversed_at: iso(ctx.now), clawed_back: 0 }, { sql: "id = ?", args: [r.id] });
      return "reversed";
    }
    ctx.tx.addGuard(notReversed(input.provider, input.paymentId));
    await refreshIn(ctx);
    ctx.account.balance += r.credits;
    addTransaction(ctx, {
      amount: r.credits, type: "grant", source: "topup", reference_id: r.id, description: "Credit top-up",
      metadata: { paymentId: input.paymentId, quantity: r.quantity, amountCents: r.amount_cents },
    });
    ctx.tx.update("billing_topups", { status: "granted", payment_id: input.paymentId, granted_at: iso(ctx.now) }, { sql: "id = ? AND status <> 'granted'", args: [r.id] });
    return "granted";
  }, opts);
}

// ---------------------------------------------------------------- reversals

/**
 * reverse_provider_payment (refund / chargeback): record the reversal first
 * (so any grant still in flight is blocked), then revoke the paid term and
 * take back what is left of a granted top-up. Plan-change reversals are
 * handled by the billing layer (it revokes the change's term).
 */
export async function reverseProviderPayment(d1: D1Database, provider: string, paymentId: string, reason: string, opts: LedgerOptions = {}): Promise<void> {
  const now = iso(opts.now ?? new Date());
  await d1
    .prepare("INSERT INTO billing_payment_reversals (provider, payment_id, reason, created_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING")
    .bind(provider, paymentId, reason, now)
    .run();
  const term = await d1.prepare("SELECT 1 AS x FROM billing_paid_terms WHERE provider = ? AND payment_reference = ?").bind(provider, paymentId).first();
  if (term) await revokePaidTerm(d1, provider, paymentId, opts);
  const change = await d1
    .prepare("SELECT bt.provider, bt.payment_reference FROM billing_plan_changes pc JOIN billing_paid_terms bt ON bt.id = pc.term_id WHERE pc.provider = ? AND pc.payment_id = ?")
    .bind(provider, paymentId)
    .first<{ provider: string; payment_reference: string }>();
  if (change) await revokePaidTerm(d1, change.provider, change.payment_reference, opts);

  const tp = await d1.prepare("SELECT id, user_id FROM billing_topups WHERE provider = ? AND payment_id = ?").bind(provider, paymentId).first<{ id: string; user_id: string }>();
  if (!tp) return;
  await withAccount(d1, tp.user_id, async (ctx) => {
    const cur = await d1.prepare("SELECT status, credits FROM billing_topups WHERE id = ?").bind(tp.id).first<{ status: string; credits: number }>();
    if (!cur || cur.status !== "granted") return;
    await refreshIn(ctx);
    const clawback = Math.min(cur.credits, Math.max(ctx.account.balance - ctx.account.subscription_balance, 0));
    if (clawback > 0) {
      ctx.account.balance -= clawback;
      addTransaction(ctx, {
        amount: -clawback, type: "adjustment", source: "topup_reversal", reference_id: tp.id, description: "Credit top-up reversed",
        metadata: { paymentId, reason, credits: cur.credits, clawedBack: clawback },
      });
    }
    ctx.tx.update("billing_topups", { status: "reversed", reversed_at: iso(ctx.now), clawed_back: clawback }, { sql: "id = ? AND status = 'granted'", args: [tp.id] });
  }, opts);
}

// ---------------------------------------------------------------- access

export type BillingAccess = {
  blocked: boolean;
  message?: string | null;
  subscriptionId?: string;
  status?: string;
  planId?: string | null;
  interval?: string | null;
  renewalAt?: string;
  cancelAtPeriodEnd?: boolean;
};

/** get_billing_access: may this user spend credits right now? (Read-only.) */
export async function getBillingAccess(d1: D1Database, userId: string, opts: LedgerOptions = {}): Promise<BillingAccess> {
  const now = iso(opts.now ?? new Date());
  const s = await d1
    .prepare(
      `SELECT * FROM billing_subscriptions WHERE user_id = ?
       ORDER BY (status NOT IN ('cancelled', 'expired', 'failed')) DESC, period_end DESC, observed_at DESC LIMIT 1`,
    )
    .bind(userId)
    .first<{ provider: string; subscription_id: string; status: string; plan_id: string | null; billing_interval: string | null; period_end: string; cancel_at_period_end: number; last_paid_at: string | null; last_failed_at: string | null }>();
  if (!s) return { blocked: false };
  const t = await d1
    .prepare("SELECT * FROM billing_paid_terms WHERE user_id = ? AND provider = ? AND starts_at <= ? AND ends_at > ? AND revoked_at IS NULL ORDER BY starts_at DESC LIMIT 1")
    .bind(userId, s.provider, now, now)
    .first<{ id: string; plan_id: string; billing_interval: string; ends_at: string }>();
  const ended = ["cancelled", "expired", "failed"].includes(s.status);
  const base = { subscriptionId: s.subscription_id, status: s.status, cancelAtPeriodEnd: s.cancel_at_period_end === 1 };
  if (ended && !t) {
    return { blocked: false, message: null, ...base, planId: null, interval: s.billing_interval, renewalAt: s.period_end };
  }
  let reason: string | null = null;
  if (["past_due", "on_hold", "failed"].includes(s.status) || (s.last_failed_at !== null && (s.last_paid_at === null || s.last_failed_at > s.last_paid_at))) {
    reason = "Payment failed. Update your payment method in Manage billing to resume generation.";
  } else if (s.status === "paused") {
    reason = "Your subscription is paused. Resume it in Manage billing.";
  } else if (!t) {
    reason = "Generation is paused until a subscription payment is confirmed. Open Manage billing to review your subscription.";
  }
  return {
    blocked: reason !== null,
    message: reason,
    ...base,
    planId: t?.plan_id ?? s.plan_id,
    interval: t?.billing_interval ?? s.billing_interval,
    renewalAt: t?.ends_at ?? s.period_end,
  };
}
