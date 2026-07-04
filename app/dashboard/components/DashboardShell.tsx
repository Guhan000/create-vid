"use client";

import { cn } from "@/lib/utils";
import {
  ChevronDown,
  ChevronRight,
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
import { useEffect, useRef, useState } from "react";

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

const routeContexts = [
  {
    match: (path: string) => path.startsWith("/dashboard/create/faceless"),
    section: "Create",
    title: "Faceless",
    description: "Script, voice, visuals, captions, and render.",
  },
  {
    match: (path: string) => path.startsWith("/dashboard/create/avatar"),
    section: "Create",
    title: "Avatar",
    description: "Presenter-led clips for social video.",
  },
  {
    match: (path: string) => path.startsWith("/dashboard/create/talking-character"),
    section: "Create",
    title: "Talking Character",
    description: "Character-led short-form delivery.",
  },
  {
    match: (path: string) => path.startsWith("/dashboard/create/gameplay"),
    section: "Create",
    title: "Gameplay",
    description: "Portrait gameplay with narration and captions.",
  },
  {
    match: (path: string) => path === "/dashboard" || path.startsWith("/dashboard/create"),
    section: "Create",
    title: "Video Studio",
    description: "Choose and configure a generation workflow.",
  },
  {
    match: (path: string) => path.startsWith("/dashboard/history"),
    section: "Library",
    title: "History",
    description: "Review completed and in-progress videos.",
  },
  {
    match: (path: string) =>
      path.startsWith("/dashboard/schedule-post") ||
      path.startsWith("/dashboard/auto-post"),
    section: "Distribution",
    title: "Schedule Post",
    description: "Prepare publishing and scheduling tasks.",
  },
  {
    match: (path: string) => path.startsWith("/dashboard/billing"),
    section: "Account",
    title: "Billing",
    description: "Manage credits, plan, and usage.",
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
  const [createExpanded, setCreateExpanded] = useState(true);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setCollapsed(loadCollapsed());
    setCreateExpanded(loadCreateExpanded());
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
  const routeContext =
    routeContexts.find((context) => context.match(pathname)) ?? {
      section: "Dashboard",
      title: "Overview",
      description: "Manage your video workspace.",
    };
  const creditsLabel = creditBalance.toLocaleString();
  const createActive =
    pathname === "/dashboard" || pathname.startsWith("/dashboard/create");

  // ── Mobile drawer (always fully expanded) ──────────────────────────────────
  const mobileDrawer = (
    <>
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-cv-border bg-cv-bg-deep/45 px-4">
        <Link
          href="/dashboard/create"
          onClick={() => setMobileNavOpen(false)}
          className="flex items-center gap-2.5"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-cv-gold text-cv-bg-deep shadow-[0_0_18px_-8px_var(--cv-gold-glow)]">
            <Clapperboard className="h-[1.05rem] w-[1.05rem]" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold tracking-tight text-cv-text-primary">
              CreatVid
            </span>
            <span className="block text-xs text-cv-text-tertiary">
              Studio workspace
            </span>
          </span>
        </Link>
      </div>

      <nav
        className="cv-scrollbar-dashboard flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-3"
        aria-label="Dashboard"
      >
        <div>
          <p className="px-2 pb-1 text-xs font-medium text-cv-text-tertiary">
            Create
          </p>
          <button
            type="button"
            onClick={toggleCreateExpanded}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-colors",
              createActive
                ? "bg-cv-gold text-cv-bg-deep"
                : "text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary",
            )}
            aria-expanded={createExpanded}
            aria-controls="dashboard-mobile-create-nav"
          >
            <Clapperboard
              className={cn(
                "h-[1.125rem] w-[1.125rem] shrink-0",
                createActive
                  ? "text-cv-bg-deep"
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
            <div id="dashboard-mobile-create-nav" className="mt-1 space-y-0.5 pl-4">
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
                      "flex min-h-9 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-cv-gold-subtle text-cv-gold-bright ring-1 ring-inset ring-cv-border-strong"
                        : "text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active ? "text-cv-gold-bright" : "text-cv-text-tertiary",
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
        <div className="my-1 h-px bg-cv-border/70" />
        <p className="px-2 pb-1 text-xs font-medium text-cv-text-tertiary">
          Manage
        </p>
        {navItems.map(({ href, label, icon: Icon, isActive }) => {
          const active = isActive(pathname);
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setMobileNavOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-cv-gold-subtle text-cv-gold-bright ring-1 ring-inset ring-cv-border-strong"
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

      <div className="shrink-0 border-t border-cv-border bg-cv-bg-deep/35 p-3">
        <div className="rounded-lg border border-cv-border bg-cv-bg-elevated/45 p-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cv-border bg-cv-bg-card text-[11px] font-semibold text-cv-gold-bright"
              aria-hidden
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-cv-text-primary">
                {userEmail}
              </p>
              <p className="text-[11px] text-cv-text-tertiary">Free plan</p>
            </div>
          </div>
          <Link
            href="/dashboard/billing"
            onClick={() => setMobileNavOpen(false)}
            className="mt-3 flex items-center justify-between rounded-lg border border-cv-border bg-cv-bg-deep/60 px-3 py-2 transition-colors hover:border-cv-border-strong hover:bg-cv-bg-elevated"
          >
            <span className="flex items-center gap-1.5 text-xs text-cv-text-secondary">
              <Coins className="h-3.5 w-3.5 text-cv-gold-muted" aria-hidden />
              Credits
            </span>
            <span className="tabular-nums text-sm font-semibold text-cv-gold-bright">
              {creditsLabel}
            </span>
          </Link>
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
          "flex h-16 shrink-0 items-center border-b border-cv-border bg-cv-bg-deep/35",
          collapsed ? "justify-center px-2" : "justify-between px-3",
        )}
      >
        {!collapsed && (
          <Link
            href="/dashboard/create"
            className="group flex min-w-0 items-center gap-2.5 rounded-lg px-1 py-1"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-cv-gold text-cv-bg-deep shadow-[0_0_18px_-8px_var(--cv-gold-glow)] transition-transform duration-200 group-hover:scale-[1.03]">
              <Clapperboard className="h-[1.05rem] w-[1.05rem]" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold tracking-tight text-cv-text-primary">
                CreatVid
              </span>
              <span className="block truncate text-xs text-cv-text-tertiary">
                Studio workspace
              </span>
            </span>
          </Link>
        )}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-controls="dashboard-sidebar"
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cv-border/80 text-cv-text-tertiary transition hover:border-cv-border-strong hover:bg-cv-bg-elevated hover:text-cv-text-primary"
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
        className="cv-scrollbar-dashboard flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden p-3"
        aria-label="Dashboard"
      >
        {!collapsed && (
          <p className="px-2 pb-1 text-xs font-medium text-cv-text-tertiary">
            Create
          </p>
        )}
        {collapsed ? (
          <Link
            href="/dashboard/create"
            title="Create Video"
            className={cn(
              "group relative flex items-center justify-center rounded-lg p-2.5 transition-all duration-200",
              createActive
                ? "bg-cv-gold text-cv-bg-deep"
                : "text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary",
            )}
          >
            <Clapperboard
              className={cn(
                "h-[1.125rem] w-[1.125rem] shrink-0 transition-colors",
                createActive
                  ? "text-cv-bg-deep"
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
                "group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-all duration-200",
                createActive
                  ? "bg-cv-gold text-cv-bg-deep"
                  : "text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary",
              )}
              aria-expanded={createExpanded}
              aria-controls="dashboard-create-nav"
            >
              <Clapperboard
                className={cn(
                  "h-[1.125rem] w-[1.125rem] shrink-0 transition-colors",
                  createActive
                    ? "text-cv-bg-deep"
                    : "text-cv-text-tertiary group-hover:text-cv-text-secondary",
                )}
                aria-hidden
              />
              <span className="min-w-0 flex-1 whitespace-nowrap text-sm font-medium">
                Create Video
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 transition-transform duration-200",
                  createActive ? "text-cv-bg-deep/70" : "text-cv-text-tertiary",
                  createExpanded && "rotate-180",
                )}
                aria-hidden
              />
            </button>
            {createExpanded ? (
              <div id="dashboard-create-nav" className="mt-1 space-y-0.5 pl-4">
                {createItems.map(({ href, label, icon: Icon }) => {
                  const active =
                    pathname === href ||
                    (href === "/dashboard/create" && pathname === "/dashboard");
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={cn(
                        "group flex min-h-9 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-cv-gold-subtle text-cv-gold-bright ring-1 ring-inset ring-cv-border-strong"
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
                      <span className="min-w-0 truncate">{label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        )}
        <div className={cn("my-1 h-px bg-cv-border/70", collapsed && "mx-1")} />
        {!collapsed && (
          <p className="px-2 pb-1 text-xs font-medium text-cv-text-tertiary">
            Manage
          </p>
        )}
        {navItems.map(({ href, label, icon: Icon, isActive }) => {
          const active = isActive(pathname);
          return (
            <Link
              key={href}
              href={href}
              title={collapsed ? label : undefined}
              className={cn(
                "group relative flex items-center rounded-lg transition-all duration-200",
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
        <div className="flex shrink-0 justify-center border-t border-cv-border bg-cv-bg-deep/35 py-3">
          <div
            title={`${userEmail} · ${creditsLabel} credits`}
            className="flex h-9 w-9 cursor-default items-center justify-center rounded-lg border border-cv-border bg-cv-bg-card text-[11px] font-semibold text-cv-gold-bright"
            aria-label={`${userEmail}, ${creditsLabel} credits`}
          >
            {initials}
          </div>
        </div>
      ) : (
        <div className="shrink-0 border-t border-cv-border bg-cv-bg-deep/35 p-3">
          <div className="rounded-lg border border-cv-border bg-cv-bg-elevated/45 p-3">
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cv-border bg-cv-bg-card text-[11px] font-semibold text-cv-gold-bright"
                aria-hidden
              >
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-cv-text-primary">
                  {userEmail}
                </p>
                <p className="text-[11px] text-cv-text-tertiary">Free plan</p>
              </div>
            </div>
            <Link
              href="/dashboard/billing"
              className="mt-3 flex items-center justify-between rounded-lg border border-cv-border bg-cv-bg-deep/60 px-3 py-2 transition-colors hover:border-cv-border-strong hover:bg-cv-bg-elevated"
            >
              <span className="flex items-center gap-1.5 text-xs text-cv-text-secondary">
                <Coins className="h-3.5 w-3.5 text-cv-gold-muted" aria-hidden />
                Credits
              </span>
              <span className="tabular-nums text-sm font-semibold text-cv-gold-bright">
                {creditsLabel}
              </span>
            </Link>
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="flex h-dvh max-h-dvh min-h-0 overflow-hidden bg-cv-bg-deep text-cv-text-primary">
      {/* Desktop sidebar */}
      <aside
        id="dashboard-sidebar"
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
        ref={mobileDrawerRef}
        role="dialog"
        aria-modal={mobileNavOpen}
        aria-label="Dashboard navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-dvh w-[min(17rem,100vw-3rem)] flex-col border-r border-cv-border bg-cv-bg-surface shadow-2xl transition-transform duration-200 ease-out lg:hidden",
          mobileNavOpen ? "translate-x-0" : "-translate-x-full",
        )}
        aria-hidden={!mobileNavOpen}
        inert={!mobileNavOpen}
      >
        {mobileDrawer}
      </aside>

      {/* Main content */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Desktop top context */}
        <header className="hidden h-16 shrink-0 items-center justify-between border-b border-cv-border bg-cv-bg-surface/80 px-4 backdrop-blur-md lg:flex">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-1.5 text-sm">
              <span className="text-cv-text-tertiary">Dashboard</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-cv-text-tertiary" aria-hidden />
              <span className="text-cv-text-secondary">{routeContext.section}</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-cv-text-tertiary" aria-hidden />
              <span className="truncate font-semibold text-cv-text-primary">
                {routeContext.title}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-cv-text-tertiary">
              {routeContext.description}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/dashboard/create"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-cv-gold px-3 text-sm font-semibold text-cv-bg-deep transition-colors hover:bg-cv-gold-hover active:scale-[0.98]"
            >
              <Clapperboard className="h-4 w-4" aria-hidden />
              New video
            </Link>
            <Link
              href="/dashboard/billing"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-cv-border bg-cv-bg-deep/70 px-3 text-sm font-medium text-cv-text-secondary transition-colors hover:border-cv-border-strong hover:bg-cv-bg-elevated hover:text-cv-text-primary"
              aria-label={`${creditsLabel} credits. Open billing.`}
            >
              <Coins className="h-4 w-4 text-cv-gold-bright" aria-hidden />
              <span className="tabular-nums text-cv-text-primary">{creditsLabel}</span>
              <span className="text-xs text-cv-text-tertiary">credits</span>
            </Link>
          </div>
        </header>

        {/* Mobile top bar */}
        <header className="z-20 flex h-16 shrink-0 items-center gap-3 border-b border-cv-border bg-cv-bg-deep/90 px-4 backdrop-blur-md lg:hidden">
          <button
            type="button"
            ref={mobileMenuButtonRef}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-cv-border text-cv-text-secondary transition hover:bg-cv-bg-elevated hover:text-cv-text-primary"
            aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={mobileNavOpen}
            aria-controls="dashboard-mobile-nav"
            onClick={() => setMobileNavOpen((o) => !o)}
          >
            <Menu className="h-4 w-4" aria-hidden />
            <span className="sr-only">Toggle menu</span>
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-cv-text-primary">
              {routeContext.title}
            </p>
            <p className="truncate text-xs text-cv-text-tertiary">
              {routeContext.section}
            </p>
          </div>
          <Link
            href="/dashboard/billing"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-cv-border bg-cv-bg-elevated/70 px-2.5 text-xs font-semibold text-cv-text-primary"
            aria-label={`${creditsLabel} credits. Open billing.`}
          >
            <Coins className="h-3.5 w-3.5 text-cv-gold-bright" aria-hidden />
            <span className="tabular-nums">{creditsLabel}</span>
          </Link>
        </header>

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col overflow-hidden px-3 py-3 sm:px-4 sm:py-4 lg:max-w-none lg:px-5 lg:py-5">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
