import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { SocialSchedulerEnv } from "./social-scheduler-env";
import type {
  Database,
  FacebookTargetSettings,
  Json,
  ScheduledPostRow,
  ScheduledPostTargetRow,
  SocialAccountRow,
  SocialPlatformId,
  TikTokPrivacyLevel,
  TikTokTargetSettings,
  InstagramTargetSettings,
  ThreadsTargetSettings,
  XTargetSettings,
  YouTubeTargetSettings,
  VideoGenerationRow,
  YouTubePrivacyStatus,
} from "../lib/types/database";

type Env = SocialSchedulerEnv;

type Message<Body> = {
  body: Body;
  attempts: number;
  ack(): void;
  retry(): void;
};

type MessageBatch<Body> = {
  messages: Message<Body>[];
};

type ScheduledController = {
  scheduledTime: number;
};

type ExecutionContext = {
  waitUntil(promise: Promise<unknown>): void;
};

type WorkerEntrypoint = {
  scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void>;
  queue(batch: MessageBatch<SocialPostQueueMessage>, env: Env): Promise<void>;
};

type SocialPostQueueMessage = {
  scheduledPostId: string;
  targetId: string;
  platform: SocialPlatformId;
  enqueuedAt: string;
};

type DuePost = Pick<
  ScheduledPostRow,
  "id" | "user_id" | "video_generation_id" | "scheduled_at"
>;

type LoadedPublishJob = {
  post: ScheduledPostRow;
  target: ScheduledPostTargetRow;
  account: SocialAccountRow;
  video: VideoGenerationRow;
};

type YouTubeUploadResult = {
  videoId: string;
  videoUrl: string;
};

type PublishResult = {
  externalPostId: string;
  externalUrl: string | null;
  metadata: Json;
};

const YOUTUBE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo";
const INSTAGRAM_GRAPH_URL = "https://graph.instagram.com";
/** Content Publishing API flag that applies Instagram's "AI info" label to a media container. */
const INSTAGRAM_AI_LABEL_PARAM = "is_ai_generated";
const FACEBOOK_GRAPH_URL = "https://graph.facebook.com";
const THREADS_GRAPH_URL = "https://graph.threads.net";
const TIKTOK_API_URL = "https://open.tiktokapis.com/v2";
const X_API_URL = "https://api.x.com/2";
const ACCOUNT_RECHECK_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;
const STALE_PUBLISH_ATTEMPT_MS = 20 * 60 * 1000;
const FACEBOOK_STALE_UPLOAD_SESSION_MS = 10 * 60 * 1000;
const FACEBOOK_STATUS_POLL_ATTEMPTS = 40;
const X_MEDIA_CHUNK_SIZE = 5 * 1024 * 1024;
const X_MEDIA_STATUS_POLL_ATTEMPTS = 40;
const MAX_QUEUE_ATTEMPTS = 4;
const MAX_ERROR_LENGTH = 2000;

class RevokedGoogleAuthorizationError extends Error {}

function supabase(env: Env): SupabaseClient<Database> {
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function batchSize(env: Env): number {
  const parsed = Number(env.SOCIAL_SCHEDULER_BATCH_SIZE ?? 25);
  if (!Number.isFinite(parsed)) return 25;
  return Math.max(1, Math.min(Math.floor(parsed), 100));
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Scheduled post publishing failed.";
}

function base64UrlToBytes(value: string): Uint8Array {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function concatBytes(left: Uint8Array, right: Uint8Array): Uint8Array {
  const output = new Uint8Array(left.byteLength + right.byteLength);
  output.set(left, 0);
  output.set(right, left.byteLength);
  return output;
}

function exactBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

async function encryptionKey(env: Env): Promise<CryptoKey> {
  const secret = env.SOCIAL_TOKEN_ENCRYPTION_KEY;
  let rawKey: Uint8Array | null = null;
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(secret) && secret.length >= 43) {
    const decoded = Uint8Array.from(atob(secret), (char) => char.charCodeAt(0));
    if (decoded.byteLength === 32) {
      rawKey = decoded;
    }
  }
  if (!rawKey) {
    rawKey = new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret)),
    );
  }
  return crypto.subtle.importKey("raw", exactBuffer(rawKey), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

async function encryptSecret(value: string, env: Env): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      await encryptionKey(env),
      new TextEncoder().encode(value),
    ),
  );
  const ciphertext = encrypted.slice(0, -16);
  const tag = encrypted.slice(-16);
  return [iv, tag, ciphertext].map(bytesToBase64Url).join(".");
}

async function decryptSecret(value: string, env: Env): Promise<string> {
  const [ivRaw, tagRaw, ciphertextRaw] = value.split(".");
  if (!ivRaw || !tagRaw || !ciphertextRaw) {
    throw new Error("Invalid encrypted secret payload.");
  }
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: exactBuffer(base64UrlToBytes(ivRaw)) },
    await encryptionKey(env),
    exactBuffer(concatBytes(base64UrlToBytes(ciphertextRaw), base64UrlToBytes(tagRaw))),
  );
  return new TextDecoder().decode(decrypted);
}

async function requestRefreshedYouTubeToken(
  account: SocialAccountRow,
  env: Env,
): Promise<{ accessToken: string; expiresAt: string | null }> {
  if (!account.refresh_token_encrypted) {
    throw new RevokedGoogleAuthorizationError(
      "YouTube account has no refresh token.",
    );
  }

  const refreshToken = await decryptSecret(account.refresh_token_encrypted, env);
  const response = await fetch(YOUTUBE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.YOUTUBE_CLIENT_ID,
      client_secret: env.YOUTUBE_CLIENT_SECRET,
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });
  const data = (await response.json().catch(() => null)) as
    | {
        access_token?: string;
        expires_in?: number;
        error?: string;
        error_description?: string;
      }
    | null;
  if (!response.ok || !data?.access_token) {
    if (data?.error === "invalid_grant") {
      throw new RevokedGoogleAuthorizationError("Google access was revoked.");
    }
    throw new Error(
      data?.error_description || data?.error || "Could not refresh YouTube token.",
    );
  }

  const expiresAt = data.expires_in
    ? new Date(Date.now() + data.expires_in * 1000).toISOString()
    : null;
  return { accessToken: data.access_token, expiresAt };
}

async function refreshYouTubeToken(
  client: SupabaseClient<Database>,
  account: SocialAccountRow,
  env: Env,
): Promise<string> {
  const { accessToken, expiresAt } = await requestRefreshedYouTubeToken(account, env);
  const { error } = await client
    .from("social_accounts")
    .update({
      access_token_encrypted: await encryptSecret(accessToken, env),
      expires_at: expiresAt,
      status: "connected",
    })
    .eq("id", account.id);
  if (error) {
    throw new Error(`Could not persist refreshed YouTube token: ${error.message}`);
  }
  return accessToken;
}

async function getValidYouTubeAccessToken(
  client: SupabaseClient<Database>,
  account: SocialAccountRow,
  env: Env,
): Promise<string> {
  const expiresAt = account.expires_at ? new Date(account.expires_at).getTime() : 0;
  if (expiresAt > Date.now() + 60_000) {
    return decryptSecret(account.access_token_encrypted, env);
  }
  return refreshYouTubeToken(client, account, env);
}

async function removeRevokedYouTubeAccount(
  client: SupabaseClient<Database>,
  account: SocialAccountRow,
): Promise<void> {
  const { error: targetError } = await client
    .from("scheduled_post_targets")
    .update({
      social_account_id: null,
      external_post_id: null,
      external_url: null,
      error_message: null,
      metadata: {},
    })
    .eq("social_account_id", account.id)
    .eq("user_id", account.user_id);
  if (targetError) throw new Error(targetError.message);

  const { error: accountError } = await client
    .from("social_accounts")
    .delete()
    .eq("id", account.id);
  if (accountError) throw new Error(accountError.message);
}

