import "server-only";
import type { Payment } from "dodopayments/resources/payments";
import type { Subscription } from "dodopayments/resources/subscriptions";
import { createAdminClient } from "@/lib/supabase/admin";
import { type BillingInterval, type BillingPlanId } from "../credits";
import { upgradeOffer } from "../upgrade-policy";
import { dodoClient, dodoConfig, dodoProduct, dodoProducts } from "./config";
import { validateProduct, validateUpgradePayment } from "./validation";
import { retrieveSubscription } from "./subscription";
import { safeDodoUrl } from "./urls";

export class UpgradeError extends Error {}

export async function createUpgradeCheckout(userId: string, planId: BillingPlanId, interval: BillingInterval) {
  const { provider } = dodoConfig(), db = createAdminClient(), client = dodoClient();
  const { data: rows, error } = await db.from("billing_subscriptions").select("subscription_id")
    .eq("provider", provider).eq("user_id", userId).not("status", "in", "(cancelled,expired,failed)");
  if (error) throw error;
  if (rows.length !== 1) throw new UpgradeError("Open Manage billing to review your subscription before upgrading.");
  const { subscription } = await retrieveSubscription(rows[0].subscription_id);
  // Resume the existing request before comparing provider tiers: the provider
  // can already show the new tier while its payment webhook is still processing.
  const { data: pending, error: pendingError } = await db.from("billing_plan_changes").select("*")
    .eq("provider", provider).eq("subscription_id", subscription.subscription_id).eq("user_id", userId)
    .eq("status", "pending").maybeSingle();
  if (pendingError) throw pendingError;
  if (pending) {
    if (pending.to_plan_id !== planId || pending.billing_interval !== interval) {
      throw new UpgradeError("Complete your pending upgrade before selecting another plan.");
    }
    if (pending.payment_id) {
      const payment = await client.payments.retrieve(pending.payment_id);
      if (payment.status === "succeeded") return `${dodoConfig().origin}/dashboard/billing?billing=confirming&upgrade=${planId}`;
      if (Date.parse(pending.expires_at) <= Date.now()) {
        if (payment.status === "failed" || payment.status === "cancelled") {
          await db.from("billing_plan_changes").update({ status: "closed" }).eq("id", pending.id).eq("status", "pending").throwOnError();
        }
        throw new UpgradeError("This upgrade payment expired. Refresh billing and try again, or review it in Manage billing.");
      }
      if (pending.payment_url) return safeDodoUrl(pending.payment_url);
    }
  }
  if (subscription.status !== "active" || subscription.cancel_at_next_billing_date) {
    throw new UpgradeError("Your subscription must be active and renewing before you upgrade. Open Manage billing.");
  }
  const currentMapping = dodoProducts().find(p => p.productId === subscription.product_id);
  const mapping = dodoProduct(planId, interval);
  if (!currentMapping) throw new UpgradeError("Your current plan needs billing support before it can be upgraded.");
  let offer;
  try { offer = upgradeOffer(currentMapping.planId, planId, currentMapping.interval, interval); }
  catch (cause) { throw new UpgradeError(cause instanceof Error ? cause.message : "Invalid upgrade."); }
  if (subscription.quantity !== 1 || subscription.addons.length || subscription.on_demand ||
      subscription.recurring_pre_tax_amount !== currentMapping.amount || subscription.currency !== "USD") {
    throw new UpgradeError("This subscription needs billing support before it can be upgraded.");
  }
  validateProduct(await client.products.retrieve(mapping.productId), mapping);
  const { data: request, error: beginError } = await db.rpc("begin_subscription_upgrade", {
    p_provider: provider, p_subscription_id: subscription.subscription_id, p_user_id: userId,
    p_plan_id: planId, p_interval: interval, p_product_id: mapping.productId,
  });
  if (beginError) throw new UpgradeError(beginError.message);
  if (request.amount !== offer.amount) throw new Error("Upgrade price configuration does not match the database.");
  if (request.payment_url && request.payment_id) {
    const payment = await client.payments.retrieve(request.payment_id);
    if (payment.status === "succeeded") return `${dodoConfig().origin}/dashboard/billing?billing=confirming&upgrade=${planId}`;
    if (Date.parse(request.expires_at) <= Date.now()) {
      if (payment.status === "failed" || payment.status === "cancelled") {
        await db.from("billing_plan_changes").update({ status: "closed" }).eq("id", request.id).eq("status", "pending").throwOnError();
      }
      throw new UpgradeError("This upgrade payment expired. Refresh billing and try again, or review it in Manage billing.");
    }
    return safeDodoUrl(request.payment_url);
  }
  // Do not recreate an ambiguous provider request after its idempotency window.
  if (Date.parse(request.expires_at) <= Date.now()) throw new UpgradeError("This upgrade needs reconciliation. Contact billing support.");
  let change;
  try {
    change = await client.subscriptions.changePlan(subscription.subscription_id, {
      product_id: mapping.productId, quantity: 1, proration_billing_mode: "difference_immediately",
      effective_at: "immediately", on_payment_failure: "prevent_change", collect_via_payment_link: true,
      discount_codes: [], metadata: { creatvid_upgrade_id: request.id },
    }, { idempotencyKey: `upgrade:${request.id}` });
  } catch (cause) {
    // A definitive validation rejection cannot have charged the customer. A timeout
    // stays pending and retries with the SAME idempotency key.
    if (cause && typeof cause === "object" && "status" in cause && [400, 401, 403, 404, 422].includes(Number(cause.status))) {
      await db.from("billing_plan_changes").update({ status: "closed" }).eq("id", request.id).eq("status", "pending").throwOnError();
    }
    throw cause;
  }
  if (!change.payment_id || !change.payment_link) throw new Error("Dodo did not return an upgrade payment link. Reconciliation required.");
  const url = safeDodoUrl(change.payment_link);
  const expires = change.expires_on && Date.parse(change.expires_on) < Date.parse(request.expires_at) ? change.expires_on : request.expires_at;
  await db.from("billing_plan_changes").update({ payment_id: change.payment_id, payment_url: url, expires_at: expires })
    .eq("id", request.id).throwOnError();
  return url;
}

