// Better Auth in the browser (DB_BACKEND=d1). Loaded on demand by lib/auth/browser.ts.
import { createAuthClient } from "better-auth/client";
import { magicLinkClient } from "better-auth/client/plugins";
import type { AuthEvent, BrowserUser } from "./browser";

const client = createAuthClient({ basePath: "/api/auth", plugins: [magicLinkClient()] });

type SessionUser = { id: string; email?: string | null; name?: string | null; emailVerified?: boolean | null };

function toBrowserUser(user: SessionUser | null | undefined): BrowserUser | null {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email ?? null,
    name: user.name?.trim() || null,
    emailVerified: Boolean(user.emailVerified),
  };
}

function errorText(error: { message?: string; statusText?: string } | null | undefined): string | null {
  if (!error) return null;
  return error.message || error.statusText || "Something went wrong. Please try again.";
}

let bridging: Promise<void> | null = null;

/**
 * Phase 5b: a browser that still holds a Supabase session is signed in once through the bridge,
 * which also removes the old cookies. Does nothing without them (or when the bridge is off: 404).
 */
function bridgeOldSession(): Promise<void> {
  if (!/(?:^|;\s*)sb-[^=]+-auth-token(?:\.\d+)?=/.test(document.cookie)) return Promise.resolve();
  bridging ??= fetch("/api/auth/supabase-bridge", { method: "POST", credentials: "same-origin" })
    .then(() => undefined, () => undefined);
  return bridging;
}

/** The session as the server sees it now (not a cached copy). */
export async function getVerifiedUser(): Promise<BrowserUser | null> {
  await bridgeOldSession();
  const { data } = await client.getSession({ query: { disableCookieCache: true } });
  return toBrowserUser(data?.user as SessionUser | undefined);
}

/**
 * Calls back with the user once known ("initial"), then on every sign-in or sign-out, also from
 * other tabs (Better Auth re-checks on focus and across tabs).
 */
export async function watchAuth(callback: (event: AuthEvent, user: BrowserUser | null) => void): Promise<() => void> {
  await bridgeOldSession();
  let known = false;
  let lastId: string | null = null;
  return client.useSession.subscribe((state) => {
    if (state.isPending) return;
    const user = toBrowserUser(state.data?.user as SessionUser | undefined);
    if (!known) {
      known = true;
      lastId = user?.id ?? null;
      callback("initial", user);
      return;
    }
    if ((user?.id ?? null) === lastId) return;
    lastId = user?.id ?? null;
    callback(user ? "signed_in" : "signed_out", user);
  });
}

/** Leaves the page for Google; returns an error message if it couldn't start. */
export async function signInWithGoogle(callbackPath: string): Promise<string | null> {
  const { error } = await client.signIn.social({ provider: "google", callbackURL: callbackPath, errorCallbackURL: "/" });
  return errorText(error);
}

export async function sendMagicLink(email: string, callbackPath: string): Promise<string | null> {
  const { error } = await client.signIn.magicLink({ email, callbackURL: callbackPath, errorCallbackURL: "/" });
  return errorText(error);
}

export async function signOut(): Promise<void> {
  await client.signOut();
}
