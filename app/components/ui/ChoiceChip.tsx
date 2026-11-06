"use client";

import { cn } from "@/lib/utils";

/**
 * Segmented-track choice for short option sets (genre, voice delivery,
 * filters, mode chips). Options are plain text inside one shared dark track
 * (`ChipTrack`); the chosen one is solid brand gold with dark ink text (the
 * same gold as the selected-tile tick), so it reads as selected at a glance. Pass `role="radio"` inside a `role="radiogroup"`;
 * otherwise it is a toggle button with `aria-pressed`.
 */
export function ChoiceChip({
  selected,
  onClick,
  children,
  role,
  size = "md",
  disabled,
  className,
  title,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  role?: "radio";
  size?: "sm" | "md";
  disabled?: boolean;
  className?: string;
  title?: string;
}): React.ReactElement {
  return (
    <button
      type="button"
      role={role}
      aria-checked={role === "radio" ? selected : undefined}
      aria-pressed={role === "radio" ? undefined : selected}
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={cn(chipClasses({ selected, size }), className)}
    >
      {children}
    </button>
  );
}

/** One option inside a ChipTrack (also used for chips rendered as links). */
export function chipClasses({
  selected,
  size = "md",
}: {
  selected: boolean;
  size?: "sm" | "md";
}): string {
  return cn(
    "cv-hit relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xs font-medium transition-[background-color,color,box-shadow] duration-fast ease-cv",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
    "disabled:cursor-not-allowed disabled:opacity-45",
    size === "md" ? "h-8 px-3 text-label pointer-coarse:h-10" : "h-7 px-2.5 text-label pointer-coarse:h-9",
    selected
      ? "bg-cv-accent font-semibold text-cv-accent-ink hover:bg-cv-accent-hover"
      : "text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary",
  );
}

/** The shared dark tray that ChoiceChips sit in (wraps onto more lines when needed). */
export function chipTrackClasses(className?: string): string {
  return cn(
    "inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-md border border-cv-border bg-cv-bg-surface p-1",
    className,
  );
}

export function ChipTrack({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  return (
    <div className={chipTrackClasses(className)} {...props}>
      {children}
    </div>
  );
}
