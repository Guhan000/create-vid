import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { AFFONSO_PROGRAM_ID } from "./program";

/**
 * Affonso affiliate attribution.
 *
 * The pixel (app/components/AffonsoPixel.tsx) sets the `affonso_referral`
 * cookie on a visit from an affiliate link. We keep the first value per user
 * in `referral_attributions`, so a sale days later (or on another device)
 * still credits the affiliate, and pass it to Dodo as checkout metadata on
 * subscription checkouts only. Affonso reads the sale from its own Dodo
 * webhook; nothing here touches credits or billing state.
 *
 * Every function here never throws: a failure loses one attribution, never a
 * login or a checkout.
 */
// need to off affonso

export const AFFONSO_REFERRAL_COOKIE = "affonso_referral";
/** Dodo checkout metadata key Affonso looks for. */
export const AFFONSO_METADATA_KEY = "affonso_referral";

const REFERRAL_ID = /^[A-Za-z0-9_-]{1,128}$/;
const SIGNUPS_URL = "https://api.affonso.io/v1/signups";
const EMBED_TOKEN_URL = "https://api.affonso.io/v1/embed/token";
const AFFONSO_TIMEOUT_MS = 5_000;

/** The cookie value when it looks like an Affonso referral id, else null. */
export function parseReferralId(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (REFERRAL_ID.test(trimmed)) return trimmed;
  // Value itself is not logged; only that the format was unexpected.
  console.warn("Affonso referral cookie has an unexpected format; ignored.");
  return null;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown error";
}

/** First touch: inserts only when the user has no attribution yet. True when a row exists afterwards. */
async function saveAttribution(userId: string, referralId: string, source: "signup" | "checkout"): Promise<boolean> {
  const { error } = await createAdminClient()
    .from("referral_attributions")
    .upsert({ user_id: userId, referral_id: referralId, source }, { onConflict: "user_id", ignoreDuplicates: true });
  if (error) {
    console.error("Affiliate attribution save failed", error.message);
    return false;
  }
  return true;
}

/** Tells Affonso about a referred signup so affiliates see leads, not only sales. */
async function reportSignup(referralId: string, userId: string, email: string | null): Promise<boolean> {
  const apiKey = process.env.AFFONSO_API_KEY?.trim();
  if (!apiKey) return false;
  const response = await fetch(SIGNUPS_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ click_id: referralId, external_user_id: userId, ...(email ? { email } : {}) }),
    signal: AbortSignal.timeout(AFFONSO_TIMEOUT_MS),
  });
  if (!response.ok) {
    console.error("Affonso signup report failed", response.status);
    return false;
  }
  return true;
}

/**
 * New account with a referral cookie: store it (first touch) and report the
 * signup to Affonso once. Run in the background; never throws.
 */
export async function recordReferredSignup(user: { id: string; email?: string | null }, referralId: string): Promise<void> {
  try {
    if (!(await saveAttribution(user.id, referralId, "signup"))) return;
    const db = createAdminClient();
    const { data, error } = await db.from("referral_attributions")
      .select("referral_id,signup_reported_at").eq("user_id", user.id).maybeSingle();
    if (error || !data || data.signup_reported_at) return;
    // Report the stored (first-touch) id, which is the one checkout will use.
    if (!(await reportSignup(data.referral_id, user.id, user.email ?? null))) return;
    await db.from("referral_attributions")
      .update({ signup_reported_at: new Date().toISOString() })
      .eq("user_id", user.id).is("signup_reported_at", null);
  } catch (error) {
    console.error("Affiliate signup tracking failed", message(error));
  }
}

/**
 * Short-lived (30 min) token for the embedded affiliate dashboard, which signs
 * this user in to Affonso as a partner (created on first use). Null when the
 * API key is missing or Affonso fails; the page then links to the portal.
 */
export async function createEmbedToken(user: { id: string; email: string; name: string | null }): Promise<string | null> {
  const apiKey = process.env.AFFONSO_API_KEY?.trim();
  if (!apiKey) return null;
  try {
    const response = await fetch(EMBED_TOKEN_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        programId: AFFONSO_PROGRAM_ID,
        partner: { email: user.email, ...(user.name ? { name: user.name } : {}) },
        externalUserId: user.id,
      }),
      signal: AbortSignal.timeout(AFFONSO_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) {
      console.error("Affonso embed token failed", response.status);
      return null;
    }
    const body: unknown = await response.json();
    const token = (body as { data?: { publicToken?: unknown } } | null)?.data?.publicToken;
    return typeof token === "string" && token ? token : null;
  } catch (error) {
    console.error("Affonso embed token failed", message(error));
    return null;
  }
}

/**
 * The referral to send with a subscription checkout: the stored first touch,
 * else the current cookie (saved as first touch). Null when there is none or
 * on any failure, so checkout always proceeds.
 */
export async function referralForCheckout(userId: string, cookieReferralId: string | null): Promise<string | null> {
  try {
    const { data, error } = await createAdminClient().from("referral_attributions")
      .select("referral_id").eq("user_id", userId).maybeSingle();
    if (error) throw new Error(error.message);
    if (data) return data.referral_id;
    if (!cookieReferralId) return null;
    await saveAttribution(userId, cookieReferralId, "checkout");
    return cookieReferralId;
  } catch (error) {
    console.error("Affiliate attribution lookup failed", message(error));
    return cookieReferralId;
  }
}