async function recheckYouTubeAccounts(env: Env): Promise<void> {
  const client = supabase(env);
  const cutoff = new Date(Date.now() - ACCOUNT_RECHECK_INTERVAL_MS).toISOString();
  const { data, error } = await client
    .from("social_accounts")
    .select("*")
    .eq("platform", "youtube")
    .in("status", ["connected", "needs_reauth"])
    .lte("last_verified_at", cutoff)
    .order("last_verified_at", { ascending: true })
    .limit(100);
  if (error) throw new Error(`Could not load YouTube accounts: ${error.message}`);

  for (const account of (data ?? []) as SocialAccountRow[]) {
    try {
      const { accessToken, expiresAt } =
        await requestRefreshedYouTubeToken(account, env);
      const profileResponse = await fetch(GOOGLE_USERINFO_URL, {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      if (!profileResponse.ok) {
        throw new Error(`Could not refresh Google profile (${profileResponse.status}).`);
      }
      const profile = (await profileResponse.json()) as {
        id?: string;
        email?: string;
        name?: string;
        picture?: string;
      };
      if (!profile.id || (account.platform_account_id && profile.id !== account.platform_account_id)) {
        throw new Error("Google account identity could not be confirmed.");
      }
      const previousMetadata =
        account.metadata && typeof account.metadata === "object" &&
        !Array.isArray(account.metadata) ? account.metadata : {};
      const { error: updateError } = await client
        .from("social_accounts")
        .update({
          access_token_encrypted: await encryptSecret(accessToken, env),
          expires_at: expiresAt,
          platform_account_id: profile.id,
          display_name: profile.name ?? profile.email ?? "YouTube account",
          last_verified_at: new Date().toISOString(),
          status: "connected",
          metadata: {
            ...previousMetadata,
            email: profile.email ?? null,
            picture: profile.picture ?? null,
          },
        })
        .eq("id", account.id);
      if (updateError) throw new Error(updateError.message);
    } catch (checkError) {
      if (checkError instanceof RevokedGoogleAuthorizationError) {
        await removeRevokedYouTubeAccount(client, account);
      } else {
        console.error("Could not recheck a YouTube connection", {
          accountId: account.id,
          error: errorMessage(checkError),
        });
      }
    }
  }
}

function cleanTags(title: string): string[] {
  const words = title
    .split(/\s+/)
    .map((word) => word.replace(/[^a-z0-9#_-]/gi, ""))
    .filter((word) => word.length > 2)
    .slice(0, 8);
  return Array.from(new Set(words));
}

async function uploadVideoToYouTube(input: {
  accessToken: string;
  videoUrl: string;
  title: string;
  description: string;
  privacyStatus: YouTubePrivacyStatus;
}): Promise<YouTubeUploadResult> {
  const source = await fetch(input.videoUrl, { cache: "no-store" });
  if (!source.ok || !source.body) {
    throw new Error(`Could not fetch rendered video (${source.status}).`);
  }
  const contentLength = source.headers.get("content-length");
  if (!contentLength || contentLength === "0") {
    throw new Error("Rendered video is missing a valid content length.");
  }

  const metadata = {
    snippet: {
      title: input.title.slice(0, 100),
      description: input.description.slice(0, 5000),
      categoryId: "22",
      tags: cleanTags(input.title),
    },
    status: {
      privacyStatus: input.privacyStatus,
      selfDeclaredMadeForKids: false,
      containsSyntheticMedia: true,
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
        "X-Upload-Content-Length": contentLength,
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
      "Content-Length": contentLength,
    },
    body: source.body,
  });
  const data = (await upload.json().catch(() => null)) as { id?: string } | null;
  if (!upload.ok || !data?.id) {
    const fallback = data ? JSON.stringify(data).slice(0, 500) : await upload.text().catch(() => "");
    throw new Error(`YouTube upload failed (${upload.status}): ${fallback}`);
  }

  return {
    videoId: data.id,
    videoUrl: `https://www.youtube.com/watch?v=${data.id}`,
  };
}

function jsonRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

async function readBoundedResponseText(response: Response, limit = 4096): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (length < limit) {
      const { done, value } = await reader.read();
      if (done) break;
      const remaining = limit - length;
      const chunk = value.byteLength > remaining ? value.slice(0, remaining) : value;
      chunks.push(chunk);
      length += chunk.byteLength;
      if (value.byteLength > remaining) break;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  const output = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(output);
}

function parseJsonRecord(value: string): Record<string, unknown> {
  try {
    return jsonRecord(JSON.parse(value));
  } catch {
    return {};
  }
}

function metaResponseDetail(payload: Record<string, unknown>, raw: string): string | null {
  const nestedError = jsonRecord(payload.error);
  const candidate = typeof nestedError.message === "string" ? nestedError.message
    : typeof payload.message === "string" ? payload.message
      : raw.trim();
  return candidate ? candidate.replace(/\s+/g, " ").slice(0, 500) : null;
}

function instagramSettings(target: ScheduledPostTargetRow): InstagramTargetSettings {
  const value = jsonRecord(target.settings);
  return {
    caption: typeof value.caption === "string" ? value.caption.slice(0, 2200) : "",
    shareToFeed: value.shareToFeed !== false,
  };
}

function facebookSettings(target: ScheduledPostTargetRow): FacebookTargetSettings {
  const value = jsonRecord(target.settings);
  return {
    title: typeof value.title === "string" ? value.title.slice(0, 255) : "",
    description: typeof value.description === "string" ? value.description.slice(0, 5000) : "",
  };
}

function threadsSettings(target: ScheduledPostTargetRow): ThreadsTargetSettings {
  const value = jsonRecord(target.settings);
  return { text: typeof value.text === "string" ? value.text.slice(0, 500) : "" };
}

function tiktokSettings(target: ScheduledPostTargetRow): TikTokTargetSettings {
  const value = jsonRecord(target.settings);
  const privacy = typeof value.privacyLevel === "string"
    ? value.privacyLevel as TikTokPrivacyLevel
    : "SELF_ONLY";
  return {
    caption: typeof value.caption === "string" ? value.caption.slice(0, 2200) : "",
    privacyLevel: privacy,
    allowComment: value.allowComment === true,
    allowDuet: value.allowDuet === true,
    allowStitch: value.allowStitch === true,
    brandContent: value.brandContent === true,
    brandOrganic: value.brandOrganic === true,
    isAigc: true,
    consentedAt: typeof value.consentedAt === "string" ? value.consentedAt : "",
  };
}

function xSettings(target: ScheduledPostTargetRow): XTargetSettings {
  const value = jsonRecord(target.settings);
  return {
    text: typeof value.text === "string" ? value.text.slice(0, 280) : "",
    madeWithAi: true,
  };
}

function youtubeSettings(job: LoadedPublishJob): YouTubeTargetSettings {
  const value = jsonRecord(job.target.settings);
  return {
    title: typeof value.title === "string" ? value.title.slice(0, 100) : job.post.title,
    description: typeof value.description === "string" ? value.description.slice(0, 5000) : job.post.description,
    privacyStatus: value.privacyStatus === "private" || value.privacyStatus === "unlisted"
      ? value.privacyStatus
      : job.post.youtube_privacy_status,
  };
}

async function getValidInstagramAccessToken(
  client: SupabaseClient<Database>,
  account: SocialAccountRow,
  env: Env,
): Promise<string> {
  const accessToken = await decryptSecret(account.access_token_encrypted, env);
  const expiresAt = account.expires_at ? new Date(account.expires_at).getTime() : 0;
  if (expiresAt > Date.now() + 7 * 24 * 60 * 60 * 1000) return accessToken;
  const url = new URL(`${INSTAGRAM_GRAPH_URL}/refresh_access_token`);
  url.searchParams.set("grant_type", "ig_refresh_token");
  url.searchParams.set("access_token", accessToken);
  const response = await fetch(url, { cache: "no-store" });
  const data = await response.json().catch(() => null) as
    | { access_token?: string; expires_in?: number; error?: { message?: string } }
    | null;
  if (!response.ok || !data?.access_token) {
    await client.from("social_accounts").update({ status: "needs_reauth" }).eq("id", account.id);
    throw new Error(data?.error?.message || "Instagram account needs reconnecting.");
  }
  const { error } = await client.from("social_accounts").update({
    access_token_encrypted: await encryptSecret(data.access_token, env),
    expires_at: data.expires_in ? new Date(Date.now() + data.expires_in * 1000).toISOString() : null,
    status: "connected",
    last_verified_at: new Date().toISOString(),
  }).eq("id", account.id);
  if (error) throw new Error(`Could not persist refreshed Instagram token: ${error.message}`);
  return data.access_token;
}

async function getValidFacebookAccessToken(
  client: SupabaseClient<Database>,
  account: SocialAccountRow,
  env: Env,
): Promise<string> {
  const expiresAt = account.expires_at ? new Date(account.expires_at).getTime() : 0;
  if (!expiresAt || expiresAt > Date.now() + 60_000) {
    return decryptSecret(account.access_token_encrypted, env);
  }
  await client.from("social_accounts").update({ status: "needs_reauth" }).eq("id", account.id);
  throw new Error("Facebook Page needs reconnecting.");
}

async function getValidThreadsAccessToken(
  client: SupabaseClient<Database>,
  account: SocialAccountRow,
  env: Env,
): Promise<string> {
  const accessToken = await decryptSecret(account.access_token_encrypted, env);
  const expiresAt = account.expires_at ? new Date(account.expires_at).getTime() : 0;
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
    await client.from("social_accounts").update({ status: "needs_reauth" }).eq("id", account.id);
    throw new Error(data?.error?.message || "Threads account needs reconnecting.");
  }
  const { error } = await client.from("social_accounts").update({
    access_token_encrypted: await encryptSecret(data.access_token, env),
    expires_at: data.expires_in ? new Date(Date.now() + data.expires_in * 1000).toISOString() : null,
    status: "connected",
    last_verified_at: new Date().toISOString(),
  }).eq("id", account.id);
  if (error) throw new Error(`Could not persist refreshed Threads token: ${error.message}`);
  return data.access_token;
}

async function getValidTikTokAccessToken(
  client: SupabaseClient<Database>,
  account: SocialAccountRow,
  env: Env,
): Promise<string> {
  const expiresAt = account.expires_at ? new Date(account.expires_at).getTime() : 0;
  if (expiresAt > Date.now() + 60_000) return decryptSecret(account.access_token_encrypted, env);
  if (!account.refresh_token_encrypted) throw new Error("TikTok account needs reconnecting.");
  const response = await fetch(`${TIKTOK_API_URL}/oauth/token/`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: env.TIKTOK_CLIENT_KEY,
      client_secret: env.TIKTOK_CLIENT_SECRET,
      grant_type: "refresh_token",
      refresh_token: await decryptSecret(account.refresh_token_encrypted, env),
    }),
  });
  const data = await response.json().catch(() => null) as
    | { access_token?: string; refresh_token?: string; expires_in?: number; refresh_expires_in?: number;
        scope?: string; error?: string; error_description?: string }
    | null;
  if (!response.ok || !data?.access_token || !data.refresh_token) {
    await client.from("social_accounts").update({ status: "needs_reauth" }).eq("id", account.id);
    throw new Error(data?.error_description || data?.error || "TikTok account needs reconnecting.");
  }
  const previousMetadata = jsonRecord(account.metadata);
  const previousRefreshExpiresAt = typeof previousMetadata.refreshExpiresAt === "string"
    ? previousMetadata.refreshExpiresAt
    : null;
  const { error } = await client.from("social_accounts").update({
    access_token_encrypted: await encryptSecret(data.access_token, env),
    refresh_token_encrypted: await encryptSecret(data.refresh_token, env),
    expires_at: data.expires_in ? new Date(Date.now() + data.expires_in * 1000).toISOString() : null,
    scopes: data.scope?.split(",").filter(Boolean) ?? account.scopes,
    status: "connected",
    last_verified_at: new Date().toISOString(),
    metadata: {
      ...previousMetadata,
      refreshExpiresAt: data.refresh_expires_in
        ? new Date(Date.now() + data.refresh_expires_in * 1000).toISOString()
        : previousRefreshExpiresAt,
    },
  }).eq("id", account.id);
  if (error) throw new Error(`Could not persist refreshed TikTok token: ${error.message}`);
  return data.access_token;
}

