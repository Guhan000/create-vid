"use client";

import { useAiModesEnabled } from "@/app/dashboard/components/create/useAiModes";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";

const videoModes = [
  { href: "/dashboard/create/faceless", label: "Faceless" },
  { href: "/dashboard/create/ai-film", label: "AI Film", aiMode: true },
  { href: "/dashboard/create/ai-clip", label: "AI Clip", aiMode: true },
  { href: "/dashboard/create/gameplay", label: "Gameplay" },
  { href: "/dashboard/create/ugc", label: "UGC" },
  { href: "/dashboard/create/3d-character", label: "3D Character" },
] as const;

// Right-aligned one-liner describing the active mode (matches the design header).
const MODE_SUBTITLES: { match: (path: string) => boolean; text: string }[] = [
  {
    match: (p) => p.startsWith("/dashboard/create/faceless"),
    text: "Narrated shorts from a topic - no camera, no editing",
  },
  {
    match: (p) => p.startsWith("/dashboard/create/ai-film"),
    text: "A short film with its own dialogue and sound - no voiceover",
  },
  {
    match: (p) => p.startsWith("/dashboard/create/ai-clip"),
    text: "One clip from the top AI video models, with its own sound",
  },
  {
    match: (p) => p.startsWith("/dashboard/create/gameplay"),
    text: "Portrait gameplay with generated narration and captions",
  },
  {
    match: (p) => p.startsWith("/dashboard/create/ugc"),
    text: "A creator reads your script to camera - no filming",
  },
  {
    match: (p) => p.startsWith("/dashboard/create/3d-character"),
    text: "A 3D character talks, emotes and lip-syncs your script",
  },
  {
    match: () => true,
    text: "Pick the format that matches what you want to make",
  },
];

export function CreateVideoTabs(): React.ReactElement {
  const pathname = usePathname();
  const aiModes = useAiModesEnabled();
  const modes = videoModes.filter((mode) => !("aiMode" in mode) || aiModes);
  const subtitle = MODE_SUBTITLES.find((s) => s.match(pathname))?.text;

  return (
    <div className="mx-auto flex w-full max-w-workspace items-end justify-between gap-3 border-b border-cv-border">
      <div className="flex min-w-0 items-end gap-6 sm:gap-8">
        <h1 className="hidden h-10 shrink-0 items-center font-display text-section font-semibold tracking-[-0.01em] text-cv-text-primary md:flex">
          Create video
        </h1>
        <nav
          aria-label="Video mode"
          className="cv-scroll-fade-x -mb-px flex min-w-0 items-stretch gap-4 sm:gap-6"
        >
          {modes.map((mode) => {
            const active =
              pathname === mode.href || pathname.startsWith(`${mode.href}/`);
            return (
              <Link
                key={mode.href}
                href={mode.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "cv-hit relative flex h-10 shrink-0 items-center whitespace-nowrap rounded-t-sm text-body font-medium transition-colors duration-fast ease-cv",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                  active
                    ? "text-cv-text-primary"
                    : "text-cv-text-secondary hover:text-cv-text-primary",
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

      {subtitle ? (
        <div className="hidden h-10 shrink-0 items-center pb-1 lg:flex">
          <span className="max-w-[22rem] truncate text-label text-cv-text-tertiary">{subtitle}</span>
        </div>
      ) : null}
    </div>
  );
}