export async function applyUpgradePayment(payment: Payment, subscription: Subscription, userId: string) {
  const requestId = payment.metadata?.creatvid_upgrade_id;
  if (typeof requestId !== "string") return false;
  const db = createAdminClient(), { provider } = dodoConfig();
  const { data: request, error } = await db.from("billing_plan_changes").select("*").eq("id", requestId).eq("provider", provider).single();
  if (error) throw error;
  const mapping = dodoProduct(request.to_plan_id as BillingPlanId, request.billing_interval);
  validateUpgradePayment(payment, subscription, request, mapping, userId);
  if (request.status === "applied") return true;
  const { data: term, error: termError } = await db.from("billing_paid_terms").select("*").eq("id", request.term_id).single();
  if (termError) throw termError;
  if (term.revoked_at || Date.parse(term.ends_at) <= Date.now()) throw new Error("Upgrade arrived outside its paid term; reconciliation required.");
  const { data: reversed, error: reversalError } = await db.from("billing_payment_reversals").select("payment_id")
    .eq("provider", provider).eq("payment_id", payment.payment_id).maybeSingle();
  if (reversalError) throw reversalError;
  if (reversed) throw new Error("Upgrade payment was reversed.");
  // Bind before granting so a simultaneous refund can find its funded term.
  await db.from("billing_plan_changes").update({ payment_id: payment.payment_id }).eq("id", request.id).throwOnError();
  // Follow the provider's native cycle. Never PATCH a paid renewal date back.
  const { error: applyError } = await db.rpc("apply_native_subscription_upgrade", {
    p_request_id: request.id, p_payment_id: payment.payment_id, p_amount: payment.total_amount - (payment.tax ?? 0),
    p_starts_at: subscription.previous_billing_date, p_ends_at: subscription.next_billing_date,
  });
  if (applyError) throw applyError;
  return true;
}
