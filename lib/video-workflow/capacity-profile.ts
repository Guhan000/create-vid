import { createAdminClient } from "@/lib/supabase/admin";
import { getBillingAccess } from "@/lib/db/billing";
import { capacityProfileForPlan, type CapacityProfile } from "./capacity";

/**
 * The user's plan for queue priority and per-user caps (executor side).
 * Reads the same read-only RPC the billing UI uses; lib/billing/server.ts is
 * not imported because it is Next-only ("server-only"). Any failure falls
 * back to the lowest profile: queueing must never fail a video.
 */
export async function readCapacityProfile(userId: string): Promise<CapacityProfile> {
  try {
    const { data, error } = await getBillingAccess(createAdminClient(), { p_user_id: userId });
    if (error) throw new Error(error.message);
    const planId = data && typeof data === "object" && !Array.isArray(data)
      ? (data as { planId?: unknown }).planId
      : null;
    return capacityProfileForPlan(typeof planId === "string" ? planId : null);
  } catch (error) {
    console.warn("Capacity profile lookup failed; using the lowest priority.", {
      message: error instanceof Error ? error.message : String(error),
    });
    return capacityProfileForPlan(null);
  }
}
