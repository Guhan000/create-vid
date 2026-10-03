import { cn } from "@/lib/utils";

const widths = {
  page: "max-w-page",
  workspace: "max-w-workspace",
  form: "max-w-form",
} as const;

/**
 * Every dashboard route starts here. Owns the page's scroll region (the shell
 * main is overflow-hidden) and the content width, so every page shares one
 * left edge and one rhythm: header → 32px → sections 40px apart.
 */
export function PageContainer({
  width = "page",
  scroll = true,
  className,
  children,
}: {
  width?: keyof typeof widths;
  /** Set false for full-height workspaces that manage their own scrolling panes. */
  scroll?: boolean;
  className?: string;
  children: React.ReactNode;
}): React.ReactElement {
  const inner = (
    <div className={cn("mx-auto flex w-full flex-col gap-6 pb-12", widths[width], className)}>
      {children}
    </div>
  );
  if (!scroll) return <div className="flex min-h-0 flex-1 flex-col">{inner}</div>;
  // Bleed the scroll region over the shell's --cv-gutter padding so the
  // scrollbar sits at the window edge and content scrolls under the top bar
  // line instead of being clipped inside an inset box.
  return (
    <div className="cv-scrollbar-dashboard -mx-[var(--cv-gutter,0px)] -mt-[var(--cv-gutter-top,0px)] min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--cv-gutter,0px)] pt-[var(--cv-gutter-top,0px)]">
      {inner}
    </div>
  );
}

/** One h1 per page: display font 24/32, optional description, actions on the right (wrap under on mobile). */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <header
      className={cn(
        "flex flex-col gap-3 border-b border-cv-border pb-4 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="font-display text-page-title font-semibold tracking-[-0.02em] text-cv-text-primary">
          {title}
        </h1>
        {description ? (
          <p className="mt-0.5 max-w-[60ch] text-body text-cv-text-secondary">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** A titled block within a page. Title row → 16px → content. */
export function Section({
  title,
  description,
  action,
  className,
  children,
  "aria-label": ariaLabel,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
  "aria-label"?: string;
}): React.ReactElement {
  return (
    <section aria-label={ariaLabel} className={cn("flex flex-col gap-4", className)}>
      {title ? (
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">
              {title}
            </h2>
            {description ? <p className="mt-0.5 text-body text-cv-text-secondary">{description}</p> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Filter/search/sort row above a grid or table. Wraps on narrow screens. */
export function Toolbar({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}): React.ReactElement {
  return <div className={cn("flex flex-wrap items-center gap-2", className)}>{children}</div>;
}

/**
 * Create-flow layout: scrolling form on the left, sticky preview/summary on the
 * right (≥1024px). Below that the aside stacks after the form.
 */
export function SplitWorkspace({
  main,
  aside,
  className,
}: {
  main: React.ReactNode;
  aside: React.ReactNode;
  className?: string;
}): React.ReactElement {
  return (
    <div className={cn("grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]", className)}>
      <div className="flex min-w-0 flex-col gap-8">{main}</div>
      <aside className="min-w-0 lg:sticky lg:top-0 lg:self-start">{aside}</aside>
    </div>
  );
}