function xBasicAuthorization(env: Env): string {
  return `Basic ${btoa(`${env.X_CLIENT_ID}:${env.X_CLIENT_SECRET}`)}`;
}

async function getValidXAccessToken(
  client: SupabaseClient<Database>,
  account: SocialAccountRow,
  env: Env,
): Promise<string> {
  const expiresAt = account.expires_at ? new Date(account.expires_at).getTime() : 0;
  if (expiresAt > Date.now() + 60_000) {
    return decryptSecret(account.access_token_encrypted, env);
  }
  if (!account.refresh_token_encrypted) {
    await client.from("social_accounts").update({ status: "needs_reauth" }).eq("id", account.id);
    throw new Error("X account needs reconnecting.");
  }

  const currentRefreshToken = await decryptSecret(account.refresh_token_encrypted, env);
  const response = await fetch(`${X_API_URL}/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: xBasicAuthorization(env),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: currentRefreshToken,
    }),
  });
  const raw = await readBoundedResponseText(response);
  const data = parseJsonRecord(raw);
  const accessToken = typeof data.access_token === "string" ? data.access_token : null;
  const refreshToken = typeof data.refresh_token === "string" ? data.refresh_token : currentRefreshToken;
  if (!response.ok || !accessToken) {
    if (response.status === 400 || response.status === 401) {
      await client.from("social_accounts").update({ status: "needs_reauth" }).eq("id", account.id);
    }
    const detail = typeof data.error_description === "string" ? data.error_description
      : typeof data.error === "string" ? data.error
        : `X token refresh failed (${response.status}).`;
    throw new Error(detail);
  }

  const expiresIn = typeof data.expires_in === "number" ? data.expires_in : 7_200;
  const scope = typeof data.scope === "string"
    ? data.scope.split(/\s+/).filter(Boolean)
    : account.scopes;
  const { error } = await client.from("social_accounts").update({
    access_token_encrypted: await encryptSecret(accessToken, env),
    refresh_token_encrypted: await encryptSecret(refreshToken, env),
    expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
    scopes: scope,
    status: "connected",
    last_verified_at: new Date().toISOString(),
  }).eq("id", account.id);
  if (error) throw new Error(`Could not persist refreshed X token: ${error.message}`);
  return accessToken;
}

async function ensurePublishableMedia(
  job: LoadedPublishJob,
  env: Env,
): Promise<string> {
  const base = env.SOCIAL_MEDIA_PUBLIC_BASE_URL.replace(/\/$/, "");
  if (job.video.video_url?.startsWith(`${base}/`)) return job.video.video_url;
  const metadata = jsonRecord(job.target.metadata);
  if (typeof metadata.publishableMediaUrl === "string" && metadata.publishableMediaUrl.startsWith(`${base}/`)) {
    return metadata.publishableMediaUrl;
  }
  const source = await fetch(job.video.video_url!, { cache: "no-store" });
  if (!source.ok || !source.body) throw new Error(`Could not fetch rendered video (${source.status}).`);
  const key = `social-publish/${job.post.user_id}/${job.video.id}.mp4`;
  await env.SOCIAL_MEDIA_BUCKET.put(key, source.body, {
    httpMetadata: { contentType: "video/mp4", cacheControl: "public, max-age=31536000, immutable" },
  });
  const publishableMediaUrl = `${base}/${key}`;
  const { error } = await supabase(env).from("scheduled_post_targets").update({
    metadata: { ...metadata, publishableMediaUrl },
  }).eq("id", job.target.id);
  if (error) throw new Error(`Could not persist publishable media URL: ${error.message}`);
  return publishableMediaUrl;
}

/**
 * True only when Instagram's error names the AI label parameter, i.e. Meta refused
 * the flag itself. Any other container error (bad video, expired token) is not
 * retried here, so a failing Reel still fails the normal way.
 */
function isRejectedInstagramAiLabel(message: string | null): boolean {
  return typeof message === "string" && message.toLowerCase().includes(INSTAGRAM_AI_LABEL_PARAM);
}

async function publishToInstagram(
  client: SupabaseClient<Database>,
  job: LoadedPublishJob,
  env: Env,
): Promise<PublishResult> {
  const accessToken = await getValidInstagramAccessToken(client, job.account, env);
  const settings = instagramSettings(job.target);
  const metadata = jsonRecord(job.target.metadata);
  let containerId = typeof metadata.containerId === "string" ? metadata.containerId : null;
  // Whether the container was created with Meta's AI info label (null for containers made before the flag).
  let aiLabel: boolean | null = typeof metadata.aiLabel === "boolean" ? metadata.aiLabel : null;
  if (!containerId) {
    const videoUrl = await ensurePublishableMedia(job, env);
    const createContainer = async (withAiLabel: boolean) => {
      const body = new URLSearchParams({
        media_type: "REELS",
        video_url: videoUrl,
        caption: settings.caption,
        share_to_feed: String(settings.shareToFeed),
        access_token: accessToken,
      });
      // Every CreatVid video is AI-generated: apply Instagram's "AI info" label
      // (Instagram Platform changelog, June 22, 2026), like is_aigc on TikTok.
      if (withAiLabel) body.set(INSTAGRAM_AI_LABEL_PARAM, "true");
      const response = await fetch(
        `${INSTAGRAM_GRAPH_URL}/${env.INSTAGRAM_GRAPH_VERSION ?? "v24.0"}/${job.account.platform_account_id}/media`,
        { method: "POST", body },
      );
      const data = await response.json().catch(() => null) as
        | { id?: string; error?: { message?: string } }
        | null;
      return { id: response.ok ? data?.id ?? null : null, message: data?.error?.message ?? null };
    };
    let created = await createContainer(true);
    aiLabel = true;
    if (!created.id && isRejectedInstagramAiLabel(created.message)) {
      // Meta rejected the label parameter itself (e.g. an API version without it). Post
      // without the label rather than fail the Reel; the log shows it needs attention.
      console.warn(JSON.stringify({ event: "instagram_ai_label_rejected", targetId: job.target.id,
        error: (created.message ?? "").slice(0, MAX_ERROR_LENGTH) }));
      created = await createContainer(false);
      aiLabel = false;
    }
    if (!created.id) throw new Error(created.message || "Instagram container creation failed.");
    containerId = created.id;
    const { error } = await client.from("scheduled_post_targets").update({
      metadata: { ...metadata, containerId, aiLabel },
    }).eq("id", job.target.id);
    if (error) throw new Error(error.message);
  }

  let ready = false;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const statusUrl = new URL(`${INSTAGRAM_GRAPH_URL}/${env.INSTAGRAM_GRAPH_VERSION ?? "v24.0"}/${containerId}`);
    statusUrl.searchParams.set("fields", "status_code,status");
    statusUrl.searchParams.set("access_token", accessToken);
    const response = await fetch(statusUrl, { cache: "no-store" });
    const data = await response.json().catch(() => null) as
      | { status_code?: string; status?: string; error?: { message?: string } }
      | null;
    if (!response.ok) throw new Error(data?.error?.message || "Could not check Instagram container status.");
    if (data?.status_code === "FINISHED") { ready = true; break; }
    if (data?.status_code === "ERROR" || data?.status_code === "EXPIRED") {
      throw new Error(data.status || `Instagram container ${data.status_code.toLowerCase()}.`);
    }
    await scheduler.wait(5_000);
  }
  if (!ready) throw new Error("Instagram is still processing the Reel. It will be retried.");

  const publishResponse = await fetch(
    `${INSTAGRAM_GRAPH_URL}/${env.INSTAGRAM_GRAPH_VERSION ?? "v24.0"}/${job.account.platform_account_id}/media_publish`,
    { method: "POST", body: new URLSearchParams({ creation_id: containerId, access_token: accessToken }) },
  );
  const published = await publishResponse.json().catch(() => null) as
    | { id?: string; error?: { message?: string } }
    | null;
  if (!publishResponse.ok || !published?.id) throw new Error(published?.error?.message || "Instagram Reel publishing failed.");
  const permalinkUrl = new URL(`${INSTAGRAM_GRAPH_URL}/${env.INSTAGRAM_GRAPH_VERSION ?? "v24.0"}/${published.id}`);
  permalinkUrl.searchParams.set("fields", "permalink");
  permalinkUrl.searchParams.set("access_token", accessToken);
  const permalinkResponse = await fetch(permalinkUrl, { cache: "no-store" });
  const permalink = await permalinkResponse.json().catch(() => null) as { permalink?: string } | null;
  return { externalPostId: published.id, externalUrl: permalink?.permalink ?? null,
    metadata: { ...metadata, containerId, ...(aiLabel === null ? {} : { aiLabel }), uploadedBy: "cloudflare-queue" } };
}

type FacebookVideoStatus = {
  videoStatus: string | null;
  uploadingStatus: string | null;
  processingStatus: string | null;
  publishingStatus: string | null;
  errorMessage: string | null;
};

function normalizedStatus(value: unknown): string | null {
  return typeof value === "string" ? value.trim().toLowerCase() : null;
}

async function fetchFacebookVideoStatus(input: {
  accessToken: string;
  version: string;
  videoId: string;
}): Promise<FacebookVideoStatus> {
  const statusUrl = new URL(`${FACEBOOK_GRAPH_URL}/${input.version}/${input.videoId}`);
  statusUrl.searchParams.set("fields", "status");
  statusUrl.searchParams.set("access_token", input.accessToken);
  const response = await fetch(statusUrl, { cache: "no-store" });
  const data = await response.json().catch(() => null) as
    | { status?: { video_status?: string; uploading_phase?: { status?: string; error?: { message?: string } };
        processing_phase?: { status?: string; error?: { message?: string } };
        publishing_phase?: { status?: string; error?: { message?: string } } }; error?: { message?: string } }
    | null;
  if (!response.ok) throw new Error(data?.error?.message || `Could not check Facebook Reel status (${response.status}).`);
  return {
    videoStatus: normalizedStatus(data?.status?.video_status),
    uploadingStatus: normalizedStatus(data?.status?.uploading_phase?.status),
    processingStatus: normalizedStatus(data?.status?.processing_phase?.status),
    publishingStatus: normalizedStatus(data?.status?.publishing_phase?.status),
    errorMessage: data?.status?.uploading_phase?.error?.message
      || data?.status?.processing_phase?.error?.message
      || data?.status?.publishing_phase?.error?.message
      || null,
  };
}

function facebookUploadFinished(status: FacebookVideoStatus): boolean {
  return status.uploadingStatus === "complete"
    || status.processingStatus === "in_progress"
    || status.processingStatus === "complete"
    || status.publishingStatus === "in_progress"
    || status.publishingStatus === "complete"
    || status.videoStatus === "ready";
}

function facebookStatusFailed(status: FacebookVideoStatus): boolean {
  return status.uploadingStatus === "error"
    || status.processingStatus === "error"
    || status.publishingStatus === "error";
}

async function waitForFacebookUpload(input: {
  accessToken: string;
  version: string;
  videoId: string;
}): Promise<FacebookVideoStatus> {
  let status = await fetchFacebookVideoStatus(input);
  for (let attempt = 0; attempt < FACEBOOK_STATUS_POLL_ATTEMPTS; attempt += 1) {
    if (facebookUploadFinished(status) || facebookStatusFailed(status)) return status;
    await scheduler.wait(5_000);
    status = await fetchFacebookVideoStatus(input);
  }
  return status;
}

async function uploadFacebookVideoFromR2(input: {
  accessToken: string;
  env: Env;
  uploadUrl: string;
  videoUrl: string;
}): Promise<Response> {
  const base = input.env.SOCIAL_MEDIA_PUBLIC_BASE_URL.replace(/\/$/, "");
  const prefix = `${base}/`;
  if (!input.videoUrl.startsWith(prefix)) {
    throw new Error("Facebook Reel is not available in social media storage.");
  }
  const key = input.videoUrl.slice(prefix.length);
  const video = await input.env.SOCIAL_MEDIA_BUCKET.get(key);
  if (!video || video.size <= 0) {
    throw new Error("Facebook Reel could not be read from social media storage.");
  }
  return fetch(input.uploadUrl, {
    method: "POST",
    headers: {
      Authorization: `OAuth ${input.accessToken}`,
      "Content-Type": video.httpMetadata?.contentType || "video/mp4",
      offset: "0",
      file_size: String(video.size),
    },
    body: video.body,
  });
}

async function publishToFacebook(
  client: SupabaseClient<Database>,
  job: LoadedPublishJob,
  env: Env,
): Promise<PublishResult> {
  const accessToken = await getValidFacebookAccessToken(client, job.account, env);
  const settings = facebookSettings(job.target);
  const version = env.FACEBOOK_GRAPH_VERSION ?? "v24.0";
  const metadata = jsonRecord(job.target.metadata);
  const videoUrl = await ensurePublishableMedia(job, env);
  const workingMetadata: Record<string, unknown> = {
    ...metadata,
    publishableMediaUrl: videoUrl,
  };
  let videoId = typeof metadata.facebookVideoId === "string" ? metadata.facebookVideoId : null;
  let uploadUrl = typeof metadata.facebookUploadUrl === "string" ? metadata.facebookUploadUrl : null;
  let uploaded = metadata.facebookUploaded === true;
  let finished = metadata.facebookFinished === true;
  const usesBinaryUpload = metadata.facebookUploadMode === "binary";
  const sessionStartedAt = typeof metadata.facebookSessionStartedAt === "string"
    ? Date.parse(metadata.facebookSessionStartedAt) : Number.NaN;

  if (videoId && uploadUrl && !uploaded && !usesBinaryUpload) {
    videoId = null;
    uploadUrl = null;
    finished = false;
  }

  if (videoId && uploadUrl && !uploaded) {
    const existingStatus = await fetchFacebookVideoStatus({ accessToken, version, videoId });
    if (facebookUploadFinished(existingStatus)) {
      uploaded = true;
    } else if (facebookStatusFailed(existingStatus)) {
      videoId = null;
      uploadUrl = null;
      finished = false;
    } else if (existingStatus.uploadingStatus === "in_progress") {
      const sessionIsStale = !Number.isFinite(sessionStartedAt)
        || sessionStartedAt < Date.now() - FACEBOOK_STALE_UPLOAD_SESSION_MS;
      if (sessionIsStale) {
        videoId = null;
        uploadUrl = null;
        finished = false;
      } else {
        const settled = await waitForFacebookUpload({ accessToken, version, videoId });
        if (facebookStatusFailed(settled)) {
          throw new Error(settled.errorMessage || "Facebook rejected the Reel upload.");
        }
        if (!facebookUploadFinished(settled)) {
          throw new Error("Facebook is still receiving the Reel. It will be retried.");
        }
        uploaded = true;
      }
    }
  }

  if (!videoId || !uploadUrl) {
    const startUrl = new URL(`${FACEBOOK_GRAPH_URL}/${version}/me/video_reels`);
    startUrl.searchParams.set("access_token", accessToken);
    startUrl.searchParams.set("upload_phase", "start");
    const response = await fetch(startUrl, { method: "POST" });
    const data = await response.json().catch(() => null) as
      | { video_id?: string; upload_url?: string; error?: { message?: string } }
      | null;
    if (!response.ok || !data?.video_id || !data.upload_url) {
      throw new Error(data?.error?.message || "Facebook Reel upload could not be started.");
    }
    videoId = data.video_id;
    uploadUrl = data.upload_url;
    uploaded = false;
    finished = false;
    const { error } = await client.from("scheduled_post_targets").update({
      metadata: { ...workingMetadata, facebookVideoId: videoId, facebookUploadUrl: uploadUrl,
        facebookSessionStartedAt: new Date().toISOString(), facebookUploadMode: "binary",
        facebookUploaded: false, facebookFinished: false },
    }).eq("id", job.target.id);
    if (error) throw new Error(error.message);
  }

  if (!uploaded) {
    const response = await uploadFacebookVideoFromR2({ accessToken, env, uploadUrl, videoUrl });
    const raw = await readBoundedResponseText(response);
    const data = parseJsonRecord(raw);
    const reportedSuccess = data.success === true || data.success === "true";
    if (!response.ok) {
      throw new Error(metaResponseDetail(data, raw)
        || `Facebook Reel binary upload failed (${response.status}).`);
    }
    if (!reportedSuccess) {
      const settled = await waitForFacebookUpload({ accessToken, version, videoId });
      if (facebookStatusFailed(settled)) {
        throw new Error(settled.errorMessage
          || metaResponseDetail(data, raw)
          || "Facebook Reel binary upload failed.");
      }
      if (!facebookUploadFinished(settled)) {
        const detail = metaResponseDetail(data, raw);
        throw new Error(detail
          ? `Facebook Reel binary upload was not accepted: ${detail}`
          : "Facebook is still receiving the Reel. It will be retried.");
      }
    }
    uploaded = true;
    const { error } = await client.from("scheduled_post_targets").update({
      metadata: { ...workingMetadata, facebookVideoId: videoId, facebookUploadUrl: uploadUrl,
        facebookSessionStartedAt: new Date().toISOString(), facebookUploadMode: "binary",
        facebookUploaded: true, facebookFinished: false },
    }).eq("id", job.target.id);
    if (error) throw new Error(error.message);
  }

  if (!finished) {
    const finishUrl = new URL(`${FACEBOOK_GRAPH_URL}/${version}/me/video_reels`);
    finishUrl.searchParams.set("access_token", accessToken);
    finishUrl.searchParams.set("video_id", videoId);
    finishUrl.searchParams.set("upload_phase", "finish");
    finishUrl.searchParams.set("video_state", "PUBLISHED");
    if (settings.description) finishUrl.searchParams.set("description", settings.description);
    if (settings.title) finishUrl.searchParams.set("title", settings.title);
    const response = await fetch(finishUrl, { method: "POST" });
    const raw = await readBoundedResponseText(response);
    const data = parseJsonRecord(raw);
    if (!response.ok || (data.success !== true && data.success !== "true")) {
      const status = await fetchFacebookVideoStatus({ accessToken, version, videoId });
      const publishingStarted = status.publishingStatus === "in_progress"
        || status.publishingStatus === "complete"
        || status.videoStatus === "ready";
      if (facebookStatusFailed(status)) {
        throw new Error(status.errorMessage
          || metaResponseDetail(data, raw)
          || `Facebook Reel publishing failed (${response.status}).`);
      }
      if (!publishingStarted) {
        throw new Error(metaResponseDetail(data, raw)
          || `Facebook Reel publishing failed (${response.status}).`);
      }
    }
    finished = true;
    const { error } = await client.from("scheduled_post_targets").update({
      metadata: { ...workingMetadata, facebookVideoId: videoId, facebookUploadUrl: uploadUrl,
        facebookUploadMode: "binary", facebookUploaded: true, facebookFinished: true },
    }).eq("id", job.target.id);
    if (error) throw new Error(error.message);
  }

  for (let attempt = 0; attempt < FACEBOOK_STATUS_POLL_ATTEMPTS; attempt += 1) {
    const status = await fetchFacebookVideoStatus({ accessToken, version, videoId });
    if (facebookStatusFailed(status)) {
      throw new Error(status.errorMessage || "Facebook Reel processing failed.");
    }
    if (status.publishingStatus === "complete" || status.videoStatus === "ready") {
      return {
        externalPostId: videoId,
        externalUrl: job.account.platform_account_id
          ? `https://www.facebook.com/${job.account.platform_account_id}/videos/${videoId}` : null,
        metadata: { ...workingMetadata, facebookVideoId: videoId, facebookUploadUrl: uploadUrl,
          facebookUploadMode: "binary", facebookUploaded: uploaded, facebookFinished: finished,
          uploadedBy: "cloudflare-queue" },
      };
    }
    await scheduler.wait(5_000);
  }
  throw new Error("Facebook is still processing the Reel. It will be retried.");
}

