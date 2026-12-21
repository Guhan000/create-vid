import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database";
import { isD1Backend } from "@/lib/db/backend";
import { d1ServiceClient } from "@/lib/db/d1/clients";

let cached: SupabaseClient<Database> | null = null;

/**
 * Service-role Supabase client (with DB_BACKEND=d1, the D1 service client).
 *
 * Use ONLY in server-only paths (Inngest functions, cron, internal admin
 * tooling). It bypasses RLS, so never expose it to the browser. The Next.js
 * paths authenticate with `lib/supabase/server.ts` first. Privileged billing
 * and generation writes must explicitly bind ownership to that verified user.
 */
export function createAdminClient(): SupabaseClient<Database> {
  // DB_BACKEND=d1: the same lib/db calls, answered by D1 (lib/db/d1/rest.ts).
  if (isD1Backend()) {
    return d1ServiceClient();
  }
  if (cached) {
    return cached;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY for Supabase admin client.",
    );
  }
  cached = createSupabaseClient<Database>(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}
