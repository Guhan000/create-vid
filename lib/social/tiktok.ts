import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SocialAccountRow, TikTokPrivacyLevel } from "@/lib/types/database";
import { decryptSecret, encryptSecret } from "./encryption";

const TIKTOK_AUTH_URL = "https://www.tiktok.com/v2/auth/authorize/";
const TIKTOK_API_URL = "https://open.tiktokapis.com/v2";
const TIKTOK_SCOPES = ["user.info.basic", "video.publish"];

export type TikTokTokenResponse = {
  access_token: string;
  expires_in: number;
  open_id: string;
  refresh_expires_in: number;
  refresh_token: string;
  scope: string;
  token_type: "Bearer";
};

export type TikTokProfile = {
  openId: string;
  displayName: string;
  avatarUrl: string | null;
};

export type TikTokCreatorInfo = {
  username: string;
  nickname: string;
  avatarUrl: string | null;
  privacyLevelOptions: TikTokPrivacyLevel[];
  commentDisabled: boolean;
  duetDisabled: boolean;
  stitchDisabled: boolean;
  maxVideoDurationSecs: number;
};

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
}

export function getTikTokRedirectUri(): string {
  return process.env.TIKTOK_REDIRECT_URI?.trim()
    || `${requiredEnv("NEXT_PUBLIC_APP_URL").replace(/\/$/, "")}/api/social/tiktok/callback`;
}

export function buildTikTokAuthUrl(state: string): string {
  const url = new URL(TIKTOK_AUTH_URL);
  url.searchParams.set("client_key", requiredEnv("TIKTOK_CLIENT_KEY"));
  url.searchParams.set("redirect_uri", getTikTokRedirectUri());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", TIKTOK_SCOPES.join(","));
  url.searchParams.set("state", state);
  url.searchParams.set("disable_auto_auth", "1");
  return url.toString();
}

