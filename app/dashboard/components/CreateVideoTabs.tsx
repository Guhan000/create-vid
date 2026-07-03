"use client";

import { Eye } from "lucide-react";
import { usePathname } from "next/navigation";

const videoModes = [
  {
    href: "/dashboard/create",
    label: "Home",
    description: "Choose the video workflow you want to start from.",
  },
  {
    href: "/dashboard/create/faceless",
    label: "Faceless",
    description: "Script, voice, visuals, captions, and render in one flow.",
  },
  {
    href: "/dashboard/create/gameplay",
    label: "Gameplay",
    description: "Portrait gameplay with generated narration and captions.",
  },
  {
    href: "/dashboard/create/avatar",
    label: "Avatar",
    description: "Presenter-style avatar clips for UGC and product videos.",
  },
  {
    href: "/dashboard/create/talking-character",
    label: "Talking Character",
    description: "Animated character clips with short-form delivery.",
  },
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
  const currentMode =
    videoModes
      .filter((mode) => pathname === mode.href || pathname.startsWith(`${mode.href}/`))
      .sort((a, b) => b.href.length - a.href.length)[0] ?? videoModes[0];

  return (
    <div className="flex flex-col gap-3 border-b border-cv-border/70 pb-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0 space-y-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-cv-text-primary">
            Create Video
          </h1>
        </div>
        <p className="max-w-2xl truncate text-sm text-cv-text-tertiary sm:text-[0.9375rem]">
          {currentMode.description} <span className="text-cv-text-secondary">Signed in as {userEmail}</span>
        </p>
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
