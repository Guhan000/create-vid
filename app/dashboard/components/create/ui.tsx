"use client";

import { buttonClasses } from "@/app/components/ui/Button";
import { cn } from "@/lib/utils";
import { ArrowRight, ImageIcon, Loader2, Play } from "lucide-react";
import { useState } from "react";

/**
 * Shared building blocks for the create-video forms (faceless, gameplay,
 * avatar, talking character). Design rules:
 * - Sections are flat and separated by hairlines, not boxed cards.
 * - Gold appears only on primary actions, selection states, and focus.
 * - Numeric values render with tabular figures.
 */

export function FormSection({
  title,
  required = false,
  hint,
  hintId,
  description,
  descriptionId,
  children,
  className,
}: {
  title: React.ReactNode;
  required?: boolean;
  /** Short right-aligned note, e.g. "Source affects cost the most". */
  hint?: string;
  /** Id for the hint span so inputs can reference it via aria-describedby. */
  hintId?: string;
  /** Longer helper text under the title, only when the task needs it. */
  description?: string;
  descriptionId?: string;
  children: React.ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <section
      className={cn(
        "border-b border-cv-border py-6 first:pt-0 last:border-b-0",
        className,
      )}
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-sans text-title font-semibold tracking-normal text-cv-text-primary">
          {title}
          {required ? (
            <span className="ml-1 text-cv-text-tertiary" aria-hidden>
              *
            </span>
          ) : null}
        </h2>
        {hint ? (
          <span id={hintId} className="text-caption text-cv-text-tertiary">
            {hint}
          </span>
        ) : null}
      </div>
      {description ? (
        <p id={descriptionId} className="-mt-2 mb-4 text-body text-cv-text-secondary">
          {description}
        </p>
      ) : null}
      {children}
    </section>
  );
}

export type SegmentedOption<T extends string | number> = {
  id: T;
  label: React.ReactNode;
  /** Small muted suffix, e.g. platform hints. */
  sublabel?: string;
  disabled?: boolean;
};

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  className?: string;
}): React.ReactElement {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "flex w-full gap-0.5 rounded-md border border-cv-border bg-cv-bg-deep p-[3px]",
        className,
      )}
    >
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <button
            key={String(option.id)}
            type="button"
            disabled={option.disabled}
            aria-pressed={selected}
            onClick={() => {
              if (!selected) onChange(option.id);
            }}
            className={cn(
              "flex min-h-8 flex-1 items-baseline justify-center gap-1.5 rounded-sm px-2 py-1.5 text-label font-medium transition-colors duration-fast ease-cv",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
              selected
                ? "bg-cv-bg-elevated text-cv-text-primary shadow-[inset_0_0_0_1px_var(--cv-border-strong)]"
                : "text-cv-text-secondary hover:text-cv-text-primary",
              option.disabled && "cursor-default opacity-45",
            )}
          >
            <span className="self-center whitespace-nowrap leading-tight">
              {option.label}
            </span>
            {option.sublabel ? (
              <span
                className={cn(
                  "hidden self-center whitespace-nowrap text-caption font-normal sm:inline",
                  selected ? "text-cv-text-secondary" : "text-cv-text-tertiary",
                )}
              >
                {option.sublabel}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Image or looping-video thumbnail with a graceful placeholder while the
 * asset doesn't exist yet. Callers pass static R2 URLs or generated media URLs.
 */
export function MediaThumb({
  image,
  video,
  alt,
  aspectClass = "aspect-video",
  kind = "image",
  className,
}: {
  image?: string | null;
  video?: string | null;
  alt: string;
  aspectClass?: string;
  kind?: "image" | "video";
  className?: string;
}): React.ReactElement {
  const [videoFailed, setVideoFailed] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const showVideo = Boolean(video) && !videoFailed;
  const showImage = !showVideo && Boolean(image) && !imageFailed;

  return (
    <span
      className={cn(
        "relative block w-full overflow-hidden rounded-sm border border-cv-border bg-cv-bg-deep",
        aspectClass,
        className,
      )}
    >
      {showVideo ? (
        <video
          src={video ?? undefined}
          className="absolute inset-0 h-full w-full object-cover"
          muted
          loop
          playsInline
          autoPlay
          preload="metadata"
          aria-label={alt}
          onError={() => setVideoFailed(true)}
        />
      ) : null}
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- catalog thumbs are small static assets with unknown dimensions
        <img
          src={image ?? undefined}
          alt={alt}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setImageFailed(true)}
        />
      ) : null}
      {!showVideo && !showImage ? (
        <span
          className="absolute inset-0 flex items-center justify-center text-cv-text-tertiary/70"
          aria-hidden
        >
          {kind === "video" ? (
            <Play className="h-4 w-4" />
          ) : (
            <ImageIcon className="h-4 w-4" />
          )}
        </span>
      ) : null}
    </span>
  );
}

/**
 * Selectable card with a media preview — used where the option genuinely
 * needs showing (video type, visual style), not for plain 3-way toggles.
 */
