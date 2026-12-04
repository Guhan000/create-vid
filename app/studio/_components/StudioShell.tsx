"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  ArrowRight,
  CalendarDots,
  CaretUpDown,
  Coins,
  CreditCard,
  FilmReel,
  FilmSlate,
  FilmStrip,
  GearSix,
  HouseSimple,
  type Icon,
  MagicWand,
  SidebarSimple,
  SignOut,
  SquaresFour,
} from "@phosphor-icons/react";

/** Each destination has its own small colored tile, the way app launchers do. */
type Nav = { href: string; label: string; icon: Icon; tint: string };

const NAV: Nav[] = [
  { href: "/studio", label: "Home", icon: HouseSimple, tint: "#3A3A40" },
  { href: "/studio/presets", label: "Presets", icon: MagicWand, tint: "#6B55D6" },
  { href: "/studio/series", label: "Series & Film", icon: FilmSlate, tint: "#C9406F" },
  { href: "/studio/library", label: "Library", icon: SquaresFour, tint: "#2F7FD3" },
  { href: "/studio/schedule", label: "Schedule", icon: CalendarDots, tint: "#24907F" },
];
const SETTINGS: Nav = { href: "/studio/settings", label: "Settings", icon: GearSix, tint: "#3A3A40" };

function isActive(path: string, href: string) {
  return href === "/studio" ? path === "/studio" : path === href || path.startsWith(`${href}/`);
}

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/80";

function Tip({ show, label, children }: { show: boolean; label: string; children: React.ReactElement }) {
  if (!show) return children;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="right" sideOffset={10} className="studio-root z-[70] rounded-md bg-st-active px-2 py-1 text-[12.5px] text-st-text">
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

function NavRow({ item, active, collapsed }: { item: Nav; active: boolean; collapsed: boolean }) {
  const I = item.icon;
  return (
    <Tip show={collapsed} label={item.label}>
      <Link
        href={item.href}
        aria-label={collapsed ? item.label : undefined}
        aria-current={active ? "page" : undefined}
        className={`flex h-9 items-center gap-2.5 rounded-lg px-1.5 text-[14px] transition-colors duration-150 ${focus} ${
          active ? "bg-st-active text-st-text" : "text-st-text-2 hover:bg-st-hover hover:text-st-text"
        } ${collapsed ? "w-9 justify-center px-0" : ""}`}
      >
        <span style={{ backgroundColor: item.tint }} className="grid size-[22px] flex-none place-items-center rounded-[6px] text-white">
          <I size={13} weight="fill" />
        </span>
        {collapsed ? null : <span className="truncate">{item.label}</span>}
      </Link>
    </Tip>
  );
}

function Avatar({ name, email, image, size = 28 }: { name: string; email: string; image: string | null; size?: number }) {
  return (
    <span style={{ width: size, height: size }} className="grid flex-none place-items-center overflow-hidden rounded-full bg-st-gold text-[12px] font-semibold text-st-ink">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- provider avatar, any host
        <img src={image} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
      ) : (
        (name.trim() || email).slice(0, 1).toUpperCase()
      )}
    </span>
  );
}

