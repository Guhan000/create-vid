"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Tooltip from "@radix-ui/react-tooltip";
import {
  CalendarDots,
  Coins,
  CreditCard,
  FilmStrip,
  GearSix,
  House,
  type Icon,
  MagicWand,
  SignOut,
  SquaresFour,
} from "@phosphor-icons/react";

type Nav = { href: string; label: string; icon: Icon };

const NAV: Nav[] = [
  { href: "/studio", label: "Home", icon: House },
  { href: "/studio/presets", label: "Presets", icon: MagicWand },
  { href: "/studio/series", label: "Series", icon: FilmStrip },
  { href: "/studio/library", label: "Library", icon: SquaresFour },
  { href: "/studio/schedule", label: "Schedule", icon: CalendarDots },
];
const SETTINGS: Nav = { href: "/studio/settings", label: "Settings", icon: GearSix };

function isActive(path: string, href: string) {
  return href === "/studio" ? path === "/studio" : path === href || path.startsWith(`${href}/`);
}

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60";

function RailLink({ item, active }: { item: Nav; active: boolean }) {
  const I = item.icon;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <Link
          href={item.href}
          aria-label={item.label}
          aria-current={active ? "page" : undefined}
          className={`relative grid size-11 place-items-center rounded-xl transition-colors duration-200 ${focus} ${
            active ? "bg-st-elevated text-st-text" : "text-st-text-3 hover:bg-st-elevated/60 hover:text-st-text"
          }`}
        >
          <I size={22} weight={active ? "regular" : "light"} />
          {active ? <span aria-hidden className="absolute -left-3 h-5 w-0.5 rounded-full bg-st-gold" /> : null}
        </Link>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="right" sideOffset={10} className="studio-root z-50 rounded-md border border-st-line bg-st-elevated px-2.5 py-1 text-[13px] text-st-text shadow-lg">
          {item.label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

function initials(name: string, email: string) {
  const source = name.trim() || email;
  return source.slice(0, 1).toUpperCase();
}

export function StudioShell({
  user,
  balance,
  canUpgrade,
  children,
}: {
  user: { email: string; name: string; image: string | null };
  balance: number | null;
  canUpgrade: boolean;
  children: React.ReactNode;
}) {
  const path = usePathname() ?? "/studio";

  async function signOut() {
    const { authClient } = await import("@/lib/auth/client");
    await authClient.signOut();
    window.location.assign("/");
  }

  return (
    <Tooltip.Provider delayDuration={250}>
      <div className="flex min-h-dvh">
        {/* Rail (tablet and up) */}
        <nav aria-label="Studio" className="sticky top-0 hidden h-dvh w-[72px] flex-none flex-col items-center gap-2 border-r border-st-line py-4 md:flex">
          <Link href="/studio" aria-label="CreatVid Studio home" className={`mb-4 grid size-11 place-items-center rounded-xl ${focus}`}>
            <span className="font-st-serif text-[26px] italic leading-none text-st-gold">C</span>
          </Link>
          {NAV.map((item) => (
            <RailLink key={item.href} item={item} active={isActive(path, item.href)} />
          ))}
          <div className="mt-auto">
            <RailLink item={SETTINGS} active={isActive(path, SETTINGS.href)} />
          </div>
        </nav>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top bar */}
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-st-line bg-st-bg/85 px-4 backdrop-blur-md sm:px-6">
            <Link href="/studio" className={`font-st-serif text-[22px] italic text-st-text md:hidden ${focus} rounded-md`}>
              CreatVid
            </Link>
            <div className="ml-auto flex items-center gap-2">
              <Link
                href="/studio/billing"
                aria-label={balance === null ? "Credits" : `${balance.toLocaleString()} credits`}
                className={`flex h-9 items-center gap-2 rounded-full border border-st-line px-3.5 text-[13px] text-st-text-2 transition-colors hover:border-st-line-strong hover:text-st-text ${focus}`}
              >
                <Coins size={16} weight="light" className="text-st-gold" />
                <span className="font-mono tabular-nums text-st-text">{balance === null ? "—" : balance.toLocaleString()}</span>
              </Link>
              {canUpgrade ? (
                <Link
                  href="/studio/billing"
                  className={`hidden h-9 items-center rounded-full bg-st-text px-4 text-[13px] font-semibold text-st-bg transition-opacity hover:opacity-90 sm:flex ${focus}`}
                >
                  Upgrade
                </Link>
              ) : null}
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button type="button" aria-label="Account" className={`grid size-9 place-items-center overflow-hidden rounded-full border border-st-line bg-st-elevated text-[13px] font-semibold text-st-text ${focus}`}>
                    {user.image ? (
                      // eslint-disable-next-line @next/next/no-img-element -- provider avatar, any host
                      <img src={user.image} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      initials(user.name, user.email)
                    )}
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content align="end" sideOffset={8} className="studio-root z-50 min-w-56 rounded-xl border border-st-line bg-st-elevated p-1.5 text-[14px] shadow-xl">
                    <div className="truncate px-2.5 py-2 text-[13px] text-st-text-3">{user.email}</div>
                    <DropdownMenu.Separator className="my-1 h-px bg-st-line" />
                    {[
                      { href: "/studio/settings", label: "Settings", icon: GearSix },
                      { href: "/studio/billing", label: "Billing", icon: CreditCard },
                    ].map(({ href, label, icon: I }) => (
                      <DropdownMenu.Item key={href} asChild>
                        <Link href={href} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-st-text outline-none data-[highlighted]:bg-st-hover">
                          <I size={18} weight="light" className="text-st-text-2" />
                          {label}
                        </Link>
                      </DropdownMenu.Item>
                    ))}
                    <DropdownMenu.Item onSelect={signOut} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-st-text outline-none data-[highlighted]:bg-st-hover">
                      <SignOut size={18} weight="light" className="text-st-text-2" />
                      Sign out
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </div>
          </header>

          <main className="min-w-0 flex-1 pb-24 md:pb-0">{children}</main>
        </div>

        {/* Tab bar (phones) */}
        <nav aria-label="Studio" className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-stretch border-t border-st-line bg-st-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
          {NAV.map((item) => {
            const I = item.icon;
            const active = isActive(path, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-1 flex-col items-center justify-center gap-1 text-[11px] ${focus} ${active ? "text-st-text" : "text-st-text-3"}`}
              >
                <I size={22} weight={active ? "regular" : "light"} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </Tooltip.Provider>
  );
}