async function publishToThreads(
  client: SupabaseClient<Database>,
  job: LoadedPublishJob,
  env: Env,
): Promise<PublishResult> {
  const accessToken = await getValidThreadsAccessToken(client, job.account, env);
  const settings = threadsSettings(job.target);
  const metadata = jsonRecord(job.target.metadata);
  const existingPublishedId = typeof metadata.threadsPublishedId === "string"
    ? metadata.threadsPublishedId : null;
  if (existingPublishedId) {
    const existingUrl = typeof metadata.threadsPermalink === "string" ? metadata.threadsPermalink : null;
    return { externalPostId: existingPublishedId, externalUrl: existingUrl,
      metadata: { ...metadata, uploadedBy: "cloudflare-queue" } };
  }
  let containerId = typeof metadata.threadsContainerId === "string" ? metadata.threadsContainerId : null;
  if (!containerId) {
    const videoUrl = await ensurePublishableMedia(job, env);
    const body = new URLSearchParams({ media_type: "VIDEO", video_url: videoUrl });
    if (settings.text) body.set("text", settings.text);
    const response = await fetch(`${THREADS_GRAPH_URL}/me/threads`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body,
    });
    const data = await response.json().catch(() => null) as
      | { id?: string; error?: { message?: string } }
      | null;
    if (!response.ok || !data?.id) throw new Error(data?.error?.message || "Threads container creation failed.");
    containerId = data.id;
    const { error } = await client.from("scheduled_post_targets").update({
      metadata: { ...metadata, threadsContainerId: containerId },
    }).eq("id", job.target.id);
    if (error) throw new Error(error.message);
  }

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const statusUrl = new URL(`${THREADS_GRAPH_URL}/${containerId}`);
    statusUrl.searchParams.set("fields", "status,error_message");
    statusUrl.searchParams.set("access_token", accessToken);
    const response = await fetch(statusUrl, { cache: "no-store" });
    const data = await response.json().catch(() => null) as
      | { status?: string; error_message?: string; error?: { message?: string } }
      | null;
    if (!response.ok) throw new Error(data?.error?.message || "Could not check Threads container status.");
    if (data?.status === "FINISHED") break;
    if (data?.status === "ERROR" || data?.status === "EXPIRED") {
      throw new Error(data.error_message || `Threads container ${data.status.toLowerCase()}.`);
    }
    if (attempt === 39) throw new Error("Threads is still processing the video. It will be retried.");
    await scheduler.wait(5_000);
  }

  const publishResponse = await fetch(`${THREADS_GRAPH_URL}/me/threads_publish`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: new URLSearchParams({ creation_id: containerId }),
  });
  const published = await publishResponse.json().catch(() => null) as
    | { id?: string; error?: { message?: string } }
    | null;
  if (!publishResponse.ok || !published?.id) {
    throw new Error(published?.error?.message || "Threads publishing failed.");
  }
  const permalinkUrl = new URL(`${THREADS_GRAPH_URL}/${published.id}`);
  permalinkUrl.searchParams.set("fields", "permalink");
  permalinkUrl.searchParams.set("access_token", accessToken);
  const permalinkResponse = await fetch(permalinkUrl, { cache: "no-store" });
  const permalink = await permalinkResponse.json().catch(() => null) as { permalink?: string } | null;
  const { error: persistError } = await client.from("scheduled_post_targets").update({
    metadata: { ...metadata, threadsContainerId: containerId, threadsPublishedId: published.id,
      threadsPermalink: permalink?.permalink ?? null },
  }).eq("id", job.target.id);
  if (persistError) throw new Error(persistError.message);
  return { externalPostId: published.id, externalUrl: permalink?.permalink ?? null,
    metadata: { ...metadata, threadsContainerId: containerId, threadsPublishedId: published.id,
      threadsPermalink: permalink?.permalink ?? null, uploadedBy: "cloudflare-queue" } };
}

