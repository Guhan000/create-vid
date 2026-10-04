"use client";

import { useLoginPopupContext } from "../LoginPopupProvider";
import { Button, type ButtonSize } from "../ui/Button";
import { createClient } from "@/lib/supabase/client";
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
  className,
  children = "Generate video",
}: {
  href: string;
  size?: ButtonSize;
  className?: string;
  children?: React.ReactNode;
}): React.ReactElement {
  const popup = useLoginPopupContext();
  const router = useRouter();
  const [checking, setChecking] = useState(false);

  async function handleClick(): Promise<void> {
    setChecking(true);
    try {
      const {
        data: { user },
      } = await createClient().auth.getUser();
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
      loading={checking}
      className={className}
      onClick={() => {
        void handleClick();
      }}
    >
      {children}
      {checking ? null : <ArrowRight aria-hidden />}
    </Button>
  );
}
