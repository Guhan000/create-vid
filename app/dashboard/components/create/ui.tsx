"use client";

import { buttonClasses } from "@/app/components/ui/Button";
import { cn } from "@/lib/utils";
import { ArrowRight, Check, ChevronRight, Eye, ImageIcon, Loader2, Pause, Play } from "lucide-react";
import { usePlayWhenVisible } from "@/app/dashboard/components/shared/usePlayWhenVisible";
import { useRef, useState } from "react";

/**
 * Shared building blocks for the create-video forms (faceless, gameplay,
 * avatar, talking character, AI film, AI clip). Design rules:
 * - Sections are separated by type, space and a hairline, never boxed.
 *   Only things you can choose get a surface.
 * - Chips and toggles: the selected one is solid gold with dark ink text.
 *   Cards, rows and image tiles: a 2px gold ring + gold check
 *   (`selectableClasses` + `SelectedCheck`). Unselected options are quiet.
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
  action,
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
  /** Right side of the header, e.g. gallery arrows. Replaces `hint`. */
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <section
      className={cn(
        "border-t border-cv-border py-6 first:border-t-0 first:pt-0 last:pb-2",
        className,
      )}
    >
      <div className={cn("mb-4 flex flex-wrap justify-between gap-x-4 gap-y-1", action ? "items-center" : "items-baseline")}>
        <h2 className="text-balance font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">
          {title}
          {required ? (
            <span className="ml-2 align-middle text-caption font-normal tracking-normal text-cv-text-tertiary">
              Required
            </span>
          ) : null}
        </h2>
        {action ?? (hint ? (
          <span id={hintId} className="text-caption text-cv-text-tertiary">
            {hint}
          </span>
        ) : null)}
      </div>
      {description ? (
        <p id={descriptionId} className="-mt-2 mb-4 max-w-prose-cv text-pretty text-body text-cv-text-secondary">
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
  size = "md",
  className,
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  /** `sm` is the compact toolbar size used inside the Composer. */
  size?: "sm" | "md";
  className?: string;
}): React.ReactElement {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "flex gap-0.5 rounded-md border border-cv-border bg-cv-bg-surface p-1",
        // Only the full-width size is a container (AspectLabel widens with it);
        // the toolbar size must shrink-wrap its content.
        size === "md"
          ? "@container w-full"
          : "w-auto max-w-full overflow-x-auto cv-scrollbar-none",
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
              "cv-hit relative flex flex-1 items-baseline justify-center gap-1.5 rounded-xs text-label font-medium transition-colors duration-fast ease-cv",
              size === "md" ? "min-h-8 px-2 py-1.5 pointer-coarse:min-h-10" : "min-h-7 px-2.5 py-1 pointer-coarse:min-h-9",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
              selected
                ? "bg-cv-accent font-semibold text-cv-accent-ink hover:bg-cv-accent-hover"
                : "text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary",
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
                  selected ? "text-cv-accent-ink/70" : "text-cv-text-tertiary",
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
  fallbackImage,
  video,
  alt,
  aspectClass = "aspect-video",
  kind = "image",
  className,
}: {
  image?: string | null;
  /** Tried when `image` fails to load (e.g. a new asset not uploaded yet). */
  fallbackImage?: string | null;
  video?: string | null;
  alt: string;
  aspectClass?: string;
  kind?: "image" | "video";
  className?: string;
}): React.ReactElement {
  const [videoFailed, setVideoFailed] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [usingFallback, setUsingFallback] = useState(false);
  const imageSrc = usingFallback ? fallbackImage : image;
  const showVideo = Boolean(video) && !videoFailed;
  const showImage = !showVideo && Boolean(imageSrc) && !imageFailed;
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
          // The still shows until the first frame arrives (no black flash while loading).
          poster={imageSrc ?? undefined}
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
          src={imageSrc ?? undefined}
          alt={alt}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => (fallbackImage && !usingFallback ? setUsingFallback(true) : setImageFailed(true))}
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
 * Selection recipe for text cards and rows (owner pick "A3", 2026-11-04): a
 * quiet card with a hairline; chosen = 2px gold ring, paired with a
 * `SelectedCheck`. The same recipe as the image tiles, so every card in the
 * product selects the same way. The caller adds rounding and padding.
 */
