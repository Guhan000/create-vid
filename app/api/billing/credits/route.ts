import { getCreditAccount } from "@/lib/billing/server";
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET(): Promise<NextResponse> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ balance: 0 }, { status: 401 });
  }

  const account = await getCreditAccount(supabase, user.id);
  return NextResponse.json({ balance: account?.balance ?? 0 }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
