import { cn } from "@/lib/utils";

export type BadgeTone = "success" | "danger" | "warning" | "info" | "running" | "idle";

const tones: Record<BadgeTone, string> = {
  success: "border-cv-success/30 bg-cv-success/12 text-cv-success",
  danger: "border-cv-danger/30 bg-cv-danger/12 text-cv-danger",
  warning: "border-cv-warning/30 bg-cv-warning/12 text-cv-warning",
  info: "border-cv-info/30 bg-cv-info/12 text-cv-info",
  running: "border-cv-gold-muted bg-cv-accent-wash text-cv-accent",
  idle: "border-cv-border bg-white/4 text-cv-text-tertiary",
};

/**
 * Status pill: dot + short label, 22px tall, 12px text. `running` pulses its
 * dot (static under reduced motion). Over media, pass `overlay` for a solid
 * dark ground so it stays legible on any frame.
 */
export function Badge({
  tone = "idle",
  dot = true,
  overlay = false,
  className,
  children,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  overlay?: boolean;
  className?: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <span
      className={cn(
        "inline-flex h-[22px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 text-caption font-medium",
        tones[tone],
        overlay && "bg-cv-bg-deep/80",
        className,
      )}
    >
      {dot ? (
        <span
          aria-hidden
          className={cn(
            "size-1.5 rounded-full bg-current",
            tone === "running" && "animate-cv-pulse",
          )}
        />
      ) : null}
      {children}
    </span>
  );
}