export function selectableClasses(selected: boolean): string {
  return cn(
    "relative transition-[box-shadow,background-color,scale] duration-fast ease-cv",
    selected
      ? "bg-cv-bg-card shadow-[inset_0_0_0_2px_var(--cv-accent)]"
      : "bg-cv-bg-card/60 shadow-[inset_0_0_0_1px_var(--cv-border)] hover:bg-cv-bg-card hover:shadow-[inset_0_0_0_1px_var(--cv-border-strong)]",
  );
}

/** Gold check badge pinned to the top-right of a selected choice. */
export function SelectedCheck({ className }: { className?: string }): React.ReactElement {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-5 items-center justify-center rounded-full bg-cv-accent text-cv-accent-ink shadow-key",
        className,
      )}
    >
      <Check className="size-3" strokeWidth={3} />
    </span>
  );
}

/**
 * Selectable choice. Three layouts from the same props:
 * - with `media` (default): thumbnail, text below; quiet card at rest, gold
 *   ring + check when chosen
 * - with `media` and `labelPlacement="overlay"`: image-led tile, label on a
 *   scrim inside the image (style galleries)
 * - without media: a text row (quality tiers, voice source); gold ring + check when chosen
 */
export function OptionCard({
  selected,
  onSelect,
  media,
  title,
  description,
  meta,
  rowOnMobile = false,
  labelPlacement = "below",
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
  /** With `media`: put the title on a scrim inside the image. */
  labelPlacement?: "below" | "overlay";
  className?: string;
}): React.ReactElement {
  const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-surface";
  const metaChip = meta ? (
    <span
      className={cn(
        "shrink-0 rounded-xs border px-1.5 py-0.5 font-mono text-caption font-medium tabular-nums",
        selected ? "border-cv-gold-muted text-cv-text-primary" : "border-cv-border text-cv-text-tertiary",
      )}
    >
      {meta}
    </span>
  ) : null;

  if (media && labelPlacement === "overlay") {
    return (
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className={cn(
          "group relative block min-w-0 overflow-hidden rounded-md text-left transition-[box-shadow,scale] duration-fast ease-cv pointer-coarse:active:scale-[0.98]",
          focusRing,
          className,
        )}
      >
        <span className="block transition-transform duration-base ease-cv group-hover:scale-[1.03] motion-reduce:group-hover:scale-100">
          {media}
        </span>
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-cv-bg-deep/90 via-cv-bg-deep/40 to-transparent" />
        {meta ? (
          <span className="absolute left-2 top-2 rounded-xs bg-cv-bg-deep/85 px-1.5 py-0.5 text-caption font-medium text-cv-text-primary">
            {meta}
          </span>
        ) : null}
        {selected ? <SelectedCheck className="absolute right-2 top-2" /> : null}
        <span className="absolute inset-x-0 bottom-0 truncate px-2.5 pb-2 text-label font-semibold text-cv-text-primary">
          {title}
        </span>
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 rounded-md transition-[box-shadow] duration-fast ease-cv",
            selected
              ? "shadow-[inset_0_0_0_2px_var(--cv-accent)]"
              : "shadow-[inset_0_0_0_1px_var(--cv-border)] group-hover:shadow-[inset_0_0_0_1px_var(--cv-border-strong)]",
          )}
        />
      </button>
    );
  }

  if (media) {
    return (
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className={cn(
          "group flex min-w-0 flex-col gap-2 rounded-md p-1.5 text-left pointer-coarse:active:scale-[0.98]",
          selectableClasses(selected),
          focusRing,
          rowOnMobile && "max-sm:flex-row max-sm:items-center max-sm:gap-3",
          className,
        )}
      >
        <span className={cn("relative block overflow-hidden rounded-sm", rowOnMobile && "max-sm:w-28 max-sm:shrink-0")}>
          {media}
          <span aria-hidden className="pointer-events-none absolute inset-0 rounded-sm shadow-[inset_0_0_0_1px_var(--cv-border)]" />
          {selected ? <SelectedCheck className="absolute right-1.5 top-1.5" /> : null}
        </span>
        <span className={cn("flex min-w-0 flex-col gap-0.5 px-1 pb-1", rowOnMobile && "max-sm:flex-1 max-sm:px-0 max-sm:pb-0 max-sm:pr-1.5")}>
          <span className="flex items-center justify-between gap-2">
            <span className={cn("truncate text-label font-semibold", selected ? "text-cv-text-primary" : "text-cv-text-primary")}>{title}</span>
            {metaChip}
          </span>
          {description ? (
            <span className={cn("text-pretty text-caption", selected ? "text-cv-text-secondary" : "text-cv-text-tertiary group-hover:text-cv-text-secondary")}>
              {description}
            </span>
          ) : null}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "group flex min-w-0 items-start gap-3 rounded-md p-4 pr-11 text-left pointer-coarse:active:scale-[0.98]",
        selectableClasses(selected),
        focusRing,
        className,
      )}
    >
      {selected ? <SelectedCheck className="absolute right-3.5 top-3.5" /> : null}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center justify-between gap-2">
          <span className={cn("truncate text-body font-semibold", selected ? "text-cv-text-primary" : "text-cv-text-primary")}>{title}</span>
          {metaChip}
        </span>
        {description ? (
          <span className={cn("text-pretty text-caption", selected ? "text-cv-text-secondary" : "text-cv-text-tertiary")}>
            {description}
          </span>
        ) : null}
      </span>
    </button>
  );
}

