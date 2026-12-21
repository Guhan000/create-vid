"use client";

import { getVerifiedUser, hasSessionHint, watchAuth } from "@/lib/auth/browser";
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
    let started = false;

    const check = async (): Promise<void> => {
      started = true;
      try {
        // Sign-in or sign-out in this or another tab updates the header.
        const stop = await watchAuth((event, user) => {
          if (active && event !== "initial") setSignedIn(Boolean(user));
        });
        if (!active) {
          stop();
          return;
        }
        unsubscribe = stop;

        // Verifies the session with the server (not just the cookie), so a revoked
        // session shows "Login", as the server check did.
        const user = await getVerifiedUser();
        if (active) setSignedIn(Boolean(user));
      } catch {
        // Missing config or network failure: show Login. Its click re-checks.
        if (active) setSignedIn(false);
      }
    };

    // Without a session cookie the visitor is signed out, and the Supabase
    // client (~200KB) isn't loaded at all. A sign-in from another tab adds the
    // cookie, so the full check runs when this tab is focused or shown again.
    const onReturn = (): void => {
      if (!started && document.visibilityState === "visible" && hasSessionHint()) void check();
    };
    if (hasSessionHint()) {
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
