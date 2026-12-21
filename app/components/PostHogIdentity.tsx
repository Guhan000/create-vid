"use client";

import { withPostHog } from "@/lib/analytics/posthog-client";
import { hasSessionHint, type BrowserUser } from "@/lib/auth/browser";
import { useEffect } from "react";

function personProperties(user: BrowserUser): Record<string, string> {
  return {
    ...(user.email ? { email: user.email } : {}),
    ...(user.name ? { name: user.name } : {}),
  };
}

/**
 * Identifies the signed-in user for all browser events and errors.
 * Starts only once PostHog has loaded (after the page is idle) and reads the
 * session from the browser (INITIAL_SESSION), so it adds no Auth server round
 * trip and no Supabase code to the first load.
 */
export function PostHogIdentity(): null {
  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    withPostHog((posthog) => {
      // No session cookie: signed out, nobody to identify, so the auth
      // client isn't downloaded. Signing in reloads the page through
      // /auth/callback, and that next page load identifies the user.
      if (!hasSessionHint()) return;
      void import("@/lib/auth/browser")
        .then(({ watchAuth }) => {
          if (cancelled) return;
          let distinctId: string | null = null;
          return watchAuth((event, user) => {
            if (event === "signed_out") {
              posthog.reset();
              distinctId = null;
              return;
            }
            if (!user || user.id === distinctId) return;
            if (distinctId) posthog.reset();
            posthog.identify(user.id, personProperties(user));
            distinctId = user.id;
          });
        })
        .then((stop) => {
          if (!stop) return;
          if (cancelled) stop();
          else unsubscribe = stop;
        })
        .catch(() => {
          // Analytics must never break the page.
        });
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  return null;
}
