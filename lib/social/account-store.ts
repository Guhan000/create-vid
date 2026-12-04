import { isStudioAuth } from "@/lib/auth/backend";
import type { SocialAccountRow, SocialAccountStatus, SocialPlatformId } from "@/lib/types/database";

/**
 * Where the social connect routes read and write connected accounts.
 *
 * - Classic (prod today): Supabase auth + social_accounts, unchanged.
 * - Studio (NEXT_PUBLIC_AUTH_BACKEND=studio): Better Auth + D1, owner-scoped.
 *
 * Payloads use the Supabase (snake_case) shape so every route builds one
 * object for both backends.
 */
export type SocialAccountWrite = {
  platform: SocialPlatformId;
  platform_account_id: string | null;
  display_name: string | null;
  access_token_encrypted: string;
  refresh_token_encrypted: string | null;
  expires_at: string | null;
  scopes: string[];
  status: SocialAccountStatus;
  last_verified_at: string;
  metadata: Record<string, unknown>;
};

const appUrl = () => process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

/** The schedule screen for this backend, with an optional "?connect=…" query. */
export function scheduleReturnUrl(query = ""): URL {
  return new URL(`${isStudioAuth ? "/schedule" : "/dashboard/schedule-post"}${query}`, appUrl());
}

export function signInUrl(): URL {
  return new URL(isStudioAuth ? "/?redirect=%2Fschedule" : "/", appUrl());
}

async function studioScope(userId: string) {
  const [{ getStudioD1 }, { userDb }] = await Promise.all([import("@/lib/db/runtime"), import("@/lib/db")]);
  return userDb(await getStudioD1(), userId).social;
}

/** The signed-in user connecting an account, or null. */
export async function connectingUser(): Promise<{ id: string } | null> {
  if (isStudioAuth) {
    const { getStudioUser } = await import("@/lib/auth/session");
    const user = await getStudioUser();
    return user ? { id: user.id } : null;
  }
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { id: user.id } : null;
}

/** The row a reconnect should update (same platform + provider account id). */
export async function findSocialAccount(
  userId: string,
  platform: SocialPlatformId,
  platformAccountId: string | null,
): Promise<{ id: string; refresh_token_encrypted: string | null } | null> {
  if (isStudioAuth) {
    const row = await (await studioScope(userId)).findAccount(platform, platformAccountId);
    return row ? { id: row.id, refresh_token_encrypted: row.refreshTokenEncrypted } : null;
  }
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const query = supabase.from("social_accounts").select("id, refresh_token_encrypted").eq("user_id", userId).eq("platform", platform);
  const { data } = platformAccountId === null ? await query.is("platform_account_id", null).maybeSingle() : await query.eq("platform_account_id", platformAccountId).maybeSingle();
  return data ?? null;
}

/** Inserts, or updates `existingId`. Throws on failure. */
export async function saveSocialAccount(userId: string, existingId: string | null, payload: SocialAccountWrite): Promise<void> {
  if (isStudioAuth) {
    await (await studioScope(userId)).saveAccount(existingId, toD1(payload));
    return;
  }
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const row = { ...payload, user_id: userId, metadata: payload.metadata as never };
  const result = existingId ? await supabase.from("social_accounts").update(row).eq("id", existingId) : await supabase.from("social_accounts").insert(row);
  if (result.error) throw new Error(result.error.message);
}

export function toD1(p: Partial<SocialAccountWrite>) {
  const out: Record<string, unknown> = {};
  const map: [keyof SocialAccountWrite, string][] = [
    ["platform", "platform"],
    ["platform_account_id", "platformAccountId"],
    ["display_name", "displayName"],
    ["access_token_encrypted", "accessTokenEncrypted"],
    ["refresh_token_encrypted", "refreshTokenEncrypted"],
    ["expires_at", "expiresAt"],
    ["scopes", "scopes"],
    ["status", "status"],
    ["last_verified_at", "lastVerifiedAt"],
    ["metadata", "metadata"],
  ];
  for (const [from, to] of map) if (from in p) out[to] = p[from];
  return out as {
    platform: string;
    platformAccountId: string | null;
    displayName: string | null;
    accessTokenEncrypted: string;
    refreshTokenEncrypted: string | null;
    expiresAt: string | null;
    scopes: string[];
    status: string;
    lastVerifiedAt: string | null;
    metadata: Record<string, unknown>;
  };
}

/** A D1 account row in the Supabase row shape the provider helpers take. */
export function fromD1(row: {
  id: string;
  userId: string;
  platform: string;
  platformAccountId: string | null;
  displayName: string | null;
  accessTokenEncrypted: string;
  refreshTokenEncrypted: string | null;
  expiresAt: string | null;
  scopes: string[];
  status: string;
  metadata: Record<string, unknown>;
  lastVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}): SocialAccountRow {
  return {
    id: row.id,
    user_id: row.userId,
    platform: row.platform as SocialPlatformId,
    platform_account_id: row.platformAccountId,
    display_name: row.displayName,
    access_token_encrypted: row.accessTokenEncrypted,
    refresh_token_encrypted: row.refreshTokenEncrypted,
    expires_at: row.expiresAt,
    scopes: row.scopes,
    status: row.status as SocialAccountStatus,
    metadata: row.metadata as SocialAccountRow["metadata"],
    last_verified_at: row.lastVerifiedAt ?? row.updatedAt,
    created_at: row.createdAt,
    updated_at: row.updatedAt,
  };
}