async function publishToTikTok(
  client: SupabaseClient<Database>,
  job: LoadedPublishJob,
  env: Env,
): Promise<PublishResult> {
  const accessToken = await getValidTikTokAccessToken(client, job.account, env);
  const settings = tiktokSettings(job.target);
  if (!settings.consentedAt) throw new Error("TikTok publishing consent is missing.");
  const creatorResponse = await fetch(`${TIKTOK_API_URL}/post/publish/creator_info/query/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json; charset=UTF-8" },
  });
  const creatorPayload = await creatorResponse.json().catch(() => null) as
    | { data?: { creator_username?: string; privacy_level_options?: TikTokPrivacyLevel[]; comment_disabled?: boolean;
        duet_disabled?: boolean; stitch_disabled?: boolean; max_video_post_duration_sec?: number };
        error?: { code?: string; message?: string } }
    | null;
  if (!creatorResponse.ok || !creatorPayload?.data || creatorPayload.error?.code && creatorPayload.error.code !== "ok") {
    throw new Error(creatorPayload?.error?.message || creatorPayload?.error?.code || "Could not load TikTok creator information.");
  }
  const creator = creatorPayload.data;
  if (!creator.privacy_level_options?.includes(settings.privacyLevel)) throw new Error("The selected TikTok visibility is no longer available.");
  if (job.video.video_duration_secs && creator.max_video_post_duration_sec && job.video.video_duration_secs > creator.max_video_post_duration_sec) {
    throw new Error(`This TikTok account allows videos up to ${creator.max_video_post_duration_sec} seconds.`);
  }
  const metadata = jsonRecord(job.target.metadata);
  let publishId = typeof metadata.publishId === "string" ? metadata.publishId : null;
  if (!publishId) {
    const videoUrl = await ensurePublishableMedia(job, env);
    const response = await fetch(`${TIKTOK_API_URL}/post/publish/video/init/`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify({
        post_info: {
          title: settings.caption,
          privacy_level: settings.privacyLevel,
          disable_comment: !settings.allowComment || creator.comment_disabled === true,
          disable_duet: !settings.allowDuet || creator.duet_disabled === true,
          disable_stitch: !settings.allowStitch || creator.stitch_disabled === true,
          brand_content_toggle: settings.brandContent,
          brand_organic_toggle: settings.brandOrganic,
          is_aigc: true,
        },
        source_info: { source: "PULL_FROM_URL", video_url: videoUrl },
      }),
    });
    const payload = await response.json().catch(() => null) as
      | { data?: { publish_id?: string }; error?: { code?: string; message?: string } }
      | null;
    if (!response.ok || payload?.error?.code && payload.error.code !== "ok" || !payload?.data?.publish_id) {
      throw new Error(payload?.error?.message || payload?.error?.code || "TikTok post initialization failed.");
    }
    publishId = payload.data.publish_id;
    const { error } = await client.from("scheduled_post_targets").update({
      metadata: { ...metadata, publishId, creatorUsername: creator.creator_username ?? null },
    }).eq("id", job.target.id);
    if (error) throw new Error(error.message);
  }

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const response = await fetch(`${TIKTOK_API_URL}/post/publish/status/fetch/`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify({ publish_id: publishId }),
    });
    const payload = await response.json().catch(() => null) as
      | { data?: { status?: string; fail_reason?: string; publicaly_available_post_id?: Array<string | number> };
          error?: { code?: string; message?: string } }
      | null;
    if (!response.ok || payload?.error?.code && payload.error.code !== "ok") {
      throw new Error(payload?.error?.message || payload?.error?.code || "Could not check TikTok publish status.");
    }
    if (payload?.data?.status === "FAILED") throw new Error(payload.data.fail_reason || "TikTok publishing failed.");
    if (payload?.data?.status === "PUBLISH_COMPLETE") {
      const publicId = payload.data.publicaly_available_post_id?.[0];
      const username = creator.creator_username ?? (typeof metadata.creatorUsername === "string" ? metadata.creatorUsername : null);
      return {
        externalPostId: publicId ? String(publicId) : publishId,
        externalUrl: publicId && username ? `https://www.tiktok.com/@${username}/video/${publicId}` : null,
        metadata: { ...metadata, publishId, creatorUsername: username, uploadedBy: "cloudflare-queue" },
      };
    }
    await scheduler.wait(7_500);
  }
  throw new Error("TikTok is still processing the video. It will be retried.");
}

