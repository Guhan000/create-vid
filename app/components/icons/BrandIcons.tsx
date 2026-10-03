import { cn } from "@/lib/utils";
import { useId } from "react";

/**
 * Filled, two-tone brand glyphs for the two "money" concepts in the product.
 * Colors come from the gold tokens so they stay on-palette; size with
 * `className` (e.g. "size-4"). Decorative by default (aria-hidden).
 */

/** Gold coin: rim, face, and an embossed spark. Used wherever credits appear. */
export function CoinIcon({ className }: { className?: string }): React.ReactElement {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" className={cn("shrink-0", className)} aria-hidden focusable="false">
      <defs>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--cv-accent-hover)" />
          <stop offset="1" stopColor="var(--cv-gold-dim)" />
        </linearGradient>
        <linearGradient id={`${id}-face`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="var(--cv-gold-bright)" />
          <stop offset="1" stopColor="var(--cv-gold)" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="10.5" fill={`url(#${id}-rim)`} />
      <circle cx="12" cy="12" r="8" fill={`url(#${id}-face)`} />
      <circle cx="12" cy="12" r="8" fill="none" stroke="var(--cv-accent-ink)" strokeOpacity="0.18" strokeWidth="0.75" />
      <path
        d="M12 6.8l1.35 3.5 3.5 1.35-3.5 1.35L12 16.5l-1.35-3.5-3.5-1.35 3.5-1.35z"
        fill="var(--cv-accent-ink)"
        fillOpacity="0.55"
      />
      <ellipse cx="9.2" cy="8.4" rx="2.6" ry="1.3" transform="rotate(-35 9.2 8.4)" fill="white" fillOpacity="0.28" />
    </svg>
  );
}

/** Solid crown: plans, upgrade, paid status. */
export function CrownIcon({ className }: { className?: string }): React.ReactElement {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" className={cn("shrink-0", className)} aria-hidden focusable="false">
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--cv-accent-hover)" />
          <stop offset="1" stopColor="var(--cv-gold)" />
        </linearGradient>
      </defs>
      <path
        d="M3.2 8.2l4.6 3.6L12 5l4.2 6.8 4.6-3.6-1.7 9.3H4.9z"
        fill={`url(#${id}-g)`}
        stroke="var(--cv-gold-dim)"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
      <rect x="4.9" y="18.3" width="14.2" height="2.2" rx="1.1" fill="var(--cv-gold)" />
      <circle cx="3.2" cy="7.6" r="1.4" fill="var(--cv-gold-bright)" />
      <circle cx="12" cy="4.2" r="1.5" fill="var(--cv-gold-bright)" />
      <circle cx="20.8" cy="7.6" r="1.4" fill="var(--cv-gold-bright)" />
      <circle cx="12" cy="13.6" r="1.3" fill="var(--cv-accent-ink)" fillOpacity="0.35" />
    </svg>
  );
}
