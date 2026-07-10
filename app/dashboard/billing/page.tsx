import { BillingView } from "./BillingView";
import { createClient } from "@/lib/supabase/server";
import type { CreditAccountRow } from "@/lib/types/database";

export default async function BillingPage(): Promise<React.ReactElement> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const accountResult = user
    ? await supabase
        .from("credit_accounts")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle()
    : null;

  const account = (accountResult?.data ?? null) as CreditAccountRow | null;

  return <BillingView account={account} />;
}
