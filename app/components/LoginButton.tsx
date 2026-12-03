"use client";

import { isStudioAuth, STUDIO_HOME } from "@/lib/auth/backend";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";
import { loadSupabaseClient, preloadSupabaseClient } from "@/lib/supabase/lazy-client";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LoginPopup } from "./LoginPopup";
import { useLoginPopupContext } from "./LoginPopupProvider";

type LoginButtonProps = {
  className?: string;
  children?: React.ReactNode;
  nextPath?: string;
};

/**
 * The one way to open the login popup. Inside a LoginPopupProvider it opens
 * the shared dialog; outside one it falls back to a local instance.
 */
export function LoginButton({
  className,
  children = "Log in",
  nextPath,
}: LoginButtonProps): React.ReactElement {
  const popup = useLoginPopupContext();
  const [popupOpen, setPopupOpen] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(false);
  const router = useRouter();

  async function handleClick(): Promise<void> {
    if (checkingAuth) return;
    setCheckingAuth(true);
    try {
      // Studio login (Better Auth) or Supabase, by the same build flag as the popup.
      let signedIn: boolean;
      if (isStudioAuth) {
        const { authClient } = await import("@/lib/auth/client");
        const { data } = await authClient.getSession();
        signedIn = Boolean(data?.user);
      } else {
        const supabase = await loadSupabaseClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        signedIn = Boolean(user);
      }

      // Already signed in: go where the login would have led (e.g. checkout).
      if (signedIn) {
        router.push(safeRedirectPath(nextPath, isStudioAuth ? STUDIO_HOME : undefined));
        router.refresh();
        return;
      }
    } catch {
      // If the lightweight auth check fails, keep the normal login path usable.
    } finally {
      setCheckingAuth(false);
    }

    if (popup) {
      popup.open(nextPath);
    } else {
      setPopupOpen(true);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          void handleClick();
        }}
        // Start downloading the auth client as soon as a click looks likely.
        onPointerEnter={isStudioAuth ? undefined : preloadSupabaseClient}
        onPointerDown={isStudioAuth ? undefined : preloadSupabaseClient}
        onFocus={isStudioAuth ? undefined : preloadSupabaseClient}
        disabled={checkingAuth}
        className={cn(
          "flex h-12 w-full items-center justify-center rounded-full border border-solid border-black/[.08] px-5 transition-colors hover:border-transparent  md:w-[158px]",
          checkingAuth && "cursor-wait opacity-75",
          className,
        )}
      >
        {children}
      </button>
      {popup === null && (
        <LoginPopup
          open={popupOpen}
          onClose={() => setPopupOpen(false)}
          nextPath={nextPath}
        />
      )}
    </>
  );
}
