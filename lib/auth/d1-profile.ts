// The profile row for a new Better Auth user (DB_BACKEND=d1): what the Postgres
// on_auth_user_created trigger (handle_new_user) did on Supabase.
import { upsertProfile } from "@/lib/db/profiles";
import { d1ServiceClient } from "@/lib/db/d1/clients";
import type { D1DatabaseLike } from "@/lib/db/d1/runtime";
import type { AuthUserRecord } from "@/lib/auth/better-auth-config";

export async function createProfileForNewUser(db: D1DatabaseLike, user: AuthUserRecord): Promise<void> {
  const { error } = await upsertProfile(d1ServiceClient(db), {
    id: user.id,
    email: user.email,
    full_name: user.name?.trim() || null,
    avatar_url: user.image?.trim() || null,
    updated_at: new Date().toISOString(),
  });
  // /auth/callback writes the profile again on every sign-in, so a failure here is repaired there.
  if (error) console.error("Profile for new user failed", error.message);
}
