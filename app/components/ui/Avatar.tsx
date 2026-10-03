import { cn } from "@/lib/utils";

const sizes = { sm: "size-6 text-caption", md: "size-8 text-caption", lg: "size-10 text-label" } as const;

/** Initials from an email or display name: "guhan@x.com" → "GU", "Ada Lovelace" → "AL". */
export function initialsFor(nameOrEmail: string): string {
  const base = nameOrEmail.split("@")[0]?.trim() ?? "";
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (base.slice(0, 2) || "?").toUpperCase();
}

export function Avatar({
  name,
  src,
  size = "md",
  className,
}: {
  name: string;
  src?: string | null;
  size?: keyof typeof sizes;
  className?: string;
}): React.ReactElement {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-cv-gold-muted bg-cv-bg-deep font-mono font-semibold text-cv-accent",
        sizes[size],
        className,
      )}
      aria-hidden
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote OAuth avatars, tiny, no optimisation needed
        <img src={src} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
      ) : (
        initialsFor(name)
      )}
    </span>
  );
}
