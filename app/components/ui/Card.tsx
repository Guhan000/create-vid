import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

const paddings = { none: "", compact: "p-4", default: "p-5", spacious: "p-8" } as const;

/**
 * Contained surface. `tone="card"` on page grounds, `tone="surface"` when the
 * parent is already raised. Never put a Card inside a Card — inner blocks use
 * <Inset>, which steps back down to bg-deep.
 */
export function Card({
  tone = "card",
  padding = "default",
  interactive = false,
  className,
  ...props
}: {
  tone?: "card" | "surface";
  padding?: keyof typeof paddings;
  /** Hover raises the border. No lift, no glow. */
  interactive?: boolean;
} & ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn(
        "rounded-lg border border-cv-border",
        tone === "card" ? "bg-cv-bg-card" : "bg-cv-bg-surface",
        paddings[padding],
        interactive && "transition-colors duration-fast ease-cv hover:border-cv-border-strong",
        className,
      )}
      {...props}
    />
  );
}

/** Title row inside a Card: title left, optional action right. */
export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <div className={cn("mb-4 flex items-start justify-between gap-4", className)}>
      <div className="min-w-0">
        <h3 className="font-sans text-title font-semibold tracking-normal text-cv-text-primary">
          {title}
        </h3>
        {description ? (
          <p className="mt-1 text-body text-cv-text-secondary">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

/** Nested block inside a Card. Steps down the tonal ladder instead of stacking cards. */
export function Inset({ className, ...props }: ComponentProps<"div">): React.ReactElement {
  return (
    <div
      className={cn("rounded-sm border border-cv-border bg-cv-bg-deep/50 p-3", className)}
      {...props}
    />
  );
}
