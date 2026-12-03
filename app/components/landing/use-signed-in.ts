"use client";

import { isStudioAuth } from "@/lib/auth/backend";
import { hasSupabaseSessionCookie, loadSupabaseClient } from "@/lib/supabase/lazy-client";
import { useEffect, useState } from "react";

/**
 * Whether the visitor is signed in, read in the browser so public pages can
 * render the same HTML for everyone. null while it's still being checked.
 *
 * Display only (which header button to show). It never grants access: the
 * dashboard is checked by the middleware, API routes check the session on the
 * server, and row-level security guards the data.
 */
export function useSignedIn(): boolean | null {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    if (isStudioAuth) return watchStudioSession(setSignedIn);
    let active = true;
    let unsubscribe = (): void => {};
    let started = false;

    const check = async (): Promise<void> => {
      started = true;
      try {
        const supabase = await loadSupabaseClient();
        if (!active) return;
        // Sign-in or sign-out in this or another tab updates the header.
        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((event, session) => {
          if (active && event !== "INITIAL_SESSION") setSignedIn(Boolean(session));
        });
        unsubscribe = () => subscription.unsubscribe();

        // getUser verifies the session with Supabase (getSession only reads the
        // cookie), so a revoked session shows "Login", as the server check did.
        // With no session it returns at once, without a network request.
        const { data } = await supabase.auth.getUser();
        if (active) setSignedIn(Boolean(data.user));
      } catch {
        // Missing config or network failure: show Login. Its click re-checks.
        if (active) setSignedIn(false);
      }
    };

    // Without a session cookie the visitor is signed out, and the Supabase
    // client (~200KB) isn't loaded at all. A sign-in from another tab adds the
    // cookie, so the full check runs when this tab is focused or shown again.
    const onReturn = (): void => {
      if (!started && document.visibilityState === "visible" && hasSupabaseSessionCookie()) void check();
    };
    if (hasSupabaseSessionCookie()) {
      void check();
    } else {
      queueMicrotask(() => {
        if (active) setSignedIn(false);
      });
    }
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);

    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, []);

  return signedIn;
}

/**
 * Studio login (Better Auth): its session cookie is httpOnly, so ask the
 * server. Re-checks when the tab is shown again (sign-in/out in another tab).
 */
function watchStudioSession(set: (v: boolean) => void): () => void {
  let active = true;
  const check = async (): Promise<void> => {
    try {
      const { authClient } = await import("@/lib/auth/client");
      const { data } = await authClient.getSession();
      if (active) set(Boolean(data?.user));
    } catch {
      if (active) set(false);
    }
  };
  const onReturn = (): void => {
    if (document.visibilityState === "visible") void check();
  };
  void check();
  document.addEventListener("visibilitychange", onReturn);
  return () => {
    active = false;
    document.removeEventListener("visibilitychange", onReturn);
  };
}