/**
 * Audio / captions / motion tile: the whole tile opens its picker. Lay several
 * out with SettingGrid. No decorative icon: the label names the setting, and
 * `leading` is only for a real preview (language flag, caption lettering).
 */
export function SettingRow({
  leading,
  label,
  value,
  detail,
  actionLabel,
  onClick,
}: {
  /** Kept for call-site compatibility; tiles no longer render an icon. */
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  /** A real preview of the current value, e.g. a language flag. */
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
      className="group flex w-full min-w-0 items-center gap-3 rounded-md border border-cv-border bg-cv-bg-card px-4 py-3 text-left transition-[background-color,border-color,scale] duration-fast ease-cv hover:border-cv-border-strong hover:bg-cv-bg-elevated active:bg-cv-bg-elevated pointer-coarse:active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-surface"
    >
      {leading ? (
        <span className="flex size-8 shrink-0 items-center justify-center text-title" aria-hidden>
          {leading}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block text-caption text-cv-text-tertiary">{label}</span>
        <span className="block truncate text-body font-semibold text-cv-text-primary">{value}</span>
        {detail ? (
          <span className="block truncate text-caption text-cv-text-secondary">{detail}</span>
        ) : null}
      </span>
      <ChevronRight
        className="size-4 shrink-0 text-cv-text-tertiary transition-[color,translate] duration-fast ease-cv group-hover:translate-x-0.5 group-hover:text-cv-text-primary"
        aria-hidden
      />
    </button>
  );
}

/**
 * Media card for Voice / Music / Captions / Motion: a 16:10 preview of the
 * current choice on top (waveform, track art, caption lettering, moving
 * transition), then label, value and one detail line. The whole card opens
 * the picker; an optional play button over the preview plays a sample.
 */
export function SettingCard({
  label,
  value,
  detail,
  preview,
  actionLabel,
  onClick,
  onPlay,
  playing = false,
  playLabel,
}: {
  label: string;
  value: string;
  detail?: string;
  preview: React.ReactNode;
  actionLabel?: string;
  onClick: () => void;
  onPlay?: () => void;
  playing?: boolean;
  playLabel?: string;
}): React.ReactElement {
  const changeLabel = actionLabel ?? `Change ${label.toLowerCase()}`;
  return (
    <div className="group relative min-w-0">
      <button
        type="button"
        onClick={onClick}
        aria-label={`${changeLabel}: ${value}`}
        className="flex w-full min-w-0 flex-col gap-2 rounded-md p-1.5 text-left transition-colors duration-fast ease-cv hover:bg-cv-bg-elevated/60 pointer-coarse:active:bg-cv-bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
      >
        <span className="relative block aspect-[16/10] w-full overflow-hidden rounded-sm bg-cv-bg-elevated">
          {preview}
          <span aria-hidden className="pointer-events-none absolute inset-0 rounded-sm shadow-[inset_0_0_0_1px_var(--cv-border)] transition-[box-shadow] duration-fast group-hover:shadow-[inset_0_0_0_1px_var(--cv-border-strong)]" />
        </span>
        <span className="flex min-w-0 flex-col gap-0.5 px-1 pb-1">
          <span className="flex items-center justify-between gap-2 text-caption text-cv-text-tertiary">
            {label}
            <ChevronRight className="size-3.5 shrink-0 transition-[color,translate] duration-fast ease-cv group-hover:translate-x-0.5 group-hover:text-cv-text-primary" aria-hidden />
          </span>
          <span className="truncate text-label font-semibold text-cv-text-primary">{value}</span>
          {detail ? <span className="truncate text-caption text-cv-text-tertiary">{detail}</span> : null}
        </span>
      </button>
      {onPlay ? (
        <span className="pointer-events-none absolute inset-x-1.5 top-1.5 flex aspect-[16/10] items-center justify-center">
          <button
            type="button"
            onClick={onPlay}
            aria-label={playLabel ?? `${playing ? "Pause" : "Play"} ${label.toLowerCase()} sample`}
            className={cn(
              "pointer-events-auto inline-flex size-10 items-center justify-center rounded-full shadow-key transition-[background-color,scale] duration-fast ease-cv hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-deep",
              playing ? "bg-cv-accent text-cv-accent-ink" : "bg-cv-text-primary text-cv-bg-deep",
            )}
          >
            {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4 translate-x-px" fill="currentColor" aria-hidden />}
          </button>
        </span>
      ) : null}
    </div>
  );
}

/** Static waveform glyph for voice previews (gold while playing). */
export function WaveGlyph({ active = false, className }: { active?: boolean; className?: string }): React.ReactElement {
  const bars = [4, 9, 14, 7, 16, 11, 6, 12, 15, 8, 5, 10, 13, 7, 4, 9, 12, 6];
  return (
    <svg viewBox={`0 0 ${bars.length * 5} 18`} className={cn("h-5", active ? "text-cv-accent" : "text-cv-text-tertiary", className)} aria-hidden>
      {bars.map((h, i) => (
        <rect key={i} x={i * 5} y={9 - h / 2} width="2.5" height={h} rx="1.25" fill="currentColor" />
      ))}
    </svg>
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
    <div className="sticky bottom-0 z-sticky -mx-1 mt-6 border-t border-cv-border bg-cv-bg-surface px-1 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] short:mt-4 short:py-2 short:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-2 sm:gap-4">
        {/* Cost: two stacked lines on phones, one line from sm up. */}
        <div className="min-w-0 shrink-0 max-sm:max-w-[42%]">
          <p className="text-caption text-cv-text-tertiary max-sm:sr-only short:sr-only">Estimated cost</p>
          <p className="font-mono tabular-nums">
            <span className="block truncate text-label font-semibold text-cv-accent sm:inline">
              {estimateCredits} credits
            </span>
            {showBalance ? (
              <span className="block truncate text-caption text-cv-text-tertiary sm:ml-2 sm:inline sm:text-label">
                <span className="sr-only">Balance </span>
                {balance.toLocaleString("en-US")} → {afterBalance.toLocaleString("en-US")}
                <span className="sr-only"> after this video</span>
              </span>
            ) : meta ? (
              <span className="hidden text-label text-cv-text-tertiary sm:inline">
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
          <span className="ml-auto max-sm:hidden" aria-hidden />
        )}
        {onPreview ? (
          <button
            type="button"
            onClick={onPreview}
            aria-label="Preview sample"
            title="Preview sample"
            className={buttonClasses({
              variant: "secondary",
              size: "lg",
              className: "touch-manipulation short:h-10 max-sm:ml-auto max-sm:w-12 max-sm:shrink-0 max-sm:px-0 sm:px-4 xl:hidden",
            })}
          >
            <Eye className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">Preview</span>
          </button>
        ) : null}
        <button
          type="button"
          disabled={disabled || pending}
          onClick={onGenerate}
          className={buttonClasses({
            variant: "primary",
            size: "lg",
            className: cn(
              "touch-manipulation px-6 short:h-10 max-sm:min-w-0 max-sm:flex-1",
              !onPreview && "max-sm:ml-auto",
            ),
          })}
        >
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              <span className="truncate">{pendingLabel}</span>
            </>
          ) : (
            <>
              <span className="truncate sm:hidden">{shortLabel}</span>
              <span className="max-sm:hidden">{label}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
            </>
          )}
        </button>
      </div>
      {hint && hintTone === "error" ? (
        <p role="alert" className="mt-1.5 text-caption text-cv-danger sm:hidden">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
