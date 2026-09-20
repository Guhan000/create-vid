"use server";

import { createClient } from "@/lib/supabase/server";
import { revokeYouTubeConnection } from "@/lib/social/youtube";
import type {
  ScheduledPostStatus,
  ScheduledPostTargetStatus,
  SocialAccountStatus,
  YouTubePrivacyStatus,
  VideoGenerationAspectId,
  VideoGenerationScene,
} from "@/lib/types/database";
import { revalidatePath } from "next/cache";

const SCHEDULE_SELECT = [
  "id",
  "video_generation_id",
  "title",
  "description",
  "scheduled_at",
  "timezone",
  "youtube_privacy_status",
  "status",
  "error_message",
  "published_at",
  "created_at",
].join(", ");

const VIDEO_SELECT = [
  "id",
  "title",
  "prompt",
  "video_url",
  "video_duration_secs",
  "aspect",
  "scenes",
  "created_at",
  "completed_at",
].join(", ");

type VideoRow = {
  id: string;
  title: string | null;
  prompt: string;
  video_url: string | null;
  video_duration_secs: number | null;
  aspect: VideoGenerationAspectId;
  scenes: VideoGenerationScene[] | null;
  created_at: string;
  completed_at: string | null;
};

type ScheduleRow = {
  id: string;
  video_generation_id: string;
  title: string;
  description: string;
  scheduled_at: string;
  timezone: string;
  youtube_privacy_status: YouTubePrivacyStatus;
  status: ScheduledPostStatus;
  error_message: string | null;
  published_at: string | null;
  created_at: string;
};

type TargetRow = {
  id: string;
  scheduled_post_id: string;
  platform: "youtube" | "instagram" | "tiktok";
  status: ScheduledPostTargetStatus;
  external_post_id: string | null;
  external_url: string | null;
  error_message: string | null;
};

export type SchedulableVideo = {
  id: string;
  title: string;
  prompt: string;
  thumbnailUrl: string | null;
  videoUrl: string;
  durationSecs: number | null;
  aspect: VideoGenerationAspectId;
  completedAt: string | null;
};

export type ConnectedSocialAccount = {
  id: string;
  platform: "youtube" | "instagram" | "tiktok";
  platformAccountId: string | null;
  displayName: string | null;
  email: string | null;
  picture: string | null;
  status: SocialAccountStatus;
  scopes: string[];
  connectedAt: string;
};

export type ScheduledPostItem = {
  id: string;
  videoGenerationId: string;
  title: string;
  description: string;
  scheduledAt: string;
  timezone: string;
  privacyStatus: YouTubePrivacyStatus;
  status: ScheduledPostStatus;
  errorMessage: string | null;
  publishedAt: string | null;
  createdAt: string;
  target: TargetRow | null;
};

export type SchedulePageData = {
  youtubeAccounts: ConnectedSocialAccount[];
  videos: SchedulableVideo[];
  scheduledPosts: ScheduledPostItem[];
};

function pickThumbnail(scenes: VideoGenerationScene[] | null): string | null {
  if (!scenes) return null;
  for (const scene of [...scenes].sort((a, b) => a.index - b.index)) {
    if (scene.image?.url) return scene.image.url;
    if (scene.video?.thumbnailUrl) return scene.video.thumbnailUrl;
  }
  return null;
}

function titleForVideo(row: VideoRow): string {
  const title = row.title?.trim() || row.prompt.trim();
  return title.length > 84 ? `${title.slice(0, 81).trimEnd()}...` : title || "Untitled video";
}

function toVideo(row: VideoRow): SchedulableVideo | null {
  if (!row.video_url) return null;
  return {
    id: row.id,
    title: titleForVideo(row),
    prompt: row.prompt,
    thumbnailUrl: pickThumbnail(row.scenes),
    videoUrl: row.video_url,
    durationSecs: row.video_duration_secs,
    aspect: row.aspect,
    completedAt: row.completed_at,
  };
}

export async function getSchedulePageData(): Promise<SchedulePageData> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { youtubeAccounts: [], videos: [], scheduledPosts: [] };
  }

  const [accountsResult, videosResult, postsResult, targetsResult] = await Promise.all([
    supabase
      .from("social_accounts")
      .select("id, platform, platform_account_id, display_name, status, scopes, metadata, created_at")
      .eq("user_id", user.id)
      .eq("platform", "youtube")
      .order("created_at", { ascending: false }),
    supabase
      .from("video_generations")
      .select(VIDEO_SELECT)
      .eq("user_id", user.id)
      .eq("status", "completed")
      .not("video_url", "is", null)
      .order("completed_at", { ascending: false })
      .limit(50),
    supabase
      .from("scheduled_posts")
      .select(SCHEDULE_SELECT)
      .eq("user_id", user.id)
      .order("scheduled_at", { ascending: true })
      .limit(80),
    supabase
      .from("scheduled_post_targets")
      .select("id, scheduled_post_id, platform, status, external_post_id, external_url, error_message")
      .eq("user_id", user.id),
  ]);

  const youtubeAccounts = (accountsResult.data ?? []).map((account) => ({
    id: account.id,
    platform: account.platform as "youtube",
    platformAccountId: account.platform_account_id,
    displayName: account.display_name,
    email:
      typeof account.metadata === "object" &&
      account.metadata !== null &&
      !Array.isArray(account.metadata) &&
      typeof account.metadata.email === "string"
        ? account.metadata.email
        : null,
    picture:
      typeof account.metadata === "object" &&
      account.metadata !== null &&
      !Array.isArray(account.metadata) &&
      typeof account.metadata.picture === "string"
        ? account.metadata.picture
        : null,
    status: account.status as SocialAccountStatus,
    scopes: account.scopes ?? [],
    connectedAt: account.created_at,
  }));

  const videos = ((videosResult.data ?? []) as unknown as VideoRow[])
    .map(toVideo)
    .filter((video): video is SchedulableVideo => Boolean(video));

  const targetsByPost = new Map(
    ((targetsResult.data ?? []) as TargetRow[]).map((target) => [
      target.scheduled_post_id,
      target,
    ]),
  );

  const scheduledPosts = ((postsResult.data ?? []) as unknown as ScheduleRow[]).map(
    (post) => ({
      id: post.id,
      videoGenerationId: post.video_generation_id,
      title: post.title,
      description: post.description,
      scheduledAt: post.scheduled_at,
      timezone: post.timezone,
      privacyStatus: post.youtube_privacy_status,
      status: post.status,
      errorMessage: post.error_message,
      publishedAt: post.published_at,
      createdAt: post.created_at,
      target: targetsByPost.get(post.id) ?? null,
    }),
  );

  return { youtubeAccounts, videos, scheduledPosts };
}

