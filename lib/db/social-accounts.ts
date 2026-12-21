import type { DbClient, DbCount, DbMany, DbMaybe, DbOne, DbWrite, Insert, Row, Update } from "./client";
import type { SocialPlatformId } from "../types/database";

// social_accounts: connected YouTube / TikTok / Instagram / Facebook / Threads / X
// channels. Tokens are stored encrypted by the caller.

type Account = Row<"social_accounts">;
type AccountListItem = Pick<Account, "id" | "platform" | "platform_account_id" | "display_name" | "status" | "scopes" | "metadata" | "created_at">;

export async function listSocialAccounts(db: DbClient, userId: string): Promise<DbMany<AccountListItem>> {
  return db.from("social_accounts").select("id, platform, platform_account_id, display_name, status, scopes, metadata, created_at")
    .eq("user_id", userId).order("created_at", { ascending: false });
}

/** The user's account for one platform identity, used to update instead of duplicating on reconnect. */
export async function findSocialAccountId(
  db: DbClient, userId: string, platform: SocialPlatformId, platformAccountId: string,
): Promise<DbMaybe<Pick<Account, "id">>> {
  return db.from("social_accounts").select("id")
    .eq("user_id", userId).eq("platform", platform).eq("platform_account_id", platformAccountId).maybeSingle();
}

/** YouTube reconnect lookup; a channel id can be missing on older rows. */
export async function findYouTubeAccount(
  db: DbClient, userId: string, platformAccountId: string | null,
): Promise<DbMaybe<Pick<Account, "id" | "refresh_token_encrypted">>> {
  const query = db.from("social_accounts")
    .select("id, refresh_token_encrypted")
    .eq("user_id", userId)
    .eq("platform", "youtube");
  return platformAccountId
    ? query.eq("platform_account_id", platformAccountId).maybeSingle()
    : query.is("platform_account_id", null).maybeSingle();
}

export async function getOwnedSocialAccount(db: DbClient, id: string, userId: string, platform: SocialPlatformId): Promise<DbMaybe<Account>> {
  return db.from("social_accounts").select("*")
    .eq("id", id).eq("user_id", userId).eq("platform", platform).maybeSingle();
}

export async function getOwnedConnectedSocialAccount(db: DbClient, id: string, userId: string, platform: SocialPlatformId): Promise<DbMaybe<Account>> {
  return db.from("social_accounts").select("*").eq("id", id)
    .eq("user_id", userId).eq("platform", platform).eq("status", "connected").maybeSingle();
}

export async function getSocialAccount(db: DbClient, id: string): Promise<DbOne<Account>> {
  return db.from("social_accounts").select("*").eq("id", id).single();
}

/** How many other accounts of this platform the user has connected (head-only count). */
export async function countOtherSocialAccounts(db: DbClient, userId: string, platform: SocialPlatformId, excludeId: string): Promise<DbCount> {
  return db.from("social_accounts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId).eq("platform", platform).neq("id", excludeId);
}

/** YouTube accounts due for a periodic token/identity check, oldest check first, at most 100. */
export async function listYouTubeAccountsToRecheck(db: DbClient, verifiedBeforeIso: string): Promise<DbMany<Account>> {
  return db.from("social_accounts")
    .select("*")
    .eq("platform", "youtube")
    .in("status", ["connected", "needs_reauth"])
    .lte("last_verified_at", verifiedBeforeIso)
    .order("last_verified_at", { ascending: true })
    .limit(100);
}

export async function insertSocialAccount(db: DbClient, row: Insert<"social_accounts">): Promise<DbWrite> {
  return db.from("social_accounts").insert(row);
}

export async function updateSocialAccount(db: DbClient, id: string, patch: Update<"social_accounts">): Promise<DbWrite> {
  return db.from("social_accounts").update(patch).eq("id", id);
}

/** Updates and returns the full row (`.single()`). */
export async function updateSocialAccountReturning(db: DbClient, id: string, patch: Update<"social_accounts">): Promise<DbOne<Account>> {
  return db.from("social_accounts").update(patch).eq("id", id).select("*").single();
}

export async function deleteSocialAccount(db: DbClient, id: string): Promise<DbWrite> {
  return db.from("social_accounts").delete().eq("id", id);
}

export async function deleteOwnedSocialAccount(db: DbClient, id: string, userId: string, platform: SocialPlatformId): Promise<DbWrite> {
  return db.from("social_accounts").delete()
    .eq("id", id).eq("user_id", userId).eq("platform", platform);
}
