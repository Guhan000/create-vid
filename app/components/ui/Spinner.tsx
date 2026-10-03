import { cn } from "@/lib/utils";

/** Inline loading indicator for buttons and status chips. Never center it in content — use Skeleton there. */
export function Spinner({
  className,
  label,
}: {
  className?: string;
  /** Screen-reader text. Omit when the surrounding control already announces loading. */
  label?: string;
}): React.ReactElement {
  return (
    <span
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(
        "inline-block size-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none",
        className,
      )}
    />
  );
}
