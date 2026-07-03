"use client";

import { cn } from "@/lib/utils";
import {
  ChevronDown,
  Clapperboard,
  Coins,
  CreditCard,
  Film,
  Gamepad2,
  History,
  House,
  Menu,
  MessagesSquare,
  PanelLeft,
  Send,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const navItems = [
  {
    href: "/dashboard/history",
    label: "History",
    icon: History,
    isActive: (path: string) => path.startsWith("/dashboard/history"),
  },
  {
    href: "/dashboard/schedule-post",
    label: "Schedule Post",
    icon: Send,
    isActive: (path: string) =>
      path.startsWith("/dashboard/schedule-post") ||
      path.startsWith("/dashboard/auto-post"),
  },
  {
    href: "/dashboard/billing",
    label: "Billing",
    icon: CreditCard,
    isActive: (path: string) => path.startsWith("/dashboard/billing"),
  },
] as const;

const createItems = [
  {
    href: "/dashboard/create",
    label: "Home",
    icon: House,
  },
  {
    href: "/dashboard/create/faceless",
    label: "Faceless",
    icon: Film,
  },
  {
    href: "/dashboard/create/avatar",
    label: "Avatar",
    icon: UserRound,
  },
  {
    href: "/dashboard/create/talking-character",
    label: "Talking Character",
    icon: MessagesSquare,
  },
  {
    href: "/dashboard/create/gameplay",
    label: "Gameplay",
    icon: Gamepad2,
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

function loadCreateExpanded(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem("cv.sidebar.createExpanded") !== "false";
  } catch {
    return true;
  }
}

function saveCreateExpanded(value: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem("cv.sidebar.createExpanded", String(value));
  } catch {
    // ignore quota/private-mode errors
  }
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
  const [creditBalance, setCreditBalance] = useState(credits);
  const [collapsed, setCollapsed] = useState(false);
  const [createExpanded, setCreateExpanded] = useState(true);

  useEffect(() => {
    setCollapsed(loadCollapsed());
    setCreateExpanded(loadCreateExpanded());
  }, []);

  useEffect(() => {
    setCreditBalance(credits);
  }, [credits]);

  useEffect(() => {
    let cancelled = false;
    async function refreshCredits(): Promise<void> {
      try {
        const response = await fetch("/api/billing/credits", {
          cache: "no-store",
          credentials: "include",
        });
        if (!response.ok) return;
        const data = (await response.json()) as { balance?: number };
        if (!cancelled && typeof data.balance === "number") {
          setCreditBalance(data.balance);
        }
      } catch {
        // Keep the last known balance if the lightweight refresh fails.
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
      window.removeEventListener("cv:credits-refresh", onRefresh);
      window.removeEventListener("focus", onRefresh);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileNavOpen]);

  function toggleCollapsed(): void {
    setCollapsed((prev) => {
      const next = !prev;
      saveCollapsed(next);
      return next;
    });
  }

  function toggleCreateExpanded(): void {
    setCreateExpanded((prev) => {
      const next = !prev;
      saveCreateExpanded(next);
      return next;
    });
  }

  const localPart = userEmail.includes("@")
    ? userEmail.split("@")[0]
    : userEmail;
  const initials = (localPart.replace(/[^a-zA-Z0-9]/g, "").slice(0, 2) || "CV")
    .toUpperCase()
    .padEnd(2, "·");

  // ── Mobile drawer (always fully expanded) ──────────────────────────────────
  const mobileDrawer = (
    <>
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-cv-border px-4">
        <Link
          href="/dashboard/create"
          onClick={() => setMobileNavOpen(false)}
          className="flex items-center gap-2.5"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-cv-gold-bright to-cv-gold-dim text-cv-bg-deep shadow-[0_0_20px_-6px_var(--cv-gold-glow)]">
            <Clapperboard className="h-[1.05rem] w-[1.05rem]" aria-hidden />
          </span>
          <span className="text-base font-semibold tracking-tight text-cv-gold-bright">
            CreatVid
          </span>
        </Link>
      </div>

      <nav
        className="cv-scrollbar-dashboard flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-2"
        aria-label="Dashboard"
      >
        <div>
          <button
            type="button"
            onClick={toggleCreateExpanded}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
              pathname === "/dashboard" || pathname.startsWith("/dashboard/create")
                ? "bg-cv-gold-subtle text-cv-gold-bright ring-1 ring-inset ring-cv-border-strong"
                : "text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary",
            )}
            aria-expanded={createExpanded}
          >
            <Clapperboard
              className={cn(
                "h-[1.125rem] w-[1.125rem] shrink-0",
                pathname === "/dashboard" || pathname.startsWith("/dashboard/create")
                  ? "text-cv-gold-bright"
                  : "text-cv-text-tertiary",
              )}
              aria-hidden
            />
            <span className="min-w-0 flex-1">Create Video</span>
            <ChevronDown
              className={cn(
                "h-4 w-4 shrink-0 text-cv-text-tertiary transition-transform duration-200",
                createExpanded && "rotate-180",
              )}
              aria-hidden
            />
          </button>
          {createExpanded ? (
            <div className="mt-1 space-y-0.5 pl-6">
              {createItems.map(({ href, label, icon: Icon }) => {
                const active =
                  pathname === href ||
                  (href === "/dashboard/create" && pathname === "/dashboard");
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMobileNavOpen(false)}
                    className={cn(
                      "flex min-h-9 items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
                      active
                        ? "bg-cv-gold text-cv-bg-deep"
                        : "text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active ? "text-cv-bg-deep" : "text-cv-text-tertiary",
                      )}
                      aria-hidden
                    />
                    <span className="min-w-0 truncate">{label}</span>
                  </Link>
                );
              })}
            </div>
          ) : null}
        </div>
        {navItems.map(({ href, label, icon: Icon, isActive }) => {
          const active = isActive(pathname);
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setMobileNavOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-cv-gold-subtle text-cv-gold-bright ring-1 ring-inset ring-cv-border-strong shadow-[0_0_20px_-8px_var(--cv-gold-glow)]"
                  : "text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary",
              )}
            >
              <Icon
                className={cn(
                  "h-[1.125rem] w-[1.125rem] shrink-0",
                  active ? "text-cv-gold-bright" : "text-cv-text-tertiary",
                )}
                aria-hidden
              />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-cv-border p-3">
        <div className="rounded-xl border border-cv-border bg-cv-bg-elevated/50 p-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-cv-border bg-cv-bg-card text-[11px] font-semibold text-cv-gold-bright"
              aria-hidden
            >
              {initials}
            </div>
            <p className="min-w-0 flex-1 truncate text-xs font-medium text-cv-text-primary">
              {userEmail}
            </p>
          </div>
          <div className="mt-2.5 flex items-center justify-between rounded-lg border border-cv-border bg-cv-bg-deep/50 px-3 py-2">
            <span className="flex items-center gap-1.5 text-xs text-cv-text-secondary">
              <Coins className="h-3.5 w-3.5 text-cv-gold-muted" aria-hidden />
              Credits
            </span>
            <span className="tabular-nums text-sm font-semibold text-cv-gold-bright">
              {creditBalance.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </>
  );

  // ── Desktop sidebar ────────────────────────────────────────────────────────
  const desktopSidebar = (
    <>
      {/* Header */}
      <div
        className={cn(
          "flex h-14 shrink-0 items-center border-b border-cv-border",
          collapsed ? "justify-center px-2" : "justify-between px-4",
        )}
      >
        {!collapsed && (
          <Link
            href="/dashboard/create"
            className="group flex items-center gap-2.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-cv-gold-bright to-cv-gold-dim text-cv-bg-deep shadow-[0_0_20px_-6px_var(--cv-gold-glow)] transition-transform duration-200 group-hover:scale-105">
              <Clapperboard className="h-[1.05rem] w-[1.05rem]" aria-hidden />
            </span>
            <span className="text-base font-semibold tracking-tight text-cv-gold-bright">
              CreatVid
            </span>
          </Link>
        )}
        <button
          type="button"
          onClick={toggleCollapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-cv-text-tertiary transition hover:bg-cv-bg-elevated hover:text-cv-text-primary"
        >
          <PanelLeft
            className={cn(
              "h-4 w-4 transition-transform duration-200",
              collapsed && "rotate-180",
            )}
            aria-hidden
          />
        </button>
      </div>

      {/* Nav */}
      <nav
        className="cv-scrollbar-dashboard flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden p-2"
        aria-label="Dashboard"
      >
        {collapsed ? (
          <Link
            href="/dashboard/create"
            title="Create Video"
            className={cn(
              "group relative flex items-center justify-center rounded-xl p-2.5 transition-all duration-200",
              pathname === "/dashboard" || pathname.startsWith("/dashboard/create")
                ? "bg-cv-gold-subtle text-cv-gold-bright ring-1 ring-inset ring-cv-border-strong"
                : "text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary",
            )}
          >
            <Clapperboard
              className={cn(
                "h-[1.125rem] w-[1.125rem] shrink-0 transition-colors",
                pathname === "/dashboard" || pathname.startsWith("/dashboard/create")
                  ? "text-cv-gold-bright"
                  : "text-cv-text-tertiary group-hover:text-cv-text-secondary",
              )}
              aria-hidden
            />
            <span className="sr-only">Create Video</span>
          </Link>
        ) : (
          <div>
            <button
              type="button"
              onClick={toggleCreateExpanded}
              className={cn(
                "group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all duration-200",
                pathname === "/dashboard" || pathname.startsWith("/dashboard/create")
                  ? "bg-cv-gold-subtle text-cv-gold-bright ring-1 ring-inset ring-cv-border-strong"
                  : "text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary",
              )}
              aria-expanded={createExpanded}
            >
              <Clapperboard
                className={cn(
                  "h-[1.125rem] w-[1.125rem] shrink-0 transition-colors",
                  pathname === "/dashboard" || pathname.startsWith("/dashboard/create")
                    ? "text-cv-gold-bright"
                    : "text-cv-text-tertiary group-hover:text-cv-text-secondary",
                )}
                aria-hidden
              />
              <span className="min-w-0 flex-1 whitespace-nowrap text-sm font-medium">
                Create Video
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-cv-text-tertiary transition-transform duration-200",
                  createExpanded && "rotate-180",
                )}
                aria-hidden
              />
            </button>
            {createExpanded ? (
              <div className="mt-1 space-y-0.5 pl-6">
                {createItems.map(({ href, label, icon: Icon }) => {
                  const active =
                    pathname === href ||
                    (href === "/dashboard/create" && pathname === "/dashboard");
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={cn(
                        "group flex min-h-9 items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
                        active
                          ? "bg-cv-gold text-cv-bg-deep"
                          : "text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary",
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors",
                          active
                            ? "text-cv-bg-deep"
                            : "text-cv-text-tertiary group-hover:text-cv-text-secondary",
                        )}
                        aria-hidden
                      />
                      <span className="min-w-0 truncate">{label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        )}
        {navItems.map(({ href, label, icon: Icon, isActive }) => {
          const active = isActive(pathname);
          return (
            <Link
              key={href}
              href={href}
              title={collapsed ? label : undefined}
              className={cn(
                "group relative flex items-center rounded-xl transition-all duration-200",
                collapsed ? "justify-center p-2.5" : "gap-3 px-3 py-2.5",
                active
                  ? "bg-cv-gold-subtle text-cv-gold-bright ring-1 ring-inset ring-cv-border-strong"
                  : "text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary",
              )}
            >
              <Icon
                className={cn(
                  "h-[1.125rem] w-[1.125rem] shrink-0 transition-colors",
                  active
                    ? "text-cv-gold-bright"
                    : "text-cv-text-tertiary group-hover:text-cv-text-secondary",
                )}
                aria-hidden
              />
              {!collapsed && (
                <span className="whitespace-nowrap text-sm font-medium">
                  {label}
                </span>
              )}
              {collapsed && <span className="sr-only">{label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* User / Credits */}
      {collapsed ? (
        <div className="shrink-0 border-t border-cv-border py-3 flex justify-center">
          <div
            title={`${userEmail} · ${creditBalance.toLocaleString()} credits`}
            className="flex h-9 w-9 cursor-default items-center justify-center rounded-full border border-cv-border bg-cv-bg-card text-[11px] font-semibold text-cv-gold-bright"
            aria-label={`${userEmail}, ${creditBalance.toLocaleString()} credits`}
          >
            {initials}
          </div>
        </div>
      ) : (
        <div className="shrink-0 border-t border-cv-border p-3">
          <div className="rounded-xl border border-cv-border bg-cv-bg-elevated/50 p-3">
            <div className="flex items-center gap-3">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-cv-border bg-cv-bg-card text-[11px] font-semibold text-cv-gold-bright"
                aria-hidden
              >
                {initials}
              </div>
              <p className="min-w-0 flex-1 truncate text-xs font-medium text-cv-text-primary">
                {userEmail}
              </p>
            </div>
            <div className="mt-2.5 flex items-center justify-between rounded-lg border border-cv-border bg-cv-bg-deep/50 px-3 py-2">
              <span className="flex items-center gap-1.5 text-xs text-cv-text-secondary">
                <Coins className="h-3.5 w-3.5 text-cv-gold-muted" aria-hidden />
                Credits
              </span>
              <span className="tabular-nums text-sm font-semibold text-cv-gold-bright">
                {creditBalance.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="flex h-dvh max-h-dvh min-h-0 overflow-hidden bg-cv-bg-deep text-cv-text-primary">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "relative z-30 hidden h-dvh shrink-0 flex-col overflow-hidden border-r border-cv-border bg-gradient-to-b from-cv-bg-surface to-cv-bg-deep/50 transition-[width] duration-200 ease-in-out lg:flex",
          collapsed ? "w-16" : "w-[15rem]",
        )}
      >
        {desktopSidebar}
      </aside>

      {/* Mobile backdrop */}
      {mobileNavOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] lg:hidden"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
        />
      ) : null}

      {/* Mobile drawer */}
      <aside
        id="dashboard-mobile-nav"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-dvh w-[min(17rem,100vw-3rem)] flex-col border-r border-cv-border bg-cv-bg-surface shadow-2xl transition-transform duration-200 ease-out lg:hidden",
          mobileNavOpen ? "translate-x-0" : "-translate-x-full",
        )}
        aria-hidden={!mobileNavOpen}
      >
        {mobileDrawer}
      </aside>

      {/* Main content */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="z-20 flex h-14 shrink-0 items-center gap-3 border-b border-cv-border bg-cv-bg-deep/90 px-4 backdrop-blur-md lg:hidden">
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-cv-border text-cv-text-secondary transition hover:bg-cv-bg-elevated hover:text-cv-text-primary"
            aria-expanded={mobileNavOpen}
            aria-controls="dashboard-mobile-nav"
            onClick={() => setMobileNavOpen((o) => !o)}
          >
            <Menu className="h-4 w-4" aria-hidden />
            <span className="sr-only">Toggle menu</span>
          </button>
          <Link href="/dashboard/create" className="text-sm font-semibold text-cv-gold-bright">
            CreatVid
          </Link>
        </header>

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col overflow-hidden px-3 py-3 sm:px-4 sm:py-4 lg:max-w-none lg:px-4 lg:py-4">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
