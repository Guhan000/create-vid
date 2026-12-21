// The signed-in user and their database client, for pages, server actions and route handlers.
// One place for both backends: Supabase Auth today, Better Auth on D1 with DB_BACKEND=d1.
import { headers } from "next/headers";
import { cache } from "react";
import { isD1Backend } from "@/lib/db/backend";
import type { DbClient } from "@/lib/db/client";
import { d1UserClient } from "@/lib/db/d1/clients";
import { createClient } from "@/lib/supabase/server";
import { fromBetterAuthUser, fromSupabaseUser, type AuthUser } from "@/lib/auth/user";

export type { AuthUser } from "@/lib/auth/user";

export interface RequestAuth {
  /** The user's database client: row-level security applies (Supabase RLS, or its D1 copy). */
  supabase: DbClient;
  user: AuthUser | null;
}

/**
 * One client and server-checked user per request: the dashboard layout and page share them
 * instead of each making its own lookup (and refreshing an expired token twice).
 * Supabase: getUser asks the Auth server. Better Auth: the signed session cookie, else D1.
 */
export const getRequestAuth = cache(async (): Promise<RequestAuth> => {
  if (isD1Backend()) {
    // Headers first: reading them is what makes the page dynamic (never prerendered at build).
    const requestHeaders = await headers();
    const { getAuth } = await import("@/lib/auth/better-auth");
    const session = await getAuth().api.getSession({ headers: requestHeaders });
    const user = session ? fromBetterAuthUser(session.user) : null;
    return { supabase: d1UserClient(user?.id ?? null), user };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user: user ? fromSupabaseUser(user) : null };
});

/** The signed-in user, or null. */
export async function getUser(): Promise<AuthUser | null> {
  return (await getRequestAuth()).user;
}

/**
 * The user's database client without asking the Auth server who the user is. Supabase: the
 * session token goes with each query and row-level security checks it. D1: the session.
 */
export async function getRequestDb(): Promise<DbClient> {
  if (isD1Backend()) return (await getRequestAuth()).supabase;
  return createClient();
}

/**
 * The signed-in user's id, checked without an Auth server round trip, for requests that repeat
 * every few seconds. Supabase: getClaims verifies the token locally. Better Auth: the signed
 * session cookie (cached 5 minutes), as getRequestAuth already does.
 */
export async function getRequestUserId(): Promise<{ supabase: DbClient; userId: string | null }> {
  if (isD1Backend()) {
    const { supabase, user } = await getRequestAuth();
    return { supabase, userId: user?.id ?? null };
  }
  const supabase = await createClient();
  const userId = await supabase.auth.getClaims().then(({ data }) => data?.claims.sub ?? null, () => null);
  return { supabase, userId };
}