function xResponseDetail(payload: Record<string, unknown>, fallback: string): string {
  if (typeof payload.detail === "string" && payload.detail) return payload.detail;
  if (typeof payload.title === "string" && payload.title) return payload.title;
  if (Array.isArray(payload.errors)) {
    for (const value of payload.errors) {
      const error = jsonRecord(value);
      if (typeof error.message === "string" && error.message) return error.message;
      if (typeof error.detail === "string" && error.detail) return error.detail;
    }
  }
  return fallback;
}

function xMediaKey(mediaUrl: string, publicBaseUrl: string): string {
  const media = new URL(mediaUrl);
  const base = new URL(publicBaseUrl.endsWith("/") ? publicBaseUrl : `${publicBaseUrl}/`);
  if (media.origin !== base.origin || !media.pathname.startsWith(base.pathname)) {
    throw new Error("The X upload source is not in the configured social media bucket.");
  }
  const encodedKey = media.pathname.slice(base.pathname.length);
  if (!encodedKey) throw new Error("The X upload source has no media key.");
  try {
    return decodeURIComponent(encodedKey);
  } catch {
    throw new Error("The X upload source has an invalid media key.");
  }
}

type XMediaProcessing = {
  state: "pending" | "in_progress" | "succeeded" | "failed";
  checkAfterSecs: number;
  error: string | null;
};

function parseXMediaProcessing(payload: Record<string, unknown>): XMediaProcessing {
  const data = jsonRecord(payload.data);
  const processing = jsonRecord(data.processing_info);
  if (Object.keys(processing).length === 0) {
    return { state: "succeeded", checkAfterSecs: 1, error: null };
  }
  const rawState = typeof processing.state === "string" ? processing.state : "pending";
  const state = rawState === "in_progress" || rawState === "succeeded" || rawState === "failed"
    ? rawState
    : "pending";
  const processingError = jsonRecord(processing.error);
  const error = typeof processingError.message === "string" ? processingError.message
    : typeof processingError.name === "string" ? processingError.name
      : null;
  const checkAfterSecs = typeof processing.check_after_secs === "number"
    ? Math.max(1, Math.min(Math.ceil(processing.check_after_secs), 10))
    : 1;
  return { state, checkAfterSecs, error };
}

