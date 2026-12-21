import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import * as billingDb from "@/lib/db/billing";
import { dodoClient, dodoConfig } from "./config";

/** Maps a user to their Dodo customer, creating it once (shared by plan and top-up checkout). */
export async function customerForUser(user: { id: string; email?: string | null }) {
  const { provider } = dodoConfig();
  const db = createAdminClient();
  const { data: existing, error } = await billingDb.getBillingCustomerId(db, provider, user.id);
  if (error) throw error;
  if (existing) return existing.customer_id;
  if (!user.email) throw new Error("A verified email is required for checkout.");
  const created = await dodoClient().customers.create({ email: user.email, name: user.email, metadata: { user_id: user.id } }, {
    idempotencyKey: `customer:${provider}:${user.id}`,
  });
  const { error: writeError } = await billingDb.insertBillingCustomerIfMissing(db, { provider, user_id: user.id, customer_id: created.customer_id });
  if (writeError) throw writeError;
  // A competing request may have stored the canonical mapping first.
  const { data, error: readError } = await billingDb.requireBillingCustomerId(db, provider, user.id);
  if (readError) throw readError;
  return data.customer_id;
}
