import "server-only";
import type { Payment } from "dodopayments/resources/payments";
import { createAdminClient } from "@/lib/supabase/admin";
import * as billingDb from "@/lib/db/billing";
import { TOPUP_MAX_UNITS, TOPUP_UNIT_CENTS, TOPUP_UNIT_CREDITS, type TopupState } from "../topup";
import { trackTopupSucceeded } from "./analytics";
import { dodoClient, dodoConfig, dodoTopupProduct, topupProductId } from "./config";
import { customerForUser } from "./customers";
import { safeDodoUrl } from "./urls";
import { validateTopupPayment, validateTopupProduct } from "./validation";

/** A message safe to show the user (eligibility, daily limit, pending payment). */
export class TopupCheckoutError extends Error {}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RECONCILE_WINDOW_MS = 48 * 60 * 60 * 1000;

/** True for a one-time top-up payment. Never throws, even when the top-up
 * product is not configured, so plan payments are never affected. */
export function isTopupPayment(payment: Payment): boolean {
  if (payment.metadata?.kind === "topup") return true;
  const productId = topupProductId();
  return Boolean(productId && (payment.product_cart ?? []).some((item) => item.product_id === productId));
}

/** Opens (or reuses) a hosted Dodo checkout for `quantity` x $50. The database
 * enforces eligibility (active subscription) and the rolling daily cap. */
export async function createTopupCheckout(user: { id: string; email?: string | null }, quantity: number, retry = false): Promise<string> {
  const config = dodoConfig(), client = dodoClient(), product = dodoTopupProduct(), db = createAdminClient();
  validateTopupProduct(await client.products.retrieve(product.productId), product.productId, product.unitAmount);
  const customerId = await customerForUser(user);
  const { data: row, error } = await billingDb.beginTopupCheckout(db, {
    p_provider: config.provider, p_user_id: user.id, p_quantity: quantity,
  });
  // P0001 = a raise from begin_topup_checkout; those messages are written for users.
  if (error) throw error.code === "P0001" ? new TopupCheckoutError(error.message) : new Error(error.message);

  if (row.session_id && row.checkout_url) {
    const state = await client.checkoutSessions.retrieve(row.session_id);
    if (state.payment_status === "succeeded" || state.payment_status === "processing") {
      throw new TopupCheckoutError("Your top-up payment is being confirmed. Return to billing shortly.");
    }
    if (state.payment_status === "failed" || state.payment_status === "cancelled") {
      await billingDb.closePendingTopup(db, row.id);
      if (retry) throw new TopupCheckoutError("Checkout state changed. Please try again.");
      return createTopupCheckout(user, quantity, true);
    }
    return safeDodoUrl(row.checkout_url);
  }

  let url: string;
  try {
    const session = await client.checkoutSessions.create({
      product_cart: [{ product_id: product.productId, quantity }],
      customer: { customer_id: customerId },
      billing_currency: "USD",
      feature_flags: { allow_currency_selection: false, allow_discount_code: false, allow_customer_editing_email: false },
      metadata: { user_id: user.id, kind: "topup", creatvid_topup_id: row.id, quantity: String(quantity) },
      return_url: `${config.origin}/dashboard/billing?topup=confirming`,
      cancel_url: `${config.origin}/dashboard/billing?topup=cancelled`,
    }, { idempotencyKey: `topup:${row.id}` });
    if (!session.checkout_url) throw new Error("Dodo did not return a hosted checkout URL.");
    url = safeDodoUrl(session.checkout_url);
    await billingDb.updateTopup(db, row.id, { session_id: session.session_id, checkout_url: url });
  } catch (createError) {
    // No session was stored, so nothing can be paid: free its share of the cap.
    await billingDb.closeTopupWithoutSession(db, row.id);
    throw createError;
  }
  return url;
}

/** Grants a verified top-up payment once (webhook and reconcile). Throws when
 * the payment cannot be verified, so the webhook is retried, as for plans. */
export async function processTopupPayment(payment: Payment): Promise<void> {
  const { provider } = dodoConfig(), db = createAdminClient();
  const productId = topupProductId();
  if (!productId) throw new Error("Top-up payment received but the top-up product is not configured; no credits granted.");
  const topupId = payment.metadata?.creatvid_topup_id;
  if (typeof topupId !== "string" || !UUID.test(topupId)) throw new Error("Top-up payment has no checkout reference; no credits granted.");
  const { data: row, error } = await billingDb.getTopupForPayment(db, topupId);
  if (error) throw error;
  if (!row || row.provider !== provider) throw new Error("Unknown top-up checkout; no credits granted.");
  const { data: customer, error: customerError } = await billingDb.getBillingCustomerId(db, provider, row.user_id);
  if (customerError) throw customerError;
  if (!customer) throw new Error("Top-up customer mapping is missing; no credits granted.");
  const verified = validateTopupPayment(payment, row, {
    productId, unitAmount: TOPUP_UNIT_CENTS, customerId: customer.customer_id, maxUnits: TOPUP_MAX_UNITS,
  });
  const { data: result, error: grantError } = await billingDb.grantTopupCredits(db, {
    p_provider: provider, p_payment_id: payment.payment_id, p_topup_id: row.id, p_user_id: row.user_id,
    p_quantity: verified.quantity, p_amount_cents: verified.amountCents,
  });
  if (grantError) throw grantError;
  // Analytics only; never throws. Only a fresh grant is reported.
  if (result === "granted") trackTopupSucceeded(payment, row.user_id, verified.quantity, verified.quantity * TOPUP_UNIT_CREDITS);
}

/** Catches a paid top-up whose webhook is late, for the signed-in user only.
 * Safe to repeat; never starts a charge. Usually a no-op (no open checkouts). */
export async function reconcileDodoTopups(userId: string): Promise<void> {
  if (!topupProductId()) return;
  const { provider } = dodoConfig(), db = createAdminClient(), client = dodoClient();
  const { data: rows, error } = await billingDb.listRecentOpenTopups(db, provider, userId, new Date(Date.now() - RECONCILE_WINDOW_MS).toISOString());
  if (error) throw error;
  for (const row of rows) {
    if (!row.session_id) continue;
    const state = await client.checkoutSessions.retrieve(row.session_id);
    if (state.payment_status === "succeeded" && state.payment_id) {
      const payment = await client.payments.retrieve(state.payment_id);
      // A refunded payment is handled by the refund webhook, not granted here.
      if (payment.refund_status !== "full") await processTopupPayment(payment);
    } else if (state.payment_status === "failed" || state.payment_status === "cancelled") {
      await billingDb.closeOpenTopup(db, row.id);
    }
  }
}

/** Billing page read model: who may buy now and how much of the daily cap is left. */
export async function getTopupState(userId: string): Promise<TopupState> {
  const { data, error } = await billingDb.getTopupState(createAdminClient(), { p_user_id: userId });
  if (error) throw new Error("Could not read top-up availability.");
  return data as TopupState;
}
