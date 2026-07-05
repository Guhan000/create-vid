"use client";

import { useEffect, useState } from "react";

/**
 * Lightweight read-only view of the signed-in user's credit balance for the
 * create forms' bottom bar ("1,240 → 1,196"). Mirrors the DashboardShell
 * refresh triggers (mount, window focus, and the `cv:credits-refresh` event a
 * successful generation dispatches) so the number stays in sync without any
 * shared state plumbing.
 */
export function useCreditBalance(): number | null {
  const [balance, setBalance] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    let active: AbortController | null = null;

    async function refresh(): Promise<void> {
      active?.abort();
      const controller = new AbortController();
      active = controller;
      try {
        const res = await fetch("/api/billing/credits", {
          cache: "no-store",
          credentials: "include",
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { balance?: number };
        if (!cancelled && typeof data.balance === "number") {
          setBalance(Math.max(0, data.balance));
        }
      } catch {
        // keep the last known value on any failure
      }
    }

    void refresh();
    const onRefresh = (): void => void refresh();
    window.addEventListener("cv:credits-refresh", onRefresh);
    window.addEventListener("focus", onRefresh);
    return () => {
      cancelled = true;
      active?.abort();
      window.removeEventListener("cv:credits-refresh", onRefresh);
      window.removeEventListener("focus", onRefresh);
    };
  }, []);

  return balance;
}
