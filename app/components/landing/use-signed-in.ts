"use client";

import { createClient } from "@/lib/supabase/client";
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
    let active = true;
    let unsubscribe = (): void => {};

    void (async () => {
      try {
        const supabase = createClient();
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
    })();

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return signedIn;
}
