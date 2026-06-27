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

  const { data } = await supabase
    .from("credit_accounts")
    .select("balance")
    .eq("user_id", user.id)
    .maybeSingle();

  return NextResponse.json({ balance: data?.balance ?? 0 });
}
