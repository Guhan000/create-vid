"use client";

import { cn } from "@/lib/utils";
import { Eye } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const videoModes = [
  { href: "/dashboard/create/faceless", label: "Faceless" },
  { href: "/dashboard/create/gameplay", label: "Gameplay" },
  { href: "/dashboard/create/avatar", label: "Avatar" },
  { href: "/dashboard/create/talking-character", label: "Talking Character" },
] as const;

// Right-aligned one-liner describing the active mode (matches the design header).
const MODE_SUBTITLES: { match: (path: string) => boolean; text: string }[] = [
  {
    match: (p) => p.startsWith("/dashboard/create/faceless"),
    text: "Narrated shorts from a topic — no camera, no editing",
  },
  {
    match: (p) => p.startsWith("/dashboard/create/gameplay"),
    text: "Portrait gameplay with generated narration and captions",
  },
  {
    match: (p) => p.startsWith("/dashboard/create/avatar"),
    text: "Presenter-led video from a script — no filming",
  },
  {
    match: (p) => p.startsWith("/dashboard/create/talking-character"),
    text: "Character-led shorts with expressive delivery",
  },
  {
    match: () => true,
    text: "Pick the format that matches what you want to make",
  },
];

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
  const subtitle = MODE_SUBTITLES.find((s) => s.match(pathname))?.text;

  return (
    <div className="flex items-center justify-between gap-3 border-b border-cv-border">
      <div className="flex min-w-0 items-center gap-4 sm:gap-6">
        <h1 className="hidden shrink-0 pb-3 pt-1.5 font-display text-[15px] font-bold text-cv-text-primary md:block">
          Create video
        </h1>
        <nav
          aria-label="Video mode"
          className="cv-scrollbar-dashboard -mb-px flex min-w-0 items-stretch gap-4 overflow-x-auto sm:gap-6"
        >
          {videoModes.map((mode) => {
            const active =
              pathname === mode.href || pathname.startsWith(`${mode.href}/`);
            return (
              <Link
                key={mode.href}
                href={mode.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex shrink-0 items-center whitespace-nowrap pb-3 pt-1.5 text-[15px] transition-colors",
                  active
                    ? "font-semibold text-cv-gold-bright"
                    : "text-cv-text-tertiary hover:text-cv-text-secondary",
                )}
              >
                {mode.label}
                {active ? (
                  <span
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-cv-accent"
                    aria-hidden
                  />
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {subtitle ? (
          <span className="hidden max-w-[22rem] truncate pb-1.5 text-[13px] text-cv-text-tertiary lg:block">
            {subtitle}
          </span>
        ) : null}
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
    </div>
  );
}
