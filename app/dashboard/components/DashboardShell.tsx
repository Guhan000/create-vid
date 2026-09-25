"use client";

import { FullLogo, LogoIcon } from "@/app/components/BrandLogo";
import { cn } from "@/lib/utils";
import { CreditBalanceProvider } from "@/app/dashboard/components/create/useCreditBalance";
import {
  BarChart3,
  ChevronsUpDown,
  Clapperboard,
  Coins,
  CreditCard,
  History,
  Home,
  LogOut,
  Menu,
  PanelLeft,
  Send,
  ShieldCheck,
  Sparkles,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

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
    label: "",
    items: [
      {
        href: "/dashboard",
        label: "Home",
        icon: Home,
        isActive: (path) => path === "/dashboard",
      },
    ],
  },
  {
    label: "Create",
    items: [
      {
        href: "/dashboard/create/faceless",
        label: "New video",
        icon: Clapperboard,
        isActive: (path) => path.startsWith("/dashboard/create"),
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
      {
        href: "/dashboard/library",
        label: "Library",
        icon: BarChart3,
        isActive: (path) => path.startsWith("/dashboard/library"),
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
    match: (path: string) => path.startsWith("/dashboard/create"),
    title: "Create",
  },
  {
    match: (path: string) => path.startsWith("/dashboard/library"),
    title: "Library",
  },
  {
    match: (path: string) => path.startsWith("/dashboard/history"),
    title: "History",
  },
  {
    match: (path: string) => path === "/dashboard",
    title: "Home",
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
  {
    match: (path: string) => path.startsWith("/dashboard/account"),
    title: "Account",
  },
] as const;

const CREDIT_REFRESH_STALE_MS = 60_000;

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

function AccountMenu({
  userEmail,
  initials,
  isSubscribed,
  creditsLabel,
  collapsed,
  onNavigate,
}: {
  userEmail: string;
  initials: string;
  isSubscribed: boolean;
  creditsLabel: string;
  collapsed: boolean;
  onNavigate?: () => void;
}): React.ReactElement {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent): void {
      if (menuRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    }

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function onLogout(): Promise<void> {
    setOpen(false);
    onNavigate?.();
    await createClient().auth.signOut();
    router.push("/");
    router.refresh();
  }

  const compact = collapsed && !onNavigate;

  return (
    <div
      ref={menuRef}
      className={cn(
        "relative",
        compact ? "flex justify-center" : "",
      )}
    >
      {open ? (
        <div
          className={cn(
            "cv-animate-pop absolute z-50 overflow-hidden rounded-xl border border-cv-border-strong bg-cv-bg-surface shadow-[0_18px_50px_rgba(0,0,0,0.52)]",
            compact
              ? "bottom-3 left-[calc(100%+0.5rem)] w-64 origin-bottom-left"
              : "bottom-[calc(100%+0.5rem)] left-3 right-3 origin-bottom",
          )}
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cv-gold/50 to-transparent"
            aria-hidden
          />
          <div className="border-b border-cv-border px-3.5 py-3">
            <div className="flex items-center gap-3">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cv-gold-muted bg-cv-bg-deep font-mono text-[11px] font-semibold text-cv-gold-bright"
                aria-hidden
              >
                {initials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-cv-text-primary">
                  CreatVid
                </span>
                <span className="block truncate text-xs text-cv-text-secondary">
                  {userEmail}
                </span>
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-1.5">
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold",
                  isSubscribed
                    ? "bg-cv-gold-wash text-cv-gold-bright"
                    : "border border-cv-border bg-cv-bg-deep text-cv-text-tertiary",
                )}
              >
                {isSubscribed ? "Subscribed" : "Free plan"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-cv-border bg-cv-bg-deep px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-cv-text-secondary">
                <Coins className="h-3 w-3 text-cv-gold-bright" aria-hidden />
                {creditsLabel}
              </span>
            </div>
          </div>
          // able to commit
          <div className="border-b border-cv-border p-1.5">
            <AccountMenuLink
              href="/dashboard"
              icon={Home}
              label="Home"
              onNavigate={() => {
                setOpen(false);
                onNavigate?.();
              }}
            />
            <AccountMenuLink
              href="/dashboard/account"
              icon={UserRound}
              label="Account"
              onNavigate={() => {
                setOpen(false);
                onNavigate?.();
              }}
            />
            <AccountMenuLink
              href="/dashboard/billing"
              icon={CreditCard}
              label="Billing"
              onNavigate={() => {
                setOpen(false);
                onNavigate?.();
              }}
            />
            <AccountMenuLink
              href="/privacy"
              icon={ShieldCheck}
              label="Privacy policy"
              onNavigate={() => {
                setOpen(false);
                onNavigate?.();
              }}
            />
          </div>
          <div className="p-1.5">
            <button
              type="button"
              onClick={() => {
                void onLogout();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-cv-text-secondary transition hover:bg-cv-bg-elevated hover:text-cv-text-primary"
            >
              <LogOut className="h-4 w-4 shrink-0 text-cv-text-tertiary" aria-hidden />
              Log out
            </button>
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={compact ? userEmail : undefined}
        className={cn(
          "group flex min-w-0 items-center rounded-xl border border-cv-border bg-cv-bg-elevated/65 text-left transition hover:border-cv-border-strong hover:bg-cv-bg-elevated",
          compact ? "h-9 w-9 justify-center" : "w-full gap-2.5 px-2.5 py-2.5",
        )}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cv-bg-deep font-mono text-[10px] font-semibold text-cv-gold-bright">
          {initials}
        </span>
        {compact ? (
          <span className="sr-only">Open account menu</span>
        ) : (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-semibold text-cv-text-primary">
                {userEmail}
              </span>
              <span className="block truncate text-[11px] text-cv-text-tertiary">
                {isSubscribed ? "Subscribed" : "Free plan"}
              </span>
            </span>
            <ChevronsUpDown
              className="h-4 w-4 shrink-0 text-cv-text-tertiary transition group-hover:text-cv-text-secondary"
              aria-hidden
            />
          </>
        )}
      </button>
    </div>
  );
}

function AccountMenuLink({
  href,
  icon: Icon,
  label,
  onNavigate,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  onNavigate: () => void;
}): React.ReactElement {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-cv-text-secondary transition hover:bg-cv-bg-elevated hover:text-cv-text-primary"
    >
      <Icon className="h-4 w-4 shrink-0 text-cv-text-tertiary" aria-hidden />
      {label}
    </Link>
  );
}

export function DashboardShell({
  userEmail,
  credits,
  isSubscribed,
  children,
}: {
  userEmail: string;
  credits: number;
  isSubscribed: boolean;
  children: React.ReactNode;
}): React.ReactElement {
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [creditBalance, setCreditBalance] = useState(() => normalizeCredits(credits));
  const [collapsed, setCollapsed] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLElement>(null);
  const creditRequestRef = useRef<AbortController | null>(null);
  const lastCreditRefreshRef = useRef(0);

  useEffect(() => {
    setCollapsed(loadCollapsed());
  }, []);

  useEffect(() => {
    setCreditBalance(normalizeCredits(credits));
  }, [credits]);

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
      className="cv-scrollbar-dashboard flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overflow-x-hidden px-2 py-3"
      aria-label="Dashboard"
    >
      {navGroups.map((group) => (
        <div key={group.label}>
          {group.label && (!collapsed || onNavigate) ? (
            <p className="px-2 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-cv-text-tertiary">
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
                    "group relative flex items-center rounded-[9px] text-sm transition-colors",
                    iconOnly ? "justify-center p-2" : "gap-2.5 px-3 py-2",
                    active
                      ? "bg-cv-gold-wash font-medium text-cv-text-primary shadow-[inset_3px_0_0_var(--cv-accent)]"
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

  const sidebarFooter = (onNavigate?: () => void) => (
    <div
      className={cn(
        "shrink-0 border-t border-cv-border",
        collapsed && !onNavigate ? "p-2.5" : "p-3",
      )}
    >
      <div
        className={cn(
          "mb-2",
          collapsed && !onNavigate ? "flex justify-center" : "",
        )}
      >
        {isSubscribed ? (
          /* Status label, deliberately not interactive — billing lives in the
             account menu below. */
          <div
            role="status"
            title={`${creditsLabel} credits available`}
            className={cn(
              "flex items-center border border-cv-gold-muted bg-cv-gold-subtle font-mono font-semibold tabular-nums text-cv-gold-bright",
              collapsed && !onNavigate
                ? "h-9 w-9 justify-center rounded-lg"
                : "w-full justify-between rounded-xl px-3 py-2 text-[12px]",
            )}
          >
            {collapsed && !onNavigate ? (
              <>
                <Coins className="h-4 w-4" aria-hidden />
                <span className="sr-only">{creditsLabel} credits available</span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <Coins className="h-3.5 w-3.5" aria-hidden />
                  Credits
                </span>
                <span>{creditsLabel}</span>
              </>
            )}
          </div>
        ) : (
          <Link
            href="/dashboard/billing"
            onClick={onNavigate}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-xl bg-cv-accent font-semibold text-cv-accent-ink shadow-[0_6px_20px_rgba(229,184,58,0.22)] transition hover:bg-cv-accent-hover hover:shadow-[0_6px_24px_rgba(229,184,58,0.32)]",
              collapsed && !onNavigate
                ? "h-9 w-9 px-0"
                : "w-full px-3 py-2 text-[12.5px]",
            )}
            title="Upgrade"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            {collapsed && !onNavigate ? <span className="sr-only">Upgrade</span> : "Upgrade"}
          </Link>
        )}
      </div>
      <AccountMenu
        userEmail={userEmail}
        initials={initials}
        isSubscribed={isSubscribed}
        creditsLabel={creditsLabel}
        collapsed={collapsed}
        onNavigate={onNavigate}
      />
    </div>
  );

  const brandHeader = (onNavigate?: () => void) => (
    <div
      className={cn(
        "flex shrink-0 items-center border-b border-cv-border",
        collapsed && !onNavigate
          ? "h-[88px] flex-col justify-center gap-1 px-2"
          : "h-14 justify-between px-3",
      )}
    >
      <Link
        href="/dashboard"
        onClick={onNavigate}
        className="flex min-w-0 items-center rounded-md px-1 py-1"
      >
        {collapsed && !onNavigate ? (
          <LogoIcon size={28} />
        ) : (
          <FullLogo variant="sidebar" />
        )}
      </Link>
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
    <CreditBalanceProvider
      balance={creditBalance}
      refresh={() => refreshCredits(true)}
    >
    <div className="flex h-dvh max-h-dvh min-h-0 overflow-hidden bg-cv-bg-deep text-cv-text-primary">
      {/* Desktop sidebar */}
      <aside
        id="dashboard-sidebar"
        className={cn(
          "relative z-30 hidden h-dvh shrink-0 flex-col overflow-visible border-r border-cv-border bg-cv-bg-surface transition-[width] duration-200 ease-in-out lg:flex",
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
          {isSubscribed ? (
            <div
              role="status"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-cv-gold-muted bg-cv-gold-subtle px-2.5 font-mono text-[11px] font-semibold tabular-nums text-cv-gold-bright"
              aria-label={`${creditsLabel} credits available`}
            >
              <Coins className="h-3.5 w-3.5" aria-hidden />
              <span>{creditsLabel}</span>
            </div>
          ) : (
            <Link
              href="/dashboard/billing"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-cv-accent px-3 text-[11.5px] font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              Upgrade
            </Link>
          )}
        </header>

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="mx-auto flex min-h-0 w-full flex-1 flex-col overflow-hidden px-3 py-3 sm:px-4 sm:py-4 lg:px-6">
            {children}
          </div>
        </main>
      </div>
    </div>
    </CreditBalanceProvider>
  );
}
