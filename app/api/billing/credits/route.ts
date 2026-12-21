import { getCreditAccount } from "@/lib/billing/server";
import { startServerTimer } from "@/lib/perf/server-timing";
import { NextResponse } from "next/server";
import { getRequestAuth } from "@/lib/auth/session";

export async function GET(): Promise<NextResponse> {
  const timer = startServerTimer("api/billing/credits");
  const { supabase, user } = await timer.step("auth", getRequestAuth);

  if (!user) {
    return NextResponse.json({ balance: 0 }, { status: 401 });
  }
  timer.setUser(user.id);

  const account = await timer.step("credits", () => getCreditAccount(supabase, user.id));
  return NextResponse.json({ balance: account?.balance ?? 0 }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
