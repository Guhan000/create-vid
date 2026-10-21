import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";

const control =
  "w-full rounded-md border border-cv-border bg-cv-bg-deep text-body text-cv-text-primary pointer-coarse:text-base " +
  "placeholder:text-cv-text-tertiary transition-[border-color,box-shadow] duration-fast ease-cv " +
  "hover:border-cv-border-strong " +
  "focus:border-cv-border-strong focus:outline-none focus:ring-3 focus:ring-cv-accent/35 " +
  "aria-invalid:border-cv-danger/60 aria-invalid:focus:ring-cv-danger/30 " +
  "disabled:cursor-not-allowed disabled:bg-cv-bg-surface disabled:text-cv-text-disabled disabled:hover:border-cv-border";

const heights = { sm: "h-8 px-3", md: "h-10 px-3" } as const;

type ControlProps = {
  size?: keyof typeof heights;
  /** Sets aria-invalid; pair with <Field error> for the message. */
  invalid?: boolean;
};

export function Input({
  size = "md",
  invalid,
  className,
  ...props
}: ControlProps & Omit<ComponentProps<"input">, "size">): React.ReactElement {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn(control, heights[size], className)}
      {...props}
    />
  );
}

export function Textarea({
  invalid,
  className,
  rows = 4,
  ...props
}: Omit<ControlProps, "size"> & ComponentProps<"textarea">): React.ReactElement {
  return (
    <textarea
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cn(control, "resize-y px-3 py-2.5 leading-relaxed", className)}
      {...props}
    />
  );
}

/** Native select (keyboard + mobile pickers for free) with the system's chevron. */
export function Select({
  size = "md",
  invalid,
  className,
  children,
  ...props
}: ControlProps & Omit<ComponentProps<"select">, "size">): React.ReactElement {
  return (
    <span className="relative block">
      <select
        aria-invalid={invalid || undefined}
        className={cn(control, heights[size], "appearance-none pr-9", className)}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-cv-text-tertiary"
        aria-hidden
      />
    </span>
  );
}
