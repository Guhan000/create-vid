import "server-only";
import { isStudioAuth } from "@/lib/auth/backend";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * referral_attributions reads/writes: Supabase by default (prod today, the
 * same queries as before), D1 under NEXT_PUBLIC_AUTH_BACKEND=studio.
 * All of them may throw; lib/affiliate/affonso.ts catches.
 */
export type Attribution = { referral_id: string; signup_reported_at: string | null };

async function d1() {
  const { getStudioD1 } = await import("@/lib/db/runtime");
  return getStudioD1();
}

/** First touch: inserts only when the user has no attribution yet. */
export async function insertAttribution(userId: string, referralId: string, source: "signup" | "checkout"): Promise<void> {
  if (isStudioAuth) {
    await (await d1()).prepare("INSERT INTO referral_attributions (user_id, referral_id, source) VALUES (?, ?, ?) ON CONFLICT DO NOTHING")
      .bind(userId, referralId, source).run();
    return;
  }
  const { error } = await createAdminClient()
    .from("referral_attributions")
    .upsert({ user_id: userId, referral_id: referralId, source }, { onConflict: "user_id", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}

export async function getAttribution(userId: string): Promise<Attribution | null> {
  if (isStudioAuth) {
    return (await d1()).prepare("SELECT referral_id, signup_reported_at FROM referral_attributions WHERE user_id = ?").bind(userId).first<Attribution>();
  }
  const { data, error } = await createAdminClient().from("referral_attributions")
    .select("referral_id,signup_reported_at").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function markSignupReported(userId: string): Promise<void> {
  const at = new Date().toISOString();
  if (isStudioAuth) {
    await (await d1()).prepare("UPDATE referral_attributions SET signup_reported_at = ? WHERE user_id = ? AND signup_reported_at IS NULL").bind(at, userId).run();
    return;
  }
  await createAdminClient().from("referral_attributions")
    .update({ signup_reported_at: at })
    .eq("user_id", userId).is("signup_reported_at", null);
}
