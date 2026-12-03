import { getBillingAccess, grantTopupCredits, applyProviderPaidTerm, reverseProviderPayment } from "@/lib/credits/ledger";
import {
  applyNativeSubscriptionUpgrade, beginBillingCheckout, beginSubscriptionUpgrade, beginTopupCheckout, getTopupState,
  recordSubscriptionPaymentState, syncBillingSubscription,
} from "../d1/functions";
import type { BillingStore, PlanChange } from "./types";

/**
 * D1 billing store (Studio). Simple reads/writes are single statements; every
 * per-user state change goes through the ledger's atomic batches.
 * `getD1` is injected so tests can run it on an in-memory database.
 */
const OPEN = "status NOT IN ('cancelled', 'expired', 'failed')";

export function createD1BillingStore(getD1: () => Promise<D1Database>): BillingStore {
  const q = async <T>(sql: string, ...args: unknown[]) => (await (await getD1()).prepare(sql).bind(...args).first<T>()) ?? null;
  const all = async <T>(sql: string, ...args: unknown[]) => (await (await getD1()).prepare(sql).bind(...args).all<T>()).results;
  const run = async (sql: string, ...args: unknown[]) => { await (await getD1()).prepare(sql).bind(...args).run(); };

  return {
    async customerId(provider, userId) {
      return (await q<{ customer_id: string }>("SELECT customer_id FROM billing_customers WHERE provider = ? AND user_id = ?", provider, userId))?.customer_id ?? null;
    },
    async saveCustomer(provider, userId, customerId) {
      await run("INSERT INTO billing_customers (provider, user_id, customer_id) VALUES (?, ?, ?) ON CONFLICT DO NOTHING", provider, userId, customerId);
    },

    async beginCheckout(provider, userId, productId) {
      return beginBillingCheckout(await getD1(), provider, userId, productId);
    },
    async checkoutAttempt(provider, userId) {
      return q("SELECT request_id, product_id, session_id, checkout_url, expires_at FROM billing_checkout_attempts WHERE provider = ? AND user_id = ?", provider, userId);
    },
    async setCheckoutSession(provider, userId, requestId, sessionId, url) {
      await run("UPDATE billing_checkout_attempts SET session_id = ?, checkout_url = ? WHERE provider = ? AND user_id = ? AND request_id = ?", sessionId, url, provider, userId, requestId);
    },
    async expireCheckout(provider, userId, requestId) {
      await run("UPDATE billing_checkout_attempts SET expires_at = ? WHERE provider = ? AND user_id = ? AND request_id = ?", new Date(0).toISOString(), provider, userId, requestId);
    },

    async syncSubscription(snapshot) {
      return syncBillingSubscription(await getD1(), snapshot);
    },
    async recordPaymentState(provider, subscriptionId, paymentId, createdAt, success) {
      await recordSubscriptionPaymentState(await getD1(), { provider, subscriptionId, paymentId, createdAt, success });
    },
    async subscriptions(provider, userId, filter = {}) {
      let sql = "SELECT subscription_id, status, cancel_at_period_end, period_end FROM billing_subscriptions WHERE provider = ? AND user_id = ?";
      const args: unknown[] = [provider, userId];
      if (filter.status) { sql += " AND status = ?"; args.push(filter.status); }
      if (filter.open) sql += ` AND ${OPEN}`;
      const rows = await all<{ subscription_id: string; status: string; cancel_at_period_end: number; period_end: string }>(sql, ...args);
      return rows.map((r) => ({ ...r, cancel_at_period_end: r.cancel_at_period_end === 1 }));
    },

    async paidTermIdByPayment(provider, paymentReference) {
      return (await q<{ id: string }>("SELECT id FROM billing_paid_terms WHERE provider = ? AND payment_reference = ?", provider, paymentReference))?.id ?? null;
    },
    async paidTerm(id) {
      const t = await q<{ id: string; plan_id: string; billing_interval: string; ends_at: string; revoked_at: string | null }>("SELECT * FROM billing_paid_terms WHERE id = ?", id);
      if (!t) throw new Error("Paid term not found");
      return t;
    },
    async applyProviderPaidTerm(input) {
      return applyProviderPaidTerm(await getD1(), input);
    },
    async reversePayment(provider, paymentId, reason) {
      await reverseProviderPayment(await getD1(), provider, paymentId, reason);
    },
    async paymentReversed(provider, paymentId) {
      return !!(await q("SELECT 1 AS x FROM billing_payment_reversals WHERE provider = ? AND payment_id = ?", provider, paymentId));
    },

    async pendingPlanChange(provider, subscriptionId, userId) {
      return q<PlanChange>("SELECT * FROM billing_plan_changes WHERE provider = ? AND subscription_id = ? AND user_id = ? AND status = 'pending'", provider, subscriptionId, userId);
    },
    async pendingPlanChanges(provider, userId) {
      return all<PlanChange>("SELECT * FROM billing_plan_changes WHERE provider = ? AND user_id = ? AND status = 'pending'", provider, userId);
    },
    async planChange(id, provider) {
      const r = await q<PlanChange>("SELECT * FROM billing_plan_changes WHERE id = ? AND provider = ?", id, provider);
      if (!r) throw new Error("Plan change not found");
      return r;
    },
    async closePendingPlanChange(id) {
      await run("UPDATE billing_plan_changes SET status = 'closed' WHERE id = ? AND status = 'pending'", id);
    },
    async setPlanChangePayment(id, fields) {
      const cols = Object.entries(fields).filter(([, v]) => v !== undefined);
      await run(`UPDATE billing_plan_changes SET ${cols.map(([k]) => `${k} = ?`).join(", ")} WHERE id = ?`, ...cols.map(([, v]) => v), id);
    },
    async beginSubscriptionUpgrade(input) {
      return beginSubscriptionUpgrade(await getD1(), input);
    },
    async applyNativeUpgrade(input) {
      await applyNativeSubscriptionUpgrade(await getD1(), input);
    },

    async eventProcessed(provider, eventId) {
      return !!(await q("SELECT 1 AS x FROM billing_webhook_events WHERE provider = ? AND event_id = ?", provider, eventId));
    },
    async markEventProcessed(provider, eventId, eventType) {
      await run("INSERT INTO billing_webhook_events (provider, event_id, event_type, processed_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING", provider, eventId, eventType, new Date().toISOString());
    },

    async beginTopupCheckout(provider, userId, quantity) {
      return beginTopupCheckout(await getD1(), provider, userId, quantity);
    },
    async topup(id) {
      return q("SELECT id, user_id, provider, quantity, amount_cents, status, session_id, checkout_url FROM billing_topups WHERE id = ?", id);
    },
    async setTopupSession(id, sessionId, url) {
      await run("UPDATE billing_topups SET session_id = ?, checkout_url = ? WHERE id = ?", sessionId, url, id);
    },
    async closePendingTopup(id) {
      await run("UPDATE billing_topups SET status = 'closed' WHERE id = ? AND status = 'pending'", id);
    },
    async closeUnsessionedTopup(id) {
      await run("UPDATE billing_topups SET status = 'closed' WHERE id = ? AND session_id IS NULL AND status IN ('pending', 'superseded')", id);
    },
    async closeOpenTopup(id) {
      await run("UPDATE billing_topups SET status = 'closed' WHERE id = ? AND status IN ('pending', 'superseded')", id);
    },
    async recentOpenTopups(provider, userId, sinceIso, limit) {
      return all(
        `SELECT id, session_id, status FROM billing_topups WHERE provider = ? AND user_id = ? AND status IN ('pending', 'superseded')
           AND session_id IS NOT NULL AND created_at >= ? ORDER BY created_at DESC LIMIT ?`,
        provider, userId, sinceIso, limit,
      );
    },
    async grantTopup(input) {
      return grantTopupCredits(await getD1(), input);
    },
    async topupState(userId) {
      return getTopupState(await getD1(), userId);
    },

    async billingAccess(userId) {
      const a = await getBillingAccess(await getD1(), userId);
      return { ...a, interval: (a.interval ?? null) as "monthly" | "yearly" | null };
    },
  };
}
