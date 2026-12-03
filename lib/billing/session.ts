import "server-only";
import { isStudioAuth } from "@/lib/auth/backend";
import { createClient } from "@/lib/supabase/server";

/** The signed-in user as the billing routes need it. */
export type BillingUser = { id: string; email?: string; verified: boolean };

/**
 * Signed-in user for billing routes: Supabase auth by default (prod today,
 * unchanged), Better Auth on D1 when NEXT_PUBLIC_AUTH_BACKEND=studio. The
 * Studio branch is loaded lazily so the default build never runs it.
 */
export async function getBillingUser(): Promise<BillingUser | null> {
  if (isStudioAuth) {
    const { getStudioUser } = await import("@/lib/auth/session");
    const user = await getStudioUser();
    return user ? { id: user.id, email: user.email, verified: user.emailVerified === true } : null;
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user ? { id: user.id, email: user.email, verified: Boolean(user.email_confirmed_at) } : null;
}
