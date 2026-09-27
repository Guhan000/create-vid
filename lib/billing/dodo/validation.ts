import type { Payment } from "dodopayments/resources/payments";
import type { Subscription } from "dodopayments/resources/subscriptions";
import type { Product } from "dodopayments/resources/products/products";

export type ProductMapping = { productId: string; planId: string; interval: "monthly" | "yearly"; amount: number };
export function validateProduct(product: Product, mapping: ProductMapping) {
  const price = product.price;
  if (product.product_id !== mapping.productId || price.type !== "recurring_price" || price.currency !== "USD" ||
    price.price !== mapping.amount || price.payment_frequency_count !== 1 ||
    price.payment_frequency_interval.toLowerCase() !== (mapping.interval === "monthly" ? "month" : "year") ||
    (price.trial_period_days ?? 0) !== 0 || price.tax_inclusive || price.purchasing_power_parity ||
    (price.discount_bps ?? price.discount ?? 0) !== 0) {
    throw new Error("Dodo product must match the configured USD subscription price, interval, and no-trial policy.");
  }
}
export function validatePaidCycle(payment: Payment, subscription: Subscription, mapping: ProductMapping) {
  if (payment.status !== "succeeded" || payment.is_update_payment_method || payment.is_multi_subscription ||
    payment.subscription_id !== subscription.subscription_id || payment.customer.customer_id !== subscription.customer.customer_id ||
    subscription.product_id !== mapping.productId || subscription.quantity !== 1 || subscription.addons.length || subscription.on_demand ||
    subscription.trial_period_days !== 0 || subscription.currency !== "USD" || payment.currency !== "USD" ||
    subscription.tax_inclusive || subscription.recurring_pre_tax_amount !== mapping.amount ||
    payment.total_amount - (payment.tax ?? 0) !== mapping.amount || subscription.payment_frequency_count !== 1 ||
    subscription.payment_frequency_interval.toLowerCase() !== (mapping.interval === "monthly" ? "month" : "year")) {
    throw new Error("Payment does not match an eligible full-price subscription cycle.");
  }
  const start = Date.parse(subscription.previous_billing_date), end = Date.parse(subscription.next_billing_date);
  const paidAt = Date.parse(payment.created_at);
  // Dodo payments have no immutable service-period fields. Reject stale/ambiguous
  // payments rather than assigning an old charge to the subscription's latest period.
  if (![start, end, paidAt].every(Number.isFinite) || start >= end || paidAt < start - 5 * 60_000 || paidAt >= end) {
    throw new Error("Payment cannot be safely matched to this billing period; replay or reconcile it.");
  }
  return { startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString() };
}

export function validateUpgradePayment(
  payment: Payment, subscription: Subscription,
  request: { id: string; user_id: string; subscription_id: string; product_id: string; amount: number; payment_id: string | null; status: string; created_at: string; expires_at: string },
  mapping: ProductMapping, userId: string,
) {
  if (request.user_id !== userId || payment.status !== "succeeded" || payment.refund_status === "full" ||
    payment.is_update_payment_method || payment.is_multi_subscription ||
    payment.metadata?.creatvid_upgrade_id !== request.id ||
    payment.subscription_id !== request.subscription_id || subscription.subscription_id !== request.subscription_id ||
    payment.customer.customer_id !== subscription.customer.customer_id || payment.currency !== "USD" ||
    (request.payment_id !== null && request.payment_id !== payment.payment_id) ||
    payment.total_amount - (payment.tax ?? 0) !== request.amount) {
    throw new Error("Payment does not match the requested upgrade.");
  }
  // An already-applied payment remains valid after a later tier upgrade.
  if (request.status === "applied") return;
  if (request.status !== "pending" || subscription.product_id !== request.product_id || request.product_id !== mapping.productId ||
    subscription.quantity !== 1 || subscription.addons.length || subscription.on_demand ||
    subscription.currency !== "USD" || subscription.tax_inclusive || subscription.recurring_pre_tax_amount !== mapping.amount ||
    subscription.payment_frequency_count !== 1 || subscription.payment_frequency_interval.toLowerCase() !== (mapping.interval === "monthly" ? "month" : "year") ||
    !Number.isFinite(Date.parse(payment.created_at)) || Date.parse(payment.created_at) < Date.parse(request.created_at) - 5 * 60_000 ||
    Date.parse(payment.created_at) > Date.parse(request.expires_at)) {
    throw new Error("Upgrade payment requires reconciliation with the provider plan.");
  }
}
