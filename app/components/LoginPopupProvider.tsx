"use client";

import { LoginPopup } from "./LoginPopup";
import { createContext, useCallback, useContext, useMemo, useState } from "react";

type LoginPopupContextValue = {
  open: (nextPath?: string) => void;
};

const LoginPopupContext = createContext<LoginPopupContextValue | null>(null);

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
