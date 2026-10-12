import "server-only";
import type { SocialAccountRow } from "@/lib/types/database";
import { decryptSecret } from "./encryption";

const FACEBOOK_GRAPH_URL = "https://graph.facebook.com";
const FACEBOOK_SCOPES = ["pages_show_list", "pages_read_engagement", "pages_manage_posts"];

type FacebookTokenResponse = { access_token: string; expires_in?: number };

export type FacebookPage = {
  id: string;
  name: string;
  accessToken: string;
  picture: string | null;
  tasks: string[];
};

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
}

function graphVersion(): string {
  return process.env.FACEBOOK_GRAPH_VERSION?.trim() || "v24.0";
}

export function getFacebookRedirectUri(): string {
  return process.env.FACEBOOK_REDIRECT_URI?.trim()
    || `${requiredEnv("NEXT_PUBLIC_APP_URL").replace(/\/$/, "")}/api/social/facebook/callback`;
}

export function buildFacebookAuthUrl(state: string): string {
  const url = new URL(`https://www.facebook.com/${graphVersion()}/dialog/oauth`);
  const configurationId = process.env.FACEBOOK_LOGIN_CONFIG_ID?.trim();
  url.searchParams.set("client_id", requiredEnv("FACEBOOK_APP_ID"));
  url.searchParams.set("redirect_uri", getFacebookRedirectUri());
  url.searchParams.set("response_type", "code");
  if (configurationId) {
    url.searchParams.set("config_id", configurationId);
    url.searchParams.set("override_default_response_type", "true");
  } else {
    url.searchParams.set("scope", FACEBOOK_SCOPES.join(","));
  }
  url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeFacebookCode(code: string): Promise<FacebookTokenResponse> {
  const tokenUrl = new URL(`${FACEBOOK_GRAPH_URL}/${graphVersion()}/oauth/access_token`);
  tokenUrl.searchParams.set("client_id", requiredEnv("FACEBOOK_APP_ID"));
  tokenUrl.searchParams.set("client_secret", requiredEnv("FACEBOOK_APP_SECRET"));
  tokenUrl.searchParams.set("redirect_uri", getFacebookRedirectUri());
  tokenUrl.searchParams.set("code", code);
  const shortResponse = await fetch(tokenUrl, { cache: "no-store" });
  const short = await shortResponse.json().catch(() => null) as
    | { access_token?: string; expires_in?: number; error?: { message?: string } }
    | null;
  if (!shortResponse.ok || !short?.access_token) {
    throw new Error(short?.error?.message || "Facebook OAuth exchange failed.");
  }

  const longUrl = new URL(`${FACEBOOK_GRAPH_URL}/${graphVersion()}/oauth/access_token`);
  longUrl.searchParams.set("grant_type", "fb_exchange_token");
  longUrl.searchParams.set("client_id", requiredEnv("FACEBOOK_APP_ID"));
  longUrl.searchParams.set("client_secret", requiredEnv("FACEBOOK_APP_SECRET"));
  longUrl.searchParams.set("fb_exchange_token", short.access_token);
  const longResponse = await fetch(longUrl, { cache: "no-store" });
  const long = await longResponse.json().catch(() => null) as
    | { access_token?: string; expires_in?: number; error?: { message?: string } }
    | null;
  if (!longResponse.ok || !long?.access_token) {
    throw new Error(long?.error?.message || "Could not create a long-lived Facebook token.");
  }
  return { access_token: long.access_token, expires_in: long.expires_in };
}

export async function fetchFacebookPages(userAccessToken: string): Promise<FacebookPage[]> {
  const url = new URL(`${FACEBOOK_GRAPH_URL}/${graphVersion()}/me/accounts`);
  url.searchParams.set("fields", "id,name,access_token,tasks,picture.type(square)");
  url.searchParams.set("limit", "100");
  url.searchParams.set("access_token", userAccessToken);
  const response = await fetch(url, { cache: "no-store" });
  const payload = await response.json().catch(() => null) as
    | { data?: Array<{ id?: string; name?: string; access_token?: string; tasks?: string[]; picture?: { data?: { url?: string } } }>;
        error?: { message?: string } }
    | null;
  if (!response.ok || !payload?.data) {
    throw new Error(payload?.error?.message || "Could not load Facebook Pages.");
  }
  return payload.data.flatMap((page) => page.id && page.name && page.access_token ? [{
    id: page.id,
    name: page.name,
    accessToken: page.access_token,
    picture: page.picture?.data?.url ?? null,
    tasks: page.tasks ?? [],
  }] : []);
}

export async function revokeFacebookConnection(
  account: Pick<SocialAccountRow, "refresh_token_encrypted">,
): Promise<void> {
  if (!account.refresh_token_encrypted) return;
  const userAccessToken = decryptSecret(account.refresh_token_encrypted);
  const response = await fetch(`${FACEBOOK_GRAPH_URL}/${graphVersion()}/me/permissions`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${userAccessToken}` },
    cache: "no-store",
  });
  if (!response.ok && response.status !== 400 && response.status !== 401) {
    throw new Error("Could not revoke Facebook access. Revoke CreatVid in Facebook settings and retry.");
  }
}
