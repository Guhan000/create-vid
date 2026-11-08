import "server-only";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { keepAlive } from "@/lib/analytics/keep-alive";
import { captureServerEvent } from "@/lib/analytics/server-capture";
import type { BillingInterval, BillingPlanId } from "../credits";
import { dodoClient, dodoConfig, dodoProduct, dodoProducts } from "./config";
import { validatePaidCycle, validateProduct } from "./validation";
import { retrieveSubscription, recordPaymentState, syncSubscription } from "./subscription";
import { applyUpgradePayment } from "./upgrades";
import { safeDodoUrl } from "./urls";
import type { UnwrapWebhookEvent } from "dodopayments/resources/webhooks/webhooks";

async function customerForUser(user: { id: string; email?: string }) {
  const { provider } = dodoConfig();
  const db = createAdminClient();
  const { data: existing, error } = await db.from("billing_customers").select("customer_id").eq("provider", provider).eq("user_id", user.id).maybeSingle();
  if (error) throw error;
  if (existing) return existing.customer_id;
  if (!user.email) throw new Error("A verified email is required for checkout.");
  const created = await dodoClient().customers.create({ email: user.email, name: user.email, metadata: { user_id: user.id } }, {
    idempotencyKey: `customer:${provider}:${user.id}`,
  });
  const { error: writeError } = await db.from("billing_customers").upsert({ provider, user_id: user.id, customer_id: created.customer_id }, { onConflict: "provider,user_id", ignoreDuplicates: true });
  if (writeError) throw writeError;
  // A competing request may have stored the canonical mapping first.
  const { data, error: readError } = await db.from("billing_customers").select("customer_id").eq("provider", provider).eq("user_id", user.id).single();
  if (readError) throw readError;
  return data.customer_id;
}

export async function createDodoCheckout(user: { id: string; email?: string }, planId: BillingPlanId, interval: BillingInterval, retry = false): Promise<string> {
  const config = dodoConfig(), client = dodoClient(), mapping = dodoProduct(planId, interval);
  validateProduct(await client.products.retrieve(mapping.productId), mapping);
  const customerId = await customerForUser(user);
  // Provider is authoritative for pending/on-hold subscriptions as well as paid ones.
  for await (const subscription of client.subscriptions.list({ customer_id: customerId })) {
    if (!["cancelled", "failed", "expired"].includes(subscription.status)) {
      throw new Error("You already have a subscription. Use Manage billing to review it.");
    }
  }
  const db = createAdminClient();
  const { data: attempt, error } = await db.rpc("begin_billing_checkout", { p_provider: config.provider, p_user_id: user.id, p_product_id: mapping.productId });
  if (error) throw new Error(error.message);
  // Supabase composite RPCs return the row as JSON; no browser-supplied customer IDs.
  if (attempt.checkout_url && attempt.session_id) {
    const state = await client.checkoutSessions.retrieve(attempt.session_id);
    if (state.payment_status === "succeeded" || state.payment_status === "processing") {
      throw new Error("Your payment is being confirmed. Return to billing shortly.");
    }
    if (state.payment_status === "failed" || state.payment_status === "cancelled") {
      await db.from("billing_checkout_attempts").update({ expires_at: new Date(0).toISOString() })
        .eq("provider", config.provider).eq("user_id", user.id).eq("request_id", attempt.request_id).throwOnError();
      if (retry) throw new Error("Checkout state changed. Please try again.");
      return createDodoCheckout(user, planId, interval, true);
    }
    return safeDodoUrl(attempt.checkout_url);
  }
  const datafastVisitorId = (await cookies()).get("datafast_visitor_id")?.value;
  const session = await client.checkoutSessions.create({
    product_cart: [{ product_id: mapping.productId, quantity: 1 }],
    customer: { customer_id: customerId },
    billing_currency: "USD",
    subscription_data: { trial_period_days: 0 },
    feature_flags: { allow_currency_selection: false, allow_discount_code: false, allow_customer_editing_email: false },
    metadata: {
      user_id: user.id,
      plan_id: planId,
      billing_interval: interval,
      ...(datafastVisitorId ? { datafast_visitor_id: datafastVisitorId } : {}),
    },
    return_url: `${config.origin}/dashboard/billing?billing=confirming`,
    cancel_url: `${config.origin}/dashboard/billing?billing=cancelled`,
  }, { idempotencyKey: `checkout:${attempt.request_id}` });
  if (!session.checkout_url) throw new Error("Dodo did not return a hosted checkout URL.");
  const url = safeDodoUrl(session.checkout_url);
  await db.from("billing_checkout_attempts").update({ session_id: session.session_id, checkout_url: url })
    .eq("provider", config.provider).eq("user_id", user.id).eq("request_id", attempt.request_id).throwOnError();
  return url;
}

