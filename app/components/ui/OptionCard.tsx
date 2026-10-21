import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

/**
 * Selectable card for voices, music, styles. Wraps a visually hidden native
 * radio/checkbox so keyboard and form semantics come for free; the global
 * `label:has(> input.sr-only:focus-visible)` rule draws the focus ring.
 * Selected = gold-muted border + accent wash + check. Never a side stripe.
 */
export function OptionCard({
  name,
  value,
  checked,
  onChange,
  type = "radio",
  title,
  description,
  media,
  trailing,
  disabled,
  className,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  type?: "radio" | "checkbox";
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Leading visual: thumbnail, play button, swatch. */
  media?: React.ReactNode;
  /** Right-aligned extra (price, duration). Hidden behind the check when selected. */
  trailing?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}): React.ReactElement {
  return (
    <label
      className={cn(
        "relative flex min-w-0 cursor-pointer items-center gap-3 rounded-lg border p-3 transition-[color,background-color,border-color,scale] duration-fast ease-cv pointer-coarse:active:scale-[0.98]",
        checked
          ? "border-cv-gold-muted bg-cv-accent-wash"
          : "border-cv-border bg-cv-bg-card hover:border-cv-border-strong active:border-cv-border-strong",
        disabled && "pointer-events-none opacity-45",
        className,
      )}
    >
      <input
        type={type}
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onChange(value)}
        className="sr-only"
      />
      {media ? <span className="shrink-0">{media}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-semibold tracking-normal text-cv-text-primary">
          {title}
        </span>
        {description ? (
          <span className="block truncate text-caption font-normal tracking-normal text-cv-text-tertiary">
            {description}
          </span>
        ) : null}
      </span>
      {checked ? (
        <span
          aria-hidden
          className="flex size-5 shrink-0 items-center justify-center rounded-full bg-cv-accent text-cv-accent-ink"
        >
          <Check className="size-3" strokeWidth={3} />
        </span>
      ) : trailing ? (
        <span className="shrink-0 text-caption text-cv-text-tertiary">{trailing}</span>
      ) : null}
    </label>
  );
}
