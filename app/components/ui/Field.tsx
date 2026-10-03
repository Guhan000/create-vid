import { cn } from "@/lib/utils";

/**
 * Label → control → helper/error. The control must use the same `id` and
 * should set `aria-describedby={fieldDescribedBy(id, {hint, error})}`.
 */
export function Field({
  id,
  label,
  hint,
  error,
  optional = false,
  className,
  children,
}: {
  id: string;
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  optional?: boolean;
  className?: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <label
        htmlFor={id}
        className="text-label font-medium tracking-normal text-cv-text-primary"
      >
        {label}
        {optional ? (
          <span className="ml-1 font-normal text-cv-text-tertiary">(optional)</span>
        ) : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="-mt-0.5 text-caption text-cv-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="-mt-0.5 text-caption text-cv-text-tertiary">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function fieldDescribedBy(
  id: string,
  { hint, error }: { hint?: unknown; error?: unknown },
): string | undefined {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}
