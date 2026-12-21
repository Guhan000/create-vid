import type { DbClient, DbMaybe, DbWrite, Insert, Row } from "./client";

// referral_attributions (Affonso affiliate program).

type Referral = Row<"referral_attributions">;

/** First touch: inserts only when the user has no attribution yet. */
export async function insertReferralIfMissing(db: DbClient, row: Insert<"referral_attributions">): Promise<DbWrite> {
  return db.from("referral_attributions").upsert(row, { onConflict: "user_id", ignoreDuplicates: true });
}

export async function getReferralSignupState(db: DbClient, userId: string): Promise<DbMaybe<Pick<Referral, "referral_id" | "signup_reported_at">>> {
  return db.from("referral_attributions").select("referral_id,signup_reported_at").eq("user_id", userId).maybeSingle();
}

/** Sets signup_reported_at once; a second call changes nothing. */
export async function markReferralSignupReported(db: DbClient, userId: string, reportedAt: string): Promise<DbWrite> {
  return db.from("referral_attributions")
    .update({ signup_reported_at: reportedAt })
    .eq("user_id", userId).is("signup_reported_at", null);
}

export async function getReferralId(db: DbClient, userId: string): Promise<DbMaybe<Pick<Referral, "referral_id">>> {
  return db.from("referral_attributions").select("referral_id").eq("user_id", userId).maybeSingle();
}
