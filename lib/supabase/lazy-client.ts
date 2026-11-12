import type { createClient as CreateClient } from "./client";

// The Supabase browser client is ~200KB of JavaScript. Public pages only need
// it when someone clicks a sign-in/generate button, or to check an existing
// session, so it is downloaded on first use instead of with every page.

type BrowserClient = ReturnType<typeof CreateClient>;

let loading: Promise<typeof import("./client")> | null = null;

function loadModule(): Promise<typeof import("./client")> {
  loading ??= import("./client").catch((error: unknown) => {
    loading = null; // let the next call retry (e.g. after a network blip)
    throw error;
  });
  return loading;
}

/** The browser Supabase client, loading its code on first use. */
export async function loadSupabaseClient(): Promise<BrowserClient> {
  const { createClient } = await loadModule();
  return createClient();
}

/** Starts downloading the client early (hover/focus/press on a button that will need it). */
export function preloadSupabaseClient(): void {
  void loadModule().catch(() => undefined);
}

/**
 * Whether the browser holds a Supabase session cookie (`sb-<ref>-auth-token`,
 * possibly split into `.0`, `.1` chunks). The browser client keeps the session
 * only in these cookies, so without one the visitor is signed out and the
 * client doesn't need to load at all.
 */
export function hasSupabaseSessionCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((part) => /^sb-[^=]*-auth-token(\.\d+)?=/.test(part.trim()));
}
