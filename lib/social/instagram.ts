import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { updateSocialAccount } from "@/lib/db/social-accounts";
import type { SocialAccountRow } from "@/lib/types/database";
import { decryptSecret, encryptSecret } from "./encryption";

const INSTAGRAM_AUTH_URL = "https://www.instagram.com/oauth/authorize";
const INSTAGRAM_TOKEN_URL = "https://api.instagram.com/oauth/access_token";
const INSTAGRAM_GRAPH_URL = "https://graph.instagram.com";
const INSTAGRAM_SCOPES = [
  "instagram_business_basic",
  "instagram_business_content_publish",
];

type InstagramTokenResponse = {
  access_token: string;
  user_id: string;
  permissions?: string[];
  expires_in?: number;
};

export type InstagramProfile = {
  id: string;
  username: string;
  accountType: string | null;
  picture: string | null;
};

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
}

export function getInstagramRedirectUri(): string {
  return process.env.INSTAGRAM_REDIRECT_URI?.trim()
    || `${requiredEnv("NEXT_PUBLIC_APP_URL").replace(/\/$/, "")}/api/social/instagram/callback`;
}

export function buildInstagramAuthUrl(state: string): string {
  const url = new URL(INSTAGRAM_AUTH_URL);
  url.searchParams.set("client_id", requiredEnv("INSTAGRAM_APP_ID"));
  url.searchParams.set("redirect_uri", getInstagramRedirectUri());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", INSTAGRAM_SCOPES.join(","));
  url.searchParams.set("state", state);
  url.searchParams.set("enable_fb_login", "0");
  url.searchParams.set("force_authentication", "1");
  return url.toString();
}

export async function exchangeInstagramCode(code: string): Promise<InstagramTokenResponse> {
  const shortResponse = await fetch(INSTAGRAM_TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({
      client_id: requiredEnv("INSTAGRAM_APP_ID"),
      client_secret: requiredEnv("INSTAGRAM_APP_SECRET"),
      grant_type: "authorization_code",
      redirect_uri: getInstagramRedirectUri(),
      code,
    }),
    cache: "no-store",
  });
  const short = await shortResponse.json().catch(() => null) as
    | (Partial<InstagramTokenResponse> & { error_message?: string })
    | null;
  if (!shortResponse.ok || !short?.access_token || !short.user_id) {
    throw new Error(short?.error_message || "Instagram OAuth exchange failed.");
  }

  const longUrl = new URL(`${INSTAGRAM_GRAPH_URL}/access_token`);
  longUrl.searchParams.set("grant_type", "ig_exchange_token");
  longUrl.searchParams.set("client_secret", requiredEnv("INSTAGRAM_APP_SECRET"));
  longUrl.searchParams.set("access_token", short.access_token);
  const longResponse = await fetch(longUrl, { cache: "no-store" });
  const long = await longResponse.json().catch(() => null) as
    | { access_token?: string; expires_in?: number; error?: { message?: string } }
    | null;
  if (!longResponse.ok || !long?.access_token) {
    throw new Error(long?.error?.message || "Could not create a long-lived Instagram token.");
  }
  return {
    access_token: long.access_token,
    user_id: short.user_id,
    permissions: short.permissions,
    expires_in: long.expires_in,
  };
}

export async function fetchInstagramProfile(
  accessToken: string,
): Promise<InstagramProfile> {
  const url = new URL(`${INSTAGRAM_GRAPH_URL}/me`);
  url.searchParams.set("fields", "user_id,username,account_type,profile_picture_url");
  url.searchParams.set("access_token", accessToken);
  const response = await fetch(url, { cache: "no-store" });
  const data = await response.json().catch(() => null) as
    | {
        id?: string;
        user_id?: string;
        username?: string;
        account_type?: string;
        profile_picture_url?: string;
        error?: { message?: string };
      }
    | null;
  const id = data?.user_id ?? data?.id;
  if (!response.ok || !id || !data?.username) {
    throw new Error(data?.error?.message || "Could not load the Instagram professional account.");
  }
  return {
    id,
    username: data.username,
    accountType: data.account_type ?? null,
    picture: data.profile_picture_url ?? null,
  };
}

export async function getValidInstagramAccessToken(
  account: SocialAccountRow,
): Promise<string> {
  const expiresAt = account.expires_at ? new Date(account.expires_at).getTime() : 0;
  const accessToken = decryptSecret(account.access_token_encrypted);
  if (expiresAt > Date.now() + 7 * 24 * 60 * 60 * 1000) return accessToken;

  const url = new URL(`${INSTAGRAM_GRAPH_URL}/refresh_access_token`);
  url.searchParams.set("grant_type", "ig_refresh_token");
  url.searchParams.set("access_token", accessToken);
  const response = await fetch(url, { cache: "no-store" });
  const data = await response.json().catch(() => null) as
    | { access_token?: string; expires_in?: number; error?: { message?: string } }
    | null;
  if (!response.ok || !data?.access_token) {
    await updateSocialAccount(createAdminClient(), account.id, { status: "needs_reauth" });
    throw new Error(data?.error?.message || "Instagram account needs reconnecting.");
  }
  const expiresAtIso = data.expires_in
    ? new Date(Date.now() + data.expires_in * 1000).toISOString()
    : null;
  const { error } = await updateSocialAccount(createAdminClient(), account.id, {
    access_token_encrypted: encryptSecret(data.access_token),
    expires_at: expiresAtIso,
    status: "connected",
    last_verified_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  return data.access_token;
}

export async function revokeInstagramConnection(
  account: Pick<SocialAccountRow, "access_token_encrypted">,
): Promise<void> {
  const accessToken = decryptSecret(account.access_token_encrypted);
  const response = await fetch(`${INSTAGRAM_GRAPH_URL}/me/permissions`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok && response.status !== 400 && response.status !== 401) {
    throw new Error("Could not revoke Instagram access. Revoke CreatVid in Instagram settings and retry.");
  }
}