export async function createDodoPortal(userId: string) {
  const config = dodoConfig();
  const { data, error } = await createAdminClient().from("billing_customers").select("customer_id").eq("provider", config.provider).eq("user_id", userId).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("No billing account exists yet. Choose a subscription first.");
  const portal = await dodoClient().customers.customerPortal.create(data.customer_id, {
    send_email: false, return_url: `${config.origin}/dashboard/billing`,
  });
  return safeDodoUrl(portal.link);
}

export class ResumeSubscriptionError extends Error {}

/** Removes a scheduled cancellation from the signed-in user's existing
 * subscription. This does not create a checkout, charge immediately, or move
 * the provider's next billing date. */
export async function resumeDodoSubscription(userId: string) {
  const config = dodoConfig(), client = dodoClient(), db = createAdminClient();
  const { data: rows, error } = await db.from("billing_subscriptions")
    .select("subscription_id,status,cancel_at_period_end,period_end")
    .eq("provider", config.provider).eq("user_id", userId).eq("status", "active");
  if (error) throw error;
  const row = rows.toSorted((a, b) => Date.parse(b.period_end) - Date.parse(a.period_end))[0];
  if (!row) throw new ResumeSubscriptionError("No active subscription is available to resume.");

  const { subscription, userId: ownerId } = await retrieveSubscription(row.subscription_id);
  if (ownerId !== userId) throw new ResumeSubscriptionError("Subscription ownership could not be verified.");
  if (subscription.status !== "active") {
    throw new ResumeSubscriptionError("This subscription has already ended. Choose a new plan instead.");
  }
  if (!subscription.cancel_at_next_billing_date) return subscription;

  const resumed = await client.subscriptions.update(subscription.subscription_id, {
    cancel_at_next_billing_date: false,
  });
  const syncedUserId = await syncSubscription(resumed, new Date().toISOString());
  if (syncedUserId !== userId) throw new ResumeSubscriptionError("Subscription ownership could not be verified.");
  return resumed;
}

async function reversePayment(paymentId: string, reason: string) {
  const { error } = await createAdminClient().rpc("reverse_provider_payment", {
    p_provider: dodoConfig().provider, p_payment_id: paymentId, p_reason: reason,
  });
  if (error) throw error;
}

async function processPayment(paymentId: string) {
  const client = dodoClient(), { provider } = dodoConfig(), db = createAdminClient();
  const payment = await client.payments.retrieve(paymentId);
  if (payment.refund_status === "full") {
    await reversePayment(paymentId, "Full payment refund");
    return;
  }
  if (!payment.subscription_id || payment.is_update_payment_method) return;
  const { subscription, userId } = await retrieveSubscription(payment.subscription_id);
  if (await applyUpgradePayment(payment, subscription, userId)) {
    await recordPaymentState(subscription.subscription_id, payment.payment_id, payment.created_at, true);
    return;
  }
  const { data: existing, error: existingError } = await db.from("billing_paid_terms").select("id").eq("provider", provider).eq("payment_reference", paymentId).maybeSingle();
  if (existingError) throw existingError;
  if (existing) {
    await recordPaymentState(subscription.subscription_id, payment.payment_id, payment.created_at, true);
    return;
  }
  const mapping = dodoProducts().find(p => p.productId === subscription.product_id);
  if (!mapping?.productId) throw new Error("Unrecognized Dodo product; no credits granted.");
  const dates = validatePaidCycle(payment, subscription, { ...mapping, productId: mapping.productId });
  const { error } = await db.rpc("apply_provider_paid_term", {
    p_user_id: userId, p_provider: provider, p_payment_reference: paymentId,
    p_plan_id: mapping.planId, p_interval: mapping.interval,
    p_starts_at: dates.startsAt, p_ends_at: dates.endsAt,
  });
  if (error) throw error;
  await recordPaymentState(subscription.subscription_id, payment.payment_id, payment.created_at, true);
  // Analytics only: runs once per newly granted paid term (renewals included),
  // is not awaited and never throws, so billing is unaffected.
  keepAlive(captureServerEvent({
    distinctId: userId,
    event: "payment_succeeded",
    properties: {
      payment_id: payment.payment_id,
      plan_id: mapping.planId,
      billing_interval: mapping.interval,
      amount_minor: payment.total_amount,
      currency: String(payment.currency),
    },
  }));
}

