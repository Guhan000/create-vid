"use client";

import { buttonClasses } from "@/app/components/ui/Button";
import { cn } from "@/lib/utils";
import { ArrowRight, Check, ChevronRight, Eye, ImageIcon, Loader2, Play } from "lucide-react";
import { usePlayWhenVisible } from "@/app/dashboard/components/shared/usePlayWhenVisible";
import { useRef, useState } from "react";

/**
 * Shared building blocks for the create-video forms (faceless, gameplay,
 * avatar, talking character). Design rules:
 * - Each section is one surface panel; options inside step up to bg-card.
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
        "mb-4 rounded-lg border border-cv-border bg-cv-bg-surface p-4 last:mb-0 sm:p-5",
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
        "@container flex w-full gap-0.5 rounded-md border border-cv-border bg-cv-bg-deep p-[3px]",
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
              "cv-hit relative flex min-h-8 flex-1 items-baseline justify-center gap-1.5 rounded-sm px-2 py-1.5 text-label font-medium transition-colors duration-fast ease-cv pointer-coarse:min-h-10",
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

const aspectGlyph: Record<string, string> = {
  "9:16": "h-3.5 w-2",
  "16:9": "h-2 w-3.5",
  "1:1": "size-2.5",
};

/**
 * Aspect-ratio option label for SegmentedControl: shape glyph + ratio when the
 * control is narrow (phones, 2-column rows), full "Portrait (9:16)" once the
 * control is wide enough to fit all three without clipping.
 */
