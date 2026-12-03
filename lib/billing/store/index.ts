import { isStudioAuth } from "@/lib/auth/backend";
import { getStudioD1 } from "@/lib/db/runtime";
import { createD1BillingStore } from "./d1";
import { supabaseBillingStore } from "./supabase";
import type { BillingStore } from "./types";

/**
 * The billing database for this build: Supabase by default (prod today), D1
 * when NEXT_PUBLIC_AUTH_BACKEND=studio. Same flag as login, so a user's
 * account and their billing always live in the same database.
 */
const d1Store = createD1BillingStore(getStudioD1);

export function billingStore(): BillingStore {
  return isStudioAuth ? d1Store : supabaseBillingStore;
}

export { BillingUserError } from "./types";
export type { BillingStore } from "./types";
