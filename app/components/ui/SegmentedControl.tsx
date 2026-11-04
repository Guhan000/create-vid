"use client";

import { cn } from "@/lib/utils";
import { useRef } from "react";

export type SegmentedOption<T extends string | number> = {
  value: T;
  label: React.ReactNode;
  disabled?: boolean;
};

/**
 * Single-choice toggle for 2–5 short options (Monthly/Yearly, 30s/60s/90s).
 * Selected matches ChoiceChip: solid brand gold, dark ink text.
 * Arrow keys move selection (radiogroup pattern).
 */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  size = "md",
  "aria-label": ariaLabel,
  className,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
  "aria-label": string;
  className?: string;
}): React.ReactElement {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function move(from: number, delta: number): void {
    const enabled = options.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0);
    const pos = enabled.indexOf(from);
    const next = enabled[(pos + delta + enabled.length) % enabled.length];
    if (next === undefined) return;
    onChange(options[next].value);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex gap-0.5 rounded-md border border-cv-border bg-cv-bg-surface p-1",
        className,
      )}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={String(option.value)}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                event.preventDefault();
                move(index, 1);
              } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                event.preventDefault();
                move(index, -1);
              }
            }}
            className={cn(
              "cv-hit relative inline-flex items-center justify-center gap-1.5 rounded-xs px-3 font-medium transition-colors duration-fast ease-cv",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
              "disabled:pointer-events-none disabled:opacity-45",
              size === "sm" ? "h-6 text-caption pointer-coarse:h-8" : "h-8 text-label pointer-coarse:h-10",
              selected
                ? "bg-cv-accent font-semibold text-cv-accent-ink hover:bg-cv-accent-hover"
                : "text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
