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

/* ── Platform glyphs — single-color (currentColor), so tint with a channel
      token, e.g. `text-cv-channel-tiktok`. Decorative (aria-hidden). ───── */

export function TikTokIcon({ className }: { className?: string }): React.ReactElement {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cn("size-4", className)} aria-hidden>
      <path d="M12.53.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
    </svg>
  );
}

export function InstagramIcon({ className }: { className?: string }): React.ReactElement {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={cn("size-4", className)} aria-hidden>
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
      <circle cx="12" cy="12" r="4.25" />
      <circle cx="17.6" cy="6.4" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function YouTubeIcon({ className }: { className?: string }): React.ReactElement {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cn("size-4", className)} aria-hidden>
      <path
        fillRule="evenodd"
        d="M1.5 8.2c0-2.1 1.5-3.9 3.6-4.1C7.2 3.9 9.6 3.8 12 3.8s4.8.1 6.9.3c2.1.2 3.6 2 3.6 4.1v7.6c0 2.1-1.5 3.9-3.6 4.1-2.1.2-4.5.3-6.9.3s-4.8-.1-6.9-.3c-2.1-.2-3.6-2-3.6-4.1V8.2ZM9.75 8.6v6.8L15.6 12 9.75 8.6Z"
      />
    </svg>
  );
}

export function FacebookIcon({ className }: { className?: string }): React.ReactElement {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cn("size-4", className)} aria-hidden>
      <path d="M9.1 23.69v-7.98H6.63v-3.67H9.1v-1.58c0-4.09 1.85-5.98 5.86-5.98.4 0 .96.04 1.47.1.5.06.9.12 1.14.2v3.32a8.6 8.6 0 0 0-.65-.03c-.27-.01-.5-.01-.73-.01-.71 0-1.26.1-1.68.31a1.7 1.7 0 0 0-.68.62c-.26.42-.37 1-.37 1.75v1.3h3.92l-.39 2.1-.29 1.56h-3.24v8.25C19.4 23.24 24 18.18 24 12.04c0-6.63-5.37-12-12-12S0 5.42 0 12.04c0 5.63 3.87 10.35 9.1 11.65Z" />
    </svg>
  );
}

export function ThreadsIcon({ className }: { className?: string }): React.ReactElement {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={cn("size-4", className)} aria-hidden>
      <path d="M17.6 8.4C16.7 5.5 14.6 3.5 12 3.5 7.6 3.5 4.75 7.2 4.75 12S7.6 20.5 12 20.5c3.6 0 6.25-2.3 6.25-5.3 0-2.7-2.1-4.3-5-4.3-2.5 0-4.1 1.3-4.1 3.1 0 1.6 1.3 2.7 3 2.7 2.7 0 3.9-2.3 3.9-5.6" />
    </svg>
  );
}

export function XIcon({ className }: { className?: string }): React.ReactElement {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cn("size-4", className)} aria-hidden>
      <path d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.41l-5.8-7.59-6.64 7.59H.47l8.6-9.83L0 1.15h7.59l5.24 6.93 6.07-6.93Zm-1.29 19.5h2.04L6.49 3.24H4.3l13.31 17.41Z" />
    </svg>
  );
}

/**
 * Reddit mark in its official colors (orange disc, white Snoo). Fixed brand
 * colors - a logo, not a UI accent - so they don't come from tokens.
 */
export function RedditIcon({ className }: { className?: string }): React.ReactElement {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-4", className)} aria-hidden>
      <circle cx="12" cy="12" r="10" fill="#fff" /> {/* design-tokens-ignore: Reddit brand */}
      <path
        fill="#FF4500" // design-tokens-ignore: Reddit brand orange
        d="M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.254-2.802 2.802-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z"
      />
    </svg>
  );
}
