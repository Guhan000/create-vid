"use client";

import { cn } from "@/lib/utils";
import { Eye } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const videoModes = [
  { href: "/dashboard/create", label: "All modes", exact: true },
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

export function CreateVideoTabs(): React.ReactElement {
  const pathname = usePathname();
  const supportsPreview = PREVIEW_ROUTES.some((route) => pathname.startsWith(route));

  return (
    <div className="flex items-center justify-between gap-3 border-b border-cv-border">
      <h1 className="sr-only">Create video</h1>
      <nav
        aria-label="Video mode"
        className="cv-scrollbar-dashboard -mb-px flex min-w-0 items-stretch gap-1 overflow-x-auto"
      >
        {videoModes.map((mode) => {
          const active =
            "exact" in mode && mode.exact
              ? pathname === mode.href || pathname === "/dashboard"
              : pathname === mode.href || pathname.startsWith(`${mode.href}/`);
          return (
            <Link
              key={mode.href}
              href={mode.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex shrink-0 items-center whitespace-nowrap px-3 pb-2.5 pt-1.5 text-sm transition-colors",
                active
                  ? "font-medium text-cv-text-primary"
                  : "text-cv-text-secondary hover:text-cv-text-primary",
              )}
            >
              {mode.label}
              {active ? (
                <span
                  className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-cv-gold"
                  aria-hidden
                />
              ) : null}
            </Link>
          );
        })}
      </nav>

      {supportsPreview ? (
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event("cv:open-preview"))}
          className="mb-1.5 inline-flex shrink-0 items-center gap-1.5 rounded-md border border-cv-border px-2.5 py-1.5 text-xs font-medium text-cv-text-secondary transition-colors hover:border-cv-border-strong hover:text-cv-text-primary xl:hidden"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden />
          Preview
        </button>
      ) : null}
    </div>
  );
}
