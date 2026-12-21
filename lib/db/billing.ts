import type { DbClient, DbMany, DbMaybe, DbOne, DbRpc, DbWrite, Insert, Row, RpcArgs, Update } from "./client";

// Billing tables: billing_customers, billing_subscriptions, billing_checkout_attempts,
// billing_plan_changes, billing_paid_terms, billing_payment_reversals,
// billing_webhook_events, billing_topups. Each function is the exact query its
// caller used to run inline; it returns the same `{ data, error }` result.
// Functions documented "throws" use Supabase's throwOnError.

type Customer = Row<"billing_customers">;
type Subscription = Row<"billing_subscriptions">;
type CheckoutAttempt = Row<"billing_checkout_attempts">;
type PlanChange = Row<"billing_plan_changes">;
type Topup = Row<"billing_topups">;

// ── billing_customers ────────────────────────────────────────────────────────

export async function getBillingCustomerId(db: DbClient, provider: string, userId: string): Promise<DbMaybe<Pick<Customer, "customer_id">>> {
  return db.from("billing_customers").select("customer_id").eq("provider", provider).eq("user_id", userId).maybeSingle();
}

/** Like getBillingCustomerId, but an error when the row is missing (`.single()`). */
export async function requireBillingCustomerId(db: DbClient, provider: string, userId: string): Promise<DbOne<Pick<Customer, "customer_id">>> {
  return db.from("billing_customers").select("customer_id").eq("provider", provider).eq("user_id", userId).single();
}

/** First mapping wins: a competing insert is ignored, not overwritten. */
export async function insertBillingCustomerIfMissing(db: DbClient, row: Insert<"billing_customers">): Promise<DbWrite> {
  return db.from("billing_customers").upsert(row, { onConflict: "provider,user_id", ignoreDuplicates: true });
}

// ── billing_subscriptions ────────────────────────────────────────────────────

export async function listSubscriptionIds(db: DbClient, provider: string, userId: string): Promise<DbMany<Pick<Subscription, "subscription_id">>> {
  return db.from("billing_subscriptions").select("subscription_id").eq("provider", provider).eq("user_id", userId);
}

/** Subscriptions that are not cancelled, expired or failed. */
export async function listOpenSubscriptionIds(db: DbClient, provider: string, userId: string): Promise<DbMany<Pick<Subscription, "subscription_id">>> {
  return db.from("billing_subscriptions").select("subscription_id")
    .eq("provider", provider).eq("user_id", userId).not("status", "in", "(cancelled,expired,failed)");
}

export async function listOnHoldSubscriptions(db: DbClient, provider: string, userId: string): Promise<DbMany<Pick<Subscription, "subscription_id" | "period_end">>> {
  return db.from("billing_subscriptions").select("subscription_id,period_end")
    .eq("provider", provider).eq("user_id", userId).eq("status", "on_hold");
}

export async function listActiveSubscriptions(
  db: DbClient, provider: string, userId: string,
): Promise<DbMany<Pick<Subscription, "subscription_id" | "status" | "cancel_at_period_end" | "period_end">>> {
  return db.from("billing_subscriptions")
    .select("subscription_id,status,cancel_at_period_end,period_end")
    .eq("provider", provider).eq("user_id", userId).eq("status", "active");
}

export async function syncBillingSubscription(db: DbClient, args: RpcArgs<"sync_billing_subscription">): Promise<DbRpc<"sync_billing_subscription">> {
  return db.rpc("sync_billing_subscription", args);
}

export async function recordSubscriptionPaymentState(
  db: DbClient, args: RpcArgs<"record_subscription_payment_state">,
): Promise<DbRpc<"record_subscription_payment_state">> {
  return db.rpc("record_subscription_payment_state", args);
}

export async function getBillingAccess(db: DbClient, args: RpcArgs<"get_billing_access">): Promise<DbRpc<"get_billing_access">> {
  return db.rpc("get_billing_access", args);
}

// ── billing_checkout_attempts ────────────────────────────────────────────────

export async function beginBillingCheckout(db: DbClient, args: RpcArgs<"begin_billing_checkout">): Promise<DbRpc<"begin_billing_checkout">> {
  return db.rpc("begin_billing_checkout", args);
}

