import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { dodoClient, dodoConfig } from "./config";

/** Maps a user to their Dodo customer, creating it once (shared by plan and top-up checkout). */
export async function customerForUser(user: { id: string; email?: string }) {
  const { provider } = dodoConfig();
  const db = createAdminClient();
  const { data: existing, error } = await db.from("billing_customers").select("customer_id").eq("provider", provider).eq("user_id", user.id).maybeSingle();
  if (error) throw error;
  if (existing) return existing.customer_id;
  if (!user.email) throw new Error("A verified email is required for checkout.");
  const created = await dodoClient().customers.create({ email: user.email, name: user.email, metadata: { user_id: user.id } }, {
    idempotencyKey: `customer:${provider}:${user.id}`,
  });
  const { error: writeError } = await db.from("billing_customers").upsert({ provider, user_id: user.id, customer_id: created.customer_id }, { onConflict: "provider,user_id", ignoreDuplicates: true });
  if (writeError) throw writeError;
  // A competing request may have stored the canonical mapping first.
  const { data, error: readError } = await db.from("billing_customers").select("customer_id").eq("provider", provider).eq("user_id", user.id).single();
  if (readError) throw readError;
  return data.customer_id;
}
