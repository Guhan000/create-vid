// D1 versions of the credit functions: reserve_generation_credits, create_generation_with_credits,
// refund_generation_credits, refresh_credit_account, refresh_due_credit_accounts, and the credit
// part of the video_generation_finalize_credits trigger (status changes).
import type { Json } from "../../types/database";
import type { Row } from "../client";
import { COLUMN_KINDS } from "./columns";
import { billingAccess, Ledger, type Account } from "./ledger";
import { raise, runWork, type D1DatabaseLike, type DbRecord, type Work, type WorkOptions } from "./runtime";

export type ReserveResult = { ok: boolean; transactionId?: string; balance: number; error?: string | null };
type Video = Row<"video_generations">;

const metadataOf = (value: Json | null | undefined): Record<string, Json | undefined> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, Json | undefined>) : {};

/** reserve_generation_credits, inside an operation. */
export async function reserveGenerationCreditsIn(
  work: Work, userId: string, generationId: string, amount: number, lines: Json | null,
): Promise<ReserveResult> {
  if (amount == null || amount <= 0 || generationId == null) raise("Invalid credit reservation");
  const ledger = await Ledger.load(work, userId);
  let a = ledger.refresh();
  const access = await billingAccess(work, userId);
  if (access.blocked) return { ok: false, balance: a.balance, error: access.message ?? null };
  const t = await ledger.generationDebit(generationId);
  if (t) {
    if (t.amount !== -amount) raise("Reservation amount changed");
    if (t.charge_state === "refunded") raise("Generation reservation was refunded");
    return { ok: true, transactionId: t.id, balance: a.balance };
  }
  if (a.balance < amount) {
    return { ok: false, balance: a.balance, error: `Not enough credits. This video needs ${amount} credits, you have ${a.balance}.` };
  }
  const subAmount = Math.min(a.subscription_balance, amount);
  a = ledger.setAccount({ balance: a.balance - amount, subscription_balance: a.subscription_balance - subAmount });
  const tx = ledger.addTransaction({
    amount: -amount, balance_after: a.balance, type: "debit", source: "video_generation", reference_id: generationId,
    description: "Video generation reservation", charge_state: "reserved",
    metadata: { lines: lines ?? null, subscriptionAmount: subAmount, creditPeriodId: a.credit_period_id },
  });
  return { ok: true, transactionId: tx.id, balance: a.balance };
}

export function reserveGenerationCredits(
  db: D1DatabaseLike, args: { p_user_id: string; p_generation_id: string; p_amount: number; p_lines: Json | null }, options?: WorkOptions,
): Promise<ReserveResult> {
  return runWork(db, (w) => reserveGenerationCreditsIn(w, args.p_user_id, args.p_generation_id, args.p_amount, args.p_lines), options);
}

/** create_generation_with_credits: the credit hold and the new video row commit together. */
export function createGenerationWithCredits(
  db: D1DatabaseLike,
  args: { p_user_id: string; p_generation_id: string; p_amount: number; p_lines: Json | null; p_generation: Record<string, unknown>; p_rate_version?: string },
  options?: WorkOptions,
): Promise<ReserveResult> {
  return runWork(db, async (w) => {
    const userId = args.p_user_id;
    const result = await reserveGenerationCreditsIn(w, userId, args.p_generation_id, args.p_amount, args.p_lines);
    if (!result.ok) return result;
    const ledger = await Ledger.load(w, userId);
    const tx = (await ledger.generationDebit(args.p_generation_id))!;
    const metadata = metadataOf(tx.metadata);
    if (!("rateVersion" in metadata)) {
      ledger.setTransaction(tx, { metadata: { ...metadata, rateVersion: args.p_rate_version ?? "legacy" } });
    }
    const existing = await w.first<{ user_id: string; credit_transaction_id: string | null }>(
      "SELECT user_id, credit_transaction_id FROM video_generations WHERE id = ?", args.p_generation_id);
    if (existing) {
      if (existing.user_id !== userId || (existing.credit_transaction_id != null && existing.credit_transaction_id !== result.transactionId)) {
        raise("Generation ID already used");
      }
      return result;
    }
    const payload: DbRecord = {
      ...args.p_generation, id: args.p_generation_id, user_id: userId, credit_cost: args.p_amount,
      credit_transaction_id: result.transactionId, status: "running", current_step: "scripting",
    };
    for (const key of Object.keys(payload)) {
      if (!(key in COLUMN_KINDS.video_generations)) raise(`column "${key}" of relation "video_generations" does not exist`);
    }
    w.insert("video_generations", Object.fromEntries(Object.keys(payload).sort().map((k) => [k, payload[k]])));
    return result;
  }, options);
}