export async function getCheckoutAttemptState(
  db: DbClient, provider: string, userId: string,
): Promise<DbMaybe<Pick<CheckoutAttempt, "request_id" | "session_id" | "expires_at">>> {
  return db.from("billing_checkout_attempts").select("request_id,session_id,expires_at")
    .eq("provider", provider).eq("user_id", userId).maybeSingle();
}

export async function getCheckoutAttemptProduct(
  db: DbClient, provider: string, userId: string,
): Promise<DbMaybe<Pick<CheckoutAttempt, "product_id" | "session_id" | "expires_at">>> {
  return db.from("billing_checkout_attempts").select("product_id,session_id,expires_at")
    .eq("provider", provider).eq("user_id", userId).maybeSingle();
}

/** Throws on a database error. */
export async function updateCheckoutAttempt(
  db: DbClient,
  key: { provider: string; userId: string; requestId: string },
  patch: Update<"billing_checkout_attempts">,
): Promise<DbWrite> {
  return db.from("billing_checkout_attempts").update(patch)
    .eq("provider", key.provider).eq("user_id", key.userId).eq("request_id", key.requestId).throwOnError();
}

// ── billing_plan_changes ─────────────────────────────────────────────────────

export async function getPendingPlanChangeTarget(db: DbClient, provider: string, userId: string): Promise<DbMaybe<Pick<PlanChange, "to_plan_id">>> {
  return db.from("billing_plan_changes").select("to_plan_id")
    .eq("user_id", userId).eq("provider", provider).eq("status", "pending").maybeSingle();
}

export async function listPendingPlanChanges(db: DbClient, provider: string, userId: string): Promise<DbMany<PlanChange>> {
  return db.from("billing_plan_changes").select("*")
    .eq("provider", provider).eq("user_id", userId).eq("status", "pending");
}

export async function getPendingPlanChangeForSubscription(
  db: DbClient, provider: string, subscriptionId: string, userId: string,
): Promise<DbMaybe<PlanChange>> {
  return db.from("billing_plan_changes").select("*")
    .eq("provider", provider).eq("subscription_id", subscriptionId).eq("user_id", userId)
    .eq("status", "pending").maybeSingle();
}

export async function getPlanChange(db: DbClient, id: string, provider: string): Promise<DbOne<PlanChange>> {
  return db.from("billing_plan_changes").select("*").eq("id", id).eq("provider", provider).single();
}

/** Closes the request only while it is still pending. Throws on a database error. */
export async function closePendingPlanChange(db: DbClient, id: string): Promise<DbWrite> {
  return db.from("billing_plan_changes").update({ status: "closed" }).eq("id", id).eq("status", "pending").throwOnError();
}

/** Throws on a database error. */
export async function updatePlanChange(db: DbClient, id: string, patch: Update<"billing_plan_changes">): Promise<DbWrite> {
  return db.from("billing_plan_changes").update(patch).eq("id", id).throwOnError();
}

export async function beginSubscriptionUpgrade(db: DbClient, args: RpcArgs<"begin_subscription_upgrade">): Promise<DbRpc<"begin_subscription_upgrade">> {
  return db.rpc("begin_subscription_upgrade", args);
}

export async function applyNativeSubscriptionUpgrade(
  db: DbClient, args: RpcArgs<"apply_native_subscription_upgrade">,
): Promise<DbRpc<"apply_native_subscription_upgrade">> {
  return db.rpc("apply_native_subscription_upgrade", args);
}

// ── billing_paid_terms / billing_payment_reversals ───────────────────────────

export async function findPaidTermByPayment(db: DbClient, provider: string, paymentReference: string): Promise<DbMaybe<Pick<Row<"billing_paid_terms">, "id">>> {
  return db.from("billing_paid_terms").select("id").eq("provider", provider).eq("payment_reference", paymentReference).maybeSingle();
}

export async function getPaidTerm(db: DbClient, id: string): Promise<DbOne<Row<"billing_paid_terms">>> {
  return db.from("billing_paid_terms").select("*").eq("id", id).single();
}

