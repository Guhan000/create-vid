import { getCreditAccount } from "@/lib/billing/server";
import { startServerTimer } from "@/lib/perf/server-timing";
import { isStudioAuth } from "@/lib/auth/backend";
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET(): Promise<NextResponse> {
  if (isStudioAuth) return studioCredits();
  const timer = startServerTimer("api/billing/credits");
  const supabase = await createClient();
  const {
    data: { user },
  } = await timer.step("auth", () => supabase.auth.getUser());

  if (!user) {
    return NextResponse.json({ balance: 0 }, { status: 401 });
  }
  timer.setUser(user.id);

  const account = await timer.step("credits", () => getCreditAccount(supabase, user.id));
  return NextResponse.json({ balance: account?.balance ?? 0 }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

/** Studio (D1): the same response, from the D1 ledger. Never runs in the default build. */
async function studioCredits(): Promise<NextResponse> {
  const [{ getBillingUser }, { getStudioD1 }, { refreshAccount }] = await Promise.all([
    import("@/lib/billing/session"), import("@/lib/db/runtime"), import("@/lib/credits/ledger"),
  ]);
  const user = await getBillingUser();
  if (!user) return NextResponse.json({ balance: 0 }, { status: 401 });
  const account = await refreshAccount(await getStudioD1(), user.id);
  return NextResponse.json({ balance: account.balance }, { headers: { "Cache-Control": "private, no-store" } });
}
