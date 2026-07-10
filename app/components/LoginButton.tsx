"use client";

import { cn } from "@/lib/utils";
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
  return (
    <>
      <button
        type="button"
        onClick={() => (popup ? popup.open(nextPath) : setPopupOpen(true))}
        className={cn(
          "flex h-12 w-full items-center justify-center rounded-full border border-solid border-black/[.08] px-5 transition-colors hover:border-transparent  md:w-[158px]",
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
