import { NextResponse } from "next/server";
import { BillingConfigurationError, dodoConfig } from "@/lib/billing/dodo/config";
import { PaymentRecoveryError, createPaymentRecoveryLink } from "@/lib/billing/dodo/service";
import { createClient } from "@/lib/supabase/server";

/** Opens Dodo's pay-with-a-new-card link for the user's on-hold subscription. */
export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== dodoConfig().origin) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Sign in to update your payment method." }, { status: 401 });
    return NextResponse.json({ url: await createPaymentRecoveryLink(user.id) }, { headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    if (cause instanceof PaymentRecoveryError) return NextResponse.json({ error: cause.message }, { status: 409 });
    console.error("Payment recovery link failed", cause instanceof BillingConfigurationError ? "Dodo configuration" : cause instanceof Error ? cause.message : "Provider or database request failed");
    return NextResponse.json({ error: "Could not open payment. Try Manage billing, or refresh and try again." }, { status: 503 });
  }
}
