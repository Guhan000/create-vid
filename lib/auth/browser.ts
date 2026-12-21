// Sign-in in the browser, the same calls on both backends: Supabase Auth today, Better Auth when
// DB_BACKEND=d1. next.config.ts inlines DB_BACKEND, and each check is written out in full so the
// compiler drops the other backend's branch: only one auth client is ever built for the browser.
// Each client is loaded on first use; public pages don't download one for signed-out visitors.
import { hasSupabaseSessionCookie, loadSupabaseClient, preloadSupabaseClient } from "@/lib/supabase/lazy-client";
import type { User } from "@supabase/supabase-js";


/** Must match SESSION_HINT_COOKIE in better-auth-config.ts (not imported: that file is server-side). */
const SESSION_HINT = "cv_signed_in";

export interface BrowserUser {
  id: string;
  email: string | null;
  name: string | null;
  emailVerified: boolean;
}

/** "initial": the session as first known on this page; then each change. */
export type AuthEvent = "initial" | "signed_in" | "signed_out" | "updated";

let betterAuthLoading: Promise<typeof import("./browser-better-auth")> | null = null;

function betterAuth(): Promise<typeof import("./browser-better-auth")> {
  if (process.env.DB_BACKEND !== "d1") return Promise.reject(new Error("Better Auth is off (DB_BACKEND)."));
  betterAuthLoading ??= import("./browser-better-auth").catch((error: unknown) => {
    betterAuthLoading = null; // let the next call retry (e.g. after a network blip)
    throw error;
  });
  return betterAuthLoading;
}

function fromSupabase(user: User | null | undefined): BrowserUser | null {
  if (!user) return null;
  const name = user.user_metadata?.full_name ?? user.user_metadata?.name;
  return {
    id: user.id,
    email: user.email ?? null,
    name: typeof name === "string" && name ? name : null,
    emailVerified: Boolean(user.email_confirmed_at),
  };
}

function callbackPath(nextPath: string): string {
  return `/auth/callback?next=${encodeURIComponent(nextPath)}`;
}

/** Whether the browser probably holds a session; false means signed out for sure. */
export function hasSessionHint(): boolean {
  if (process.env.DB_BACKEND !== "d1") return hasSupabaseSessionCookie();
  if (typeof document === "undefined") return false;
  // An old Supabase session counts too: the first check bridges it (Phase 5b).
  return document.cookie.split(";").some((part) => part.trim().startsWith(`${SESSION_HINT}=1`)) || hasSupabaseSessionCookie();
}

/** Starts downloading the auth client early (hover/focus/press on a button that will need it). */
export function preloadAuthClient(): void {
  if (process.env.DB_BACKEND !== "d1") return preloadSupabaseClient();
  void betterAuth().catch(() => undefined);
}

/** The signed-in user, checked with the server (a revoked session gives null). */
export async function getVerifiedUser(): Promise<BrowserUser | null> {
  if (process.env.DB_BACKEND === "d1") return (await betterAuth()).getVerifiedUser();
  const supabase = await loadSupabaseClient();
  const { data } = await supabase.auth.getUser();
  return fromSupabase(data.user);
}

/** Calls back on the first known session and on every change; returns the unsubscribe. */
export async function watchAuth(callback: (event: AuthEvent, user: BrowserUser | null) => void): Promise<() => void> {
  if (process.env.DB_BACKEND === "d1") return (await betterAuth()).watchAuth(callback);
  const supabase = await loadSupabaseClient();
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((event, session) => {
    const kind: AuthEvent =
      event === "INITIAL_SESSION" ? "initial" : event === "SIGNED_OUT" ? "signed_out" : event === "SIGNED_IN" ? "signed_in" : "updated";
    callback(kind, fromSupabase(session?.user));
  });
  return () => subscription.unsubscribe();
}

/** Goes to Google's sign-in; returns an error message if it couldn't start. */
export async function signInWithGoogle(nextPath: string): Promise<string | null> {
  if (process.env.DB_BACKEND === "d1") return (await betterAuth()).signInWithGoogle(callbackPath(nextPath));
  const supabase = await loadSupabaseClient();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${window.location.origin}${callbackPath(nextPath)}` },
  });
  return error ? error.message : null;
}

/** Emails a sign-in link that comes back to nextPath; returns an error message or null. */
export async function sendMagicLink(email: string, nextPath: string): Promise<string | null> {
  if (process.env.DB_BACKEND === "d1") return (await betterAuth()).sendMagicLink(email, callbackPath(nextPath));
  const supabase = await loadSupabaseClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${window.location.origin}${callbackPath(nextPath)}` },
  });
  return error ? error.message : null;
}

export async function signOut(): Promise<void> {
  if (process.env.DB_BACKEND === "d1") return (await betterAuth()).signOut();
  const supabase = await loadSupabaseClient();
  await supabase.auth.signOut();
}
