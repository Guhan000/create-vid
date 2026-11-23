import { quantityForAmount } from "@/lib/billing/topup";
import { BillingConfigurationError, dodoConfig } from "@/lib/billing/dodo/config";
import { createTopupCheckout, TopupCheckoutError } from "@/lib/billing/dodo/topups";
import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

// GET never creates a checkout or grants credits.
export async function GET(request: NextRequest) {
  return NextResponse.redirect(new URL("/dashboard/billing", request.url));
}

export async function POST(request: NextRequest) {
  try {
    const config = dodoConfig();
    if (request.headers.get("origin") !== config.origin) return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !user.email_confirmed_at) return NextResponse.json({ error: "Sign in with a verified email to buy credits." }, { status: 401 });
    const raw: unknown = await request.json().catch(() => null);
    const body = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
    const quantity = quantityForAmount(body.amountUsd);
    if (quantity === null) return NextResponse.json({ error: "Choose a top-up between $50 and $500, in $50 steps." }, { status: 400 });
    const checkoutUrl = await createTopupCheckout(user, quantity);
    return NextResponse.json({ url: checkoutUrl }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof BillingConfigurationError) return NextResponse.json({ error: "Credit top-ups are temporarily unavailable. Please try again later." }, { status: 503 });
    if (error instanceof TopupCheckoutError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error("Dodo top-up checkout failed", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json({ error: "Could not open checkout. Please try again." }, { status: 409 });
  }
}
