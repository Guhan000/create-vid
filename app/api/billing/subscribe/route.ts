import {
  BILLING_UPGRADES_ENABLED,
  getBillingPlan,
  type BillingInterval,
  type BillingPlanId,
} from "@/lib/billing/credits";
import { grantPlanCredits } from "@/lib/billing/server";
import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

const INTERVALS = new Set<BillingInterval>(["monthly", "yearly"]);

function redirectUrl(request: NextRequest, path: string): NextResponse {
  return NextResponse.redirect(new URL(path, request.url));
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const url = new URL(request.url);
  const planId = url.searchParams.get("plan") as BillingPlanId | null;
  const interval = (url.searchParams.get("interval") ?? "yearly") as BillingInterval;
  const plan = getBillingPlan(planId);
  if (!plan || !INTERVALS.has(interval)) {
    return redirectUrl(request, "/#pricing");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    if (!BILLING_UPGRADES_ENABLED) {
      return redirectUrl(request, "/?billing=upgrades-paused#pricing");
    }

    const next = `/api/billing/subscribe?plan=${plan.id}&interval=${interval}`;
    return redirectUrl(request, `/?subscribe=${plan.id}&next=${encodeURIComponent(next)}#pricing`);
  }

  if (!BILLING_UPGRADES_ENABLED) {
    return redirectUrl(request, "/dashboard/billing?billing=upgrades-paused");
  }

  const result = await grantPlanCredits({
    userId: user.id,
    planId: plan.id,
    interval,
  });

  if (result.action === "downgrade_blocked") {
    return redirectUrl(
      request,
      `/dashboard/billing?billing=change-blocked&plan=${plan.id}`,
    );
  }

  return redirectUrl(
    request,
    `/dashboard/billing?subscribed=${plan.id}&interval=${interval}&action=${result.action}`,
  );
}
