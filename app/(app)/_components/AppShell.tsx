"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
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
  GearSix,
  HouseSimple,
  type Icon,
  MagicWand,
  MonitorPlay,
  PlayCircle,
  SidebarSimple,
  SignOut,
  SquaresFour,
} from "@phosphor-icons/react";
import { focusRing as focus } from "./ui";

type Nav = { href: string; label: string; short?: string; icon: Icon };

const CREATE: Nav[] = [
  { href: "/home", label: "Home", icon: HouseSimple },
  { href: "/presets", label: "Presets", icon: MagicWand },
  { href: "/series", label: "Series & Film", short: "Series", icon: FilmSlate },
];
const WORK: Nav[] = [
  { href: "/library", label: "Library", icon: SquaresFour },
  { href: "/studio", label: "Studio", icon: MonitorPlay },
  { href: "/schedule", label: "Schedule", icon: CalendarDots },
];
const TABS: Nav[] = [CREATE[0], CREATE[1], CREATE[2], WORK[0], WORK[2]];
const SETTINGS: Nav = { href: "/settings", label: "Settings", icon: GearSix };

function isActive(path: string, href: string) {
  return path === href || path.startsWith(`${href}/`);
}

function Tip({ show, label, children }: { show: boolean; label: string; children: React.ReactElement }) {
  if (!show) return children;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="right" sideOffset={10} className="studio-root z-[70] rounded-lg border border-st-line bg-st-active px-2.5 py-1 text-[12.5px] text-st-text">
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

/** One sidebar row. The selected row's fill slides between rows. */
function NavRow({ item, active, collapsed, trailing }: { item: Nav; active: boolean; collapsed: boolean; trailing?: React.ReactNode }) {
  const reduce = useReducedMotion();
  const I = item.icon;
  return (
    <Tip show={collapsed} label={item.label}>
      <Link
        href={item.href}
        aria-label={collapsed ? item.label : undefined}
        aria-current={active ? "page" : undefined}
        className={`group relative flex h-9 items-center gap-3 rounded-[10px] text-[14px] transition-colors duration-150 ${focus} ${
          active ? "text-st-text" : "text-st-text-2 hover:bg-st-hover/70 hover:text-st-text"
        } ${collapsed ? "w-9 justify-center" : "px-2.5"}`}
      >
        {active ? (
          <motion.span
            layoutId="st-nav-active"
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 560, damping: 44 }}
            className="absolute inset-0 rounded-[10px] border border-st-line bg-st-active"
          />
        ) : null}
        <I size={18} weight="fill" className={`relative flex-none transition-colors duration-150 ${active ? "text-st-gold" : "text-st-text-3 group-hover:text-st-text-2"}`} />
        {collapsed ? null : <span className="relative flex-1 truncate">{item.label}</span>}
        {collapsed ? null : trailing}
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

function Group({ label, collapsed, children }: { label: string; collapsed: boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      {collapsed ? <div aria-hidden className="mx-auto my-2 h-px w-5 bg-st-line" /> : <div className="flex h-7 items-center px-2.5 text-[12px] text-st-text-3">{label}</div>}
      {children}
    </div>
  );
}

export function AppShell({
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
  const path = usePathname() ?? "/home";
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const credits = balance === null ? "—" : balance.toLocaleString();

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `st-nav=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  }

  async function signOut() {
    const { authClient } = await import("@/lib/auth/client");
    await authClient.signOut();
    window.location.assign("/");
  }

  const menuItem = "flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-st-text-2 outline-none data-[highlighted]:bg-st-hover data-[highlighted]:text-st-text";
  const accountMenu = (trigger: React.ReactElement, side: "top" | "bottom") => (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side={side}
          align={side === "top" ? "start" : "end"}
          sideOffset={8}
          className="st-pop studio-root z-[30] min-w-60 rounded-xl border border-st-line bg-st-elevated p-1 text-[14px] shadow-[0_20px_48px_rgba(0,0,0,0.55)]"
        >
          <div className="flex items-center gap-2.5 px-2.5 py-2.5">
            <Avatar {...user} size={32} />
            <div className="min-w-0">
              <div className="truncate text-st-text">{user.name || "Your account"}</div>
              <div className="truncate text-[12px] text-st-text-3">{user.email}</div>
            </div>
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-st-line" />
          {[
            { href: "/settings", label: "Settings", icon: GearSix },
            { href: "/billing", label: "Billing", icon: CreditCard },
          ].map(({ href, label, icon: I }) => (
            <DropdownMenu.Item key={href} asChild>
              <Link href={href} className={menuItem}>
                <I size={16} weight="fill" className="text-st-text-3" />
                {label}
              </Link>
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Separator className="my-1 h-px bg-st-line" />
          <DropdownMenu.Item onSelect={signOut} className={menuItem}>
            <SignOut size={16} weight="fill" className="text-st-text-3" />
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
        <aside
          className={`sticky top-0 hidden h-dvh flex-none flex-col py-3 transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] md:flex ${
            collapsed ? "w-[64px] items-center px-2.5" : "w-[248px] px-3"
          }`}
        >
          <div className={`flex items-center ${collapsed ? "flex-col gap-2" : "h-10 justify-between pl-1"}`}>
            <Link href="/home" aria-label="CreatVid home" className={`flex min-w-0 items-center gap-2.5 rounded-lg p-1 ${focus}`}>
              <FilmReel size={22} weight="fill" className="flex-none text-st-gold" />
              {collapsed ? null : <span className="st-title truncate text-[16px]">CreatVid</span>}
            </Link>
            <Tip show={collapsed} label="Expand">
              <button
                type="button"
                onClick={toggle}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-expanded={!collapsed}
                className={`grid size-8 place-items-center rounded-lg text-st-text-3 transition-colors hover:bg-st-hover hover:text-st-text ${focus}`}
              >
                <SidebarSimple size={18} weight="fill" />
              </button>
            </Tip>
          </div>

          <nav aria-label="App" className={`mt-4 flex flex-col gap-3 ${collapsed ? "items-center" : ""}`}>
            <Group label="Create" collapsed={collapsed}>
              {CREATE.map((item) => (
                <NavRow key={item.href} item={item} active={isActive(path, item.href)} collapsed={collapsed} />
              ))}
            </Group>
            <Group label="Your work" collapsed={collapsed}>
              {WORK.map((item) => (
                <NavRow key={item.href} item={item} active={isActive(path, item.href)} collapsed={collapsed} />
              ))}
            </Group>
          </nav>

          {!collapsed && recent.length ? (
            <div className="mt-3 flex min-h-0 flex-col gap-0.5 [@media(max-height:820px)]:hidden">
              <div className="flex h-7 items-center justify-between pl-2.5 pr-1">
                <span className="text-[12px] text-st-text-3">Recent</span>
                <Link href="/library" aria-label="Open library" className={`grid size-6 place-items-center rounded-md text-st-text-3 transition-colors hover:bg-st-hover hover:text-st-text ${focus}`}>
                  <ArrowRight size={13} weight="bold" />
                </Link>
              </div>
              <ul className="flex flex-col gap-0.5 overflow-y-auto [scrollbar-width:thin]">
                {recent.map((r) => {
                  const href = `/library/${r.id}`;
                  const on = path === href;
                  return (
                    <li key={r.id}>
                      <Link
                        href={href}
                        className={`group flex h-8 items-center gap-3 rounded-[10px] px-2.5 text-[13px] transition-colors ${focus} ${on ? "bg-st-active text-st-text" : "text-st-text-2 hover:bg-st-hover/70 hover:text-st-text"}`}
                      >
                        <PlayCircle size={16} weight="fill" className={`flex-none ${on ? "text-st-gold" : "text-st-text-3 group-hover:text-st-text-2"}`} />
                        <span className="truncate">{r.title}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          <div className={`mt-auto flex flex-col gap-0.5 pt-3 ${collapsed ? "items-center" : ""}`}>
            <NavRow item={SETTINGS} active={isActive(path, SETTINGS.href)} collapsed={collapsed} />
            <NavRow
              item={{ href: "/billing", label: collapsed ? `${credits} credits` : "Credits", icon: Coins }}
              active={isActive(path, "/billing")}
              collapsed={collapsed}
              trailing={<span className="relative font-mono text-[12.5px] tabular-nums text-st-text">{credits}</span>}
            />

            {collapsed ? null : (
              <div className="mt-2 flex flex-col gap-3 rounded-2xl border border-st-line bg-st-surface p-3">
                <div className="flex items-center justify-between gap-2 text-[12.5px]">
                  <span className="text-st-text-3">Plan</span>
                  <span className="truncate text-st-text">{planName ?? "None"}</span>
                </div>
                <Link
                  href="/billing"
                  className={`st-shine flex h-9 items-center justify-center rounded-[10px] bg-st-gold text-[13.5px] font-semibold text-st-ink transition-colors hover:bg-st-gold-hover ${focus}`}
                >
                  {canUpgrade ? "Upgrade plan" : "Buy credits"}
                </Link>
              </div>
            )}

            {accountMenu(
              <button
                type="button"
                aria-label="Account"
                className={`mt-2 flex h-11 items-center gap-2.5 rounded-[10px] text-left transition-colors hover:bg-st-hover/70 ${focus} ${collapsed ? "w-10 justify-center" : "px-2"}`}
              >
                <Avatar {...user} />
                {collapsed ? null : (
                  <>
                    <span className="flex min-w-0 flex-1 flex-col leading-tight">
                      <span className="truncate text-[13.5px] text-st-text">{user.name || user.email.split("@")[0]}</span>
                      <span className="truncate text-[12px] text-st-text-3">{user.email}</span>
                    </span>
                    <CaretUpDown size={14} weight="bold" className="text-st-text-3" />
                  </>
                )}
              </button>,
              "top",
            )}
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col md:py-2 md:pr-2">
          {/* Top bar (phones) */}
          <header className="sticky top-0 z-[20] flex h-14 items-center gap-3 border-b border-st-line bg-st-bg/90 px-4 backdrop-blur-md md:hidden">
            <Link href="/home" className={`flex items-center gap-2 rounded-lg ${focus}`}>
              <FilmReel size={22} weight="fill" className="text-st-gold" />
              <span className="st-title text-[16px]">CreatVid</span>
            </Link>
            <div className="ml-auto flex items-center gap-2">
              <Link href="/billing" className={`flex h-8 items-center gap-1.5 rounded-lg border border-st-line bg-st-elevated px-2.5 ${focus}`}>
                <Coins size={15} weight="fill" className="text-st-gold" />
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

          <main className="relative min-w-0 flex-1 bg-st-surface pb-20 md:rounded-2xl md:border md:border-st-line md:pb-0">{children}</main>
        </div>

        {/* Tab bar (phones) */}
        <nav aria-label="App" className="fixed inset-x-0 bottom-0 z-[20] flex h-16 items-stretch border-t border-st-line bg-st-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
          {TABS.map((item) => {
            const I = item.icon;
            const active = isActive(path, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-1 flex-col items-center justify-center gap-1 text-[10.5px] ${focus} ${active ? "text-st-text" : "text-st-text-3"}`}
              >
                <I size={21} weight="fill" className={active ? "text-st-gold" : ""} />
                {item.short ?? item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </Tooltip.Provider>
  );
}
