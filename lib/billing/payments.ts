import "server-only";
import { getBillingPlan, type BillingInterval, type BillingPlanId } from "./credits";
import { createAdminClient } from "@/lib/supabase/admin";
import * as billingDb from "@/lib/db/billing";

/** Trusted integration/reconciliation boundary. NOT a server action.
 * Invoke only after verifying the webhook signature, paid invoice status,
 * customer ownership, currency, and provider price ID against our catalog.
 * Use the immutable invoice/payment ID, not the webhook delivery ID.
 * Never call from a checkout redirect, browser request, or unpaid subscription event.
 */
export async function recordVerifiedPaidTerm(input: {
  userId: string;
  provider: string;
  paymentReference: string;
  planId: BillingPlanId;
  interval: BillingInterval;
  startsAt: string;
  endsAt: string;
}): Promise<string | null> {
  if (!getBillingPlan(input.planId)) throw new Error("Unknown billing plan.");
  const { data, error } = await billingDb.applyProviderPaidTerm(createAdminClient(), {
    p_user_id: input.userId,
    p_provider: input.provider,
    p_payment_reference: input.paymentReference,
    p_plan_id: input.planId,
    p_interval: input.interval,
    p_starts_at: input.startsAt,
    p_ends_at: input.endsAt,
  });
  if (error) throw new Error(`Could not record paid term: ${error.message}`);
  return data;
}

/** For verified full refunds/chargebacks. End-of-term cancellation should simply
 * stop renewals; it must not revoke an already-paid annual term. */
export async function revokeVerifiedPaidTerm(provider: string, paymentReference: string): Promise<void> {
  const { error } = await billingDb.reverseProviderPayment(createAdminClient(), {
    p_provider: provider, p_payment_id: paymentReference, p_reason: "Verified payment reversal",
  });
  if (error) throw new Error(`Could not revoke paid term: ${error.message}`);
}
