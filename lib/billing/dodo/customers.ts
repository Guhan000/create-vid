import "server-only";
import { billingStore } from "../store";
import { dodoClient, dodoConfig } from "./config";

/** Maps a user to their Dodo customer, creating it once (shared by plan and top-up checkout). */
export async function customerForUser(user: { id: string; email?: string }) {
  const { provider } = dodoConfig();
  const store = billingStore();
  const existing = await store.customerId(provider, user.id);
  if (existing) return existing;
  if (!user.email) throw new Error("A verified email is required for checkout.");
  const created = await dodoClient().customers.create({ email: user.email, name: user.email, metadata: { user_id: user.id } }, {
    idempotencyKey: `customer:${provider}:${user.id}`,
  });
  await store.saveCustomer(provider, user.id, created.customer_id);
  // A competing request may have stored the canonical mapping first.
  const stored = await store.customerId(provider, user.id);
  if (!stored) throw new Error("Billing customer mapping was not stored.");
  return stored;
}