async function tokenRequest(body: URLSearchParams): Promise<TikTokTokenResponse> {
  const response = await fetch(`${TIKTOK_API_URL}/oauth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });
  const data = await response.json().catch(() => null) as
    | (Partial<TikTokTokenResponse> & { error?: string; error_description?: string })
    | null;
  if (!response.ok || !data?.access_token || !data.refresh_token || !data.open_id) {
    throw new Error(data?.error_description || data?.error || "TikTok token request failed.");
  }
  return data as TikTokTokenResponse;
}

export function exchangeTikTokCode(code: string): Promise<TikTokTokenResponse> {
  return tokenRequest(new URLSearchParams({
    client_key: requiredEnv("TIKTOK_CLIENT_KEY"),
    client_secret: requiredEnv("TIKTOK_CLIENT_SECRET"),
    code,
    grant_type: "authorization_code",
    redirect_uri: getTikTokRedirectUri(),
  }));
}

export async function fetchTikTokProfile(
  accessToken: string,
  fallbackOpenId: string,
): Promise<TikTokProfile> {
  const url = new URL(`${TIKTOK_API_URL}/user/info/`);
  url.searchParams.set("fields", "open_id,display_name,avatar_url");
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null) as
    | { data?: { user?: { open_id?: string; display_name?: string; avatar_url?: string } }; error?: { code?: string; message?: string } }
    | null;
  const user = payload?.data?.user;
  if (!response.ok || payload?.error?.code && payload.error.code !== "ok") {
    throw new Error(payload?.error?.message || "Could not load the TikTok account.");
  }
  return {
    openId: user?.open_id ?? fallbackOpenId,
    displayName: user?.display_name ?? "TikTok account",
    avatarUrl: user?.avatar_url ?? null,
  };
}

/** Writes refreshed tokens back; defaults to Supabase (Classic). Studio passes a D1 writer. */
export type TikTokTokenPersist = (accountId: string, patch: Partial<SocialAccountRow>) => Promise<void>;

const persistToSupabase: TikTokTokenPersist = async (accountId, patch) => {
  const { error } = await createAdminClient().from("social_accounts").update(patch).eq("id", accountId);
  if (error) throw new Error(error.message);
};

export async function getValidTikTokAccessToken(account: SocialAccountRow, persist: TikTokTokenPersist = persistToSupabase): Promise<string> {
  const expiresAt = account.expires_at ? new Date(account.expires_at).getTime() : 0;
  if (expiresAt > Date.now() + 60_000) return decryptSecret(account.access_token_encrypted);
  if (!account.refresh_token_encrypted) throw new Error("TikTok account needs reconnecting.");

  let token: TikTokTokenResponse;
  try {
    token = await tokenRequest(new URLSearchParams({
      client_key: requiredEnv("TIKTOK_CLIENT_KEY"),
      client_secret: requiredEnv("TIKTOK_CLIENT_SECRET"),
      grant_type: "refresh_token",
      refresh_token: decryptSecret(account.refresh_token_encrypted),
    }));
  } catch (error) {
    await persist(account.id, { status: "needs_reauth" }).catch(() => {});
    throw error;
  }
  const previousMetadata = account.metadata && typeof account.metadata === "object"
    && !Array.isArray(account.metadata) ? account.metadata : {};
  await persist(account.id, {
    access_token_encrypted: encryptSecret(token.access_token),
    refresh_token_encrypted: encryptSecret(token.refresh_token),
    expires_at: new Date(Date.now() + token.expires_in * 1000).toISOString(),
    scopes: token.scope.split(",").filter(Boolean),
    status: "connected",
    last_verified_at: new Date().toISOString(),
    metadata: {
      ...previousMetadata,
      refreshExpiresAt: new Date(Date.now() + token.refresh_expires_in * 1000).toISOString(),
    },
  });
  return token.access_token;
}

export async function queryTikTokCreatorInfo(accessToken: string): Promise<TikTokCreatorInfo> {
  const response = await fetch(`${TIKTOK_API_URL}/post/publish/creator_info/query/`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json; charset=UTF-8",
    },
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null) as
    | {
        data?: {
          creator_username?: string;
          creator_nickname?: string;
          creator_avatar_url?: string;
          privacy_level_options?: TikTokPrivacyLevel[];
          comment_disabled?: boolean;
          duet_disabled?: boolean;
          stitch_disabled?: boolean;
          max_video_post_duration_sec?: number;
        };
        error?: { code?: string; message?: string };
      }
    | null;
  if (!response.ok || !payload?.data || payload.error?.code && payload.error.code !== "ok") {
    throw new Error(payload?.error?.message || payload?.error?.code || "Could not load TikTok posting options.");
  }
  return {
    username: payload.data.creator_username ?? "",
    nickname: payload.data.creator_nickname ?? "TikTok account",
    avatarUrl: payload.data.creator_avatar_url ?? null,
    privacyLevelOptions: payload.data.privacy_level_options ?? [],
    commentDisabled: payload.data.comment_disabled ?? true,
    duetDisabled: payload.data.duet_disabled ?? true,
    stitchDisabled: payload.data.stitch_disabled ?? true,
    maxVideoDurationSecs: payload.data.max_video_post_duration_sec ?? 0,
  };
}

export async function revokeTikTokConnection(
  account: Pick<SocialAccountRow, "access_token_encrypted">,
): Promise<void> {
  const response = await fetch(`${TIKTOK_API_URL}/oauth/revoke/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: requiredEnv("TIKTOK_CLIENT_KEY"),
      client_secret: requiredEnv("TIKTOK_CLIENT_SECRET"),
      token: decryptSecret(account.access_token_encrypted),
    }),
    cache: "no-store",
  });
  if (!response.ok && response.status !== 400 && response.status !== 401) {
    throw new Error("Could not revoke TikTok access. Revoke CreatVid in TikTok settings and retry.");
  }
}
