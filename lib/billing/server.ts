import "server-only";
import {
  BILLING_PLANS,
  getBillingPlan,
  type BillingInterval,
  type BillingPlanId,
  type CreditLine,
} from "@/lib/billing/credits";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/types/database";

type CreditAccountRow = Database["public"]["Tables"]["credit_accounts"]["Row"];

function monthKey(date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function getCreditAccount(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<CreditAccountRow | null> {
  const { data } = await supabase
    .from("credit_accounts")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  return data ?? null;
}

async function insertCreditLedger(params: {
  userId: string;
  amount: number;
  balanceAfter: number;
  type: "grant" | "debit" | "refund" | "adjustment";
  source: string;
  referenceId: string | null;
  description: string;
  metadata?: Json;
}): Promise<string> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("credit_transactions")
    .insert({
      user_id: params.userId,
      amount: params.amount,
      balance_after: params.balanceAfter,
      type: params.type,
      source: params.source,
      reference_id: params.referenceId,
      description: params.description,
      metadata: params.metadata ?? {},
    })
    .select("id")
    .single();
  if (error || !data) {
    throw new Error(error?.message ?? "Could not write credit statement.");
  }
  return data.id;
}

export async function grantPlanCredits(params: {
  userId: string;
  planId: BillingPlanId;
  interval: BillingInterval;
}): Promise<{
  credits: number;
  balance: number;
  alreadyGranted: boolean;
  action: "started" | "upgraded" | "unchanged" | "downgrade_blocked";
}> {
  const plan = getBillingPlan(params.planId);
  if (!plan) {
    throw new Error("Unknown billing plan.");
  }
  const supabase = createAdminClient();
  const existingAccount = await getCreditAccount(supabase, params.userId);
  const currentPlan = getBillingPlan(existingAccount?.plan_id);
  const activeCycle =
    existingAccount?.current_period_started_at &&
    monthKey(new Date(existingAccount.current_period_started_at)) === monthKey();
  const currentPlanCredits = activeCycle ? currentPlan?.credits ?? 0 : 0;
  const grantAmount = activeCycle
    ? Math.max(0, plan.credits - currentPlanCredits)
    : plan.credits;
  const action =
    !existingAccount || !activeCycle
      ? "started"
      : plan.credits > currentPlanCredits
        ? "upgraded"
        : plan.id === existingAccount.plan_id &&
            params.interval === existingAccount.billing_interval
          ? "unchanged"
          : "downgrade_blocked";

  if (action === "downgrade_blocked") {
    return {
      credits: 0,
      balance: existingAccount?.balance ?? 0,
      alreadyGranted: true,
      action,
    };
  }

  if (action === "unchanged") {
    return {
      credits: 0,
      balance: existingAccount?.balance ?? 0,
      alreadyGranted: true,
      action,
    };
  }

  if (!existingAccount) {
    const { error: createError } = await supabase.from("credit_accounts").insert({
      user_id: params.userId,
      balance: 0,
      plan_id: params.planId,
      billing_interval: params.interval,
      current_period_started_at: new Date().toISOString(),
      current_period_ends_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    });
    if (createError) {
      throw new Error(createError.message);
    }
  }
  const accountBeforeGrant = existingAccount ?? (await getCreditAccount(supabase, params.userId));
  const nextBalance = (accountBeforeGrant?.balance ?? 0) + grantAmount;

  const { data: updated, error } = await supabase
    .from("credit_accounts")
    .update({
      balance: nextBalance,
      plan_id: params.planId,
      billing_interval: params.interval,
      current_period_started_at: new Date().toISOString(),
      current_period_ends_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    })
    .eq("user_id", params.userId)
    .select("balance")
    .single();
  if (error || !updated) {
    throw new Error(error?.message ?? "Could not grant credits.");
  }

  await supabase
    .from("profiles")
    .update({
      current_plan_id: params.planId,
      current_billing_interval: params.interval,
    })
    .eq("id", params.userId);

  await insertCreditLedger({
    userId: params.userId,
    amount: grantAmount,
    balanceAfter: updated.balance,
    type: "grant",
    source: "subscription",
    referenceId: `${params.planId}:${params.interval}:${monthKey()}:${action}`,
    description:
      action === "upgraded"
        ? `Upgrade to ${plan.name}: credit difference`
        : `${plan.name} ${params.interval} plan credits`,
    metadata: {
      planId: params.planId,
      interval: params.interval,
      previousPlanId: existingAccount?.plan_id ?? null,
      action,
    },
  });

  return {
    credits: grantAmount,
    balance: updated.balance,
    alreadyGranted: false,
    action,
  };
}

export async function consumeGenerationCredits(params: {
  userId: string;
  generationId: string;
  amount: number;
  lines: CreditLine[];
}): Promise<
  | { ok: true; transactionId: string; balance: number }
  | { ok: false; error: string; balance: number }
> {
  if (params.amount <= 0) {
    return { ok: true, transactionId: "", balance: 0 };
  }
  const supabase = createAdminClient();
  const account = await getCreditAccount(supabase, params.userId);
  const balance = account?.balance ?? 0;
  if (balance < params.amount) {
    return {
      ok: false,
      error: `Not enough credits. This video needs ${params.amount} credits, you have ${balance}.`,
      balance,
    };
  }
  const newBalance = balance - params.amount;
  const { error } = await supabase
    .from("credit_accounts")
    .update({ balance: newBalance })
    .eq("user_id", params.userId);
  if (error) {
    return { ok: false, error: error.message, balance };
  }
  const transactionId = await insertCreditLedger({
    userId: params.userId,
    amount: -params.amount,
    balanceAfter: newBalance,
    type: "debit",
    source: "video_generation",
    referenceId: params.generationId,
    description: "Video generation",
    metadata: {
      generationId: params.generationId,
      lines: params.lines.map((line) => ({
        key: line.key,
        label: line.label,
        credits: line.credits,
      })),
    },
  });
  return { ok: true, transactionId, balance: newBalance };
}

export async function refundGenerationCredits(params: {
  userId: string;
  generationId: string;
  amount: number;
  reason: string;
}): Promise<void> {
  if (params.amount <= 0) return;
  const supabase = createAdminClient();
  const existing = await supabase
    .from("credit_transactions")
    .select("id")
    .eq("user_id", params.userId)
    .eq("source", "video_generation_refund")
    .eq("reference_id", params.generationId)
    .maybeSingle();
  if (existing.data) return;

  const account = await getCreditAccount(supabase, params.userId);
  const newBalance = (account?.balance ?? 0) + params.amount;
  const { error } = await supabase
    .from("credit_accounts")
    .update({ balance: newBalance })
    .eq("user_id", params.userId);
  if (error) {
    throw new Error(error.message);
  }
  await insertCreditLedger({
    userId: params.userId,
    amount: params.amount,
    balanceAfter: newBalance,
    type: "refund",
    source: "video_generation_refund",
    referenceId: params.generationId,
    description: params.reason,
    metadata: { generationId: params.generationId },
  });
}

export function listBillingPlans() {
  return BILLING_PLANS;
}
