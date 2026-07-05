"use client";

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
        "border-b border-cv-border py-5 last:border-b-0 sm:py-6",
        className,
      )}
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[15px] font-semibold tracking-tight text-cv-text-primary">
          {title}
          {required ? (
            <span className="ml-1 text-cv-accent" aria-hidden>
              *
            </span>
          ) : null}
        </h2>
        {hint ? (
          <span id={hintId} className="text-xs text-cv-text-tertiary">
            {hint}
          </span>
        ) : null}
      </div>
      {description ? (
        <p id={descriptionId} className="-mt-2 mb-3 text-xs leading-relaxed text-cv-text-tertiary">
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
        "flex w-full gap-0.5 rounded-lg border border-cv-border bg-cv-bg-deep/60 p-0.5",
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
              "flex min-h-9 flex-1 flex-col items-center justify-center gap-0 rounded-[0.4rem] px-2 py-1.5 text-sm font-medium transition-colors",
              selected
                ? "bg-cv-bg-card text-cv-text-primary shadow-[inset_0_0_0_1px_var(--cv-border-strong)]"
                : "text-cv-text-secondary hover:text-cv-text-primary",
              option.disabled && "cursor-default opacity-50",
            )}
          >
            <span className="whitespace-nowrap leading-tight">{option.label}</span>
            {option.sublabel ? (
              <span
                className={cn(
                  "text-[10px] font-normal leading-tight",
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
 * asset doesn't exist yet. Drop files into /public at the paths the callers
 * pass and the real media shows up without code changes.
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
        "relative block w-full overflow-hidden rounded-md border border-cv-border bg-cv-bg-deep",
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
        "group flex min-w-0 flex-col gap-1.5 rounded-lg border p-1.5 text-left transition-colors",
        selected
          ? "border-cv-accent bg-cv-gold-wash"
          : "border-cv-border bg-cv-bg-elevated/40 hover:border-cv-border-strong hover:bg-cv-bg-elevated",
        className,
      )}
    >
      {media}
      <span className="min-w-0 px-1 pb-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="block truncate text-[13px] font-semibold text-cv-text-primary">
            {title}
          </span>
          {meta ? (
            <span
              className={cn(
                "shrink-0 text-[10px] tabular-nums",
                selected ? "text-cv-gold-bright" : "text-cv-text-tertiary",
              )}
            >
              {meta}
            </span>
          ) : null}
        </span>
        {description ? (
          <span
            className={cn(
              "mt-0.5 block text-xs leading-snug",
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
      className="group flex w-full flex-col gap-3 rounded-xl border border-cv-border bg-cv-bg-card/70 px-4 py-3.5 text-left transition-colors hover:border-cv-border-strong hover:bg-cv-bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-gold focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-deep sm:min-h-[82px] sm:flex-row sm:items-center sm:justify-between"
    >
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cv-gold-subtle text-cv-gold-bright ring-1 ring-cv-gold-muted/40 sm:h-12 sm:w-12">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-semibold leading-5 text-cv-text-primary">
            {value}
          </span>
          <span className="mt-0.5 block text-[13px] leading-snug text-cv-text-tertiary sm:truncate">
            {detail ?? label}
          </span>
        </span>
      </span>
      <span className="inline-flex h-10 w-full shrink-0 items-center justify-center rounded-lg border border-cv-border-strong px-4 text-sm font-semibold text-cv-text-primary transition-colors group-hover:border-cv-gold-muted group-hover:text-cv-gold-bright sm:w-auto">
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
    <div className="sticky bottom-0 z-10 -mx-1 mt-4 border-t border-cv-border bg-cv-bg-surface px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:rounded-t-lg sm:border-x">
      <div className="flex items-center gap-3 sm:gap-4">
        <div className="min-w-0 leading-tight">
          <p className="text-[10px] font-medium uppercase tracking-wide text-cv-text-tertiary">
            Estimated cost
          </p>
          <p className="truncate text-sm font-semibold text-cv-text-primary">
            <span className="tabular-nums text-cv-gold-bright">{estimateCredits}</span>{" "}
            credits
            {showBalance ? (
              <span className="ml-1 font-mono text-xs font-normal tabular-nums text-cv-text-tertiary">
                {balance.toLocaleString()} → {afterBalance.toLocaleString()}
              </span>
            ) : meta ? (
              <span className="hidden font-normal text-cv-text-tertiary sm:inline">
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
              "ml-auto hidden max-w-[18rem] text-right text-xs leading-snug sm:block",
              hintTone === "error" ? "text-red-300" : "text-cv-text-tertiary",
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
          className="inline-flex h-10 shrink-0 touch-manipulation items-center justify-center gap-2 rounded-lg bg-cv-accent px-4 text-sm font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40"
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
            "mt-1.5 text-xs leading-snug sm:hidden",
            hintTone === "error" ? "text-red-300" : "text-cv-text-tertiary",
          )}
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}