/** refund_generation_credits, inside an operation. Never refunds a settled (delivered) video. */
export async function refundGenerationCreditsIn(work: Work, userId: string, generationId: string, reason: string | null): Promise<void> {
  const ledger = await Ledger.load(work, userId);
  let a = ledger.refresh();
  const t = await ledger.generationDebit(generationId);
  if (!t || t.charge_state === "refunded" || t.charge_state === "settled") return;
  const metadata = metadataOf(t.metadata);
  const subAmount = metadata.subscriptionAmount == null ? 0 : Math.trunc(Number(metadata.subscriptionAmount));
  const restoredSub = metadata.creditPeriodId != null && a.credit_period_id != null && String(metadata.creditPeriodId) === a.credit_period_id
    ? subAmount : 0;
  const restored = -t.amount - subAmount + restoredSub;
  a = ledger.setAccount({ balance: a.balance + restored, subscription_balance: a.subscription_balance + restoredSub });
  ledger.addTransaction({
    amount: restored, balance_after: a.balance, type: "refund", source: "video_generation_refund", reference_id: generationId,
    description: reason ?? raise('null value in column "description" violates not-null constraint'),
    metadata: { debitId: t.id, expiredCredits: subAmount - restoredSub },
  });
  ledger.setTransaction(t, { charge_state: "refunded" });
}

export function refundGenerationCredits(
  db: D1DatabaseLike, args: { p_user_id: string; p_generation_id: string; p_reason: string }, options?: WorkOptions,
): Promise<void> {
  return runWork(db, (w) => refundGenerationCreditsIn(w, args.p_user_id, args.p_generation_id, args.p_reason), options);
}

/** refresh_credit_account */
export function refreshCreditAccount(db: D1DatabaseLike, args: { p_user_id: string }, options?: WorkOptions): Promise<Account> {
  return runWork(db, async (w) => (await Ledger.load(w, args.p_user_id)).refresh(), options);
}

/** refresh_due_credit_accounts: each due account is refreshed in its own operation. */
export async function refreshDueCreditAccounts(
  db: D1DatabaseLike, args: { p_limit?: number }, options: WorkOptions & { signal?: AbortSignal } = {},
): Promise<number> {
  const now = (options.now?.() ?? new Date()).toISOString();
  const limit = Math.max(1, Math.min(args.p_limit ?? 500, 1000));
  const due = await db.prepare(`SELECT a.user_id FROM credit_accounts a
    WHERE (a.credit_period_id IS NOT NULL AND a.current_period_ends_at <= ?1) OR EXISTS (
      SELECT 1 FROM credit_periods cp JOIN billing_paid_terms bt ON bt.id = cp.term_id
      WHERE cp.user_id = a.user_id AND cp.granted_at IS NULL AND cp.starts_at <= ?1 AND cp.ends_at > ?1 AND bt.revoked_at IS NULL)
    ORDER BY a.user_id LIMIT ?2`).bind(now, limit).all<{ user_id: string }>();
  let processed = 0;
  for (const { user_id } of due.results ?? []) {
    options.signal?.throwIfAborted();
    await refreshCreditAccount(db, { p_user_id: user_id }, options);
    processed += 1;
  }
  return processed;
}

/**
 * The credit side of a status change (Postgres trigger video_generation_finalize_credits), inside the
 * operation that writes the change. The SQLite triggers repeat the guards and the settlement as a net.
 */
export async function finalizeGenerationStatusIn(work: Work, video: Pick<Video, "id" | "user_id" | "status">, newStatus: string): Promise<void> {
  if (newStatus === video.status) return;
  if (video.status === "completed") raise("Completed generation is immutable");
  if (video.status === "failed" && newStatus === "completed") raise("Retry with a new generation ID");
  if (newStatus !== "completed" && newStatus !== "failed") return;
  const ledger = await Ledger.load(work, video.user_id);
  ledger.refresh();
  const t = await ledger.generationDebit(video.id);
  if (newStatus === "completed") {
    if (t?.charge_state === "refunded") raise("Cannot complete a refunded generation");
    if (t) ledger.setTransaction(t, { charge_state: "settled" });
  } else {
    await refundGenerationCreditsIn(work, video.user_id, video.id, "Refund: video generation failed.");
  }
}

/**
 * update video_generations set ... where id = ? (and the optional filters), with the trigger work:
 * queue state cleared when not running, credits settled or refunded on a status change.
 * Returns the updated rows, like `.update().select()`.
 */
export function updateVideoGenerationsWithCredits(
  db: D1DatabaseLike,
  filter: { id?: string; user_id?: string; status?: string },
  patch: Partial<Video>,
  options?: WorkOptions,
): Promise<Video[]> {
  return runWork(db, async (w) => {
    const keys = Object.keys(filter) as (keyof typeof filter)[];
    if (keys.length === 0) raise("An update needs a filter");
    const rows = await w.rows<Video>("video_generations",
      `SELECT * FROM video_generations WHERE ${keys.map((k) => `${k} = ?`).join(" AND ")}`, ...keys.map((k) => filter[k]));
    const updated: Video[] = [];
    for (const row of rows) {
      const next = { ...row, ...patch } as Video;
      if (patch.status !== undefined) await finalizeGenerationStatusIn(w, row, patch.status);
      if (next.status !== "running") Object.assign(next, { queue_state: null, queued_at: null });
      // Only if the row is still as read: a concurrent status change makes this operation retry.
      w.update("video_generations", { id: row.id, status: row.status }, patch as DbRecord);
      w.expectChanges(1);
      updated.push(next);
    }
    return updated;
  }, options);
}