export async function processDodoEvent(eventId: string, event: UnwrapWebhookEvent) {
  const config = dodoConfig(), client = dodoClient(), db = createAdminClient();
  const { data: processed, error } = await db.from("billing_webhook_events").select("event_id").eq("provider", config.provider).eq("event_id", eventId).maybeSingle();
  if (error) throw error;
  if (processed) return;
  if (event.type === "payment.succeeded") {
    await processPayment(event.data.payment_id);
  } else if (event.type === "payment.failed" || event.type === "payment.cancelled") {
    const payment = await client.payments.retrieve(event.data.payment_id);
    if (payment.status === "succeeded") await processPayment(payment.payment_id);
    else if (payment.subscription_id && !payment.is_update_payment_method) {
      await retrieveSubscription(payment.subscription_id);
      // An abandoned optional upgrade must not invalidate the original paid plan.
      if (!payment.metadata?.creatvid_upgrade_id && payment.status === "failed") {
        await recordPaymentState(payment.subscription_id, payment.payment_id, payment.created_at, false);
      }
    }
  } else if (event.type.startsWith("subscription.") && "subscription_id" in event.data && event.data.subscription_id) {
    const { subscription } = await retrieveSubscription(event.data.subscription_id);
    if (event.type === "subscription.renewed" || event.type === "subscription.active" || event.type === "subscription.plan_changed") {
      // Cross-check the actual payment. Active alone can precede the first charge.
      const payments = await client.payments.list({ subscription_id: subscription.subscription_id, status: "succeeded", page_size: 100 });
      const matches = payments.items.filter(p => p.status === "succeeded" && Date.parse(p.created_at) >= Date.parse(subscription.previous_billing_date) - 5 * 60_000 && Date.parse(p.created_at) < Date.parse(subscription.next_billing_date));
      // A plan change and its original paid cycle can both be in this period.
      // Process each independently; payment IDs and upgrade metadata deduplicate.
      for (const match of matches) await processPayment(match.payment_id);
      if (!matches.length && event.type === "subscription.renewed") throw new Error("Renewal payment not visible yet; retry webhook.");
    }
  } else if (event.type === "refund.succeeded") {
    const payment = await client.payments.retrieve(event.data.payment_id);
    if (payment.refund_status === "full") await reversePayment(payment.payment_id, "Full payment refund");
  } else if (event.type === "dispute.lost" || event.type === "dispute.accepted") {
    await reversePayment(event.data.payment_id, "Payment dispute lost or accepted");
  }
  // Mark only after success. Concurrent deliveries remain harmless because grants
  // and reversals are transactional/idempotent independently of this event log.
  await db.from("billing_webhook_events").upsert({ provider: config.provider, event_id: eventId, event_type: event.type }, {
    onConflict: "provider,event_id", ignoreDuplicates: true,
  }).throwOnError();
}

/** Reconcile only the signed-in user's mapped account. Safe to repeat after a
 * checkout return or delayed webhook; never initiates a provider charge. */
export async function reconcileDodoBilling(userId: string) {
  const db = createAdminClient(), { provider } = dodoConfig(), client = dodoClient();
  const { data: customer, error } = await db.from("billing_customers").select("customer_id")
    .eq("provider", provider).eq("user_id", userId).maybeSingle();
  if (error) throw error;
  if (!customer) return;
  const { data: subscriptions, error: subError } = await db.from("billing_subscriptions").select("subscription_id")
    .eq("provider", provider).eq("user_id", userId);
  if (subError) throw subError;
  for (const row of subscriptions) await retrieveSubscription(row.subscription_id);
  const { data: pending, error: pendingError } = await db.from("billing_plan_changes").select("*")
    .eq("provider", provider).eq("user_id", userId).eq("status", "pending");
  if (pendingError) throw pendingError;
  for (const request of pending) {
    if (!request.payment_id) continue;
    const payment = await client.payments.retrieve(request.payment_id);
    if (payment.customer.customer_id !== customer.customer_id || payment.subscription_id !== request.subscription_id) {
      throw new Error("Billing reconciliation ownership mismatch.");
    }
    if (payment.status === "succeeded") await processPayment(payment.payment_id);
    else if (payment.status === "failed" || payment.status === "cancelled") {
      await db.from("billing_plan_changes").update({ status: "closed" })
        .eq("id", request.id).eq("status", "pending").throwOnError();
    }
  }
}
