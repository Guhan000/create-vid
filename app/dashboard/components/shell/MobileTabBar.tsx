"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";
import { primaryNav } from "./nav";

/**
 * Phone-only (<768) bottom tab bar for the four primary surfaces. It is a flex
 * child under <main>, not position:fixed, so page content never scrolls under
 * it. Hidden in the create flow, where the sticky Generate bar owns the bottom
 * edge. Billing and Settings stay in the drawer.
 */
export function MobileTabBar({ pathname }: { pathname: string }): React.ReactElement | null {
  if (pathname.startsWith("/dashboard/create")) return null;

  return (
    <nav
      aria-label="Primary"
      className="shrink-0 border-t border-cv-border bg-cv-bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid h-14 grid-cols-4">
        {primaryNav.map((item) => {
          const active = item.isActive(pathname);
          const Icon = item.icon;
          return (
            <li key={item.href} className="min-w-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-0.5 text-caption font-medium transition-colors duration-fast ease-cv",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cv-accent",
                  active ? "text-cv-text-primary" : "text-cv-text-tertiary active:text-cv-text-secondary",
                )}
              >
                <Icon
                  weight={active ? "fill" : "regular"}
                  className={cn("size-[22px] shrink-0", active ? "text-cv-accent" : "text-current")}
                  aria-hidden
                />
                <span className="max-w-full truncate px-1">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
