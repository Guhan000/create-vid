import "server-only";

import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { upsertProfile } from "@/lib/db/profiles";
import type { AuthUser } from "@/lib/auth/user";

export interface AuthProfile {
  id: string;
  email: string | null;
  fullName: string | null;
  avatarUrl: string | null;
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** The profile fields of a Supabase Auth user (email falls back to the metadata copy). */
export function profileFromSupabaseUser(user: User): AuthProfile {
  const metadata = user.user_metadata ?? {};
  return {
    id: user.id,
    email: user.email ?? optionalString(metadata.email),
    fullName: optionalString(metadata.full_name) ?? optionalString(metadata.name),
    avatarUrl: optionalString(metadata.avatar_url) ?? optionalString(metadata.picture),
  };
}

export function profileFromAuthUser(user: AuthUser): AuthProfile {
  return { id: user.id, email: user.email, fullName: user.name, avatarUrl: user.avatarUrl };
}

/**
 * Repairs/synchronizes the identity mirror after a verified Auth callback.
 * The service client is required because browser profile writes are revoked.
 * Financial profile columns are deliberately absent from this write.
 */
export async function ensureAuthProfile(user: AuthProfile): Promise<void> {
  const profile = {
    id: user.id,
    email: user.email,
    full_name: user.fullName,
    avatar_url: user.avatarUrl,
    updated_at: new Date().toISOString(),
  };
  const { error } = await upsertProfile(createAdminClient(), profile);
  if (error) throw new Error(`Could not synchronize user profile: ${error.message}`);
}