async function fetchXMediaStatus(
  accessToken: string,
  mediaId: string,
): Promise<XMediaProcessing> {
  const url = new URL(`${X_API_URL}/media/upload`);
  url.searchParams.set("command", "STATUS");
  url.searchParams.set("media_id", mediaId);
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  const raw = await readBoundedResponseText(response);
  const payload = parseJsonRecord(raw);
  if (!response.ok) {
    throw new Error(xResponseDetail(payload, `Could not check X media status (${response.status}).`));
  }
  return parseXMediaProcessing(payload);
}

async function waitForXMedia(accessToken: string, mediaId: string): Promise<void> {
  for (let attempt = 0; attempt < X_MEDIA_STATUS_POLL_ATTEMPTS; attempt += 1) {
    const processing = await fetchXMediaStatus(accessToken, mediaId);
    if (processing.state === "succeeded") return;
    if (processing.state === "failed") {
      throw new Error(processing.error || "X video processing failed.");
    }
    await scheduler.wait(processing.checkAfterSecs * 1000);
  }
  throw new Error("X is still processing the video. It will be retried.");
}

async function initializeXMediaUpload(
  accessToken: string,
  totalBytes: number,
): Promise<{ mediaId: string; expiresAfterSecs: number }> {
  const response = await fetch(`${X_API_URL}/media/upload/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      media_type: "video/mp4",
      total_bytes: totalBytes,
      media_category: "tweet_video",
    }),
  });
  const raw = await readBoundedResponseText(response);
  const payload = parseJsonRecord(raw);
  const data = jsonRecord(payload.data);
  const mediaId = typeof data.id === "string" ? data.id
    : typeof data.id === "number" ? String(data.id)
      : null;
  if (!response.ok || !mediaId) {
    throw new Error(xResponseDetail(payload, `X media initialization failed (${response.status}).`));
  }
  return {
    mediaId,
    expiresAfterSecs: typeof data.expires_after_secs === "number" ? data.expires_after_secs : 86_400,
  };
}

async function appendXMediaChunks(input: {
  accessToken: string;
  bucket: R2Bucket;
  key: string;
  mediaId: string;
  totalBytes: number;
}): Promise<void> {
  let segmentIndex = 0;
  for (let offset = 0; offset < input.totalBytes; offset += X_MEDIA_CHUNK_SIZE) {
    const length = Math.min(X_MEDIA_CHUNK_SIZE, input.totalBytes - offset);
    const object = await input.bucket.get(input.key, { range: { offset, length } });
    if (!object) throw new Error("The staged video disappeared during the X upload.");
    const chunk = await object.arrayBuffer();
    if (chunk.byteLength !== length) {
      throw new Error("Could not read a complete video chunk for X.");
    }
    const form = new FormData();
    form.set("segment_index", String(segmentIndex));
    form.set("media", new Blob([chunk], { type: "video/mp4" }), `segment-${segmentIndex}.mp4`);
    const response = await fetch(
      `${X_API_URL}/media/upload/${encodeURIComponent(input.mediaId)}/append`,
      { method: "POST", headers: { Authorization: `Bearer ${input.accessToken}` }, body: form },
    );
    if (!response.ok) {
      const raw = await readBoundedResponseText(response);
      throw new Error(xResponseDetail(
        parseJsonRecord(raw),
        `X media chunk ${segmentIndex} upload failed (${response.status}).`,
      ));
    }
    segmentIndex += 1;
  }
}

async function finalizeXMediaUpload(
  accessToken: string,
  mediaId: string,
): Promise<XMediaProcessing> {
  const response = await fetch(
    `${X_API_URL}/media/upload/${encodeURIComponent(mediaId)}/finalize`,
    { method: "POST", headers: { Authorization: `Bearer ${accessToken}` } },
  );
  const raw = await readBoundedResponseText(response);
  const payload = parseJsonRecord(raw);
  if (!response.ok) {
    throw new Error(xResponseDetail(payload, `X media finalization failed (${response.status}).`));
  }
  return parseXMediaProcessing(payload);
}

async function publishToX(
  client: SupabaseClient<Database>,
  job: LoadedPublishJob,
  env: Env,
): Promise<PublishResult> {
  const accessToken = await getValidXAccessToken(client, job.account, env);
  const settings = xSettings(job.target);
  const metadata = jsonRecord(job.target.metadata);
  const username = typeof jsonRecord(job.account.metadata).username === "string"
    ? String(jsonRecord(job.account.metadata).username)
    : null;
  const existingPostId = typeof metadata.xPostId === "string" ? metadata.xPostId : null;
  if (existingPostId) {
    const externalUrl = username ? `https://x.com/${username}/status/${existingPostId}` : null;
    return {
      externalPostId: existingPostId,
      externalUrl,
      metadata: { ...metadata, xPostId: existingPostId, uploadedBy: "cloudflare-queue" },
    };
  }

  const publishableMediaUrl = await ensurePublishableMedia(job, env);
  const key = xMediaKey(publishableMediaUrl, env.SOCIAL_MEDIA_PUBLIC_BASE_URL);
  const video = await env.SOCIAL_MEDIA_BUCKET.head(key);
  if (!video || video.size < 1) throw new Error("The staged video for X is missing or empty.");

  const storedExpiry = typeof metadata.xMediaExpiresAt === "string"
    ? new Date(metadata.xMediaExpiresAt).getTime()
    : 0;
  let mediaId = typeof metadata.xMediaId === "string" && storedExpiry > Date.now() + 60_000
    ? metadata.xMediaId
    : null;
  let mediaReady = mediaId !== null && metadata.xMediaReady === true;
  let workingMetadata: Record<string, unknown> = { ...metadata, publishableMediaUrl };

  if (!mediaId) {
    const initialized = await initializeXMediaUpload(accessToken, video.size);
    mediaId = initialized.mediaId;
    await appendXMediaChunks({
      accessToken,
      bucket: env.SOCIAL_MEDIA_BUCKET,
      key,
      mediaId,
      totalBytes: video.size,
    });
    const processing = await finalizeXMediaUpload(accessToken, mediaId);
    if (processing.state === "failed") {
      throw new Error(processing.error || "X video processing failed.");
    }
    mediaReady = processing.state === "succeeded";
    workingMetadata = {
      ...workingMetadata,
      xMediaId: mediaId,
      xMediaExpiresAt: new Date(Date.now() + initialized.expiresAfterSecs * 1000).toISOString(),
      xMediaReady: mediaReady,
    };
    const { error } = await client.from("scheduled_post_targets").update({
      metadata: workingMetadata as Json,
    }).eq("id", job.target.id);
    if (error) throw new Error(`Could not persist the X media upload: ${error.message}`);
  }

  if (!mediaReady) {
    try {
      await waitForXMedia(accessToken, mediaId);
      mediaReady = true;
      workingMetadata = { ...workingMetadata, xMediaReady: true };
      const { error } = await client.from("scheduled_post_targets").update({
        metadata: workingMetadata as Json,
      }).eq("id", job.target.id);
      if (error) throw new Error(`Could not persist X media readiness: ${error.message}`);
    } catch (error) {
      if (!errorMessage(error).includes("still processing")) {
        await client.from("scheduled_post_targets").update({
          metadata: {
            ...workingMetadata,
            xMediaId: null,
            xMediaExpiresAt: null,
            xMediaReady: false,
          } as Json,
        }).eq("id", job.target.id);
      }
      throw error;
    }
  }

  const response = await fetch(`${X_API_URL}/tweets`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text: settings.text,
      media: { media_ids: [mediaId] },
      made_with_ai: true,
    }),
  });
  const raw = await readBoundedResponseText(response);
  const payload = parseJsonRecord(raw);
  const data = jsonRecord(payload.data);
  const postId = typeof data.id === "string" ? data.id
    : typeof data.id === "number" ? String(data.id)
      : null;
  if (!response.ok || !postId) {
    throw new Error(xResponseDetail(payload, `X post creation failed (${response.status}).`));
  }

  const externalUrl = username ? `https://x.com/${username}/status/${postId}` : null;
  const finalMetadata = {
    ...workingMetadata,
    xMediaId: mediaId,
    xMediaReady: true,
    xPostId: postId,
    uploadedBy: "cloudflare-queue",
  } satisfies Record<string, unknown>;
  const { error: persistError } = await client.from("scheduled_post_targets").update({
    metadata: finalMetadata as Json,
  }).eq("id", job.target.id);
  if (persistError) throw new Error(`Could not persist the published X post: ${persistError.message}`);
  return { externalPostId: postId, externalUrl, metadata: finalMetadata as Json };
}

