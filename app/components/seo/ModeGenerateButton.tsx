"use client";

import { useLoginPopupContext } from "../LoginPopupProvider";
import { Button, type ButtonSize, type ButtonVariant } from "../ui/Button";
import { loadSupabaseClient, preloadSupabaseClient } from "@/lib/supabase/lazy-client";
import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Primary CTA on the SEO mode pages. Signed in → the mode's create page in the
 * dashboard. Signed out → the shared login popup, returning to that page after.
 */
export function ModeGenerateButton({
  href,
  size = "lg",
  variant = "primary",
  className,
  children = "Generate video",
}: {
  href: string;
  size?: ButtonSize;
  variant?: ButtonVariant;
  className?: string;
  children?: React.ReactNode;
}): React.ReactElement {
  const popup = useLoginPopupContext();
  const router = useRouter();
  const [checking, setChecking] = useState(false);

  async function handleClick(): Promise<void> {
    setChecking(true);
    try {
      const supabase = await loadSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        router.push(href);
        return;
      }
    } catch {
      // Auth check failed - fall through to the login popup.
    } finally {
      setChecking(false);
    }
    popup?.open(href);
  }

  return (
    <Button
      size={size}
      variant={variant}
      loading={checking}
      className={className}
      onClick={() => {
        void handleClick();
      }}
      // Start downloading the auth client as soon as a click looks likely.
      onPointerEnter={preloadSupabaseClient}
      onPointerDown={preloadSupabaseClient}
      onFocus={preloadSupabaseClient}
    >
      {children}
      {checking ? null : <ArrowRight aria-hidden />}
    </Button>
  );
}