export function StudioShell({
  user,
  balance,
  planName,
  canUpgrade,
  initialCollapsed,
  recent,
  children,
}: {
  user: { email: string; name: string; image: string | null };
  balance: number | null;
  planName: string | null;
  canUpgrade: boolean;
  initialCollapsed: boolean;
  recent: { id: string; title: string }[];
  children: React.ReactNode;
}) {
  const path = usePathname() ?? "/studio";
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const credits = balance === null ? "—" : balance.toLocaleString();

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `st-nav=${next ? "collapsed" : "open"}; path=/studio; max-age=31536000; samesite=lax`;
  }

  async function signOut() {
    const { authClient } = await import("@/lib/auth/client");
    await authClient.signOut();
    window.location.assign("/");
  }

  const accountMenu = (trigger: React.ReactElement, side: "top" | "bottom") => (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content side={side} align={side === "top" ? "start" : "end"} sideOffset={8} className="studio-root z-[30] min-w-56 rounded-xl bg-st-elevated p-1 text-[14px] shadow-[0_16px_40px_rgba(0,0,0,0.5)]">
          <div className="px-2.5 py-2">
            <div className="truncate text-st-text">{user.name || "Your account"}</div>
            <div className="truncate text-[12px] text-st-text-3">{user.email}</div>
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-st-line" />
          {[
            { href: "/studio/settings", label: "Settings", icon: GearSix },
            { href: "/studio/billing", label: "Billing", icon: CreditCard },
          ].map(({ href, label, icon: I }) => (
            <DropdownMenu.Item key={href} asChild>
              <Link href={href} className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-st-text-2 outline-none data-[highlighted]:bg-st-hover data-[highlighted]:text-st-text">
                <I size={16} />
                {label}
              </Link>
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Item onSelect={signOut} className="flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-st-text-2 outline-none data-[highlighted]:bg-st-hover data-[highlighted]:text-st-text">
            <SignOut size={16} />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );

  return (
    <Tooltip.Provider delayDuration={150}>
      <div className="flex min-h-dvh bg-st-bg">
        {/* Sidebar */}
        <aside className={`sticky top-0 hidden h-dvh flex-none flex-col py-3 md:flex ${collapsed ? "w-[60px] items-center px-2" : "w-[244px] px-3"}`}>
          <div className={`flex h-9 items-center ${collapsed ? "flex-col gap-2 h-auto" : "justify-between"}`}>
            <Link href="/studio" aria-label="CreatVid Studio home" className={`flex min-w-0 items-center gap-2 rounded-lg px-1.5 py-1 ${focus}`}>
              <span className="grid size-[22px] flex-none place-items-center rounded-[6px] bg-st-gold text-st-ink">
                <FilmReel size={14} weight="fill" />
              </span>
              {collapsed ? null : (
                <span className="truncate text-[14.5px] font-semibold tracking-[-0.01em]">
                  CreatVid <span className="font-normal text-st-text-3">Studio</span>
                </span>
              )}
            </Link>
            <Tip show={collapsed} label="Expand">
              <button
                type="button"
                onClick={toggle}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-expanded={!collapsed}
                className={`grid size-8 place-items-center rounded-lg text-st-text-3 transition-colors hover:bg-st-hover hover:text-st-text ${focus}`}
              >
                <SidebarSimple size={17} />
              </button>
            </Tip>
          </div>

          <nav aria-label="Studio" className="mt-4 flex flex-col gap-0.5">
            {NAV.map((item) => (
              <NavRow key={item.href} item={item} active={isActive(path, item.href)} collapsed={collapsed} />
            ))}
          </nav>

          {!collapsed && recent.length ? (
            <div className="mt-6 flex min-h-0 flex-col">
              <div className="flex h-7 items-center justify-between px-1.5">
                <span className="text-[12.5px] text-st-text-3">Recent</span>
                <Link href="/studio/library" aria-label="Open library" className={`grid size-6 place-items-center rounded-md text-st-text-3 hover:bg-st-hover hover:text-st-text ${focus}`}>
                  <ArrowRight size={13} />
                </Link>
              </div>
              <ul className="flex flex-col gap-0.5 overflow-y-auto">
                {recent.map((r) => {
                  const href = `/studio/library/${r.id}`;
                  return (
                    <li key={r.id}>
                      <Link
                        href={href}
                        className={`flex h-8 items-center gap-2.5 rounded-lg px-1.5 text-[13px] transition-colors ${focus} ${path === href ? "bg-st-active text-st-text" : "text-st-text-2 hover:bg-st-hover hover:text-st-text"}`}
                      >
                        <FilmStrip size={14} className="flex-none text-st-text-3" />
                        <span className="truncate">{r.title}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          <div className={`mt-auto flex flex-col gap-0.5 ${collapsed ? "items-center" : ""}`}>
            <NavRow item={SETTINGS} active={isActive(path, SETTINGS.href)} collapsed={collapsed} />
            <Tip show={collapsed} label={`${credits} credits`}>
              <Link
                href="/studio/billing"
                aria-label={collapsed ? `${credits} credits` : undefined}
                className={`flex h-9 items-center gap-2.5 rounded-lg px-1.5 text-[14px] text-st-text-2 transition-colors hover:bg-st-hover hover:text-st-text ${focus} ${collapsed ? "w-9 justify-center px-0" : ""}`}
              >
                <span className="grid size-[22px] flex-none place-items-center rounded-[6px] bg-st-gold-soft text-st-gold">
                  <Coins size={13} weight="fill" />
                </span>
                {collapsed ? null : (
                  <>
                    <span className="flex-1">Credits</span>
                    <span className="font-mono text-[12.5px] tabular-nums text-st-text">{credits}</span>
                  </>
                )}
              </Link>
            </Tip>
            {!collapsed ? (
              <Link
                href="/studio/billing"
                className={`mt-2 flex h-10 items-center justify-center rounded-lg bg-st-gold text-[14px] font-semibold text-st-ink transition-colors hover:bg-st-gold-hover ${focus}`}
              >
                {canUpgrade ? "Upgrade plan" : "Buy credits"}
              </Link>
            ) : null}
            {accountMenu(
              <button
                type="button"
                aria-label="Account"
                className={`mt-2 flex h-11 items-center gap-2.5 rounded-lg px-1.5 text-left transition-colors hover:bg-st-hover ${focus} ${collapsed ? "w-9 justify-center px-0" : ""}`}
              >
                <Avatar {...user} />
                {collapsed ? null : (
                  <>
                    <span className="flex min-w-0 flex-1 flex-col leading-tight">
                      <span className="truncate text-[13.5px] text-st-text">{user.name || user.email.split("@")[0]}</span>
                      <span className="truncate text-[12px] text-st-text-3">{planName ?? "No plan"}</span>
                    </span>
                    <CaretUpDown size={14} className="text-st-text-3" />
                  </>
                )}
              </button>,
              "top",
            )}
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col md:py-2 md:pr-2">
          {/* Top bar (phones) */}
          <header className="sticky top-0 z-[20] flex h-14 items-center gap-3 bg-st-bg/95 px-4 backdrop-blur md:hidden">
            <Link href="/studio" className={`flex items-center gap-2 rounded-lg ${focus}`}>
              <span className="grid size-[22px] place-items-center rounded-[6px] bg-st-gold text-st-ink">
                <FilmReel size={14} weight="fill" />
              </span>
              <span className="text-[14.5px] font-semibold">CreatVid</span>
            </Link>
            <div className="ml-auto flex items-center gap-2">
              <Link href="/studio/billing" className={`flex h-8 items-center gap-1.5 rounded-lg bg-st-elevated px-2.5 ${focus}`}>
                <Coins size={14} weight="fill" className="text-st-gold" />
                <span className="font-mono text-[12.5px] tabular-nums">{credits}</span>
              </Link>
              {accountMenu(
                <button type="button" aria-label="Account" className={`rounded-full ${focus}`}>
                  <Avatar {...user} />
                </button>,
                "bottom",
              )}
            </div>
          </header>

          <main className="relative min-w-0 flex-1 bg-st-surface pb-20 md:rounded-2xl md:pb-0">{children}</main>
        </div>

        {/* Tab bar (phones) */}
        <nav aria-label="Studio" className="fixed inset-x-0 bottom-0 z-[20] flex h-16 items-stretch bg-st-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
          {NAV.map((item) => {
            const I = item.icon;
            const active = isActive(path, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-1 flex-col items-center justify-center gap-1 text-[10.5px] ${focus} ${active ? "text-st-text" : "text-st-text-3"}`}
              >
                <I size={21} weight={active ? "fill" : "regular"} />
                {item.label === "Series & Film" ? "Series" : item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </Tooltip.Provider>
  );
}
