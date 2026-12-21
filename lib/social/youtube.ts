import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { updateSocialAccountReturning } from "@/lib/db/social-accounts";
import type { SocialAccountRow } from "@/lib/types/database";
import { decryptSecret, encryptSecret } from "./encryption";

const YOUTUBE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const YOUTUBE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const YOUTUBE_UPLOAD_SCOPE = "https://www.googleapis.com/auth/youtube.upload";
const GOOGLE_PROFILE_SCOPES = "openid email profile";

export type YouTubeTokenResponse = {
  access_token: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  token_type: "Bearer";
};

export type YouTubeUploadInput = {
  accessToken: string;
  videoUrl: string;
  title: string;
  description: string;
  scheduledAt: string;
  privacyStatus: "public" | "unlisted" | "private";
};

export type YouTubeUploadResult = {
  videoId: string;
  videoUrl: string;
  scheduledByYouTube: boolean;
};

export type GoogleAccountProfile = {
  id: string;
  email: string | null;
  name: string | null;
  picture: string | null;
};

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing ${name}.`);
  }
  return value;
}

export function getYouTubeRedirectUri(): string {
  const explicit = process.env.YOUTUBE_REDIRECT_URI?.trim();
  if (explicit) return explicit;
  const appUrl = requiredEnv("NEXT_PUBLIC_APP_URL").replace(/\/$/, "");
  return `${appUrl}/api/social/youtube/callback`;
}

export function buildYouTubeAuthUrl(state: string): string {
  const url = new URL(YOUTUBE_AUTH_URL);
  url.searchParams.set("client_id", requiredEnv("YOUTUBE_CLIENT_ID"));
  url.searchParams.set("redirect_uri", getYouTubeRedirectUri());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", `${YOUTUBE_UPLOAD_SCOPE} ${GOOGLE_PROFILE_SCOPES}`);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent select_account");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeYouTubeCode(code: string): Promise<YouTubeTokenResponse> {
  const res = await fetch(YOUTUBE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: requiredEnv("YOUTUBE_CLIENT_ID"),
      client_secret: requiredEnv("YOUTUBE_CLIENT_SECRET"),
      code,
      grant_type: "authorization_code",
      redirect_uri: getYouTubeRedirectUri(),
    }),
  });
  const data = (await res.json().catch(() => null)) as
    | (Partial<YouTubeTokenResponse> & { error?: string; error_description?: string })
    | null;
  if (!res.ok || !data?.access_token) {
    throw new Error(data?.error_description || data?.error || "YouTube OAuth exchange failed.");
  }
  return data as YouTubeTokenResponse;
}

export async function fetchGoogleAccountProfile(
  accessToken: string,
): Promise<GoogleAccountProfile | null> {
  const res = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) {
    return null;
  }
  const data = (await res.json().catch(() => null)) as
    | {
        id?: string;
        email?: string;
        name?: string;
        picture?: string;
      }
    | null;
  if (!data?.id) {
    return null;
  }
  return {
    id: data.id,
    email: data.email ?? null,
    name: data.name ?? null,
    picture: data.picture ?? null,
  };
}

async function refreshYouTubeToken(
  account: SocialAccountRow,
): Promise<{ accessToken: string; account: SocialAccountRow }> {
  if (!account.refresh_token_encrypted) {
    throw new Error("YouTube account needs reconnecting; no refresh token was stored.");
  }
  const refreshToken = decryptSecret(account.refresh_token_encrypted);
  const res = await fetch(YOUTUBE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: requiredEnv("YOUTUBE_CLIENT_ID"),
      client_secret: requiredEnv("YOUTUBE_CLIENT_SECRET"),
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });
  const data = (await res.json().catch(() => null)) as
    | (Partial<YouTubeTokenResponse> & { error?: string; error_description?: string })
    | null;
  if (!res.ok || !data?.access_token) {
    throw new Error(data?.error_description || data?.error || "Could not refresh YouTube token.");
  }

  const expiresAt = data.expires_in
    ? new Date(Date.now() + data.expires_in * 1000).toISOString()
    : null;
  const supabase = createAdminClient();
  const { data: updated, error } = await updateSocialAccountReturning(supabase, account.id, {
    access_token_encrypted: encryptSecret(data.access_token),
    expires_at: expiresAt,
    status: "connected",
  });
  if (error || !updated) {
    throw new Error(error?.message || "Could not persist refreshed YouTube token.");
  }
  return {
    accessToken: data.access_token,
    account: updated as SocialAccountRow,
  };
}

export async function getValidYouTubeAccessToken(
  account: SocialAccountRow,
): Promise<string> {
  const expiresAt = account.expires_at ? new Date(account.expires_at).getTime() : 0;
  if (expiresAt > Date.now() + 60_000) {
    return decryptSecret(account.access_token_encrypted);
  }
  const refreshed = await refreshYouTubeToken(account);
  return refreshed.accessToken;
}

export async function revokeYouTubeConnection(
  account: Pick<SocialAccountRow, "access_token_encrypted" | "refresh_token_encrypted">,
): Promise<void> {
  const encryptedToken =
    account.refresh_token_encrypted ?? account.access_token_encrypted;
  const token = decryptSecret(encryptedToken);
  let response: Response;
  try {
    response = await fetch(GOOGLE_REVOKE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }),
      cache: "no-store",
    });
  } catch {
    throw new Error("Could not revoke Google access. Please retry or revoke CreatVid in your Google Account settings.");
  }
  if (response.ok) return;

  const data = (await response.json().catch(() => null)) as { error?: string } | null;
  if (data?.error === "invalid_token") return;
  throw new Error("Could not revoke Google access. Please retry or revoke CreatVid in your Google Account settings.");
}

function shouldUseNativeSchedule(scheduledAt: string): boolean {
  return new Date(scheduledAt).getTime() > Date.now() + 2 * 60_000;
}

function cleanTags(title: string): string[] {
  const words = title
    .split(/\s+/)
    .map((word) => word.replace(/[^a-z0-9#_-]/gi, ""))
    .filter((word) => word.length > 2)
    .slice(0, 8);
  return Array.from(new Set(words));
}

export async function uploadVideoToYouTube(
  input: YouTubeUploadInput,
): Promise<YouTubeUploadResult> {
  const source = await fetch(input.videoUrl, { cache: "no-store" });
  if (!source.ok) {
    throw new Error(`Could not fetch rendered video (${source.status}).`);
  }
  const videoBuffer = Buffer.from(await source.arrayBuffer());
  if (videoBuffer.byteLength === 0) {
    throw new Error("Rendered video is empty.");
  }

  const nativeSchedule = shouldUseNativeSchedule(input.scheduledAt);
  const metadata = {
    snippet: {
      title: input.title.slice(0, 100),
      description: input.description.slice(0, 5000),
      categoryId: "22",
      tags: cleanTags(input.title),
    },
    status: {
      privacyStatus: nativeSchedule ? "private" : input.privacyStatus,
      selfDeclaredMadeForKids: false,
      containsSyntheticMedia: true,
      ...(nativeSchedule ? { publishAt: input.scheduledAt } : {}),
    },
  };

  const init = await fetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": "video/mp4",
        "X-Upload-Content-Length": String(videoBuffer.byteLength),
      },
      body: JSON.stringify(metadata),
    },
  );
  if (!init.ok) {
    const text = await init.text().catch(() => "");
    throw new Error(`YouTube upload init failed (${init.status}): ${text.slice(0, 500)}`);
  }
  const uploadUrl = init.headers.get("location");
  if (!uploadUrl) {
    throw new Error("YouTube did not return a resumable upload URL.");
  }

  const upload = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": "video/mp4",
      "Content-Length": String(videoBuffer.byteLength),
    },
    body: videoBuffer,
  });
  const data = (await upload.json().catch(() => null)) as { id?: string } | null;
  if (!upload.ok || !data?.id) {
    const fallback = data ? JSON.stringify(data).slice(0, 500) : await upload.text().catch(() => "");
    throw new Error(`YouTube upload failed (${upload.status}): ${fallback}`);
  }

  return {
    videoId: data.id,
    videoUrl: `https://www.youtube.com/watch?v=${data.id}`,
    scheduledByYouTube: nativeSchedule,
  };
}
