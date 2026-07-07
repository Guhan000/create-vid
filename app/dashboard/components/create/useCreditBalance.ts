"use client";

import {
  createContext,
  createElement,
  useContext,
  type ReactElement,
  type ReactNode,
} from "react";

type CreditBalanceContextValue = {
  balance: number | null;
  refresh: () => void;
};

const CreditBalanceContext = createContext<CreditBalanceContextValue | null>(null);

export function CreditBalanceProvider({
  balance,
  refresh,
  children,
}: {
  balance: number | null;
  refresh: () => void;
  children: ReactNode;
}): ReactElement {
  return createElement(
    CreditBalanceContext.Provider,
    { value: { balance, refresh } },
    children,
  );
}

/**
 * Shared credit balance for create forms. DashboardShell owns the only API
 * refresh path; this hook just reads that state so forms do not duplicate
 * `/api/billing/credits` calls.
 */
export function useCreditBalance(): number | null {
  return useContext(CreditBalanceContext)?.balance ?? null;
}

export function useRefreshCreditBalance(): () => void {
  return useContext(CreditBalanceContext)?.refresh ?? (() => undefined);
}