export function OptionCard({
  selected,
  onSelect,
  media,
  title,
  description,
  meta,
  className,
}: {
  selected: boolean;
  onSelect: () => void;
  media?: React.ReactNode;
  title: React.ReactNode;
  description?: string;
  /** Small mono-ish detail, e.g. model name or credit delta. */
  meta?: string;
  className?: string;
}): React.ReactElement {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "group flex min-w-0 flex-col gap-2 rounded-lg border p-2 text-left transition-colors duration-fast ease-cv",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-deep",
        selected
          ? "border-cv-gold-muted bg-cv-accent-wash"
          : "border-cv-border bg-cv-bg-card hover:border-cv-border-strong",
        className,
      )}
    >
      {media}
      <span className="min-w-0 px-1 pb-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="block truncate text-body font-semibold text-cv-text-primary">
            {title}
          </span>
          {meta ? (
            <span
              className={cn(
                "shrink-0 font-mono text-caption font-medium tabular-nums",
                selected ? "text-cv-accent" : "text-cv-text-tertiary",
              )}
            >
              {meta}
            </span>
          ) : null}
        </span>
        {description ? (
          <span
            className={cn(
              "mt-0.5 block text-caption",
              selected
                ? "text-cv-text-secondary"
                : "text-cv-text-tertiary group-hover:text-cv-text-secondary",
            )}
          >
            {description}
          </span>
        ) : null}
      </span>
    </button>
  );
}

/** Settings-table row: icon, label column, current value, and a Change affordance. */
export function SettingRow({
  icon: Icon,
  label,
  value,
  detail,
  actionLabel,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  label: string;
  value: string;
  detail?: string;
  actionLabel?: string;
  onClick: () => void;
}): React.ReactElement {
  const changeLabel = actionLabel ?? `Change ${label.toLowerCase()}`;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${changeLabel}: ${value}`}
      className="group flex w-full flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-card p-4 text-left transition-colors duration-fast ease-cv hover:border-cv-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-deep sm:flex-row sm:items-center sm:justify-between"
    >
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep text-cv-text-secondary">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <span className="min-w-0">
          <span className="block text-caption text-cv-text-tertiary">{label}</span>
          <span className="block truncate text-body font-semibold text-cv-text-primary">
            {value}
          </span>
          {detail ? (
            <span className="block text-caption text-cv-text-secondary sm:truncate">
              {detail}
            </span>
          ) : null}
        </span>
      </span>
      <span className={buttonClasses({ variant: "secondary", size: "sm", className: "pointer-events-none w-full sm:w-auto" })}>
        {changeLabel}
      </span>
    </button>
  );
}

/**
 * Sticky bar at the bottom of the scrolling form column: estimate on the
 * left, the reason Generate is disabled in the middle, primary action right.
 * Solid background + hairline — no gradient scrim, no blur.
 */
export function GenerateBar({
  estimateCredits,
  meta,
  balance,
  hint,
  hintTone = "muted",
  pending,
  disabled,
  onGenerate,
  label = "Generate video",
  pendingLabel = "Sending…",
}: {
  estimateCredits: number;
  /** e.g. "60s · 9:16" */
  meta?: string;
  /** Current credit balance — renders "1,240 → 1,196" like the design bar. */
  balance?: number | null;
  /** Why Generate is disabled, or the current status message. */
  hint?: string | null;
  hintTone?: "muted" | "error";
  pending: boolean;
  disabled: boolean;
  onGenerate: () => void;
  label?: string;
  pendingLabel?: string;
}): React.ReactElement {
  const showBalance = typeof balance === "number" && Number.isFinite(balance);
  const afterBalance = showBalance ? Math.max(0, balance - estimateCredits) : 0;
  return (
    <div className="sticky bottom-0 z-sticky -mx-1 mt-6 border-t border-cv-border bg-cv-bg-surface px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:rounded-t-lg sm:border-x sm:px-5">
      <div className="flex items-center gap-3 sm:gap-4">
        <div className="min-w-0">
          <p className="text-caption text-cv-text-tertiary">Estimated cost</p>
          <p className="truncate font-mono text-label font-medium tabular-nums text-cv-text-secondary">
            <span className="font-semibold text-cv-accent">
              {estimateCredits} credits
            </span>
            {showBalance ? (
              <span className="ml-2 text-cv-text-tertiary">
                {balance.toLocaleString()} → {afterBalance.toLocaleString()}
              </span>
            ) : meta ? (
              <span className="hidden text-cv-text-tertiary sm:inline">
                {" · "}
                {meta}
              </span>
            ) : null}
          </p>
        </div>
        {hint ? (
          <p
            role="status"
            className={cn(
              "ml-auto hidden max-w-[18rem] text-right text-caption sm:block",
              hintTone === "error" ? "text-cv-danger" : "text-cv-text-tertiary",
            )}
          >
            {hint}
          </p>
        ) : (
          <span className="ml-auto" aria-hidden />
        )}
        <button
          type="button"
          disabled={disabled || pending}
          onClick={onGenerate}
          className={buttonClasses({ variant: "primary", size: "lg", className: "touch-manipulation px-5 sm:px-6" })}
        >
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {pendingLabel}
            </>
          ) : (
            <>
              {label}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </>
          )}
        </button>
      </div>
      {hint ? (
        <p
          className={cn(
            "mt-1.5 text-caption sm:hidden",
            hintTone === "error" ? "text-cv-danger" : "text-cv-text-tertiary",
          )}
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}
