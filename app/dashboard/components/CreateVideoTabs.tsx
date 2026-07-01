"use client";

import { cn } from "@/lib/utils";
import { Eye } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/dashboard/create/faceless", label: "Faceless Video" },
  { href: "/dashboard/create/avatar", label: "Avatar Video" },
  { href: "/dashboard/create/talking-character", label: "Talking Character" },
  { href: "/dashboard/create/gameplay", label: "Gameplay Video" },
] as const;

// Routes whose form mounts a `cv:open-preview` listener (renders the preview drawer).
const PREVIEW_ROUTES = [
  "/dashboard/create/faceless",
  "/dashboard/create/gameplay",
];

export function CreateVideoTabs(): React.ReactElement {
  const pathname = usePathname();
  const supportsPreview = PREVIEW_ROUTES.some((route) => pathname.startsWith(route));

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-cv-text-tertiary">
          Create Video
        </p>
        <div
          className="cv-scrollbar-dashboard -mx-1 flex gap-1 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible"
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
                  "shrink-0 rounded-xl border px-3.5 py-2 text-sm font-medium transition-all duration-200 sm:px-4",
                  active
                    ? "border-cv-border-strong bg-cv-gold-subtle text-cv-gold-bright shadow-[0_0_20px_-8px_var(--cv-gold-glow)]"
                    : "border-transparent text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary",
                )}
              >
                {label}
              </Link>
            );
          })}
        </div>
      </div>

      {supportsPreview ? (
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("cv:open-preview"))}
          className="group inline-flex shrink-0 items-center gap-2 self-start rounded-xl border border-cv-border-strong/70 bg-cv-bg-elevated/60 px-4 py-2 text-sm font-medium text-cv-text-primary shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-cv-gold-muted hover:bg-cv-bg-elevated hover:text-cv-gold-bright hover:shadow-[0_10px_28px_-12px_var(--cv-gold-glow)] active:translate-y-0 active:scale-[0.98] sm:self-auto"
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
