import "server-only";
import { keepAlive } from "@/lib/analytics/keep-alive";
import { captureServerEvents } from "@/lib/analytics/server-capture";
import type { Payment } from "dodopayments/resources/payments";
import type { Subscription } from "dodopayments/resources/subscriptions";
import { dodoProducts } from "./config";

export type PaymentKind = "new" | "renewal" | "upgrade";

// A first charge lands minutes after its subscription is created; renewals come a cycle later.
const FIRST_PAYMENT_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Analytics only. Reports a paid term to PostHog as `payment_succeeded`.
 * Never throws and is not awaited, so billing is unaffected. Dodo can deliver
 * two webhooks for one payment at once; the payment-based event id and
 * timestamp make PostHog keep a single event.
 */
export function trackPaymentSucceeded(payment: Payment, subscription: Subscription, userId: string, upgrade: boolean): void {
  try {
    const mapping = dodoProducts().find((p) => p.productId === subscription.product_id);
    const paidAt = new Date(payment.created_at);
    const kind: PaymentKind = upgrade
      ? "upgrade"
      : Math.abs(paidAt.getTime() - Date.parse(subscription.created_at)) <= FIRST_PAYMENT_WINDOW_MS ? "new" : "renewal";
    const tax = payment.tax ?? 0;
    const planId = mapping?.planId ?? "unknown";
    const interval = mapping?.interval ?? "unknown";
    keepAlive(captureServerEvents({
      distinctId: userId,
      events: [{
        event: "payment_succeeded",
        dedupeKey: `payment_succeeded:${payment.payment_id}`,
        timestamp: Number.isNaN(paidAt.getTime()) ? undefined : paidAt,
        properties: {
          payment_id: payment.payment_id,
          subscription_id: subscription.subscription_id,
          plan_id: planId,
          billing_interval: interval,
          payment_kind: kind,
          // Checkout is USD only, so minor units are cents.
          amount_minor: payment.total_amount,
          revenue: payment.total_amount / 100,
          revenue_net: (payment.total_amount - tax) / 100,
          currency: String(payment.currency),
        },
        setPersonProperties: {
          last_paid_plan: planId,
          last_paid_interval: interval,
          last_paid_at: payment.created_at,
        },
      }],
    }));
  } catch {
    // Analytics must never affect billing.
  }
}

/** Analytics only. Reports a granted credit top-up as `credit_topup_purchased`.
 * Never throws and is not awaited; repeat deliveries collapse in PostHog. */
export function trackTopupSucceeded(payment: Payment, userId: string, quantity: number, credits: number): void {
  try {
    const paidAt = new Date(payment.created_at);
    const tax = payment.tax ?? 0;
    keepAlive(captureServerEvents({
      distinctId: userId,
      events: [{
        event: "credit_topup_purchased",
        dedupeKey: `credit_topup_purchased:${payment.payment_id}`,
        timestamp: Number.isNaN(paidAt.getTime()) ? undefined : paidAt,
        properties: {
          payment_id: payment.payment_id,
          quantity,
          credits,
          amount_minor: payment.total_amount,
          revenue: payment.total_amount / 100,
          revenue_net: (payment.total_amount - tax) / 100,
          currency: String(payment.currency),
        },
        setPersonProperties: { last_topup_at: payment.created_at },
      }],
    }));
  } catch {
    // Analytics must never affect billing.
  }
}