export async function applyProviderPaidTerm(db: DbClient, args: RpcArgs<"apply_provider_paid_term">): Promise<DbRpc<"apply_provider_paid_term">> {
  return db.rpc("apply_provider_paid_term", args);
}

export async function reverseProviderPayment(db: DbClient, args: RpcArgs<"reverse_provider_payment">): Promise<DbRpc<"reverse_provider_payment">> {
  return db.rpc("reverse_provider_payment", args);
}

export async function findPaymentReversal(
  db: DbClient, provider: string, paymentId: string,
): Promise<DbMaybe<Pick<Row<"billing_payment_reversals">, "payment_id">>> {
  return db.from("billing_payment_reversals").select("payment_id")
    .eq("provider", provider).eq("payment_id", paymentId).maybeSingle();
}

// ── billing_webhook_events ───────────────────────────────────────────────────

export async function findWebhookEvent(db: DbClient, provider: string, eventId: string): Promise<DbMaybe<Pick<Row<"billing_webhook_events">, "event_id">>> {
  return db.from("billing_webhook_events").select("event_id").eq("provider", provider).eq("event_id", eventId).maybeSingle();
}

/** Idempotent; throws on a database error. */
export async function markWebhookEventProcessed(db: DbClient, row: Insert<"billing_webhook_events">): Promise<DbWrite> {
  return db.from("billing_webhook_events").upsert(row, {
    onConflict: "provider,event_id", ignoreDuplicates: true,
  }).throwOnError();
}

// ── billing_topups ───────────────────────────────────────────────────────────

export async function beginTopupCheckout(db: DbClient, args: RpcArgs<"begin_topup_checkout">): Promise<DbRpc<"begin_topup_checkout">> {
  return db.rpc("begin_topup_checkout", args);
}

export async function grantTopupCredits(db: DbClient, args: RpcArgs<"grant_topup_credits">): Promise<DbRpc<"grant_topup_credits">> {
  return db.rpc("grant_topup_credits", args);
}

export async function getTopupState(db: DbClient, args: RpcArgs<"get_topup_state">): Promise<DbRpc<"get_topup_state">> {
  return db.rpc("get_topup_state", args);
}

export async function getTopupForPayment(
  db: DbClient, topupId: string,
): Promise<DbMaybe<Pick<Topup, "id" | "user_id" | "provider" | "quantity" | "amount_cents">>> {
  return db.from("billing_topups")
    .select("id,user_id,provider,quantity,amount_cents").eq("id", topupId).maybeSingle();
}

/** Closes the top-up only while it is still pending. Throws on a database error. */
export async function closePendingTopup(db: DbClient, id: string): Promise<DbWrite> {
  return db.from("billing_topups").update({ status: "closed" })
    .eq("id", id).eq("status", "pending").throwOnError();
}

/** Throws on a database error. */
export async function updateTopup(db: DbClient, id: string, patch: Update<"billing_topups">): Promise<DbWrite> {
  return db.from("billing_topups").update(patch).eq("id", id).throwOnError();
}

/** Frees a top-up that never got a checkout session. Does not throw. */
export async function closeTopupWithoutSession(db: DbClient, id: string): Promise<DbWrite> {
  return db.from("billing_topups").update({ status: "closed" })
    .eq("id", id).is("session_id", null).in("status", ["pending", "superseded"]);
}

/** Throws on a database error. */
export async function closeOpenTopup(db: DbClient, id: string): Promise<DbWrite> {
  return db.from("billing_topups").update({ status: "closed" })
    .eq("id", id).in("status", ["pending", "superseded"]).throwOnError();
}

/** Recent open top-ups that have a checkout session, newest first, at most 5. */
export async function listRecentOpenTopups(
  db: DbClient, provider: string, userId: string, sinceIso: string,
): Promise<DbMany<Pick<Topup, "id" | "session_id" | "status">>> {
  return db.from("billing_topups").select("id,session_id,status")
    .eq("provider", provider).eq("user_id", userId).in("status", ["pending", "superseded"])
    .not("session_id", "is", null).gte("created_at", sinceIso)
    .order("created_at", { ascending: false }).limit(5);
}
