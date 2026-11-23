import { AFFONSO_REFERRAL_COOKIE, parseReferralId, referralForCheckout } from "@/lib/affiliate/affonso";
import { getBillingPlan, isPurchasablePlan } from "@/lib/billing/credits";
import { BillingConfigurationError, dodoConfig } from "@/lib/billing/dodo/config";
import { createDodoCheckout } from "@/lib/billing/dodo/service";
import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

// GET never creates a checkout or grants credits; it preserves old sign-in links.
export async function GET(request: NextRequest) {
  const url = new URL("/dashboard/billing", request.url);
  for (const key of ["plan", "interval"]) {
    const value = request.nextUrl.searchParams.get(key);
    if (value) url.searchParams.set(key, value);
  }
  return NextResponse.redirect(url);
}
export async function POST(request: NextRequest) {
  try {
    const config = dodoConfig();
    if (request.headers.get("origin") !== config.origin) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !user.email_confirmed_at) return NextResponse.json({ error: "Sign in with a verified email to subscribe." }, { status: 401 });
    const raw: unknown = await request.json().catch(() => null);
    const body = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
    const plan = getBillingPlan(typeof body.plan === "string" ? body.plan : null);
    const interval = body.interval;
    if (!plan || !isPurchasablePlan(plan.id) || (interval !== "monthly" && interval !== "yearly")) return NextResponse.json({ error: "Choose a valid plan and billing interval." }, { status: 400 });
    // Affiliate referral for the Dodo metadata; null on any failure, never blocks checkout.
    const affiliateReferral = await referralForCheckout(user.id, parseReferralId(request.cookies.get(AFFONSO_REFERRAL_COOKIE)?.value));
    const checkoutUrl = await createDodoCheckout(user, plan.id, interval, false, affiliateReferral);
    return NextResponse.json({ url: checkoutUrl }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof BillingConfigurationError) return NextResponse.json({ error: "Checkout is temporarily unavailable. Please try again after billing setup is complete." }, { status: 503 });
    console.error("Dodo checkout failed", error instanceof Error ? error.message : "Unknown error");
    const message = error instanceof Error && /already|existing paid term|being confirmed|another plan/.test(error.message)
      ? error.message : "Could not open checkout. Please try again.";
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
