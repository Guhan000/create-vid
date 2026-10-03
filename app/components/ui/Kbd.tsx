import { cn } from "@/lib/utils";

export function Kbd({ className, children }: { className?: string; children: React.ReactNode }): React.ReactElement {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-xs border border-cv-border-strong bg-cv-bg-deep px-1 font-mono text-caption text-cv-text-secondary",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
