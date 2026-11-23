// One-time credit top-ups (client-safe: constants and pure helpers only).
// The database is the real check; keep these in sync with
// supabase/migrations/20261124120000_credit_topups.sql.

/** One Dodo unit: $50 buys 4,000 credits ($0.0125 per credit). */
export const TOPUP_UNIT_USD = 50;
export const TOPUP_UNIT_CENTS = TOPUP_UNIT_USD * 100;
export const TOPUP_UNIT_CREDITS = 4000;
/** $50 to $500 per purchase. */
export const TOPUP_MAX_UNITS = 10;
/** Per user, in any rolling 24 hours. */
export const TOPUP_DAILY_CAP_USD = 2000;

export type TopupOption = { quantity: number; amountUsd: number; credits: number };

export function topupOptions(): TopupOption[] {
  return Array.from({ length: TOPUP_MAX_UNITS }, (_, index) => {
    const quantity = index + 1;
    return { quantity, amountUsd: quantity * TOPUP_UNIT_USD, credits: quantity * TOPUP_UNIT_CREDITS };
  });
}

/** Exact $50 steps from $50 to $500 only; anything else is null. */
export function quantityForAmount(amountUsd: unknown): number | null {
  if (typeof amountUsd !== "number" || !Number.isSafeInteger(amountUsd)) return null;
  if (amountUsd % TOPUP_UNIT_USD !== 0) return null;
  const quantity = amountUsd / TOPUP_UNIT_USD;
  return quantity >= 1 && quantity <= TOPUP_MAX_UNITS ? quantity : null;
}

/** Read model from the get_topup_state RPC. */
export type TopupState = {
  eligible: boolean;
  reason: "billing" | "subscription" | "unavailable" | "daily_limit" | null;
  message: string | null;
  usedCents: number;
  remainingCents: number;
  maxUnitsNow: number;
  resetsAt: string | null;
  /** A top-up was granted in the last 30 minutes. */
  recentGrant: boolean;
};
