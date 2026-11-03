"use client";

import { chipClasses, chipTrackClasses } from "@/app/components/ui/ChoiceChip";
import { FormatsDialog } from "@/app/dashboard/components/create/FormatsDialog";
import { useAiModesEnabled } from "@/app/dashboard/components/create/useAiModes";
import { modeForPath, visibleCreateModes } from "@/app/dashboard/components/shared/create-modes";
import { cn } from "@/lib/utils";
import { LayoutGrid } from "lucide-react";
import Link from "next/link";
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
              <Icon
                className={cn("size-4 shrink-0", active ? "text-current" : "text-cv-text-tertiary")}
                aria-hidden
              />
              {mode.label}
              {mode.badge && !active ? (
                <span className="text-caption font-medium text-cv-text-tertiary">{mode.badge}</span>
              ) : null}
            </Link>
          );
        })}
        </div>
        </div>
        <button
          type="button"
          onClick={() => setFormatsOpen(true)}
          aria-haspopup="dialog"
          aria-label="All formats"
          className={chipClasses({ selected: false })}
        >
          <LayoutGrid className="size-4 shrink-0 text-cv-text-tertiary" aria-hidden />
          <span className="max-sm:hidden">All formats</span>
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
