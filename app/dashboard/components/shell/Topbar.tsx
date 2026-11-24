"use client";

import { LogoIcon } from "@/app/components/BrandLogo";
import { IconButton } from "@/app/components/ui/Button";
import { cn } from "@/lib/utils";
import { CoinIcon } from "@/app/components/icons/BrandIcons";
import { Menu } from "lucide-react";
import Link from "next/link";
import { AccountMenu } from "./AccountMenu";

/**
 * Phone-only (<768) header. From md up the sidebar carries brand, credits and
 * the account menu, so there is no top bar at all. Here: menu, mark, credits,
 * account.
 */
export function Topbar({
  credits,
  userEmail,
  userAvatarUrl,
  isSubscribed,
  onOpenMobileNav,
  mobileNavOpen,
}: {
  credits: number;
  userEmail: string;
  userAvatarUrl: string | null;
  isSubscribed: boolean;
  onOpenMobileNav: () => void;
  mobileNavOpen: boolean;
}): React.ReactElement {
  const balance = Math.max(0, Math.floor(credits));
  const empty = balance <= 0;

  return (
    <header className="z-header flex h-14 shrink-0 items-center gap-2 bg-cv-bg-surface px-4 md:hidden">
      <IconButton
        variant="ghost"
        aria-label="Open navigation"
        aria-expanded={mobileNavOpen}
        aria-controls="dashboard-mobile-nav"
        onClick={onOpenMobileNav}
        className="-ml-2"
      >
        <Menu />
      </IconButton>
      <Link
        href="/dashboard"
        aria-label="CreatVid home"
        className="flex size-10 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
      >
        <LogoIcon size={24} decorative />
      </Link>

      <div className="ml-auto flex items-center gap-3">
        <Link
          href="/dashboard/billing"
          aria-label={`${balance.toLocaleString("en-US")} credits. Open billing`}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-full border bg-cv-bg-deep pl-1.5 pr-3 transition-colors duration-fast ease-cv",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
            empty ? "border-cv-warning/40" : "border-cv-border",
          )}
        >
          <CoinIcon className={cn("size-[18px]", empty && "opacity-60 grayscale")} />
          <span className="font-mono text-label font-semibold tabular-nums text-cv-text-primary">
            {balance.toLocaleString("en-US")}
          </span>
        </Link>
        <AccountMenu
          userEmail={userEmail}
          avatarUrl={userAvatarUrl}
          isSubscribed={isSubscribed}
          compact
          side="bottom"
          align="end"
        />
      </div>
    </header>
  );
}
