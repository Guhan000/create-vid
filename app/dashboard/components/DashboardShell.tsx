"use client";

import { ToastProvider } from "@/app/components/ui/Toast";
import { TooltipProvider } from "@/app/components/ui/Tooltip";
import { CreditBalanceProvider } from "@/app/dashboard/components/create/useCreditBalance";
import { PipelineVersionProvider } from "@/app/dashboard/components/create/usePipelineVersion";
import { AiModesProvider } from "@/app/dashboard/components/create/useAiModes";
import { cn } from "@/lib/utils";
import * as RadixDialog from "@radix-ui/react-dialog";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { MobileTabBar } from "./shell/MobileTabBar";
import { SidebarContent } from "./shell/Sidebar";
import { Topbar } from "./shell/Topbar";

const CREDIT_REFRESH_STALE_MS = 60_000;
const COLLAPSED_KEY = "cv.sidebar.collapsed";

function loadCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) === "true";
  } catch {
    return false;
  }
}

function saveCollapsed(value: boolean): void {
  try {
    window.localStorage.setItem(COLLAPSED_KEY, String(value));
  } catch {
    // ignore quota/private-mode errors
  }
}

function normalizeCredits(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

/**
 * Dashboard frame. From md up there is no top bar: the sidebar (240 / 64
 * collapsed from lg, 64 rail on tablets) carries brand, New video, nav,
 * credits and the account menu, and the page sits on a recessed "stage"
 * (bg-deep, rounded, inset 8px) inside the surface-colored frame. Phones get
 * a slim header, a drawer and the bottom tab bar. The stage sets
 * `--cv-gutter`, which PageContainer uses to bleed its scroll area to the
 * stage edges while keeping one left edge.
 */
export function DashboardShell({
  userEmail,
  userAvatarUrl = null,
  credits,
  isSubscribed,
  pipelineVersion = 1,
  aiModesEnabled = false,
  children,
}: {
  userEmail: string;
  userAvatarUrl?: string | null;
  credits: number;
  isSubscribed: boolean;
  pipelineVersion?: 1 | 2;
  /** AI Film / AI Clip rollout (VIDEO_AI_MODES) for this user. */
  aiModesEnabled?: boolean;
  children: React.ReactNode;
}): React.ReactElement {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [creditBalance, setCreditBalance] = useState(() => normalizeCredits(credits));
  const [collapsed, setCollapsed] = useState(false);
  const creditRequestRef = useRef<AbortController | null>(null);
  const lastCreditRefreshRef = useRef(0);

  useEffect(() => {
    setCollapsed(loadCollapsed());
  }, []);

  useEffect(() => {
    setCreditBalance(normalizeCredits(credits));
  }, [credits]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  // The drawer is phone-only; close it if the viewport grows past md (rotation),
  // or it would stay open (scroll-locked) behind its md:hidden styles.
  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    const onChange = (): void => {
      if (query.matches) setMobileNavOpen(false);
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const refreshCredits = useCallback((force = false): void => {
    const now = Date.now();
    if (!force && now - lastCreditRefreshRef.current < CREDIT_REFRESH_STALE_MS) {
      return;
    }
    lastCreditRefreshRef.current = now;
    creditRequestRef.current?.abort();
    const controller = new AbortController();
    creditRequestRef.current = controller;

    void (async () => {
      try {
        const response = await fetch("/api/billing/credits", {
          cache: "no-store",
          credentials: "include",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data = (await response.json()) as { balance?: number };
        if (typeof data.balance === "number") {
          setCreditBalance(normalizeCredits(data.balance));
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        // Keep the last known balance if the lightweight refresh fails.
      } finally {
        if (creditRequestRef.current === controller) {
          creditRequestRef.current = null;
        }
      }
    })();
  }, []);

  useEffect(() => {
    const onRefresh = (): void => refreshCredits(true);
    const onFocus = (): void => refreshCredits(false);
    const onVisibilityChange = (): void => {
      if (document.visibilityState === "visible") refreshCredits(false);
    };

    window.addEventListener("cv:credits-refresh", onRefresh);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      creditRequestRef.current?.abort();
      window.removeEventListener("cv:credits-refresh", onRefresh);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [refreshCredits]);

  function toggleCollapsed(): void {
    setCollapsed((prev) => {
      const next = !prev;
      saveCollapsed(next);
      return next;
    });
  }

  return (
    <CreditBalanceProvider balance={creditBalance} refresh={() => refreshCredits(true)}>
      <PipelineVersionProvider version={pipelineVersion}>
      <AiModesProvider enabled={aiModesEnabled}>
      <TooltipProvider>
        <ToastProvider>
          <div className="flex h-dvh max-h-dvh min-h-0 overflow-hidden bg-cv-bg-surface text-cv-text-primary">
            {/* Desktop sidebar */}
            <aside
              id="dashboard-sidebar"
              className={cn(
                "hidden h-dvh shrink-0 transition-[width] duration-base ease-cv lg:block",
                collapsed ? "w-16" : "w-60",
              )}
            >
              <SidebarContent
                pathname={pathname}
                collapsed={collapsed}
                onToggleCollapsed={toggleCollapsed}
                isSubscribed={isSubscribed}
                credits={creditBalance}
                userEmail={userEmail}
                userAvatarUrl={userAvatarUrl}
              />
            </aside>

            {/* Tablet rail: always collapsed, no toggle (768–1023) */}
            <aside
              aria-label="Sidebar"
              className="hidden h-dvh w-16 shrink-0 md:block lg:hidden"
            >
              <SidebarContent
                pathname={pathname}
                collapsed
                isSubscribed={isSubscribed}
                credits={creditBalance}
                userEmail={userEmail}
                userAvatarUrl={userAvatarUrl}
              />
            </aside>

            {/* Phone drawer */}
            <RadixDialog.Root open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <RadixDialog.Portal>
                <RadixDialog.Overlay className="cv-animate-overlay-in fixed inset-0 z-overlay bg-cv-backdrop md:hidden" />
                <RadixDialog.Content
                  id="dashboard-mobile-nav"
                  aria-describedby={undefined}
                  className="fixed inset-y-0 left-0 z-modal w-[min(17.5rem,calc(100vw-3rem))] border-r border-cv-border bg-cv-bg-surface pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-modal focus:outline-none data-[state=open]:animate-[cv-drawer-in_var(--cv-duration-slow)_var(--cv-ease-out)] motion-reduce:animate-none md:hidden"
                >
                  <RadixDialog.Title className="sr-only">Navigation</RadixDialog.Title>
                  <SidebarContent
                    pathname={pathname}
                    collapsed={false}
                    onNavigate={() => setMobileNavOpen(false)}
                    isSubscribed={isSubscribed}
                    credits={creditBalance}
                    userEmail={userEmail}
                    userAvatarUrl={userAvatarUrl}
                  />
                </RadixDialog.Content>
              </RadixDialog.Portal>
            </RadixDialog.Root>

            <div className="flex min-h-0 min-w-0 flex-1 flex-col md:py-2 md:pr-2">
              <Topbar
                credits={creditBalance}
                userEmail={userEmail}
                userAvatarUrl={userAvatarUrl}
                isSubscribed={isSubscribed}
                mobileNavOpen={mobileNavOpen}
                onOpenMobileNav={() => setMobileNavOpen(true)}
              />
              <main
                id="main"
                className="flex min-h-0 flex-1 flex-col overflow-hidden bg-cv-bg-deep px-[var(--cv-gutter)] pt-[var(--cv-gutter-top)] [--cv-gutter-top:1rem] [--cv-gutter:1rem] sm:[--cv-gutter:1.5rem] md:rounded-xl md:border md:border-cv-border md:[--cv-gutter-top:1.25rem] lg:[--cv-gutter-top:1.5rem] lg:[--cv-gutter:1.5rem]"
              >
                {children}
              </main>
              <MobileTabBar pathname={pathname} />
            </div>
          </div>
        </ToastProvider>
      </TooltipProvider>
      </AiModesProvider>
      </PipelineVersionProvider>
    </CreditBalanceProvider>
  );
}
