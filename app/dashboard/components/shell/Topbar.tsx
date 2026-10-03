"use client";

import { ButtonLink, IconButton } from "@/app/components/ui/Button";
import { CreditPill } from "@/app/dashboard/components/shared/CreditPill";
import { ChevronRight, Menu, Plus } from "lucide-react";
import { breadcrumbFor } from "./nav";

export function Topbar({
  pathname,
  credits,
  onOpenMobileNav,
  mobileNavOpen,
}: {
  pathname: string;
  credits: number;
  onOpenMobileNav: () => void;
  mobileNavOpen: boolean;
}): React.ReactElement {
  const trail = breadcrumbFor(pathname);
  // The create flow has its own primary (Generate); one gold button per view.
  const showNewVideo = !pathname.startsWith("/dashboard/create");

  return (
    <header className="z-header flex h-14 shrink-0 items-center gap-3 border-b border-cv-border bg-cv-bg-deep px-4 sm:px-6 lg:px-8">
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

      <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-1.5 text-label">
          {trail.map((part, index) => {
            const last = index === trail.length - 1;
            return (
              <li key={part} className="flex min-w-0 items-center gap-1.5">
                {index > 0 ? (
                  <ChevronRight className="size-3.5 shrink-0 text-cv-text-tertiary" aria-hidden />
                ) : null}
                <span
                  aria-current={last ? "page" : undefined}
                  className={last ? "truncate font-medium text-cv-text-primary" : "shrink-0 text-cv-text-tertiary"}
                >
                  {part}
                </span>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="flex shrink-0 items-center gap-2">
        <CreditPill fallback={credits} />
        {showNewVideo ? (
          <ButtonLink href="/dashboard/create/faceless" size="sm" icon={<Plus />}>
            <span className="hidden sm:inline">New video</span>
            <span className="sr-only sm:hidden">New video</span>
          </ButtonLink>
        ) : null}
      </div>
    </header>
  );
}
