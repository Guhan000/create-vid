"use client";

import { ButtonLink, IconButton } from "@/app/components/ui/Button";
import { useCreditBalance } from "@/app/dashboard/components/create/useCreditBalance";
import { cn } from "@/lib/utils";
import { CoinIcon } from "@/app/components/icons/BrandIcons";
import { ChevronRight, Menu, Plus } from "lucide-react";
import Link from "next/link";
import { AccountMenu } from "./AccountMenu";
import { breadcrumbFor, SectionIcon } from "./nav";

function CreditsPill({ fallback }: { fallback: number }): React.ReactElement {
  const live = useCreditBalance();
  const credits = Math.max(0, Math.floor(live ?? fallback));
  const low = credits <= 0;
  return (
    <Link
      href="/dashboard/billing"
      aria-label={`${credits.toLocaleString()} credits. Open billing`}
      className={cn(
        "group inline-flex h-8 items-center gap-2 rounded-full border bg-cv-bg-deep pl-1.5 pr-3 transition-colors duration-fast ease-cv",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
        low ? "border-cv-warning/40 hover:border-cv-warning/70" : "border-cv-border hover:border-cv-border-strong",
      )}
    >
      <CoinIcon className={cn("size-[18px]", low && "opacity-60 grayscale")} />
      <span className="font-mono text-label font-semibold tabular-nums text-cv-text-primary">
        {credits.toLocaleString()}
      </span>
      <span className="hidden text-caption text-cv-text-tertiary sm:inline">credits</span>
    </Link>
  );
}

/**
 * 56px app bar sharing the sidebar's surface so the two read as one frame:
 * section icon + breadcrumb on the left; credits, New video and the account
 * menu on the right.
 */
export function Topbar({
  pathname,
  credits,
  userEmail,
  userAvatarUrl,
  isSubscribed,
  onOpenMobileNav,
  mobileNavOpen,
}: {
  pathname: string;
  credits: number;
  userEmail: string;
  userAvatarUrl: string | null;
  isSubscribed: boolean;
  onOpenMobileNav: () => void;
  mobileNavOpen: boolean;
}): React.ReactElement {
  const trail = breadcrumbFor(pathname);
  // The create flow has its own primary (Generate); one gold button per view.
  const showNewVideo = !pathname.startsWith("/dashboard/create");

  return (
    <header className="z-header flex h-14 shrink-0 items-center gap-3 border-b border-cv-border bg-cv-bg-surface px-4 sm:px-6 lg:px-8">
      <IconButton
        variant="ghost"
        aria-label="Open navigation"
        aria-expanded={mobileNavOpen}
        aria-controls="dashboard-mobile-nav"
        onClick={onOpenMobileNav}
        className="-ml-2 lg:hidden"
      >
        <Menu />
      </IconButton>

      <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-2.5">
        <span
          aria-hidden
          className="hidden size-7 shrink-0 items-center justify-center rounded-sm border border-cv-border bg-cv-bg-elevated text-cv-text-secondary sm:flex"
        >
          <SectionIcon path={pathname} className="size-3.5" />
        </span>
        <ol className="flex min-w-0 items-center gap-1.5 text-body">
          {trail.map((part, index) => {
            const last = index === trail.length - 1;
            return (
              <li key={part} className="flex min-w-0 items-center gap-1.5">
                {index > 0 ? (
                  <ChevronRight className="size-3.5 shrink-0 text-cv-text-tertiary" aria-hidden />
                ) : null}
                <span
                  aria-current={last ? "page" : undefined}
                  className={last ? "truncate font-semibold text-cv-text-primary" : "shrink-0 text-cv-text-tertiary"}
                >
                  {part}
                </span>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <CreditsPill fallback={credits} />
        {showNewVideo ? (
          <ButtonLink href="/dashboard/create/faceless" size="sm" icon={<Plus />}>
            <span className="hidden sm:inline">New video</span>
            <span className="sr-only sm:hidden">New video</span>
          </ButtonLink>
        ) : null}
        <span aria-hidden className="hidden h-6 w-px bg-cv-border sm:block" />
        <AccountMenu userEmail={userEmail} avatarUrl={userAvatarUrl} isSubscribed={isSubscribed} compact />
      </div>
    </header>
  );
}
