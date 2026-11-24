"use client";

import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import { forwardRef } from "react";

/**
 * The Composer: the one elevated prompt surface in the product (Home quick
 * start and every create form's brief). A borderless textarea with a toolbar
 * docked inside the same box. It carries the only sanctioned gold focus glow.
 *
 * Presentation only: value, onChange and limits all come from the caller.
 */
export const Composer = forwardRef<
  HTMLTextAreaElement,
  {
    id: string;
    value: string;
    onChange: (next: string) => void;
    placeholder?: string;
    maxLength?: number;
    /** Visible rows before the field grows (resize is vertical). */
    rows?: number;
    required?: boolean;
    /** Accessible name when there's no visible label. */
    ariaLabel?: string;
    ariaDescribedBy?: string;
    onKeyDown?: React.KeyboardEventHandler<HTMLTextAreaElement>;
    /** Controls docked under the text: aspect, duration, language, etc. */
    toolbar?: React.ReactNode;
    /** Right side of the toolbar row, e.g. a character counter or a submit button. */
    trailing?: React.ReactNode;
    className?: string;
    textareaClassName?: string;
  }
>(function Composer(
  {
    id,
    value,
    onChange,
    placeholder,
    maxLength,
    rows = 4,
    required,
    ariaLabel,
    ariaDescribedBy,
    onKeyDown,
    toolbar,
    trailing,
    className,
    textareaClassName,
  },
  ref,
) {
  return (
    <div
      className={cn(
        "group/composer relative rounded-md border border-cv-border bg-cv-bg-deep transition-[border-color,box-shadow] duration-base ease-cv",
        "hover:border-cv-border-strong focus-within:border-cv-gold-muted focus-within:shadow-glow",
        className,
      )}
    >
      <textarea
        ref={ref}
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={maxLength}
        rows={rows}
        required={required}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        placeholder={placeholder}
        onKeyDown={onKeyDown}
        className={cn(
          // Typed text stays 16px on phones (iOS zooms smaller inputs); only the placeholder shrinks there.
          "block min-h-28 w-full resize-y rounded-t-md bg-transparent px-4 pb-2 pt-4 text-body-lg text-cv-text-primary placeholder:text-cv-text-tertiary focus:outline-none max-sm:placeholder:text-body sm:px-5 sm:pt-5",
          textareaClassName,
        )}
      />
      {toolbar || trailing ? (
        <div className="flex flex-wrap items-center gap-2 px-3 pb-3 pt-1 sm:px-4">
          {toolbar}
          {trailing ? <div className="ml-auto flex items-center gap-3">{trailing}</div> : null}
        </div>
      ) : null}
    </div>
  );
});

/** Mono "120 / 2,000" counter for the Composer's trailing slot. */
export function ComposerCounter({ length, max }: { length: number; max: number }): React.ReactElement {
  const nearLimit = length > max * 0.9;
  return (
    <span
      className={cn(
        "shrink-0 font-mono text-caption tabular-nums",
        nearLimit ? "text-cv-warning" : "text-cv-text-tertiary",
      )}
    >
      {length.toLocaleString("en-US")}
      <span className="text-cv-text-disabled"> / {max.toLocaleString("en-US")}</span>
    </span>
  );
}

/** Compact toolbar button for the Composer (opens a picker, e.g. language). */
export function ComposerToolButton({
  children,
  onClick,
  ariaLabel,
  className,
}: {
  children: React.ReactNode;
  onClick: () => void;
  ariaLabel?: string;
  className?: string;
}): React.ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={cn(
        "cv-hit relative inline-flex min-h-8 items-center gap-1.5 rounded-md border border-cv-border bg-cv-bg-surface px-2.5 text-label font-medium text-cv-text-secondary transition-colors duration-fast ease-cv pointer-coarse:min-h-10",
        "hover:border-cv-border-strong hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
        className,
      )}
    >
      {children}
    </button>
  );
}

/**
 * "Try" starters under a Composer, the same dashed suggestion buttons as the
 * Home quick start: actions, never styled like a choice. One row that swipes
 * on phones, wraps from sm up.
 */
export function ComposerIdeas({
  ideas,
  onPick,
}: {
  ideas: readonly { label: string; prompt: string }[];
  onPick: (prompt: string) => void;
}): React.ReactElement {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="shrink-0 text-caption text-cv-text-tertiary">Try</span>
      <div className="cv-scroll-fade-x -m-1 flex min-w-0 gap-2 p-1 sm:flex-wrap">
        {ideas.map((idea) => (
          <button
            key={idea.label}
            type="button"
            onClick={() => onPick(idea.prompt)}
            className="cv-hit relative inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-md border border-dashed border-cv-border-strong px-2.5 text-label text-cv-text-secondary transition-colors duration-fast ease-cv hover:border-solid hover:bg-cv-bg-elevated hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent pointer-coarse:h-9"
          >
            {idea.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Notice above a create form that was prefilled from an earlier video
 * ("try again", "next episode"), with a way back to a blank form.
 */
export function PrefillNotice({
  icon,
  title,
  description,
  onStartFresh,
}: {
  icon: React.ReactNode;
  title: React.ReactNode;
  description: string;
  onStartFresh: () => void;
}): React.ReactElement {
  return (
    <div className="mb-6 flex flex-wrap items-start gap-x-3 gap-y-2 rounded-md border border-cv-border bg-cv-bg-card p-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-cv-bg-deep text-cv-accent [&_svg]:size-4" aria-hidden>
        {icon}
      </span>
      <div className="min-w-[12rem] flex-1">
        <p className="text-pretty text-body font-semibold text-cv-text-primary">{title}</p>
        <p className="mt-0.5 text-pretty text-caption text-cv-text-secondary">{description}</p>
      </div>
      <button
        type="button"
        onClick={onStartFresh}
        className="cv-hit relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-cv-border px-2.5 text-label font-medium text-cv-text-secondary transition-colors duration-fast ease-cv hover:border-cv-border-strong hover:bg-cv-bg-elevated hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent max-sm:ml-12 pointer-coarse:h-9"
      >
        <X className="size-3.5" aria-hidden />
        Start fresh
      </button>
    </div>
  );
}
