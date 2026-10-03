import { NextResponse } from "next/server";
import { BillingConfigurationError, dodoConfig } from "@/lib/billing/dodo/config";
import { ResumeSubscriptionError, resumeDodoSubscription } from "@/lib/billing/dodo/service";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== dodoConfig().origin) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Sign in to resume your subscription." }, { status: 401 });

    const subscription = await resumeDodoSubscription(user.id);
    return NextResponse.json({ renewalAt: subscription.next_billing_date }, { headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    if (cause instanceof ResumeSubscriptionError) {
      return NextResponse.json({ error: cause.message }, { status: 409 });
    }
    console.error("Resume subscription failed", cause instanceof BillingConfigurationError ? "Dodo configuration" : "Provider or database request failed");
    return NextResponse.json({ error: "Could not resume your subscription. Refresh billing and try again." }, { status: 503 });
  }
}
