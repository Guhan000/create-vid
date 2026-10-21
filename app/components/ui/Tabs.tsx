"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";
import { useRef } from "react";

const tabClass = (active: boolean): string =>
  cn(
    "cv-hit relative -mb-px inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 text-body font-medium transition-colors duration-fast ease-cv",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-deep",
    "[&_svg]:size-4",
    active
      ? "border-cv-accent text-cv-text-primary"
      : "border-transparent text-cv-text-secondary hover:text-cv-text-primary",
  );

/** Route-level tabs (each tab is a URL). Use for Settings sections, Create modes. */
export function TabNav({
  items,
  "aria-label": ariaLabel,
  className,
}: {
  items: { href: string; label: React.ReactNode; active: boolean; icon?: React.ReactNode }[];
  "aria-label": string;
  className?: string;
}): React.ReactElement {
  return (
    <nav
      aria-label={ariaLabel}
      className={cn("cv-scroll-fade-x flex gap-6 border-b border-cv-border", className)}
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={tabClass(item.active)}
        >
          {item.icon}
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * In-page tabs (state, not URLs). Render the active panel yourself with
 * `id={tabPanelId(idBase, value)}` and `aria-labelledby={tabId(idBase, value)}`.
 */
export function Tabs<T extends string>({
  idBase,
  items,
  value,
  onChange,
  "aria-label": ariaLabel,
  className,
}: {
  idBase: string;
  items: { value: T; label: React.ReactNode; icon?: React.ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  "aria-label": string;
  className?: string;
}): React.ReactElement {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function focusAt(index: number): void {
    const next = (index + items.length) % items.length;
    onChange(items[next].value);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn("cv-scroll-fade-x flex gap-6 border-b border-cv-border", className)}
    >
      {items.map((item, index) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            ref={(el) => {
              refs.current[index] = el;
            }}
            id={tabId(idBase, item.value)}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={tabPanelId(idBase, item.value)}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight") {
                event.preventDefault();
                focusAt(index + 1);
              } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                focusAt(index - 1);
              }
            }}
            className={tabClass(active)}
          >
            {item.icon}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export const tabId = (base: string, value: string): string => `${base}-tab-${value}`;
export const tabPanelId = (base: string, value: string): string => `${base}-panel-${value}`;
