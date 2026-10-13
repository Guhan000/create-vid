import "server-only";
import { createHash } from "crypto";
import type { SocialAccountRow } from "@/lib/types/database";
import { decryptSecret } from "./encryption";

const X_AUTH_URL = "https://x.com/i/oauth2/authorize";
const X_API_URL = "https://api.x.com/2";
const X_SCOPES = [
  "tweet.read",
  "tweet.write",
  "users.read",
  "media.write",
  "offline.access",
] as const;

export type XTokenResponse = {
  access_token: string;
  expires_in: number;
  refresh_token: string;
  scope: string;
  token_type: "bearer" | "Bearer";
};

export type XProfile = {
  id: string;
  name: string;
  username: string;
  picture: string | null;
};

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing ${name}.`);
  return value;
}

function basicAuthorization(): string {
  return `Basic ${Buffer.from(`${requiredEnv("X_CLIENT_ID")}:${requiredEnv("X_CLIENT_SECRET")}`).toString("base64")}`;
}

export function getXRedirectUri(): string {
  return process.env.X_REDIRECT_URI?.trim()
    || `${requiredEnv("NEXT_PUBLIC_APP_URL").replace(/\/$/, "")}/api/social/x/callback`;
}

export function createXCodeChallenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function buildXAuthUrl(state: string, codeChallenge: string): string {
  const url = new URL(X_AUTH_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", requiredEnv("X_CLIENT_ID"));
  url.searchParams.set("redirect_uri", getXRedirectUri());
  url.searchParams.set("scope", X_SCOPES.join(" "));
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

async function tokenRequest(body: URLSearchParams): Promise<XTokenResponse> {
  const response = await fetch(`${X_API_URL}/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: basicAuthorization(),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null) as
    | (Partial<XTokenResponse> & { error?: string; error_description?: string })
    | null;
  if (!response.ok || !payload?.access_token || !payload.refresh_token) {
    throw new Error(payload?.error_description || payload?.error || "X token request failed.");
  }
  return payload as XTokenResponse;
}

export function exchangeXCode(code: string, codeVerifier: string): Promise<XTokenResponse> {
  return tokenRequest(new URLSearchParams({
    code,
    grant_type: "authorization_code",
    redirect_uri: getXRedirectUri(),
    code_verifier: codeVerifier,
  }));
}

export async function fetchXProfile(accessToken: string): Promise<XProfile> {
  const url = new URL(`${X_API_URL}/users/me`);
  url.searchParams.set("user.fields", "name,username,profile_image_url");
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null) as
    | { data?: { id?: string; name?: string; username?: string; profile_image_url?: string };
        title?: string; detail?: string; errors?: Array<{ message?: string }> }
    | null;
  if (!response.ok || !payload?.data?.id || !payload.data.username) {
    throw new Error(payload?.detail || payload?.errors?.[0]?.message || "Could not load the X account.");
  }
  return {
    id: payload.data.id,
    name: payload.data.name ?? payload.data.username,
    username: payload.data.username,
    picture: payload.data.profile_image_url ?? null,
  };
}

export function parseXScopes(scope: string): string[] {
  return scope.split(/\s+/).map((value) => value.trim()).filter(Boolean);
}

export function assertXPublishingScopes(scopes: string[]): void {
  const missing = X_SCOPES.filter((scope) => !scopes.includes(scope));
  if (missing.length > 0) {
    throw new Error(`X did not grant required permissions: ${missing.join(", ")}.`);
  }
}

export async function revokeXConnection(
  account: Pick<SocialAccountRow, "access_token_encrypted" | "refresh_token_encrypted">,
): Promise<void> {
  const token = account.refresh_token_encrypted
    ? decryptSecret(account.refresh_token_encrypted)
    : decryptSecret(account.access_token_encrypted);
  const response = await fetch(`${X_API_URL}/oauth2/revoke`, {
    method: "POST",
    headers: {
      Authorization: basicAuthorization(),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ token }),
    cache: "no-store",
  });
  if (!response.ok && response.status !== 400 && response.status !== 401) {
    throw new Error("Could not revoke X access. Revoke CreatVid in X connected-app settings and retry.");
  }
}
