import type { BillingAccess } from "../access";
import type { TopupState } from "../topup";

/**
 * Every database operation the Dodo billing flow needs. Two implementations:
 * Supabase (today, unchanged queries) and D1 (Studio). The orchestration in
 * lib/billing/dodo/* is shared and never touches a database client directly.
 *
 * Errors: a refusal meant for the customer is thrown as BillingUserError
 * (Postgres raised those as P0001); anything else is a plain Error.
 */
export class BillingUserError extends Error {}

export type CheckoutAttempt = { request_id: string; product_id: string; session_id: string | null; checkout_url: string | null; expires_at: string };
export type SubscriptionRef = { subscription_id: string; status: string; cancel_at_period_end: boolean; period_end: string };
export type PaidTerm = { id: string; plan_id: string; billing_interval: string; ends_at: string; revoked_at: string | null };
export type PlanChange = {
  id: string; provider: string; subscription_id: string; user_id: string; term_id: string; from_plan_id: string; to_plan_id: string;
  product_id: string; billing_interval: "monthly" | "yearly"; amount: number; status: string; payment_id: string | null;
  payment_url: string | null; expires_at: string; created_at: string;
};
export type Topup = {
  id: string; provider: string; user_id: string; quantity: number; amount_cents: number; status: string;
  session_id: string | null; checkout_url: string | null;
};
export type SubscriptionSnapshot = {
  provider: string; subscription_id: string; customer_id: string; product_id: string; status: string;
  cancel_at_period_end: boolean; period_start: string; period_end: string; observed_at: string;
  plan_id: string | null; billing_interval: string | null;
};

export interface BillingStore {
  // customers
  customerId(provider: string, userId: string): Promise<string | null>;
  /** Insert if absent (a competing request may already have stored one). */
  saveCustomer(provider: string, userId: string, customerId: string): Promise<void>;

  // plan checkout
  beginCheckout(provider: string, userId: string, productId: string): Promise<CheckoutAttempt>;
  checkoutAttempt(provider: string, userId: string): Promise<CheckoutAttempt | null>;
  setCheckoutSession(provider: string, userId: string, requestId: string, sessionId: string, url: string): Promise<void>;
  expireCheckout(provider: string, userId: string, requestId: string): Promise<void>;

  // subscriptions
  syncSubscription(snapshot: SubscriptionSnapshot): Promise<string>;
  recordPaymentState(provider: string, subscriptionId: string, paymentId: string, createdAt: string, success: boolean): Promise<void>;
  /** status: exact match; "open": not cancelled/expired/failed. */
  subscriptions(provider: string, userId: string, filter?: { status?: string; open?: boolean }): Promise<SubscriptionRef[]>;

  // paid terms and payments
  paidTermIdByPayment(provider: string, paymentReference: string): Promise<string | null>;
  paidTerm(id: string): Promise<PaidTerm>;
  applyProviderPaidTerm(input: { userId: string; provider: string; paymentReference: string; planId: string; interval: string; startsAt: string; endsAt: string }): Promise<string | null>;
  reversePayment(provider: string, paymentId: string, reason: string): Promise<void>;
  paymentReversed(provider: string, paymentId: string): Promise<boolean>;

  // upgrades
  pendingPlanChange(provider: string, subscriptionId: string, userId: string): Promise<PlanChange | null>;
  pendingPlanChanges(provider: string, userId: string): Promise<PlanChange[]>;
  planChange(id: string, provider: string): Promise<PlanChange>;
  closePendingPlanChange(id: string): Promise<void>;
  setPlanChangePayment(id: string, fields: { payment_id: string; payment_url?: string; expires_at?: string }): Promise<void>;
  beginSubscriptionUpgrade(input: { provider: string; subscriptionId: string; userId: string; planId: string; interval: string; productId: string }): Promise<PlanChange>;
  applyNativeUpgrade(input: { requestId: string; paymentId: string; amount: number; startsAt: string; endsAt: string }): Promise<void>;

  // webhook log
  eventProcessed(provider: string, eventId: string): Promise<boolean>;
  markEventProcessed(provider: string, eventId: string, eventType: string): Promise<void>;

  // top-ups
  beginTopupCheckout(provider: string, userId: string, quantity: number): Promise<Topup>;
  topup(id: string): Promise<Topup | null>;
  setTopupSession(id: string, sessionId: string, url: string): Promise<void>;
  /** Close if still pending. */
  closePendingTopup(id: string): Promise<void>;
  /** Close a checkout that never got a session (nothing payable). */
  closeUnsessionedTopup(id: string): Promise<void>;
  /** Close if pending or superseded. */
  closeOpenTopup(id: string): Promise<void>;
  recentOpenTopups(provider: string, userId: string, sinceIso: string, limit: number): Promise<{ id: string; session_id: string | null; status: string }[]>;
  grantTopup(input: { provider: string; paymentId: string; topupId: string; userId: string; quantity: number; amountCents: number }): Promise<string>;
  topupState(userId: string): Promise<TopupState>;

  // access
  billingAccess(userId: string): Promise<BillingAccess>;
}
