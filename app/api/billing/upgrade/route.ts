import { NextResponse } from "next/server";
import { getBillingPlan, isPurchasablePlan } from "@/lib/billing/credits";
import { BillingConfigurationError, dodoConfig } from "@/lib/billing/dodo/config";
import { createUpgradeCheckout, UpgradeError } from "@/lib/billing/dodo/upgrades";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== dodoConfig().origin) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    const db = await createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user?.email_confirmed_at) return NextResponse.json({ error: "Sign in with a verified email to upgrade." }, { status: 401 });
    const body = await request.json().catch(() => null) as { plan?: unknown; interval?: unknown } | null;
    if (!body || typeof body !== "object") return NextResponse.json({ error: "Choose a valid plan." }, { status: 400 });
    const plan = getBillingPlan(typeof body.plan === "string" ? body.plan : null);
    if (!plan || !isPurchasablePlan(plan.id) || (body.interval !== "monthly" && body.interval !== "yearly")) return NextResponse.json({ error: "Choose a valid plan." }, { status: 400 });
    const url = await createUpgradeCheckout(user.id, plan.id, body.interval);
    return NextResponse.json({ url }, { headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    if (cause instanceof UpgradeError) return NextResponse.json({ error: cause.message }, { status: 409 });
    console.error("Upgrade checkout failed", cause instanceof BillingConfigurationError ? "Dodo configuration" : "Provider or database request failed");
    return NextResponse.json({ error: "Could not open upgrade checkout. Refresh billing to check your payment status before trying again, or contact billing support." }, { status: 503 });
  }
}
