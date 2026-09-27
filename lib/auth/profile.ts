import "server-only";

import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * Repairs/synchronizes the identity mirror after a verified Auth callback.
 * The service client is required because browser profile writes are revoked.
 * Financial profile columns are deliberately absent from this write.
 */
export async function ensureAuthProfile(user: User): Promise<void> {
  const metadata = user.user_metadata ?? {};
  const profile = {
    id: user.id,
    email: user.email ?? optionalString(metadata.email),
    full_name:
      optionalString(metadata.full_name) ?? optionalString(metadata.name),
    avatar_url:
      optionalString(metadata.avatar_url) ?? optionalString(metadata.picture),
    updated_at: new Date().toISOString(),
  };
  const { error } = await createAdminClient()
    .from("profiles")
    .upsert(profile, { onConflict: "id" });
  if (error) throw new Error(`Could not synchronize user profile: ${error.message}`);
}