export function AspectLabel({ id, label }: { id: string; label: string }): React.ReactElement {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={cn("shrink-0 border-[1.5px] border-current opacity-70", aspectGlyph[id])} />
      <span className="@min-[23rem]:hidden">{id}</span>
      <span className="hidden @min-[23rem]:inline">{label}</span>
    </span>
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
  const videoRef = useRef<HTMLVideoElement>(null);
  // No still fallback while the clip shows, so it plays (when visible) even under reduced motion, as before.
  usePlayWhenVisible(videoRef, showVideo, video, true);

  return (
    <span
      className={cn(
        "relative block w-full overflow-hidden rounded-sm bg-cv-bg-deep",
        aspectClass,
        className,
      )}
    >
      {showVideo ? (
        <video
          ref={videoRef}
          src={video ?? undefined}
          className="absolute inset-0 h-full w-full object-cover"
          muted
          loop
          playsInline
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
 * Selectable card. Two layouts from the same props:
 * - with `media`: thumbnail on top (video type, visual style, motion presets)
 * - without: a radio row with an indicator (quality tiers, voice source)
 * Selected = accent border + wash + check; never a side stripe.
 */
export function OptionCard({
  selected,
  onSelect,
  media,
  title,
  description,
  meta,
  rowOnMobile = false,
  className,
}: {
  selected: boolean;
  onSelect: () => void;
  media?: React.ReactNode;
  title: React.ReactNode;
  description?: string;
  /** Small mono-ish detail, e.g. model name or credit delta. */
  meta?: string;
  /** With `media`: thumbnail left, text right below sm (keeps stacked lists short on phones). */
  rowOnMobile?: boolean;
  className?: string;
}): React.ReactElement {
  const frame = cn(
    "group relative flex min-w-0 rounded-lg border text-left transition-[border-color,background-color,box-shadow,scale] duration-fast ease-cv pointer-coarse:active:scale-[0.98]",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-surface",
    selected
      ? "border-cv-accent/70 bg-cv-accent/6 shadow-[0_0_0_1px_var(--cv-gold-muted)]"
      : "border-cv-border bg-cv-bg-card hover:border-cv-border-strong hover:bg-cv-bg-elevated active:bg-cv-bg-elevated",
  );
  const metaChip = meta ? (
    <span
      className={cn(
        "shrink-0 rounded-xs border px-1.5 py-0.5 font-mono text-caption font-medium tabular-nums",
        selected ? "border-cv-gold-muted text-cv-accent" : "border-cv-border text-cv-text-tertiary",
      )}
    >
      {meta}
    </span>
  ) : null;

  if (media) {
    return (
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className={cn(frame, "flex-col gap-2 p-1.5", rowOnMobile && "max-sm:flex-row max-sm:items-center max-sm:gap-3", className)}
      >
        <span className={cn("relative block", rowOnMobile && "max-sm:w-28 max-sm:shrink-0")}>
          {media}
          {selected ? (
            <span
              aria-hidden
              className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-cv-accent text-cv-accent-ink shadow-sm"
            >
              <Check className="size-3" strokeWidth={3} />
            </span>
          ) : null}
        </span>
        <span className={cn("flex min-w-0 flex-col gap-0.5 px-1.5 pb-1.5", rowOnMobile && "max-sm:flex-1 max-sm:px-0 max-sm:pb-0 max-sm:pr-1.5")}>
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-label font-semibold text-cv-text-primary">{title}</span>
            {metaChip}
          </span>
          {description ? (
            <span className="text-caption text-cv-text-tertiary group-hover:text-cv-text-secondary">
              {description}
            </span>
          ) : null}
        </span>
      </button>
    );
  }

  return (
    <button type="button" onClick={onSelect} aria-pressed={selected} className={cn(frame, "items-start gap-3 p-3.5", className)}>
      <span
        aria-hidden
        className={cn(
          "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors duration-fast",
          selected ? "border-cv-accent bg-cv-accent" : "border-cv-border-strong bg-cv-bg-deep",
        )}
      >
        {selected ? <span className="size-1.5 rounded-full bg-cv-accent-ink" /> : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-body font-semibold text-cv-text-primary">{title}</span>
          {metaChip}
        </span>
        {description ? (
          <span className={cn("text-caption", selected ? "text-cv-text-secondary" : "text-cv-text-tertiary")}>
            {description}
          </span>
        ) : null}
      </span>
    </button>
  );
}

/**
 * Audio / captions / motion tile: the whole tile opens its picker. Lay several
 * out in a 2-column grid (SettingGrid).
 */
export function SettingRow({
  icon: Icon,
  leading,
  label,
  value,
  detail,
  actionLabel,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  /** Replaces the icon inside the well, e.g. a language flag. */
  leading?: React.ReactNode;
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
      className="group flex w-full min-w-0 items-center gap-3 rounded-lg border border-cv-border bg-cv-bg-card p-3.5 text-left transition-[color,background-color,border-color,scale] duration-fast ease-cv hover:border-cv-border-strong hover:bg-cv-bg-elevated active:bg-cv-bg-elevated pointer-coarse:active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-surface"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-cv-border bg-cv-bg-deep text-cv-text-secondary transition-colors duration-fast group-hover:text-cv-accent">
        {leading ?? <Icon className="h-4 w-4" aria-hidden />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-caption text-cv-text-tertiary">{label}</span>
        <span className="block truncate text-body font-semibold text-cv-text-primary">{value}</span>
        {detail ? (
          <span className="block truncate text-caption text-cv-text-secondary">{detail}</span>
        ) : null}
      </span>
      <span className="flex shrink-0 items-center gap-0.5 text-label font-medium text-cv-text-tertiary transition-colors duration-fast group-hover:text-cv-text-primary">
        <span className="hidden sm:inline">Change</span>
        <ChevronRight className="size-4 transition-transform duration-fast ease-cv group-hover:translate-x-0.5" aria-hidden />
      </span>
    </button>
  );
}

/** Grid wrapper for SettingRow tiles. */
export function SettingGrid({ children }: { children: React.ReactNode }): React.ReactElement {
  return <div className="grid gap-3 sm:grid-cols-2">{children}</div>;
}

/**
 * Sticky bar at the bottom of the scrolling form column: estimate on the
 * left, the reason Generate is disabled in the middle, primary action right.
 * Solid background + hairline - no gradient scrim, no blur.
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
  shortLabel = "Generate",
  pendingLabel = "Sending…",
  onPreview,
}: {
  estimateCredits: number;
  /** e.g. "60s · 9:16" */
  meta?: string;
  /** Current credit balance - renders "1,240 → 1,196" like the design bar. */
  balance?: number | null;
  /** Why Generate is disabled, or the current status message. */
  hint?: string | null;
  hintTone?: "muted" | "error";
  pending: boolean;
  disabled: boolean;
  onGenerate: () => void;
  label?: string;
  /** Button text below sm, where the full label would squeeze the estimate. */
  shortLabel?: string;
  pendingLabel?: string;
  /** Opens the sample preview drawer. Shown below xl, where the preview rail is hidden. */
  onPreview?: () => void;
}): React.ReactElement {
  const showBalance = typeof balance === "number" && Number.isFinite(balance);
  const afterBalance = showBalance ? Math.max(0, balance - estimateCredits) : 0;
  return (
    <div className="sticky bottom-0 z-sticky -mx-1 mt-6 border-t border-cv-border bg-cv-bg-surface px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] short:mt-4 short:py-2 short:pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:rounded-t-lg sm:border-x sm:px-5">
      <div className="flex items-center gap-3 sm:gap-4">
        <div className="min-w-0">
          <p className="text-caption text-cv-text-tertiary max-sm:sr-only short:sr-only">Estimated cost</p>
          <p className="truncate font-mono text-label font-medium tabular-nums text-cv-text-secondary">
            <span className="font-semibold text-cv-accent">
              {estimateCredits} credits
            </span>
            {showBalance ? (
              <span className="block truncate text-cv-text-tertiary sm:ml-2 sm:inline">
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
        {onPreview ? (
          <button
            type="button"
            onClick={onPreview}
            aria-label="Preview sample"
            title="Preview sample"
            className={buttonClasses({ variant: "secondary", size: "lg", className: "touch-manipulation px-3.5 short:h-10 xl:hidden" })}
          >
            <Eye className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">Preview</span>
          </button>
        ) : null}
        <button
          type="button"
          disabled={disabled || pending}
          onClick={onGenerate}
          className={buttonClasses({ variant: "primary", size: "lg", className: "touch-manipulation px-5 short:h-10 sm:px-6" })}
        >
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {pendingLabel}
            </>
          ) : (
            <>
              <span className="sm:hidden">{shortLabel}</span>
              <span className="max-sm:hidden">{label}</span>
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