async function markTargetFailed(
  client: SupabaseClient<Database>,
  message: SocialPostQueueMessage,
  error: string,
): Promise<void> {
  const safeError = error.slice(0, MAX_ERROR_LENGTH);
  await client.from("scheduled_post_targets").update({ status: "failed", error_message: safeError }).eq("id", message.targetId);
  await client.rpc("recompute_scheduled_post_status", { p_scheduled_post_id: message.scheduledPostId });
}

async function markTargetForRetry(
  client: SupabaseClient<Database>,
  message: SocialPostQueueMessage,
  error: string,
): Promise<void> {
  await client.from("scheduled_post_targets").update({
    status: "queued",
    error_message: error.slice(0, MAX_ERROR_LENGTH),
  }).eq("id", message.targetId);
  await client.rpc("recompute_scheduled_post_status", { p_scheduled_post_id: message.scheduledPostId });
}

async function recoverStaleTargets(env: Env): Promise<void> {
  const client = supabase(env);
  const cutoff = new Date(Date.now() - STALE_PUBLISH_ATTEMPT_MS).toISOString();
  const { data, error } = await client.from("scheduled_post_targets").update({
    status: "pending",
    error_message: "A previous publishing attempt stopped unexpectedly and was queued again.",
  }).eq("status", "uploading")
    .or(`last_attempt_at.is.null,last_attempt_at.lt.${cutoff}`)
    .select("scheduled_post_id");
  if (error) throw new Error(`Could not recover stale publish attempts: ${error.message}`);
  const postIds = Array.from(new Set((data ?? []).map((target) => target.scheduled_post_id)));
  await Promise.all(postIds.map((postId) => client.rpc("recompute_scheduled_post_status", {
    p_scheduled_post_id: postId,
  })));
}

async function dispatchDuePosts(env: Env): Promise<void> {
  const client = supabase(env);
  const now = new Date().toISOString();
  const { data: duePosts, error } = await client
    .from("scheduled_posts")
    .select("id, user_id, video_generation_id, scheduled_at")
    .eq("status", "scheduled")
    .lte("scheduled_at", now)
    .order("scheduled_at", { ascending: true })
    .limit(batchSize(env));
  if (error) {
    throw new Error(`Could not fetch due scheduled posts: ${error.message}`);
  }

  for (const post of (duePosts ?? []) as DuePost[]) {
    const { data: targets, error: targetError } = await client.from("scheduled_post_targets")
      .select("id, platform").eq("scheduled_post_id", post.id).eq("status", "pending");
    if (targetError) throw new Error(`Could not load publish targets: ${targetError.message}`);
    for (const target of targets ?? []) {
      const { data: claimed, error: claimError } = await client.from("scheduled_post_targets")
        .update({ status: "queued", error_message: null })
        .eq("id", target.id).eq("status", "pending").select("id").maybeSingle();
      if (claimError || !claimed) continue;
      try {
        await env.SOCIAL_POST_QUEUE.send({
          scheduledPostId: post.id,
          targetId: target.id,
          platform: target.platform as SocialPlatformId,
          enqueuedAt: new Date().toISOString(),
        });
      } catch (queueError) {
        await client.from("scheduled_post_targets").update({
          status: "pending",
          error_message: errorMessage(queueError).slice(0, MAX_ERROR_LENGTH),
        }).eq("id", target.id);
      }
    }
    await client.rpc("recompute_scheduled_post_status", { p_scheduled_post_id: post.id });
  }
}

async function loadPublishJob(
  client: SupabaseClient<Database>,
  message: SocialPostQueueMessage,
): Promise<LoadedPublishJob | null> {
  const [{ data: post }, { data: target }] = await Promise.all([
    client.from("scheduled_posts").select("*").eq("id", message.scheduledPostId).single(),
    client.from("scheduled_post_targets").select("*").eq("id", message.targetId).single(),
  ]);
  if (!post || !target) {
    throw new Error("Scheduled post was not found.");
  }
  if (post.status === "cancelled" || target.status === "cancelled") {
    return null;
  }
  if (target.status === "published") {
    return null;
  }
  if (target.platform !== message.platform || target.user_id !== post.user_id) {
    throw new Error("Scheduled post target is invalid.");
  }

  const [{ data: account }, { data: video }] = await Promise.all([
    client.from("social_accounts").select("*").eq("id", target.social_account_id ?? "").single(),
    client.from("video_generations").select("*").eq("id", post.video_generation_id).single(),
  ]);
  if (!account || account.status !== "connected" || account.platform !== target.platform) {
    throw new Error(`${target.platform} account needs reconnecting.`);
  }
  if (!video || video.status !== "completed" || !video.video_url) {
    throw new Error("Scheduled video is not ready to upload.");
  }

  return {
    post: post as ScheduledPostRow,
    target: target as ScheduledPostTargetRow,
    account: account as SocialAccountRow,
    video: video as VideoGenerationRow,
  };
}

async function publishQueuedPost(env: Env, message: SocialPostQueueMessage): Promise<void> {
  const client = supabase(env);
  const loaded = await loadPublishJob(client, message);
  if (!loaded) {
    return;
  }

  const { data: targetClaimed, error: targetClaimError } = await client
    .from("scheduled_post_targets")
    .update({
      status: "uploading",
      error_message: null,
      attempt_count: loaded.target.attempt_count + 1,
      last_attempt_at: new Date().toISOString(),
    })
    .eq("id", loaded.target.id)
    .in("status", ["queued", "failed"])
    .select("id").maybeSingle();
  if (targetClaimError) throw new Error(targetClaimError.message);
  if (!targetClaimed) return;
  await client.rpc("recompute_scheduled_post_status", { p_scheduled_post_id: loaded.post.id });

  let result: PublishResult;
  if (message.platform === "youtube") {
    const settings = youtubeSettings(loaded);
    const accessToken = await getValidYouTubeAccessToken(client, loaded.account, env);
    const uploadResult = await uploadVideoToYouTube({
      accessToken,
      videoUrl: loaded.video.video_url!,
      title: settings.title,
      description: settings.description,
      privacyStatus: settings.privacyStatus,
    });
    result = { externalPostId: uploadResult.videoId, externalUrl: uploadResult.videoUrl,
      metadata: { uploadedBy: "cloudflare-queue" } };
  } else if (message.platform === "instagram") {
    result = await publishToInstagram(client, loaded, env);
  } else if (message.platform === "facebook") {
    result = await publishToFacebook(client, loaded, env);
  } else if (message.platform === "threads") {
    result = await publishToThreads(client, loaded, env);
  } else if (message.platform === "tiktok") {
    result = await publishToTikTok(client, loaded, env);
  } else if (message.platform === "x") {
    result = await publishToX(client, loaded, env);
  } else {
    const unsupported: never = message.platform;
    throw new Error(`Unsupported social platform: ${String(unsupported)}`);
  }

  const publishedAt = new Date().toISOString();
  const { error: updateError } = await client.from("scheduled_post_targets").update({
    status: "published",
    external_post_id: result.externalPostId,
    external_url: result.externalUrl,
    error_message: null,
    metadata: result.metadata,
    published_at: publishedAt,
  }).eq("id", loaded.target.id);
  if (updateError) throw new Error(updateError.message);
  await client.rpc("recompute_scheduled_post_status", { p_scheduled_post_id: loaded.post.id });
}

export default {
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil((async () => {
      await recoverStaleTargets(env);
      await dispatchDuePosts(env);
    })());
    if (new Date(_controller.scheduledTime).getUTCMinutes() === 0) {
      ctx.waitUntil(recheckYouTubeAccounts(env));
    }
  },

  async queue(batch, env) {
    await Promise.all(
      batch.messages.map(async (message) => {
        const client = supabase(env);
        try {
          await publishQueuedPost(env, message.body);
          message.ack();
        } catch (error) {
          const failure = errorMessage(error);
          console.error(JSON.stringify({ event: "social_publish_failed", platform: message.body.platform,
            scheduledPostId: message.body.scheduledPostId, targetId: message.body.targetId,
            attempt: message.attempts, error: failure.slice(0, MAX_ERROR_LENGTH) }));
          if (message.attempts < MAX_QUEUE_ATTEMPTS) {
            await markTargetForRetry(client, message.body, failure);
            message.retry();
          } else {
            await markTargetFailed(client, message.body, failure);
            // Exceeding max_retries routes the failed message to the configured DLQ.
            message.retry();
          }
        }
      }),
    );
  },
} satisfies WorkerEntrypoint;
