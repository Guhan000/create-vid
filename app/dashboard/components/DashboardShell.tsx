"use client";

import { cn } from "@/lib/utils";
import {
  Clapperboard,
  Coins,
  CreditCard,
  History,
  Menu,
  PanelLeft,
  Send,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type NavEntry = {
  href: string;
  label: string;
  icon: LucideIcon;
  isActive: (path: string) => boolean;
};

type NavGroup = {
  label: string;
  items: NavEntry[];
};

const navGroups: NavGroup[] = [
  {
    label: "Create",
    items: [
      {
        href: "/dashboard/create",
        label: "New video",
        icon: Clapperboard,
        isActive: (path) =>
          path === "/dashboard" || path.startsWith("/dashboard/create"),
      },
    ],
  },
  {
    label: "Library",
    items: [
      {
        href: "/dashboard/history",
        label: "History",
        icon: History,
        isActive: (path) => path.startsWith("/dashboard/history"),
      },
    ],
  },
  {
    label: "Distribution",
    items: [
      {
        href: "/dashboard/schedule-post",
        label: "Schedule post",
        icon: Send,
        isActive: (path) =>
          path.startsWith("/dashboard/schedule-post") ||
          path.startsWith("/dashboard/auto-post"),
      },
    ],
  },
  {
    label: "Account",
    items: [
      {
        href: "/dashboard/billing",
        label: "Billing",
        icon: CreditCard,
        isActive: (path) => path.startsWith("/dashboard/billing"),
      },
    ],
  },
];

const routeContexts = [
  {
    match: (path: string) => path.startsWith("/dashboard/create/faceless"),
    title: "Create · Faceless",
  },
  {
    match: (path: string) => path.startsWith("/dashboard/create/avatar"),
    title: "Create · Avatar",
  },
  {
    match: (path: string) =>
      path.startsWith("/dashboard/create/talking-character"),
    title: "Create · Talking Character",
  },
  {
    match: (path: string) => path.startsWith("/dashboard/create/gameplay"),
    title: "Create · Gameplay",
  },
  {
    match: (path: string) =>
      path === "/dashboard" || path.startsWith("/dashboard/create"),
    title: "Create",
  },
  {
    match: (path: string) => path.startsWith("/dashboard/history"),
    title: "History",
  },
  {
    match: (path: string) =>
      path.startsWith("/dashboard/schedule-post") ||
      path.startsWith("/dashboard/auto-post"),
    title: "Schedule post",
  },
  {
    match: (path: string) => path.startsWith("/dashboard/billing"),
    title: "Billing",
  },
] as const;

function loadCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem("cv.sidebar.collapsed") === "true";
  } catch {
    return false;
  }
}

function saveCollapsed(value: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem("cv.sidebar.collapsed", String(value));
  } catch {
    // ignore quota/private-mode errors
  }
}

