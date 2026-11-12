import { reconcileDodoBilling } from "@/lib/billing/dodo/service";
import { dodoConfig } from "@/lib/billing/dodo/config";
import { BillingView } from "./BillingView";
import { startServerTimer } from "@/lib/perf/server-timing";
import { createClient } from "@/lib/supabase/server";
import { getCreditAccount, getBillingAccess } from "@/lib/billing/server";

export default async function BillingPage(): Promise<React.ReactElement> {
  const timer = startServerTimer("dashboard/billing");
  const supabase = await createClient();
  const {
    data: { user },
  } = await timer.step("auth", () => supabase.auth.getUser());
  timer.setUser(user?.id);

  let syncError: string | null = null;
  let pendingPlanId: string | null = null;
  const reportSyncError = (error: unknown): void => {
    console.error("Billing reconciliation failed", { error: error instanceof Error ? error.message : "Database request failed" });
    syncError = "Your confirmed credits are shown below. Refresh to retry, and don’t pay again if Dodo already confirmed your upgrade.";
  };
  // Reconcile first: it can record a payment the reads below must reflect.
  let reconciled = false;
  if (user) {
    try {
      await timer.step("dodo_reconcile", () => reconcileDodoBilling(user.id));
      reconciled = true;
    } catch (error) {
      reportSyncError(error);
    }
  }
  // After reconcile these three reads are independent, so they run together.
  const pendingPlan = async (userId: string): Promise<string | null> => {
    const { data: pending, error } = await timer.step("pending_plan", () => supabase.from("billing_plan_changes").select("to_plan_id")
      .eq("user_id", userId).eq("provider", dodoConfig().provider).eq("status", "pending").maybeSingle());
    if (error) throw error;
    return pending?.to_plan_id ?? null;
  };
  const [pendingResult, account, access] = user
    ? await Promise.all([
        reconciled
          ? pendingPlan(user.id).then((value) => ({ value }), (error: unknown) => ({ error }))
          : Promise.resolve({ value: null }),
        timer.step("credits", () => getCreditAccount(supabase, user.id)),
        timer.step("billing_access", () => getBillingAccess(user.id)),
      ])
    : [{ value: null }, null, { blocked: false }];
  if ("error" in pendingResult) reportSyncError(pendingResult.error);
  else pendingPlanId = pendingResult.value;
  return <BillingView account={account} access={access} pendingPlanId={pendingPlanId} syncError={syncError} />;
}
