import { cn } from "@/lib/utils";

/**
 * Loading placeholder. Mirror the final layout exactly (same sizes, radii,
 * gaps) so nothing jumps when data lands. Shimmer is static under reduced motion.
 */
export function Skeleton({ className }: { className?: string }): React.ReactElement {
  return <div aria-hidden className={cn("cv-skeleton rounded-sm", className)} />;
}

export function SkeletonText({
  lines = 2,
  className,
}: {
  lines?: number;
  className?: string;
}): React.ReactElement {
  return (
    <div aria-hidden className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: lines }, (_, i) => (
        <div
          key={i}
          className={cn("cv-skeleton h-3 rounded-xs", i === lines - 1 && lines > 1 ? "w-3/5" : "w-full")}
        />
      ))}
    </div>
  );
}
