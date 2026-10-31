import "server-only";
import { BILLING_PLANS, CREDIT_RATE_VERSION, type CreditLine } from "@/lib/billing/credits";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CreditAccountRow, Database, Json, VideoGenerationInsert } from "@/lib/types/database";

/** Call only with the authenticated user's ID. Refreshing is transactional and
 * service-only; the final read still uses the caller's RLS-protected client. */
export async function getCreditAccount(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<CreditAccountRow | null> {
  const { error: refreshError } = await createAdminClient().rpc("refresh_credit_account", { p_user_id: userId });
  if (refreshError) throw new Error(`Could not refresh credits: ${refreshError.message}`);
  const { data, error } = await supabase.from("credit_accounts").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`Could not read credits: ${error.message}`);
  // Retain legacy metadata in the DB, but do not present it as a verified subscription.
  return data && !data.credit_period_id
    ? { ...data, plan_id: null, billing_interval: null }
    : data;
}

type ReservationResult =
  | { ok: true; transactionId: string; balance: number }
  | { ok: false; error: string; balance: number };

/** Available credits are reserved immediately. A database status trigger settles
 * on completion or refunds on failure, in the same transaction as the status. */
export async function createGenerationWithCredits(params: {
  userId: string;
  generationId: string;
  amount: number;
  lines: CreditLine[];
  generation: Omit<VideoGenerationInsert, "id" | "user_id" | "credit_cost" | "credit_transaction_id">;
  /** Rate card from the estimate (v2 rows use CREDIT_RATE_VERSION_V2). */
  rateVersion?: string;
}): Promise<ReservationResult> {
  if (!Number.isSafeInteger(params.amount) || params.amount <= 0) {
    throw new Error("Invalid credit reservation.");
  }
  const { data, error } = await createAdminClient().rpc("create_generation_with_credits", {
    p_user_id: params.userId,
    p_generation_id: params.generationId,
    p_amount: params.amount,
    p_lines: params.lines.map(({ key, label, credits }) => ({ key, label, credits })),
    p_generation: params.generation as Json,
    p_rate_version: params.rateVersion ?? CREDIT_RATE_VERSION,
  });
  if (error) throw new Error(`Could not create generation: ${error.message}`);
  return data as ReservationResult;
}

/** Never accept a refund amount from the caller; the database uses the debit. */
export async function refundGenerationCredits(params: {
  userId: string;
  generationId: string;
  reason: string;
}): Promise<void> {
  const { error } = await createAdminClient().rpc("refund_generation_credits", {
    p_user_id: params.userId,
    p_generation_id: params.generationId,
    p_reason: params.reason,
  });
  if (error) throw new Error(`Could not refund credits: ${error.message}`);
}

export function listBillingPlans() {
  return BILLING_PLANS;
}

/** Server-side read model; generation enforces the same rule in its SQL transaction. */
export async function getBillingAccess(userId: string): Promise<import("./access").BillingAccess> {
  const { data, error } = await createAdminClient().rpc("get_billing_access", { p_user_id: userId });
  if (error) throw new Error("Could not read subscription access.");
  return data as import("./access").BillingAccess;
}
