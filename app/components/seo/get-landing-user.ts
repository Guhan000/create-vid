import type { LandingUser } from "../landing/CreatVidLanding";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types/database";

/** Signed-in visitor for the marketing header (null when signed out). */
export async function getLandingUser(): Promise<LandingUser> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = (await supabase
    .from("profiles")
    .select("full_name, email, avatar_url")
    .eq("id", user.id)
    .maybeSingle()) as {
    data: Pick<Profile, "full_name" | "email" | "avatar_url"> | null;
  };

  return {
    displayName: profile?.full_name ?? user.email ?? "User",
    avatarUrl: profile?.avatar_url ?? null,
  };
}
