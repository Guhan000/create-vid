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
  if (![start, end, paidAt].every(Number.isFinite) || start >= end || paidAt < start - PAYMENT_SLACK_MS || paidAt >= end) {
    throw new Error("Payment cannot be safely matched to this billing period; replay or reconcile it.");
  }
  const months = mapping.interval === "monthly" ? 1 : 12;
  // Normal renewal: Dodo's billing window is exactly one interval.
  if (termMatchesInterval(start, end, months)) return paidTerm(start, end);
  // Recovered on-hold renewal: Dodo keeps the failed period's start but moves
  // the next bill to one interval after the late payment, so the window is
  // longer than one interval (e.g. Nov 17 -> Jan 3 after a Dec 3 retry). That
  // payment pays for the interval ending at the next bill, which must begin
  // at the payment. Anything else stays rejected.
  if (end > addCalendarMonthsUtc(start, months) + DAY_MS) {
    for (const recoveredStart of [addCalendarMonthsUtc(end, -months), paidAt]) {
      if (recoveredStart > start && termMatchesInterval(recoveredStart, end, months)
        && paidAt >= recoveredStart - PAYMENT_SLACK_MS && paidAt - recoveredStart <= DAY_MS) {
        return paidTerm(recoveredStart, end);
      }
    }
  }
  throw new Error("Payment cannot be safely matched to one billing interval; replay or reconcile it.");
}

const PAYMENT_SLACK_MS = 5 * 60_000;
const DAY_MS = 86_400_000;

function paidTerm(start: number, end: number) {
  return { startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString() };
}

/**
 * Same arithmetic as Postgres `timestamptz + make_interval(months => n)` in
 * UTC (record_paid_credit_term sets timezone UTC): the day clamps to the
 * target month's last day, e.g. Jan 31 + 1 month = Feb 28.
 */
export function addCalendarMonthsUtc(ms: number, months: number): number {
  const d = new Date(ms);
  const month = d.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), month + 1, 0)).getUTCDate();
  return Date.UTC(d.getUTCFullYear(), month, Math.min(d.getUTCDate(), lastDay),
    d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds());
}

/** The paid-term check in record_paid_credit_term: one interval, within one day. */
function termMatchesInterval(start: number, end: number, months: number): boolean {
  return Math.abs(end - addCalendarMonthsUtc(start, months)) <= DAY_MS;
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

/** The configured one-time top-up product: $50 USD, tax added on top, no
 * pay-what-you-want, regional pricing or discount. */
export function validateTopupProduct(product: Product, productId: string, unitAmount: number) {
  const price = product.price;
  if (product.product_id !== productId || price.type !== "one_time_price" || price.currency !== "USD" ||
    price.price !== unitAmount || price.tax_inclusive || price.pay_what_you_want || price.purchasing_power_parity ||
    (price.discount_bps ?? price.discount ?? 0) !== 0) {
    throw new Error("Dodo top-up product must be a $50 USD one-time price with tax added, no pay-what-you-want, regional pricing or discount.");
  }
}

export type TopupCheckoutRow = { id: string; user_id: string; quantity: number; amount_cents: number };

/** Credits are derived from the verified product quantity, never from metadata. */
export function validateTopupPayment(
  payment: Payment, row: TopupCheckoutRow, expected: { productId: string; unitAmount: number; customerId: string; maxUnits: number },
): { quantity: number; amountCents: number } {
  const cart = payment.product_cart ?? [];
  const item = cart.length === 1 ? cart[0] : null;
  const quantity = item?.quantity;
  if (payment.status !== "succeeded" || payment.refund_status === "full" ||
    payment.subscription_id || (payment.subscription_ids ?? []).length || payment.is_update_payment_method ||
    payment.is_multi_subscription || !item || item.product_id !== expected.productId ||
    typeof quantity !== "number" || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > expected.maxUnits ||
    quantity !== row.quantity || payment.currency !== "USD" ||
    payment.total_amount - (payment.tax ?? 0) !== expected.unitAmount * quantity ||
    row.amount_cents !== expected.unitAmount * quantity ||
    payment.customer.customer_id !== expected.customerId ||
    payment.metadata?.creatvid_topup_id !== row.id) {
    throw new Error("Payment does not match a verified credit top-up.");
  }
  return { quantity, amountCents: expected.unitAmount * quantity };
}
