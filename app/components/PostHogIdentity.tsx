"use client";

import { withPostHog } from "@/lib/analytics/posthog-client";
import { hasSupabaseSessionCookie } from "@/lib/supabase/lazy-client";
import type { User } from "@supabase/supabase-js";
import { useEffect } from "react";

function personProperties(user: User): Record<string, string> {
  const name = user.user_metadata.full_name ?? user.user_metadata.name;

  return {
    ...(user.email ? { email: user.email } : {}),
    ...(typeof name === "string" && name ? { name } : {}),
  };
}

/**
 * Identifies the signed-in Supabase user for all browser events and errors.
 * Starts only once PostHog has loaded (after the page is idle) and reads the
 * session from the browser (INITIAL_SESSION), so it adds no Auth server round
 * trip and no Supabase code to the first load.
 */
export function PostHogIdentity(): null {
  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    withPostHog((posthog) => {
      // No session cookie: signed out, nobody to identify, so the Supabase
      // client (~200KB) isn't downloaded. Signing in reloads the page through
      // /auth/callback, and that next page load identifies the user.
      if (!hasSupabaseSessionCookie()) return;
      void import("@/lib/supabase/client")
        .then(({ createClient }) => {
          if (cancelled) return;
          let distinctId: string | null = null;
          const {
            data: { subscription },
          } = createClient().auth.onAuthStateChange((event, session) => {
            if (event === "SIGNED_OUT") {
              posthog.reset();
              distinctId = null;
              return;
            }
            const user = session?.user;
            if (!user || user.id === distinctId) return;
            if (distinctId) posthog.reset();
            posthog.identify(user.id, personProperties(user));
            distinctId = user.id;
          });
          unsubscribe = () => subscription.unsubscribe();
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
