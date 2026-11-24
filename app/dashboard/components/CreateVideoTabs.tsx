"use client";

import { chipClasses, chipTrackClasses } from "@/app/components/ui/ChoiceChip";
import { FormatsDialog } from "@/app/dashboard/components/create/FormatsDialog";
import { useAiModesEnabled } from "@/app/dashboard/components/create/useAiModes";
import { modeForPath, visibleCreateModes } from "@/app/dashboard/components/shared/create-modes";
import { cn } from "@/lib/utils";
import { LayoutGrid, Loader2, type LucideIcon } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

/**
 * Create-flow header: one chip per format (icon + label, the current one in
 * the selection recipe), "All formats" at the end for the visual picker, and
 * the page's h1 naming the format you're in.
 */
export function CreateVideoTabs(): React.ReactElement {
  const pathname = usePathname();
  const aiModes = useAiModesEnabled();
  const modes = visibleCreateModes(aiModes);
  const current = modeForPath(pathname);
  const [formatsOpen, setFormatsOpen] = useState(false);

  return (
    <div className="mx-auto flex w-full max-w-workspace flex-col gap-3 short:gap-2">
      <nav aria-label="Video format" className="flex min-w-0 items-center gap-2">
        {/* The chips scroll on narrow screens; "All formats" stays pinned at the end. */}
        <div className="cv-scroll-fade-x -m-1 min-w-0 p-1">
        <div className={chipTrackClasses("flex-nowrap")}>
        {modes.map((mode) => {
          const active = mode.href === current?.href;
          const Icon = mode.icon;
          return (
            <Link
              key={mode.href}
              href={mode.href}
              aria-current={active ? "page" : undefined}
              className={chipClasses({ selected: active })}
            >
              <ChipIcon icon={Icon} active={active} />
              {mode.label}
              {mode.badge && !active ? (
                <span className="text-caption font-medium text-cv-text-tertiary">{mode.badge}</span>
              ) : null}
            </Link>
          );
        })}
        </div>
        </div>
        {/* Same height as the chip tray beside it, so it reads as a control, not loose text. */}
        <button
          type="button"
          onClick={() => setFormatsOpen(true)}
          aria-haspopup="dialog"
          aria-label={`All formats (${modes.length})`}
          title="Browse all formats"
          className={cn(
            "group inline-flex h-10.5 shrink-0 items-center justify-center gap-2 rounded-md border border-cv-border bg-cv-bg-surface text-label font-medium text-cv-text-secondary transition-colors duration-fast ease-cv pointer-coarse:h-12.5",
            "hover:border-cv-border-strong hover:bg-cv-bg-elevated hover:text-cv-text-primary",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
            "w-10.5 pointer-coarse:w-12.5 sm:w-auto sm:px-3 sm:pointer-coarse:w-auto",
          )}
        >
          <LayoutGrid className="size-4 shrink-0 text-cv-text-tertiary transition-colors duration-fast group-hover:text-cv-text-primary" aria-hidden />
          <span className="max-sm:hidden">All formats</span>
          <span className="rounded-xs bg-cv-bg-card px-1.5 font-mono text-caption tabular-nums text-cv-text-tertiary max-sm:hidden" aria-hidden>
            {modes.length}
          </span>
        </button>
      </nav>

      <h1 className="sr-only">
        {current?.title ?? "Create video"}
      </h1>

      <FormatsDialog
        open={formatsOpen}
        onOpenChange={setFormatsOpen}
        modes={modes}
        currentHref={current?.href}
      />
    </div>
  );
}

/**
 * The chip's icon, swapped for a spinner while its page is loading: the
 * dashboard can take a few seconds to respond, and without this a tap looked
 * ignored (rage clicks on these chips in PostHog).
 */
function ChipIcon({ icon: Icon, active }: { icon: LucideIcon; active: boolean }): React.ReactElement {
  const { pending } = useLinkStatus();
  const className = cn("size-4 shrink-0", active || pending ? "text-current" : "text-cv-text-tertiary");
  return pending ? <Loader2 className={cn(className, "animate-spin")} aria-hidden /> : <Icon className={className} aria-hidden />;
}
