import "server-only";
import type { Payment } from "dodopayments/resources/payments";
import type { Subscription } from "dodopayments/resources/subscriptions";
import { billingStore, BillingUserError } from "../store";
import { type BillingInterval, type BillingPlanId } from "../credits";
import { upgradeOffer } from "../upgrade-policy";
import { dodoClient, dodoConfig, dodoProduct, dodoProducts } from "./config";
import { validateProduct, validateUpgradePayment } from "./validation";
import { retrieveSubscription } from "./subscription";
import { safeDodoUrl } from "./urls";

export class UpgradeError extends BillingUserError {}

export async function createUpgradeCheckout(userId: string, planId: BillingPlanId, interval: BillingInterval) {
  const { provider } = dodoConfig(), store = billingStore(), client = dodoClient();
  const rows = await store.subscriptions(provider, userId, { open: true });
  if (rows.length !== 1) throw new UpgradeError("Open Manage billing to review your subscription before upgrading.");
  const { subscription } = await retrieveSubscription(rows[0].subscription_id);
  // Resume the existing request before comparing provider tiers: the provider
  // can already show the new tier while its payment webhook is still processing.
  const pending = await store.pendingPlanChange(provider, subscription.subscription_id, userId);
  if (pending) {
    if (pending.to_plan_id !== planId || pending.billing_interval !== interval) {
      throw new UpgradeError("Complete your pending upgrade before selecting another plan.");
    }
    if (pending.payment_id) {
      const payment = await client.payments.retrieve(pending.payment_id);
      if (payment.status === "succeeded") return `${dodoConfig().origin}/dashboard/billing?billing=confirming&upgrade=${planId}`;
      if (Date.parse(pending.expires_at) <= Date.now()) {
        if (payment.status === "failed" || payment.status === "cancelled") {
          await store.closePendingPlanChange(pending.id);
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
  let request;
  try {
    request = await store.beginSubscriptionUpgrade({
      provider, subscriptionId: subscription.subscription_id, userId, planId, interval, productId: mapping.productId,
    });
  } catch (cause) { throw new UpgradeError(cause instanceof Error ? cause.message : "Could not start the upgrade."); }
  if (request.amount !== offer.amount) throw new Error("Upgrade price configuration does not match the database.");
  if (request.payment_url && request.payment_id) {
    const payment = await client.payments.retrieve(request.payment_id);
    if (payment.status === "succeeded") return `${dodoConfig().origin}/dashboard/billing?billing=confirming&upgrade=${planId}`;
    if (Date.parse(request.expires_at) <= Date.now()) {
      if (payment.status === "failed" || payment.status === "cancelled") {
        await store.closePendingPlanChange(request.id);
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
      await store.closePendingPlanChange(request.id);
    }
    throw cause;
  }
  if (!change.payment_id || !change.payment_link) throw new Error("Dodo did not return an upgrade payment link. Reconciliation required.");
  const url = safeDodoUrl(change.payment_link);
  const expires = change.expires_on && Date.parse(change.expires_on) < Date.parse(request.expires_at) ? change.expires_on : request.expires_at;
  await store.setPlanChangePayment(request.id, { payment_id: change.payment_id, payment_url: url, expires_at: expires });
  return url;
}

export async function applyUpgradePayment(payment: Payment, subscription: Subscription, userId: string) {
  const requestId = payment.metadata?.creatvid_upgrade_id;
  if (typeof requestId !== "string") return false;
  const store = billingStore(), { provider } = dodoConfig();
  const request = await store.planChange(requestId, provider);
  const mapping = dodoProduct(request.to_plan_id as BillingPlanId, request.billing_interval);
  validateUpgradePayment(payment, subscription, request, mapping, userId);
  if (request.status === "applied") return true;
  const term = await store.paidTerm(request.term_id);
  if (term.revoked_at || Date.parse(term.ends_at) <= Date.now()) throw new Error("Upgrade arrived outside its paid term; reconciliation required.");
  if (await store.paymentReversed(provider, payment.payment_id)) throw new Error("Upgrade payment was reversed.");
  // Bind before granting so a simultaneous refund can find its funded term.
  await store.setPlanChangePayment(request.id, { payment_id: payment.payment_id });
  // Follow the provider's native cycle. Never PATCH a paid renewal date back.
  await store.applyNativeUpgrade({
    requestId: request.id, paymentId: payment.payment_id, amount: payment.total_amount - (payment.tax ?? 0),
    startsAt: subscription.previous_billing_date, endsAt: subscription.next_billing_date,
  });
  return true;
}
