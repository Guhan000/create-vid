import { createAdminClient } from "@/lib/supabase/admin";
import type { BillingAccess } from "../access";
import type { TopupState } from "../topup";
import { BillingUserError, type BillingStore, type CheckoutAttempt, type PlanChange, type Topup } from "./types";

/**
 * Supabase billing store: the exact queries and RPCs the Dodo billing code
 * ran before the store existed (moved here unchanged), so the default backend
 * behaves the same.
 */
const db = () => createAdminClient();

export const supabaseBillingStore: BillingStore = {
  async customerId(provider, userId) {
    const { data, error } = await db().from("billing_customers").select("customer_id").eq("provider", provider).eq("user_id", userId).maybeSingle();
    if (error) throw error;
    return data?.customer_id ?? null;
  },
  async saveCustomer(provider, userId, customerId) {
    const { error } = await db().from("billing_customers").upsert({ provider, user_id: userId, customer_id: customerId }, { onConflict: "provider,user_id", ignoreDuplicates: true });
    if (error) throw error;
  },

  async beginCheckout(provider, userId, productId) {
    const { data, error } = await db().rpc("begin_billing_checkout", { p_provider: provider, p_user_id: userId, p_product_id: productId });
    if (error) throw new Error(error.message);
    return data as CheckoutAttempt;
  },
  async checkoutAttempt(provider, userId) {
    const { data, error } = await db().from("billing_checkout_attempts").select("request_id,product_id,session_id,checkout_url,expires_at")
      .eq("provider", provider).eq("user_id", userId).maybeSingle();
    if (error) throw error;
    return data;
  },
  async setCheckoutSession(provider, userId, requestId, sessionId, url) {
    await db().from("billing_checkout_attempts").update({ session_id: sessionId, checkout_url: url })
      .eq("provider", provider).eq("user_id", userId).eq("request_id", requestId).throwOnError();
  },
  async expireCheckout(provider, userId, requestId) {
    await db().from("billing_checkout_attempts").update({ expires_at: new Date(0).toISOString() })
      .eq("provider", provider).eq("user_id", userId).eq("request_id", requestId).throwOnError();
  },

  async syncSubscription(snapshot) {
    const { data, error } = await db().rpc("sync_billing_subscription", { p_snapshot: snapshot });
    if (error) throw error;
    return data as string;
  },
  async recordPaymentState(provider, subscriptionId, paymentId, createdAt, success) {
    const { error } = await db().rpc("record_subscription_payment_state", {
      p_provider: provider, p_subscription_id: subscriptionId, p_payment_id: paymentId, p_created_at: createdAt, p_success: success,
    });
    if (error) throw error;
  },
  async subscriptions(provider, userId, filter = {}) {
    let q = db().from("billing_subscriptions").select("subscription_id,status,cancel_at_period_end,period_end").eq("provider", provider).eq("user_id", userId);
    if (filter.status) q = q.eq("status", filter.status);
    if (filter.open) q = q.not("status", "in", "(cancelled,expired,failed)");
    const { data, error } = await q;
    if (error) throw error;
    return data;
  },

  async paidTermIdByPayment(provider, paymentReference) {
    const { data, error } = await db().from("billing_paid_terms").select("id").eq("provider", provider).eq("payment_reference", paymentReference).maybeSingle();
    if (error) throw error;
    return data?.id ?? null;
  },
  async paidTerm(id) {
    const { data, error } = await db().from("billing_paid_terms").select("*").eq("id", id).single();
    if (error) throw error;
    return data;
  },
  async applyProviderPaidTerm(input) {
    const { data, error } = await db().rpc("apply_provider_paid_term", {
      p_user_id: input.userId, p_provider: input.provider, p_payment_reference: input.paymentReference,
      p_plan_id: input.planId, p_interval: input.interval, p_starts_at: input.startsAt, p_ends_at: input.endsAt,
    });
    if (error) throw error;
    return (data as string | null) ?? null;
  },
  async reversePayment(provider, paymentId, reason) {
    const { error } = await db().rpc("reverse_provider_payment", { p_provider: provider, p_payment_id: paymentId, p_reason: reason });
    if (error) throw error;
  },
  async paymentReversed(provider, paymentId) {
    const { data, error } = await db().from("billing_payment_reversals").select("payment_id").eq("provider", provider).eq("payment_id", paymentId).maybeSingle();
    if (error) throw error;
    return !!data;
  },

  async pendingPlanChange(provider, subscriptionId, userId) {
    const { data, error } = await db().from("billing_plan_changes").select("*")
      .eq("provider", provider).eq("subscription_id", subscriptionId).eq("user_id", userId).eq("status", "pending").maybeSingle();
    if (error) throw error;
    return data as PlanChange | null;
  },
  async pendingPlanChanges(provider, userId) {
    const { data, error } = await db().from("billing_plan_changes").select("*").eq("provider", provider).eq("user_id", userId).eq("status", "pending");
    if (error) throw error;
    return data as PlanChange[];
  },
  async planChange(id, provider) {
    const { data, error } = await db().from("billing_plan_changes").select("*").eq("id", id).eq("provider", provider).single();
    if (error) throw error;
    return data as PlanChange;
  },
  async closePendingPlanChange(id) {
    await db().from("billing_plan_changes").update({ status: "closed" }).eq("id", id).eq("status", "pending").throwOnError();
  },
  async setPlanChangePayment(id, fields) {
    await db().from("billing_plan_changes").update(fields).eq("id", id).throwOnError();
  },
  async beginSubscriptionUpgrade(input) {
    const { data, error } = await db().rpc("begin_subscription_upgrade", {
      p_provider: input.provider, p_subscription_id: input.subscriptionId, p_user_id: input.userId,
      p_plan_id: input.planId, p_interval: input.interval, p_product_id: input.productId,
    });
    if (error) throw new BillingUserError(error.message);
    return data as PlanChange;
  },
  async applyNativeUpgrade(input) {
    const { error } = await db().rpc("apply_native_subscription_upgrade", {
      p_request_id: input.requestId, p_payment_id: input.paymentId, p_amount: input.amount,
      p_starts_at: input.startsAt, p_ends_at: input.endsAt,
    });
    if (error) throw error;
  },

  async eventProcessed(provider, eventId) {
    const { data, error } = await db().from("billing_webhook_events").select("event_id").eq("provider", provider).eq("event_id", eventId).maybeSingle();
    if (error) throw error;
    return !!data;
  },
  async markEventProcessed(provider, eventId, eventType) {
    await db().from("billing_webhook_events").upsert({ provider, event_id: eventId, event_type: eventType }, {
      onConflict: "provider,event_id", ignoreDuplicates: true,
    }).throwOnError();
  },

  async beginTopupCheckout(provider, userId, quantity) {
    const { data, error } = await db().rpc("begin_topup_checkout", { p_provider: provider, p_user_id: userId, p_quantity: quantity });
    // P0001 = a raise from begin_topup_checkout; those messages are written for users.
    if (error) throw error.code === "P0001" ? new BillingUserError(error.message) : new Error(error.message);
    return data as Topup;
  },
  async topup(id) {
    const { data, error } = await db().from("billing_topups").select("id,user_id,provider,quantity,amount_cents,status,session_id,checkout_url").eq("id", id).maybeSingle();
    if (error) throw error;
    return data;
  },
  async setTopupSession(id, sessionId, url) {
    await db().from("billing_topups").update({ session_id: sessionId, checkout_url: url }).eq("id", id).throwOnError();
  },
  async closePendingTopup(id) {
    await db().from("billing_topups").update({ status: "closed" }).eq("id", id).eq("status", "pending").throwOnError();
  },
  async closeUnsessionedTopup(id) {
    await db().from("billing_topups").update({ status: "closed" })
      .eq("id", id).is("session_id", null).in("status", ["pending", "superseded"]);
  },
  async closeOpenTopup(id) {
    await db().from("billing_topups").update({ status: "closed" }).eq("id", id).in("status", ["pending", "superseded"]).throwOnError();
  },
  async recentOpenTopups(provider, userId, sinceIso, limit) {
    const { data, error } = await db().from("billing_topups").select("id,session_id,status")
      .eq("provider", provider).eq("user_id", userId).in("status", ["pending", "superseded"])
      .not("session_id", "is", null).gte("created_at", sinceIso)
      .order("created_at", { ascending: false }).limit(limit);
    if (error) throw error;
    return data;
  },
  async grantTopup(input) {
    const { data, error } = await db().rpc("grant_topup_credits", {
      p_provider: input.provider, p_payment_id: input.paymentId, p_topup_id: input.topupId, p_user_id: input.userId,
      p_quantity: input.quantity, p_amount_cents: input.amountCents,
    });
    if (error) throw error;
    return data as string;
  },
  async topupState(userId) {
    const { data, error } = await db().rpc("get_topup_state", { p_user_id: userId });
    if (error) throw new Error("Could not read top-up availability.");
    return data as TopupState;
  },

  async billingAccess(userId) {
    const { data, error } = await db().rpc("get_billing_access", { p_user_id: userId });
    if (error) throw new Error("Could not read subscription access.");
    return data as BillingAccess;
  },
};
