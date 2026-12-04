"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  CalendarDots,
  CaretUpDown,
  Coins,
  CreditCard,
  FilmReel,
  FilmSlate,
  FolderSimpleStar,
  GearSix,
  HouseSimple,
  type Icon,
  Lightning,
  MagicWand,
  SidebarSimple,
  SignOut,
} from "@phosphor-icons/react";

type Nav = { href: string; label: string; icon: Icon; soon?: boolean };
type Section = { title: string | null; items: Nav[] };

const SECTIONS: Section[] = [
  { title: null, items: [{ href: "/studio", label: "Home", icon: HouseSimple }] },
  {
    title: "Create",
    items: [
      { href: "/studio/presets", label: "Presets", icon: MagicWand },
      { href: "/studio/series", label: "Series & Film", icon: FilmSlate },
    ],
  },
  { title: "Assets", items: [{ href: "/studio/library", label: "Library", icon: FolderSimpleStar }] },
  { title: "Publish", items: [{ href: "/studio/schedule", label: "Schedule", icon: CalendarDots }] },
];
const SETTINGS: Nav = { href: "/studio/settings", label: "Settings", icon: GearSix };
const TABS: Nav[] = [SECTIONS[0].items[0], ...SECTIONS[1].items, SECTIONS[2].items[0], SECTIONS[3].items[0]];

function isActive(path: string, href: string) {
  return href === "/studio" ? path === "/studio" : path === href || path.startsWith(`${href}/`);
}

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/70";

