import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { updateSocialAccount } from "@/lib/db/social-accounts";
import type { SocialAccountRow } from "@/lib/types/database";
import { decryptSecret, encryptSecret } from "./encryption";

const THREADS_AUTH_URL = "https://threads.net/oauth/authorize";
const THREADS_GRAPH_URL = "https://graph.threads.net";
const THREADS_SCOPES = ["threads_basic", "threads_content_publish"];

type ThreadsTokenResponse = {
  access_token: string;
  user_id: string;
  expires_in?: number;
};

export type ThreadsProfile = {
  id: string;
  username: string;
  picture: string | null;
};

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
}

export function getThreadsRedirectUri(): string {
  return process.env.THREADS_REDIRECT_URI?.trim()
    || `${requiredEnv("NEXT_PUBLIC_APP_URL").replace(/\/$/, "")}/api/social/threads/callback`;
}

export function buildThreadsAuthUrl(state: string): string {
  const url = new URL(THREADS_AUTH_URL);
  url.searchParams.set("client_id", requiredEnv("THREADS_APP_ID"));
  url.searchParams.set("redirect_uri", getThreadsRedirectUri());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", THREADS_SCOPES.join(","));
  url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeThreadsCode(code: string): Promise<ThreadsTokenResponse> {
  const tokenUrl = new URL(`${THREADS_GRAPH_URL}/oauth/access_token`);
  tokenUrl.searchParams.set("client_id", requiredEnv("THREADS_APP_ID"));
  tokenUrl.searchParams.set("client_secret", requiredEnv("THREADS_APP_SECRET"));
  tokenUrl.searchParams.set("code", code);
  tokenUrl.searchParams.set("grant_type", "authorization_code");
  tokenUrl.searchParams.set("redirect_uri", getThreadsRedirectUri());
  const shortResponse = await fetch(tokenUrl, { method: "POST", cache: "no-store" });
  const short = await shortResponse.json().catch(() => null) as
    | { access_token?: string; user_id?: string; error?: { message?: string } }
    | null;
  if (!shortResponse.ok || !short?.access_token || !short.user_id) {
    throw new Error(short?.error?.message || "Threads OAuth exchange failed.");
  }

  const longUrl = new URL(`${THREADS_GRAPH_URL}/access_token`);
  longUrl.searchParams.set("grant_type", "th_exchange_token");
  longUrl.searchParams.set("client_secret", requiredEnv("THREADS_APP_SECRET"));
  longUrl.searchParams.set("access_token", short.access_token);
  const longResponse = await fetch(longUrl, {
    headers: { Authorization: `Bearer ${short.access_token}` },
    cache: "no-store",
  });
  const long = await longResponse.json().catch(() => null) as
    | { access_token?: string; expires_in?: number; error?: { message?: string } }
    | null;
  if (!longResponse.ok || !long?.access_token) {
    throw new Error(long?.error?.message || "Could not create a long-lived Threads token.");
  }
  return { access_token: long.access_token, user_id: short.user_id, expires_in: long.expires_in };
}

export async function fetchThreadsProfile(accessToken: string): Promise<ThreadsProfile> {
  const url = new URL(`${THREADS_GRAPH_URL}/me`);
  url.searchParams.set("fields", "id,username,threads_profile_picture_url");
  url.searchParams.set("access_token", accessToken);
  const response = await fetch(url, { cache: "no-store" });
  const data = await response.json().catch(() => null) as
    | { id?: string; username?: string; threads_profile_picture_url?: string; error?: { message?: string } }
    | null;
  if (!response.ok || !data?.id || !data.username) {
    throw new Error(data?.error?.message || "Could not load the Threads profile.");
  }
  return { id: data.id, username: data.username, picture: data.threads_profile_picture_url ?? null };
}

export async function getValidThreadsAccessToken(account: SocialAccountRow): Promise<string> {
  const expiresAt = account.expires_at ? new Date(account.expires_at).getTime() : 0;
  const accessToken = decryptSecret(account.access_token_encrypted);
  if (expiresAt > Date.now() + 7 * 24 * 60 * 60 * 1000) return accessToken;
  const url = new URL(`${THREADS_GRAPH_URL}/refresh_access_token`);
  url.searchParams.set("grant_type", "th_refresh_token");
  url.searchParams.set("access_token", accessToken);
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  const data = await response.json().catch(() => null) as
    | { access_token?: string; expires_in?: number; error?: { message?: string } }
    | null;
  if (!response.ok || !data?.access_token) {
    await updateSocialAccount(createAdminClient(), account.id, { status: "needs_reauth" });
    throw new Error(data?.error?.message || "Threads account needs reconnecting.");
  }
  const { error } = await updateSocialAccount(createAdminClient(), account.id, {
    access_token_encrypted: encryptSecret(data.access_token),
    expires_at: data.expires_in ? new Date(Date.now() + data.expires_in * 1000).toISOString() : null,
    status: "connected",
    last_verified_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  return data.access_token;
}

export async function revokeThreadsConnection(
  account: Pick<SocialAccountRow, "access_token_encrypted">,
): Promise<void> {
  const accessToken = decryptSecret(account.access_token_encrypted);
  const response = await fetch(`${THREADS_GRAPH_URL}/me/permissions`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok && response.status !== 400 && response.status !== 401) {
    throw new Error("Could not revoke Threads access. Revoke CreatVid in Threads settings and retry.");
  }
}
