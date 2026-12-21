import "server-only";
import type { Subscription } from "dodopayments/resources/subscriptions";
import { createAdminClient } from "@/lib/supabase/admin";
import * as billingDb from "@/lib/db/billing";
import { dodoClient, dodoConfig, dodoProducts } from "./config";

export async function syncSubscription(subscription: Subscription, observedAt: string) {
  const mapping = dodoProducts().find(p => p.productId === subscription.product_id);
  const { data, error } = await billingDb.syncBillingSubscription(createAdminClient(), { p_snapshot: {
    provider: dodoConfig().provider, subscription_id: subscription.subscription_id,
    customer_id: subscription.customer.customer_id, product_id: subscription.product_id, status: subscription.status,
    cancel_at_period_end: subscription.cancel_at_next_billing_date, period_start: subscription.previous_billing_date,
    period_end: subscription.next_billing_date, observed_at: observedAt,
    plan_id: mapping?.planId ?? null, billing_interval: mapping?.interval ?? null,
  } });
  if (error) throw error;
  return data;
}

export async function retrieveSubscription(subscriptionId: string) {
  const observedAt = new Date().toISOString();
  const subscription = await dodoClient().subscriptions.retrieve(subscriptionId);
  const userId = await syncSubscription(subscription, observedAt);
  return { subscription, userId };
}

export async function recordPaymentState(subscriptionId: string, paymentId: string, createdAt: string, success: boolean) {
  const { error } = await billingDb.recordSubscriptionPaymentState(createAdminClient(), {
    p_provider: dodoConfig().provider, p_subscription_id: subscriptionId,
    p_payment_id: paymentId, p_created_at: createdAt, p_success: success,
  });
  if (error) throw error;
}
