"use client";

import { LoginPopup } from "./LoginPopup";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";
import { identifyUser as identifyAnalyticsUser, resetAnalyticsUser } from "@/lib/analytics/posthog-client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

type LoginPopupContextValue = {
  open: (nextPath?: string) => void;
};

const LoginPopupContext = createContext<LoginPopupContextValue | null>(null);

function identifyUser(user: User): void {
  const name = [user.user_metadata?.full_name, user.user_metadata?.name]
    .find((value): value is string => typeof value === "string" && value.trim() !== "");

  identifyAnalyticsUser(user.id, {
    ...(user.email ? { email: user.email } : {}),
    ...(name ? { name } : {}),
  });
}

/** Null outside a provider — callers fall back to a local popup instance. */
export function useLoginPopupContext(): LoginPopupContextValue | null {
  return useContext(LoginPopupContext);
}

/**
 * Mounts one shared LoginPopup for the whole subtree so every trigger opens
 * the same, portal-rendered dialog instead of its own copy.
 */
export function LoginPopupProvider({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const [state, setState] = useState<{ open: boolean; nextPath?: string }>({
    open: false,
  });

  const open = useCallback((nextPath?: string) => {
    setState({ open: true, nextPath });
  }, []);

  const value = useMemo(() => ({ open }), [open]);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_POSTHOG_KEY || !process.env.NEXT_PUBLIC_POSTHOG_HOST) {
      return;
    }

    // Analytics identity only; a failure here must not affect auth or the page.
    let unsubscribe: (() => void) | undefined;
    try {
      const {
        data: { subscription },
      } = createClient().auth.onAuthStateChange((event, session) => {
        if ((event === "INITIAL_SESSION" || event === "SIGNED_IN") && session?.user) {
          identifyUser(session.user);
        }

        if (event === "SIGNED_OUT") {
          resetAnalyticsUser();
        }
      });
      unsubscribe = () => subscription.unsubscribe();
    } catch {
      unsubscribe = undefined;
    }

    return () => unsubscribe?.();
  }, []);

  return (
    <LoginPopupContext.Provider value={value}>
      {children}
      <LoginPopup
        open={state.open}
        onClose={() => setState((s) => ({ ...s, open: false }))}
        nextPath={state.nextPath}
      />
    </LoginPopupContext.Provider>
  );
}
