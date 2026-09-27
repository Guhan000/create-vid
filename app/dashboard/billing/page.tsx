import { reconcileDodoBilling } from "@/lib/billing/dodo/service";
import { dodoConfig } from "@/lib/billing/dodo/config";
import { BillingView } from "./BillingView";
import { createClient } from "@/lib/supabase/server";
import { getCreditAccount, getBillingAccess } from "@/lib/billing/server";

export default async function BillingPage(): Promise<React.ReactElement> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let syncError: string | null = null;
  let pendingPlanId: string | null = null;
  if (user) {
    try {
      await reconcileDodoBilling(user.id);
      const { data: pending, error } = await supabase.from("billing_plan_changes").select("to_plan_id")
        .eq("user_id", user.id).eq("provider", dodoConfig().provider).eq("status", "pending").maybeSingle();
      if (error) throw error;
      pendingPlanId = pending?.to_plan_id ?? null;
    } catch (error) {
      console.error("Billing reconciliation failed", { error: error instanceof Error ? error.message : "Database request failed" });
      syncError = "We couldn’t synchronize your latest payment. Your confirmed credits are shown below. Refresh to retry; do not pay again if Dodo already confirmed your upgrade.";
    }
  }
  const account = user ? await getCreditAccount(supabase, user.id) : null;
  const access = user ? await getBillingAccess(user.id) : { blocked: false };
  return <BillingView account={account} access={access} pendingPlanId={pendingPlanId} syncError={syncError} />;
}
