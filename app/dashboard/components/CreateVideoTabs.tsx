"use client";

import { cn } from "@/lib/utils";
import { Eye } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/dashboard/create/faceless", label: "Faceless" },
  { href: "/dashboard/create/gameplay", label: "Gameplay" },
  { href: "/dashboard/create/avatar", label: "Avatar" },
  { href: "/dashboard/create/talking-character", label: "Talking Character" },
] as const;

// Routes whose form mounts a `cv:open-preview` listener (renders the preview drawer).
const PREVIEW_ROUTES = [
  "/dashboard/create/faceless",
  "/dashboard/create/gameplay",
  "/dashboard/create/avatar",
  "/dashboard/create/talking-character",
];

export function CreateVideoTabs({
  userEmail
}: {
  userEmail: string;
}): React.ReactElement {
  const pathname = usePathname();
  const supportsPreview = PREVIEW_ROUTES.some((route) => pathname.startsWith(route));

  return (
    <div className="flex flex-col gap-3 border-b border-cv-border/70 pb-4 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-cv-text-primary">
            Welcome
          </h1>
          <p className="text-xl text-cv-text-tertiary">
            {userEmail}
          </p>
        </div>
        {/* <div
          className="cv-scrollbar-dashboard -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible"
          role="tablist"
          aria-label="Video type"
        >
          {tabs.map(({ href, label }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                role="tab"
                aria-selected={active}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors duration-200 sm:px-4",
                  active
                    ? "border-cv-border-strong bg-cv-gold text-cv-bg-deep shadow-[0_0_16px_var(--cv-gold-glow)] transition hover:bg-cv-gold-hover"
                    : "border-cv-border-strong bg-cv-gold-subtle text-cv-gold-bright",
                )}
              >
                {label}
              </Link>
            );
          })}
        </div> */}
      </div>

      {supportsPreview ? (
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("cv:open-preview"))}
          className="group inline-flex shrink-0 items-center gap-2 self-start rounded-lg border border-cv-border-strong/70 bg-cv-bg-elevated/60 px-4 py-2 text-sm font-medium text-cv-text-primary transition-colors duration-200 hover:border-cv-gold-muted hover:bg-cv-bg-elevated hover:text-cv-gold-bright active:scale-[0.98] sm:self-auto xl:hidden"
        >
          <Eye
            className="h-4 w-4 text-cv-gold-bright transition-transform duration-200 group-hover:scale-110"
            aria-hidden
          />
          Preview
        </button>
      ) : null}
    </div>
  );
}
