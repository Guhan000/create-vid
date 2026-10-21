import { cn } from "@/lib/utils";
import Link from "next/link";
import type { ComponentProps } from "react";
import { Spinner } from "./Spinner";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "cv-hit relative inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-md border font-semibold " +
  "transition-[color,background-color,border-color,scale] duration-fast ease-cv pointer-coarse:active:scale-[0.97] " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-deep " +
  "disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45 " +
  "[&_svg]:size-4 [&_svg]:shrink-0";

const variants: Record<ButtonVariant, string> = {
  primary:
    "border-transparent bg-cv-accent text-cv-accent-ink hover:bg-cv-accent-hover active:bg-cv-accent-pressed",
  secondary:
    "border-cv-border-strong bg-cv-bg-elevated text-cv-text-primary hover:bg-cv-bg-card active:bg-cv-bg-card",
  ghost:
    "border-transparent bg-transparent text-cv-text-secondary hover:bg-cv-bg-elevated hover:text-cv-text-primary active:bg-cv-bg-elevated active:text-cv-text-primary",
  danger:
    "border-cv-danger/30 bg-cv-danger/10 text-cv-danger hover:bg-cv-danger/15 active:bg-cv-danger/20",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-label",
  md: "h-10 px-4 text-body",
  lg: "h-12 px-5 text-body-lg",
};

const iconSizes: Record<ButtonSize, string> = {
  sm: "size-8",
  md: "size-10",
  lg: "size-12",
};

/**
 * Class string for anything that should look like a button (Links, labels,
 * third-party triggers). Prefer <Button> / <ButtonLink> where possible.
 */
export function buttonClasses({
  variant = "primary",
  size = "md",
  iconOnly = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconOnly?: boolean;
  className?: string;
} = {}): string {
  return cn(base, variants[variant], iconOnly ? cn(iconSizes[size], "px-0") : sizes[size], className);
}

type ButtonOwnProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner in place of the leading icon and blocks clicks; width stays stable. */
  loading?: boolean;
  /** Leading icon element, e.g. <Plus />. */
  icon?: React.ReactNode;
};

export function Button({
  variant,
  size,
  loading = false,
  icon,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonOwnProps & ComponentProps<"button">): React.ReactElement {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses({ variant, size, className })}
      {...props}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant,
  size,
  icon,
  className,
  children,
  ...props
}: Omit<ButtonOwnProps, "loading"> & ComponentProps<typeof Link>): React.ReactElement {
  return (
    <Link className={buttonClasses({ variant, size, className })} {...props}>
      {icon}
      {children}
    </Link>
  );
}

/** Square icon-only button. `aria-label` is required because there is no visible text. */
export function IconButton({
  variant = "ghost",
  size = "md",
  className,
  children,
  type = "button",
  ...props
}: Omit<ButtonOwnProps, "icon" | "loading"> &
  ComponentProps<"button"> & { "aria-label": string }): React.ReactElement {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, iconOnly: true, className })}
      {...props}
    >
      {children}
    </button>
  );
}
