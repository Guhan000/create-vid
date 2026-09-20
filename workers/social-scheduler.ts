import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  Database,
  ScheduledPostRow,
  ScheduledPostTargetRow,
  SocialAccountRow,
  VideoGenerationRow,
  YouTubePrivacyStatus,
} from "../lib/types/database";

type Env = {
  SOCIAL_POST_QUEUE: Queue<SocialPostQueueMessage>;
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  SOCIAL_TOKEN_ENCRYPTION_KEY: string;
  YOUTUBE_CLIENT_ID: string;
  YOUTUBE_CLIENT_SECRET: string;
  SOCIAL_SCHEDULER_BATCH_SIZE?: string;
};

type Queue<Body> = {
  send(body: Body): Promise<void>;
};

type Message<Body> = {
  body: Body;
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
  platform: "youtube" | "instagram" | "tiktok";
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

const YOUTUBE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo";
const ACCOUNT_RECHECK_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;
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

async function markTargetFailed(
  client: SupabaseClient<Database>,
  message: SocialPostQueueMessage,
  error: string,
): Promise<void> {
  const safeError = error.slice(0, MAX_ERROR_LENGTH);
  await Promise.all([
    client
      .from("scheduled_post_targets")
      .update({ status: "failed", error_message: safeError })
      .eq("id", message.targetId),
    client
      .from("scheduled_posts")
      .update({ status: "failed", error_message: safeError })
      .eq("id", message.scheduledPostId),
  ]);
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
    const { data: claimed, error: claimError } = await client
      .from("scheduled_posts")
      .update({ status: "queued", error_message: null })
      .eq("id", post.id)
      .eq("status", "scheduled")
      .select("id")
      .maybeSingle();
    if (claimError || !claimed) {
      continue;
    }

    const { data: target, error: targetError } = await client
      .from("scheduled_post_targets")
      .update({ status: "queued", error_message: null })
      .eq("scheduled_post_id", post.id)
      .eq("platform", "youtube")
      .in("status", ["pending", "failed"])
      .select("id, platform")
      .maybeSingle();
    if (targetError || !target) {
      await client
        .from("scheduled_posts")
        .update({
          status: "failed",
          error_message: targetError?.message ?? "No publish target was found.",
        })
        .eq("id", post.id);
      continue;
    }

    try {
      await env.SOCIAL_POST_QUEUE.send({
        scheduledPostId: post.id,
        targetId: target.id,
        platform: "youtube",
        enqueuedAt: new Date().toISOString(),
      });
    } catch (queueError) {
      await Promise.all([
        client
          .from("scheduled_posts")
          .update({
            status: "scheduled",
            error_message: errorMessage(queueError).slice(0, MAX_ERROR_LENGTH),
          })
          .eq("id", post.id),
        client
          .from("scheduled_post_targets")
          .update({ status: "pending" })
          .eq("id", target.id),
      ]);
    }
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
  if (post.status === "published" || target.status === "published") {
    return null;
  }
  if (target.platform !== "youtube" || target.user_id !== post.user_id) {
    throw new Error("Scheduled post target is invalid.");
  }

  const [{ data: account }, { data: video }] = await Promise.all([
    client.from("social_accounts").select("*").eq("id", target.social_account_id ?? "").single(),
    client.from("video_generations").select("*").eq("id", post.video_generation_id).single(),
  ]);
  if (!account || account.status !== "connected") {
    throw new Error("YouTube account needs reconnecting.");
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
  if (message.platform !== "youtube") {
    throw new Error(`${message.platform} publishing is not enabled yet.`);
  }

  const client = supabase(env);
  const loaded = await loadPublishJob(client, message);
  if (!loaded) {
    return;
  }

  const { data: claimed, error: claimError } = await client
    .from("scheduled_posts")
    .update({ status: "uploading", error_message: null })
    .eq("id", loaded.post.id)
    .in("status", ["queued", "failed"])
    .select("id")
    .maybeSingle();
  if (claimError || !claimed) {
    return;
  }

  const { error: targetClaimError } = await client
    .from("scheduled_post_targets")
    .update({ status: "uploading", error_message: null })
    .eq("id", loaded.target.id)
    .in("status", ["queued", "failed"]);
  if (targetClaimError) {
    throw new Error(targetClaimError.message);
  }

  const accessToken = await getValidYouTubeAccessToken(client, loaded.account, env);
  const uploadResult = await uploadVideoToYouTube({
    accessToken,
    videoUrl: loaded.video.video_url!,
    title: loaded.post.title,
    description: loaded.post.description,
    privacyStatus: loaded.post.youtube_privacy_status,
  });

  await Promise.all([
    client
      .from("scheduled_post_targets")
      .update({
        status: "published",
        external_post_id: uploadResult.videoId,
        external_url: uploadResult.videoUrl,
        error_message: null,
        metadata: { uploadedBy: "cloudflare-queue" },
      })
      .eq("id", loaded.target.id),
    client
      .from("scheduled_posts")
      .update({
        status: "published",
        error_message: null,
        published_at: new Date().toISOString(),
      })
      .eq("id", loaded.post.id),
  ]);
}

export default {
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(dispatchDuePosts(env));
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
          await markTargetFailed(client, message.body, errorMessage(error));
          message.retry();
        }
      }),
    );
  },
} satisfies WorkerEntrypoint;
