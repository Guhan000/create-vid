import { cn } from "@/lib/utils";

/**
 * Teaches the next step instead of saying "nothing here". One primary action.
 * `variant="page"` for an empty route; `inline` inside a section.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  variant = "page",
  className,
}: {
  icon: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  variant?: "page" | "inline";
  className?: string;
}): React.ReactElement {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 text-center",
        variant === "page"
          ? "rounded-lg border border-dashed border-cv-border-strong px-6 py-12 sm:py-16"
          : "px-4 py-8",
        className,
      )}
    >
      <span className="flex size-10 items-center justify-center rounded-md border border-cv-border bg-cv-bg-card text-cv-text-secondary [&_svg]:size-5">
        {icon}
      </span>
      <div className="flex flex-col gap-1">
        <h3 className="font-sans text-title font-semibold tracking-normal text-cv-text-primary">
          {title}
        </h3>
        {description ? (
          <p className="mx-auto max-w-[44ch] text-body text-cv-text-secondary">{description}</p>
        ) : null}
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
