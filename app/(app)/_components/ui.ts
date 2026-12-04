/** Shared class strings for the app's controls, so every page matches. */
export const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/80 focus-visible:ring-offset-0";

const base = `inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-[14px] transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 ${focusRing}`;

/** Gold: the one main action on a screen. */
export const btnPrimary = `${base} st-shine bg-st-gold font-semibold text-st-ink hover:bg-st-gold-hover disabled:bg-st-hover disabled:text-st-text-3 disabled:opacity-100`;
/** Filled graphite: secondary actions. */
export const btnSecondary = `${base} border border-st-line bg-st-hover text-st-text hover:border-st-line-strong hover:bg-st-active`;
/** Text-only: low-emphasis actions. */
export const btnGhost = `${base} text-st-text-2 hover:bg-st-hover hover:text-st-text`;
/** Square icon button. */
export const btnIcon = `grid size-10 flex-none place-items-center rounded-xl border border-st-line bg-st-hover text-st-text-2 transition-colors duration-150 hover:border-st-line-strong hover:bg-st-active hover:text-st-text ${focusRing}`;

/** A block inside the main panel. */
export const block = "rounded-2xl border border-st-line bg-st-elevated";

/** Page body width and padding. */
export const pageWrap = "mx-auto flex w-full max-w-[1180px] flex-col px-4 pb-16 pt-8 sm:px-8 sm:pt-10 lg:px-10";