function normalizeCredits(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function DashboardShell({
  userEmail,
  credits,
  children,
}: {
  userEmail: string;
  credits: number;
  children: React.ReactNode;
}): React.ReactElement {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [creditBalance, setCreditBalance] = useState(() => normalizeCredits(credits));
  const [collapsed, setCollapsed] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setCollapsed(loadCollapsed());
  }, []);

  useEffect(() => {
    setCreditBalance(normalizeCredits(credits));
  }, [credits]);

  useEffect(() => {
    let cancelled = false;
    let activeRequest: AbortController | null = null;

    async function refreshCredits(): Promise<void> {
      activeRequest?.abort();
      const controller = new AbortController();
      activeRequest = controller;

      try {
        const response = await fetch("/api/billing/credits", {
          cache: "no-store",
          credentials: "include",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data = (await response.json()) as { balance?: number };
        if (!cancelled && typeof data.balance === "number") {
          setCreditBalance(normalizeCredits(data.balance));
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        // Keep the last known balance if the lightweight refresh fails.
      } finally {
        if (activeRequest === controller) activeRequest = null;
      }
    }

    void refreshCredits();
    const onRefresh = (): void => { void refreshCredits(); };
    const onVisibilityChange = (): void => {
      if (document.visibilityState === "visible") void refreshCredits();
    };

    window.addEventListener("cv:credits-refresh", onRefresh);
    window.addEventListener("focus", onRefresh);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelled = true;
      activeRequest?.abort();
      window.removeEventListener("cv:credits-refresh", onRefresh);
      window.removeEventListener("focus", onRefresh);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [pathname]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileNavOpen]);

  useEffect(() => {
    if (!mobileNavOpen) return;

    const drawer = mobileDrawerRef.current;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const fallbackFocus = mobileMenuButtonRef.current;
    const focusableSelector = [
      "a[href]",
      "button:not([disabled])",
      "textarea:not([disabled])",
      "input:not([disabled])",
      "select:not([disabled])",
      "[tabindex]:not([tabindex='-1'])",
    ].join(",");

    const getFocusable = (): HTMLElement[] =>
      Array.from(drawer?.querySelectorAll<HTMLElement>(focusableSelector) ?? [])
        .filter((element) => !element.hasAttribute("disabled") && element.offsetParent !== null);

    const focusFrame = window.requestAnimationFrame(() => {
      getFocusable()[0]?.focus();
    });

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileNavOpen(false);
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", onKeyDown);
      if (previousFocus?.isConnected) {
        previousFocus.focus();
      } else {
        fallbackFocus?.focus();
      }
    };
  }, [mobileNavOpen]);

  function toggleCollapsed(): void {
    setCollapsed((prev) => {
      const next = !prev;
      saveCollapsed(next);
      return next;
    });
  }

  const localPart = userEmail.includes("@")
    ? userEmail.split("@")[0]
    : userEmail;
  const initials = (localPart.replace(/[^a-zA-Z0-9]/g, "").slice(0, 2) || "CV")
    .toUpperCase()
    .padEnd(2, "·");
  const routeContext =
    routeContexts.find((context) => context.match(pathname)) ?? {
      title: "Overview",
    };
  const creditsLabel = creditBalance.toLocaleString();

  const navList = (onNavigate?: () => void) => (
    <nav
      className="cv-scrollbar-dashboard flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden px-2 py-3"
      aria-label="Dashboard"
    >
      {navGroups.map((group) => (
        <div key={group.label}>
          {!collapsed || onNavigate ? (
            <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-cv-text-tertiary">
              {group.label}
            </p>
          ) : null}
          <div className="space-y-0.5">
            {group.items.map(({ href, label, icon: Icon, isActive }) => {
              const active = isActive(pathname);
              const iconOnly = collapsed && !onNavigate;
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={onNavigate}
                  title={iconOnly ? label : undefined}
                  className={cn(
                    "group flex items-center rounded-md text-sm transition-colors",
                    iconOnly ? "justify-center p-2" : "gap-2.5 px-2 py-1.5",
                    active
                      ? "bg-cv-bg-card font-medium text-cv-text-primary"
                      : "text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      active
                        ? "text-cv-gold-bright"
                        : "text-cv-text-tertiary group-hover:text-cv-text-secondary",
                    )}
                    aria-hidden
                  />
                  {iconOnly ? (
                    <span className="sr-only">{label}</span>
                  ) : (
                    <span className="min-w-0 truncate">{label}</span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  const sidebarFooter = (onNavigate?: () => void) =>
    collapsed && !onNavigate ? (
      <div className="flex shrink-0 justify-center border-t border-cv-border py-3">
        <div
          title={`${userEmail} · ${creditsLabel} credits`}
          className="flex h-8 w-8 cursor-default items-center justify-center rounded-full border border-cv-border bg-cv-bg-card text-[10px] font-semibold text-cv-text-secondary"
          aria-label={`${userEmail}, ${creditsLabel} credits`}
        >
          {initials}
        </div>
      </div>
    ) : (
      <div className="shrink-0 space-y-2 border-t border-cv-border p-3">
        <Link
          href="/dashboard/billing"
          onClick={onNavigate}
          className="flex items-center justify-between rounded-md border border-cv-border bg-cv-bg-elevated/60 px-2.5 py-2 transition-colors hover:border-cv-border-strong"
        >
          <span className="flex items-center gap-1.5 text-xs text-cv-text-secondary">
            <Coins className="h-3.5 w-3.5 text-cv-gold-bright" aria-hidden />
            Credits
          </span>
          <span className="tabular-nums text-sm font-semibold text-cv-text-primary">
            {creditsLabel}
          </span>
        </Link>
        <div className="flex items-center gap-2 px-0.5">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-cv-border bg-cv-bg-card text-[10px] font-semibold text-cv-text-secondary"
            aria-hidden
          >
            {initials}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-xs font-medium text-cv-text-primary">
              {userEmail}
            </span>
            <span className="block text-[10px] text-cv-text-tertiary">Free plan</span>
          </span>
        </div>
      </div>
    );

  const brandHeader = (onNavigate?: () => void) => (
    <div
      className={cn(
        "flex h-14 shrink-0 items-center border-b border-cv-border",
        collapsed && !onNavigate ? "justify-center px-2" : "justify-between px-3",
      )}
    >
      {(!collapsed || onNavigate) && (
        <Link
          href="/dashboard/create"
          onClick={onNavigate}
          className="flex min-w-0 items-center gap-2 rounded-md px-1 py-1"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-cv-gold text-cv-bg-deep">
            <Clapperboard className="h-3.5 w-3.5" aria-hidden />
          </span>
          <span className="truncate text-sm font-semibold tracking-tight text-cv-text-primary">
            CreatVid
          </span>
        </Link>
      )}
      {!onNavigate ? (
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-controls="dashboard-sidebar"
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-cv-text-tertiary transition-colors hover:bg-cv-bg-elevated hover:text-cv-text-primary"
        >
          <PanelLeft
            className={cn(
              "h-4 w-4 transition-transform duration-200",
              collapsed && "rotate-180",
            )}
            aria-hidden
          />
        </button>
      ) : null}
    </div>
  );

  return (
    <div className="flex h-dvh max-h-dvh min-h-0 overflow-hidden bg-cv-bg-deep text-cv-text-primary">
      {/* Desktop sidebar */}
      <aside
        id="dashboard-sidebar"
        className={cn(
          "relative z-30 hidden h-dvh shrink-0 flex-col overflow-hidden border-r border-cv-border bg-cv-bg-surface transition-[width] duration-200 ease-in-out lg:flex",
          collapsed ? "w-14" : "w-[13.5rem]",
        )}
      >
        {brandHeader()}
        {navList()}
        {sidebarFooter()}
      </aside>

      {/* Mobile backdrop */}
      {mobileNavOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
        />
      ) : null}

      {/* Mobile drawer */}
      <aside
        id="dashboard-mobile-nav"
        ref={mobileDrawerRef}
        role="dialog"
        aria-modal={mobileNavOpen}
        aria-label="Dashboard navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-dvh w-[min(16rem,100vw-3rem)] flex-col border-r border-cv-border bg-cv-bg-surface shadow-2xl transition-transform duration-200 ease-out lg:hidden",
          mobileNavOpen ? "translate-x-0" : "-translate-x-full",
        )}
        aria-hidden={!mobileNavOpen}
        inert={!mobileNavOpen}
      >
        {brandHeader(() => setMobileNavOpen(false))}
        {navList(() => setMobileNavOpen(false))}
        {sidebarFooter(() => setMobileNavOpen(false))}
      </aside>

      {/* Main content */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Desktop top bar */}
        <header className="hidden h-14 shrink-0 items-center justify-between border-b border-cv-border bg-cv-bg-surface px-4 lg:flex">
          <p className="min-w-0 truncate text-sm font-medium text-cv-text-primary">
            {routeContext.title}
          </p>
          <Link
            href="/dashboard/billing"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-cv-border px-2.5 text-sm text-cv-text-secondary transition-colors hover:border-cv-border-strong hover:text-cv-text-primary"
            aria-label={`${creditsLabel} credits. Open billing.`}
          >
            <Coins className="h-3.5 w-3.5 text-cv-gold-bright" aria-hidden />
            <span className="tabular-nums font-medium text-cv-text-primary">
              {creditsLabel}
            </span>
            <span className="text-xs text-cv-text-tertiary">credits</span>
          </Link>
        </header>

        {/* Mobile top bar */}
        <header className="z-20 flex h-14 shrink-0 items-center gap-3 border-b border-cv-border bg-cv-bg-surface px-3 lg:hidden">
          <button
            type="button"
            ref={mobileMenuButtonRef}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-cv-border text-cv-text-secondary transition-colors hover:bg-cv-bg-elevated hover:text-cv-text-primary"
            aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={mobileNavOpen}
            aria-controls="dashboard-mobile-nav"
            onClick={() => setMobileNavOpen((o) => !o)}
          >
            <Menu className="h-4 w-4" aria-hidden />
            <span className="sr-only">Toggle menu</span>
          </button>
          <p className="min-w-0 flex-1 truncate text-sm font-medium text-cv-text-primary">
            {routeContext.title}
          </p>
          <Link
            href="/dashboard/billing"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-cv-border px-2.5 text-xs font-medium text-cv-text-primary"
            aria-label={`${creditsLabel} credits. Open billing.`}
          >
            <Coins className="h-3.5 w-3.5 text-cv-gold-bright" aria-hidden />
            <span className="tabular-nums">{creditsLabel}</span>
          </Link>
        </header>

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="mx-auto flex min-h-0 w-full flex-1 flex-col overflow-hidden px-3 py-3 sm:px-4 sm:py-4 lg:px-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