export async function disconnectYouTubeAccountById(
  accountId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const { data: account, error: lookupError } = await supabase
    .from("social_accounts")
    .select("access_token_encrypted, refresh_token_encrypted")
    .eq("id", accountId)
    .eq("user_id", user.id)
    .eq("platform", "youtube")
    .maybeSingle();
  if (lookupError) return { ok: false, error: lookupError.message };
  if (!account) return { ok: false, error: "YouTube account was not found." };

  try {
    await revokeYouTubeConnection(account);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not revoke Google access.",
    };
  }

  const { error: targetError } = await supabase
    .from("scheduled_post_targets")
    .update({
      social_account_id: null,
      external_post_id: null,
      external_url: null,
      error_message: null,
      metadata: {},
    })
    .eq("social_account_id", accountId)
    .eq("user_id", user.id);
  if (targetError) return { ok: false, error: targetError.message };

  const { error } = await supabase
    .from("social_accounts")
    .delete()
    .eq("id", accountId)
    .eq("user_id", user.id)
    .eq("platform", "youtube");
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dashboard/schedule-post");
  return { ok: true };
}

export async function cancelScheduledPost(
  postId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const { error } = await supabase
    .from("scheduled_posts")
    .update({ status: "cancelled" })
    .eq("id", postId)
    .eq("user_id", user.id)
    .in("status", ["scheduled", "queued", "failed"]);
  if (error) return { ok: false, error: error.message };
  await supabase
    .from("scheduled_post_targets")
    .update({ status: "cancelled" })
    .eq("scheduled_post_id", postId)
    .eq("user_id", user.id)
    .in("status", ["pending", "queued", "scheduled", "failed"]);
  revalidatePath("/dashboard/schedule-post");
  return { ok: true };
}

export async function createYouTubeScheduledPost(input: {
  socialAccountId: string;
  videoGenerationId: string;
  title: string;
  description: string;
  scheduledAt: string;
  timezone: string;
  privacyStatus: YouTubePrivacyStatus;
}): Promise<{ ok: true; postId: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const title = input.title.trim();
  if (title.length < 3) {
    return { ok: false, error: "Add a YouTube title." };
  }
  if (title.length > 100) {
    return { ok: false, error: "YouTube titles must be 100 characters or less." };
  }
  const scheduledAt = new Date(input.scheduledAt);
  if (Number.isNaN(scheduledAt.getTime())) {
    return { ok: false, error: "Pick a valid publish time." };
  }
  if (scheduledAt.getTime() < Date.now() + 2 * 60_000) {
    return { ok: false, error: "Schedule at least 2 minutes from now." };
  }

  const { data: account } = await supabase
    .from("social_accounts")
    .select("id, status")
    .eq("id", input.socialAccountId)
    .eq("user_id", user.id)
    .eq("platform", "youtube")
    .single();
  if (!account || account.status !== "connected") {
    return { ok: false, error: "Connect YouTube before scheduling." };
  }

  const { data: video, error: videoError } = await supabase
    .from("video_generations")
    .select("id, video_url, status")
    .eq("id", input.videoGenerationId)
    .eq("user_id", user.id)
    .single();
  if (videoError || !video || video.status !== "completed" || !video.video_url) {
    return { ok: false, error: "Pick a completed rendered video." };
  }

  const { data: post, error: postError } = await supabase
    .from("scheduled_posts")
    .insert({
      user_id: user.id,
      video_generation_id: video.id,
      title,
      description: input.description.trim().slice(0, 5000),
      scheduled_at: scheduledAt.toISOString(),
      timezone: input.timezone || "UTC",
      youtube_privacy_status: input.privacyStatus,
      status: "scheduled",
    })
    .select("id")
    .single();
  if (postError || !post) {
    return { ok: false, error: postError?.message || "Could not create schedule." };
  }

  const { data: target, error: targetError } = await supabase
    .from("scheduled_post_targets")
    .insert({
      scheduled_post_id: post.id,
      user_id: user.id,
      platform: "youtube",
      social_account_id: account.id,
      status: "pending",
      metadata: {},
    })
    .select("id")
    .single();
  if (targetError || !target) {
    return { ok: false, error: targetError?.message || "Could not create target." };
  }

  revalidatePath("/dashboard/schedule-post");
  return { ok: true, postId: post.id };
}