function NavItem({ item, active, collapsed }: { item: Nav; active: boolean; collapsed: boolean }) {
  const I = item.icon;
  const link = (
    <Link
      href={item.href}
      aria-label={collapsed ? item.label : undefined}
      aria-current={active ? "page" : undefined}
      className={`group flex h-11 items-center gap-3 rounded-[14px] px-1.5 text-[14.5px] transition-[background-color,box-shadow,color] duration-200 ${focus} ${
        active ? "st-nav-active font-medium" : "text-st-text-2 hover:bg-st-elevated/70 hover:text-st-text"
      } ${collapsed ? "w-11 justify-center px-0" : ""}`}
    >
      <span className={`st-tile size-8 flex-none transition-colors ${active ? "st-tile-gold" : "group-hover:text-st-text"}`}>
        <I size={17} weight={active ? "fill" : "duotone"} />
      </span>
      {collapsed ? null : <span className="truncate">{item.label}</span>}
    </Link>
  );
  if (!collapsed) return link;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{link}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="right" sideOffset={12} className="studio-root z-[70] rounded-lg border border-st-line bg-st-elevated px-2.5 py-1.5 text-[13px] text-st-text shadow-xl">
          {item.label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

function Avatar({ name, email, image, size = 32 }: { name: string; email: string; image: string | null; size?: number }) {
  return (
    <span
      style={{ width: size, height: size }}
      className="grid flex-none place-items-center overflow-hidden rounded-full bg-gradient-to-br from-st-gold-hi to-st-gold-deep font-st-display text-[13px] font-bold text-st-ink ring-1 ring-st-line-strong"
    >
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
  children,
}: {
  user: { email: string; name: string; image: string | null };
  balance: number | null;
  planName: string | null;
  canUpgrade: boolean;
  initialCollapsed: boolean;
  children: React.ReactNode;
}) {
  const path = usePathname() ?? "/studio";
  const [collapsed, setCollapsed] = useState(initialCollapsed);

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

  const credits = balance === null ? "—" : balance.toLocaleString();

  const accountMenu = (trigger: React.ReactNode) => (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content side="top" align="start" sideOffset={10} className="studio-root z-[30] min-w-60 rounded-2xl border border-st-line bg-st-elevated p-1.5 text-[14px] shadow-2xl">
          <div className="flex items-center gap-3 px-2.5 py-2.5">
            <Avatar {...user} size={36} />
            <div className="min-w-0">
              <div className="truncate text-st-text">{user.name || "Your account"}</div>
              <div className="truncate text-[12px] text-st-text-3">{user.email}</div>
            </div>
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-st-line" />
          {[
            { href: "/studio/settings", label: "Settings", icon: GearSix },
            { href: "/studio/billing", label: "Billing", icon: CreditCard },
          ].map(({ href, label, icon: I }) => (
            <DropdownMenu.Item key={href} asChild>
              <Link href={href} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-st-text outline-none data-[highlighted]:bg-st-hover">
                <I size={18} weight="duotone" className="text-st-text-2" />
                {label}
              </Link>
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Item onSelect={signOut} className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-st-text outline-none data-[highlighted]:bg-st-hover">
            <SignOut size={18} weight="duotone" className="text-st-text-2" />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );

  return (
    <Tooltip.Provider delayDuration={200}>
      <div className="flex min-h-dvh">
        {/* Sidebar (tablet and up) */}
        <aside
          className={`sticky top-0 z-[20] hidden h-dvh flex-none p-2.5 transition-[width] duration-300 ease-[cubic-bezier(0.25,1,0.5,1)] md:block ${collapsed ? "w-[84px]" : "w-[264px]"}`}
        >
          <div className="flex h-full flex-col rounded-[22px] border border-st-line bg-gradient-to-b from-[#15130F] to-[#0E0C0A] p-2.5 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)]">
            {/* Brand + collapse */}
            <div className={`mb-4 flex items-center gap-2 ${collapsed ? "flex-col" : ""}`}>
              <Link href="/studio" aria-label="CreatVid Studio home" className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1 ${focus}`}>
                <span className="st-tile st-tile-gold size-9 flex-none rounded-[11px]">
                  <FilmReel size={20} weight="fill" />
                </span>
                {collapsed ? null : (
                  <span className="flex min-w-0 flex-col leading-none">
                    <span className="truncate font-st-display text-[17px] font-extrabold uppercase tracking-[0.01em] [font-stretch:115%]">CreatVid</span>
                    <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.22em] text-st-gold">Studio</span>
                  </span>
                )}
              </Link>
              <button
                type="button"
                onClick={toggle}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-expanded={!collapsed}
                className={`grid size-9 flex-none place-items-center rounded-xl text-st-text-3 transition-colors hover:bg-st-elevated hover:text-st-text ${focus}`}
              >
                <SidebarSimple size={18} weight="duotone" />
              </button>
            </div>

            <nav aria-label="Studio" className="flex flex-1 flex-col gap-5 overflow-y-auto">
              {SECTIONS.map((section, i) => (
                <div key={section.title ?? i} className={`flex flex-col gap-1 ${collapsed ? "items-center" : ""}`}>
                  {section.title && !collapsed ? (
                    <div className="px-2.5 pb-1 font-mono text-[10.5px] uppercase tracking-[0.18em] text-st-text-3">{section.title}</div>
                  ) : section.title ? (
                    <div aria-hidden className="mx-auto mb-1 h-px w-6 bg-st-line" />
                  ) : null}
                  {section.items.map((item) => (
                    <NavItem key={item.href} item={item} active={isActive(path, item.href)} collapsed={collapsed} />
                  ))}
                </div>
              ))}
            </nav>

            {/* Credits */}
            {collapsed ? (
              <Link href="/studio/billing" aria-label={`${credits} credits`} className={`mx-auto mb-2 grid size-11 place-items-center rounded-[14px] border border-st-gold/30 bg-st-gold-soft text-st-gold shadow-st-glow-soft ${focus}`}>
                <Coins size={19} weight="duotone" />
              </Link>
            ) : (
              <div className="relative mb-2 overflow-hidden rounded-[18px] border border-st-gold/25 p-3.5 shadow-st-glow-soft">
                <div aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_90%_at_100%_0%,rgba(217,178,90,0.22),transparent_60%),linear-gradient(180deg,#1B1813,#120F0C)]" />
                <div className="relative flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[12px] text-st-text-2">
                      <Coins size={15} weight="duotone" className="text-st-gold" />
                      Credits
                    </span>
                    {planName ? <span className="rounded-full border border-st-line-strong px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-st-text-2">{planName}</span> : null}
                  </div>
                  <div className="font-mono text-[26px] leading-none tabular-nums text-st-text">{credits}</div>
                  <Link
                    href="/studio/billing"
                    className={`st-gold-btn flex h-9 items-center justify-center gap-1.5 rounded-xl text-[13px] font-semibold ${focus}`}
                  >
                    <Lightning size={14} weight="fill" />
                    {canUpgrade ? "Upgrade" : "Buy credits"}
                  </Link>
                </div>
              </div>
            )}

            <div className={`flex flex-col gap-1 border-t border-st-line pt-2 ${collapsed ? "items-center" : ""}`}>
              <NavItem item={SETTINGS} active={isActive(path, SETTINGS.href)} collapsed={collapsed} />
              {accountMenu(
                <button
                  type="button"
                  aria-label="Account"
                  className={`flex h-12 items-center gap-2.5 rounded-[14px] px-1.5 text-left transition-colors hover:bg-st-elevated/70 ${focus} ${collapsed ? "w-11 justify-center px-0" : ""}`}
                >
                  <Avatar {...user} />
                  {collapsed ? null : (
                    <>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-[13.5px] text-st-text">{user.name || user.email.split("@")[0]}</span>
                        <span className="truncate text-[11.5px] text-st-text-3">{user.email}</span>
                      </span>
                      <CaretUpDown size={14} className="text-st-text-3" />
                    </>
                  )}
                </button>,
              )}
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top bar (phones) */}
          <header className="sticky top-0 z-[20] flex h-14 items-center gap-3 border-b border-st-line bg-st-bg/85 px-4 backdrop-blur-xl md:hidden">
            <Link href="/studio" className={`flex items-center gap-2 rounded-lg ${focus}`}>
              <span className="st-tile st-tile-gold size-8 rounded-[10px]">
                <FilmReel size={17} weight="fill" />
              </span>
              <span className="font-st-display text-[15px] font-extrabold uppercase [font-stretch:115%]">CreatVid</span>
            </Link>
            <div className="ml-auto flex items-center gap-2">
              <Link href="/studio/billing" className={`flex h-9 items-center gap-1.5 rounded-full border border-st-gold/30 bg-st-gold-soft px-3 text-st-text shadow-st-glow-soft ${focus}`}>
                <Coins size={15} weight="duotone" className="text-st-gold" />
                <span className="font-mono text-[13px] tabular-nums">{credits}</span>
              </Link>
              {accountMenu(
                <button type="button" aria-label="Account" className={`rounded-full ${focus}`}>
                  <Avatar {...user} />
                </button>,
              )}
            </div>
          </header>

          <main className="relative min-w-0 flex-1 pb-24 md:pb-0">{children}</main>
        </div>

        {/* Tab bar (phones) */}
        <nav aria-label="Studio" className="fixed inset-x-0 bottom-0 z-[20] flex h-[68px] items-stretch border-t border-st-line bg-st-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
          {TABS.map((item) => {
            const I = item.icon;
            const active = isActive(path, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-1 flex-col items-center justify-center gap-1 text-[10.5px] ${focus} ${active ? "text-st-text" : "text-st-text-3"}`}
              >
                {active ? <span aria-hidden className="absolute top-0 h-0.5 w-8 rounded-full bg-st-gold shadow-[0_0_12px_rgba(217,178,90,0.9)]" /> : null}
                <I size={22} weight={active ? "fill" : "duotone"} className={active ? "text-st-gold" : ""} />
                {item.label === "Series & Film" ? "Series" : item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </Tooltip.Provider>
  );
}
