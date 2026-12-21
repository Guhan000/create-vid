"use server";

import { revokeInstagramConnection } from "@/lib/social/instagram";
import { revokeFacebookConnection } from "@/lib/social/facebook";
import { isSocialPlatformEnabled, socialPlatformAvailability } from "@/lib/social/platforms";
import { revokeThreadsConnection } from "@/lib/social/threads";
import { getValidTikTokAccessToken, queryTikTokCreatorInfo, revokeTikTokConnection, type TikTokCreatorInfo } from "@/lib/social/tiktok";
import { revokeYouTubeConnection } from "@/lib/social/youtube";
import { revokeXConnection } from "@/lib/social/x";
import { startServerTimer } from "@/lib/perf/server-timing";
import * as scheduleDb from "@/lib/db/scheduled-posts";
import * as socialAccountsDb from "@/lib/db/social-accounts";
import * as videosDb from "@/lib/db/video-generations";
import { canonicalTimeZone } from "@/lib/time/zone";
import type {
  FacebookTargetSettings, InstagramTargetSettings, Json, ScheduledPostStatus, ScheduledPostTargetStatus,
  SocialAccountRow, SocialAccountStatus, SocialPlatformId, TikTokTargetSettings,
  ThreadsTargetSettings, VideoGenerationAspectId, VideoGenerationScene, XTargetSettings,
  YouTubePrivacyStatus, YouTubeTargetSettings,
} from "@/lib/types/database";
import { revalidatePath } from "next/cache";
import { getRequestAuth, getRequestDb } from "@/lib/auth/session";

export type { TikTokCreatorInfo } from "@/lib/social/tiktok";


type VideoRow = {
  id: string; title: string | null; prompt: string; video_url: string | null;
  video_duration_secs: number | null; aspect: VideoGenerationAspectId;
  scenes: VideoGenerationScene[] | null; created_at: string; completed_at: string | null;
};
type ScheduleRow = {
  id: string; video_generation_id: string; title: string; description: string;
  scheduled_at: string; timezone: string; youtube_privacy_status: YouTubePrivacyStatus;
  status: ScheduledPostStatus; error_message: string | null; published_at: string | null; created_at: string;
};
type TargetRow = {
  id: string; scheduled_post_id: string; platform: SocialPlatformId; social_account_id: string | null;
  status: ScheduledPostTargetStatus; external_post_id: string | null; external_url: string | null;
  error_message: string | null; settings: Json; published_at: string | null; attempt_count: number;
};

export type ScheduledPostTargetItem = {
  id: string; scheduledPostId: string; platform: SocialPlatformId; socialAccountId: string | null;
  status: ScheduledPostTargetStatus; externalPostId: string | null; externalUrl: string | null;
  errorMessage: string | null; settings: Json; publishedAt: string | null; attemptCount: number;
};
export type SchedulableVideo = {
  id: string; title: string; prompt: string; thumbnailUrl: string | null; videoUrl: string;
  durationSecs: number | null; aspect: VideoGenerationAspectId; completedAt: string | null;
};
export type ConnectedSocialAccount = {
  id: string; platform: SocialPlatformId; platformAccountId: string | null; displayName: string | null;
  email: string | null; picture: string | null; status: SocialAccountStatus; scopes: string[]; connectedAt: string;
};
export type ScheduledPostItem = {
  id: string; videoGenerationId: string; title: string; description: string; scheduledAt: string;
  timezone: string; privacyStatus: YouTubePrivacyStatus; status: ScheduledPostStatus;
  errorMessage: string | null; publishedAt: string | null; createdAt: string; targets: ScheduledPostTargetItem[];
};
export type SchedulePageData = {
  accounts: ConnectedSocialAccount[];
  availability: Record<SocialPlatformId, boolean>;
  videos: SchedulableVideo[];
  scheduledPosts: ScheduledPostItem[];
};
export type ScheduleTargetInput =
  | { platform: "youtube"; socialAccountId: string; settings: YouTubeTargetSettings }
  | { platform: "instagram"; socialAccountId: string; settings: InstagramTargetSettings }
  | { platform: "facebook"; socialAccountId: string; settings: FacebookTargetSettings }
  | { platform: "threads"; socialAccountId: string; settings: ThreadsTargetSettings }
  | { platform: "tiktok"; socialAccountId: string; settings: TikTokTargetSettings }
  | { platform: "x"; socialAccountId: string; settings: XTargetSettings };

function asRecord(value: Json): Record<string, Json | undefined> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}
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
  return { id: row.id, title: titleForVideo(row), prompt: row.prompt, thumbnailUrl: pickThumbnail(row.scenes),
    videoUrl: row.video_url, durationSecs: row.video_duration_secs, aspect: row.aspect, completedAt: row.completed_at };
}

export async function getSchedulePageData(): Promise<SchedulePageData> {
  const timer = startServerTimer("schedule/data");
  const { supabase, user } = await timer.step("auth", getRequestAuth);
  if (!user) return { accounts: [], availability: socialPlatformAvailability(), videos: [], scheduledPosts: [] };
  timer.setUser(user.id);
  const [accountsResult, videosResult, postsResult, targetsResult] = await timer.step("queries", () => Promise.all([
    socialAccountsDb.listSocialAccounts(supabase, user.id),
    videosDb.listSchedulableVideos(supabase, user.id),
    scheduleDb.listScheduledPosts(supabase, user.id),
    scheduleDb.listScheduledTargets(supabase, user.id),
  ]));
  const accounts = (accountsResult.data ?? []).map((account) => {
    const metadata = asRecord(account.metadata);
    return { id: account.id, platform: account.platform as SocialPlatformId,
      platformAccountId: account.platform_account_id, displayName: account.display_name,
      email: typeof metadata.email === "string" ? metadata.email : null,
      picture: typeof metadata.picture === "string" ? metadata.picture : null,
      status: account.status as SocialAccountStatus, scopes: account.scopes ?? [], connectedAt: account.created_at };
  });
  const videos = ((videosResult.data ?? []) as unknown as VideoRow[]).map(toVideo)
    .filter((video): video is SchedulableVideo => Boolean(video));
  const targetsByPost = new Map<string, ScheduledPostTargetItem[]>();
  for (const target of (targetsResult.data ?? []) as TargetRow[]) {
    const item = { id: target.id, scheduledPostId: target.scheduled_post_id, platform: target.platform,
      socialAccountId: target.social_account_id, status: target.status, externalPostId: target.external_post_id,
      externalUrl: target.external_url, errorMessage: target.error_message, settings: target.settings,
      publishedAt: target.published_at, attemptCount: target.attempt_count } satisfies ScheduledPostTargetItem;
    targetsByPost.set(target.scheduled_post_id, [...(targetsByPost.get(target.scheduled_post_id) ?? []), item]);
  }
  const scheduledPosts = ((postsResult.data ?? []) as unknown as ScheduleRow[]).map((post) => ({
    id: post.id, videoGenerationId: post.video_generation_id, title: post.title, description: post.description,
    scheduledAt: post.scheduled_at, timezone: post.timezone, privacyStatus: post.youtube_privacy_status,
    status: post.status, errorMessage: post.error_message, publishedAt: post.published_at,
    createdAt: post.created_at, targets: targetsByPost.get(post.id) ?? [],
  }));
  return { accounts, availability: socialPlatformAvailability(user.id), videos, scheduledPosts };
}

async function recomputePost(postId: string): Promise<void> {
  const supabase = await getRequestDb();
  await scheduleDb.recomputeScheduledPostStatus(supabase, { p_scheduled_post_id: postId });
}

export async function disconnectSocialAccount(accountId: string, platform: SocialPlatformId): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, user } = await getRequestAuth();
  if (!user) return { ok: false, error: "You must be signed in." };
  const { data, error: lookupError } = await socialAccountsDb.getOwnedSocialAccount(supabase, accountId, user.id, platform);
  if (lookupError) return { ok: false, error: lookupError.message };
  if (!data) return { ok: false, error: "Connected account was not found." };
  try {
    const account = data as SocialAccountRow;
    if (platform === "youtube") await revokeYouTubeConnection(account);
    if (platform === "instagram") await revokeInstagramConnection(account);
    if (platform === "facebook") {
      const { count, error: countError } = await socialAccountsDb.countOtherSocialAccounts(supabase, user.id, "facebook", accountId);
      if (countError) throw new Error(countError.message);
      if ((count ?? 0) === 0) await revokeFacebookConnection(account);
    }
    if (platform === "threads") await revokeThreadsConnection(account);
    if (platform === "tiktok") await revokeTikTokConnection(account);
    if (platform === "x") await revokeXConnection(account);
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not revoke access." };
  }
  const { data: affected } = await scheduleDb.listPostIdsForAccount(supabase, accountId, user.id);
  const { error: cancelError } = await scheduleDb.cancelTargetsForAccount(supabase, accountId, user.id);
  if (cancelError) return { ok: false, error: cancelError.message };
  const { error: clearError } = await scheduleDb.detachTargetsFromAccount(supabase, accountId, user.id,
    { social_account_id: null, external_post_id: null, external_url: null, metadata: {} });
  if (clearError) return { ok: false, error: clearError.message };
  const { error: deleteError } = await socialAccountsDb.deleteOwnedSocialAccount(supabase, accountId, user.id, platform);
  if (deleteError) return { ok: false, error: deleteError.message };
  await Promise.all(Array.from(new Set((affected ?? []).map((row) => row.scheduled_post_id))).map(recomputePost));
  revalidatePath("/dashboard/schedule-post");
  return { ok: true };
}

export async function cancelScheduledPost(postId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, user } = await getRequestAuth();
  if (!user) return { ok: false, error: "You must be signed in." };
  const { error } = await scheduleDb.cancelTargetsForPost(supabase, postId, user.id);
  if (error) return { ok: false, error: error.message };
  await recomputePost(postId);
  revalidatePath("/dashboard/schedule-post");
  return { ok: true };
}

export async function retryScheduledTarget(targetId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, user } = await getRequestAuth();
  if (!user) return { ok: false, error: "You must be signed in." };
  const { data, error } = await scheduleDb.retryFailedTarget(supabase, targetId, user.id);
  if (error || !data) return { ok: false, error: error?.message || "Failed target was not found." };
  await recomputePost(data.scheduled_post_id);
  revalidatePath("/dashboard/schedule-post");
  return { ok: true };
}

export async function getTikTokPostingOptions(accountId: string): Promise<{ ok: true; data: TikTokCreatorInfo } | { ok: false; error: string }> {
  const { supabase, user } = await getRequestAuth();
  if (!user) return { ok: false, error: "You must be signed in." };
  if (!isSocialPlatformEnabled("tiktok", user.id)) return { ok: false, error: "TikTok scheduling is not enabled for this account." };
  const { data } = await socialAccountsDb.getOwnedConnectedSocialAccount(supabase, accountId, user.id, "tiktok");
  if (!data) return { ok: false, error: "Connect TikTok before scheduling." };
  try {
    const accessToken = await getValidTikTokAccessToken(data as SocialAccountRow);
    return { ok: true, data: await queryTikTokCreatorInfo(accessToken) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not load TikTok options." };
  }
}

function validateTarget(target: ScheduleTargetInput): string | null {
  if (!target.socialAccountId) return `Choose a ${target.platform} account.`;
  if (target.platform === "youtube") {
    const title = target.settings.title.trim();
    if (title.length < 3 || title.length > 100) return "YouTube titles must be between 3 and 100 characters.";
    if (target.settings.description.length > 5000) return "YouTube descriptions must be 5,000 characters or less.";
  }
  if (target.platform === "instagram" && target.settings.caption.length > 2200) return "Instagram captions must be 2,200 characters or less.";
  if (target.platform === "facebook") {
    if (target.settings.title.length > 255) return "Facebook Reel titles must be 255 characters or less.";
    if (target.settings.description.length > 5000) return "Facebook Reel descriptions must be 5,000 characters or less.";
  }
  if (target.platform === "threads" && target.settings.text.length > 500) return "Threads text must be 500 characters or less.";
  if (target.platform === "x") {
    if (target.settings.text.length > 280) return "X post text must be 280 characters or less.";
    if (target.settings.madeWithAi !== true) return "X requires the AI-generated media disclosure for CreatVid videos.";
  }
  if (target.platform === "tiktok") {
    if (!target.settings.privacyLevel) return "Choose TikTok visibility.";
    if (target.settings.caption.length > 2200) return "TikTok captions must be 2,200 characters or less.";
    if (!target.settings.consentedAt || Number.isNaN(Date.parse(target.settings.consentedAt))) return "Confirm TikTok publishing consent.";
    if (target.settings.brandContent && target.settings.privacyLevel === "SELF_ONLY") return "TikTok branded content cannot use Only me visibility.";
  }
  return null;
}

export async function createScheduledPost(input: {
  videoGenerationId: string; scheduledAt: string; timezone: string; targets: ScheduleTargetInput[];
}): Promise<{ ok: true; postId: string } | { ok: false; error: string }> {
  const { supabase, user } = await getRequestAuth();
  if (!user) return { ok: false, error: "You must be signed in." };
  const scheduledAt = new Date(input.scheduledAt);
  if (Number.isNaN(scheduledAt.getTime())) return { ok: false, error: "Pick a valid publish time." };
  if (scheduledAt.getTime() < Date.now() + 2 * 60_000) return { ok: false, error: "Schedule at least 2 minutes from now." };
  if (input.targets.length < 1 || input.targets.length > 6) return { ok: false, error: "Choose at least one platform." };
  if (new Set(input.targets.map((target) => target.platform)).size !== input.targets.length) return { ok: false, error: "Choose at most one account per platform." };
  for (const target of input.targets) {
    if (!isSocialPlatformEnabled(target.platform, user.id)) return { ok: false, error: `${target.platform} scheduling is not enabled.` };
    const validationError = validateTarget(target);
    if (validationError) return { ok: false, error: validationError };
  }
  const { data: video } = await videosDb.getOwnedVideoForScheduling(supabase, input.videoGenerationId, user.id);
  if (!video || video.status !== "completed" || !video.video_url) return { ok: false, error: "Pick a completed rendered video." };
  if (input.targets.some((target) => target.platform === "facebook")) {
    if (video.aspect !== "9:16") return { ok: false, error: "Facebook Reels require a 9:16 video." };
    if (video.video_duration_secs && (video.video_duration_secs < 4 || video.video_duration_secs > 60)) {
      return { ok: false, error: "Facebook Reels must be between 4 and 60 seconds." };
    }
  }
  const tiktok = input.targets.find((target) => target.platform === "tiktok");
  if (tiktok?.platform === "tiktok") {
    const { data: account } = await socialAccountsDb.getOwnedConnectedSocialAccount(supabase, tiktok.socialAccountId, user.id, "tiktok");
    if (!account) return { ok: false, error: "Connect TikTok before scheduling." };
    try {
      const accessToken = await getValidTikTokAccessToken(account as SocialAccountRow);
      const creator = await queryTikTokCreatorInfo(accessToken);
      if (!creator.privacyLevelOptions.includes(tiktok.settings.privacyLevel)) {
        return { ok: false, error: "The selected TikTok visibility is no longer available." };
      }
      if (video.video_duration_secs && creator.maxVideoDurationSecs
        && video.video_duration_secs > creator.maxVideoDurationSecs) {
        return { ok: false, error: `This TikTok account allows videos up to ${creator.maxVideoDurationSecs} seconds.` };
      }
      if (tiktok.settings.allowComment && creator.commentDisabled) return { ok: false, error: "Comments are disabled for this TikTok account." };
      if (tiktok.settings.allowDuet && creator.duetDisabled) return { ok: false, error: "Duet is disabled for this TikTok account." };
      if (tiktok.settings.allowStitch && creator.stitchDisabled) return { ok: false, error: "Stitch is disabled for this TikTok account." };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Could not verify TikTok publishing options." };
    }
  }
  const youtube = input.targets.find((target) => target.platform === "youtube");
  const displayTitle = youtube?.platform === "youtube" ? youtube.settings.title.trim()
    : (video.title?.trim() || video.prompt.trim() || "Scheduled video").slice(0, 100);
  const description = youtube?.platform === "youtube" ? youtube.settings.description.trim() : "";
  const privacy = youtube?.platform === "youtube" ? youtube.settings.privacyStatus : "public";
  const targets: Json = input.targets.map((target) => ({
    platform: target.platform, socialAccountId: target.socialAccountId,
    settings: target.platform === "tiktok"
      ? { ...target.settings, consentedAt: new Date().toISOString(), isAigc: true }
      : target.platform === "x"
        ? { ...target.settings, madeWithAi: true }
        : target.settings,
  }));
  const { data: postId, error } = await scheduleDb.createScheduledPostWithTargets(supabase, {
    p_video_generation_id: input.videoGenerationId, p_title: displayTitle, p_description: description,
    // The UTC instant is the source of truth; the zone is a display label, normalised to a real IANA name.
    p_scheduled_at: scheduledAt.toISOString(), p_timezone: canonicalTimeZone(input.timezone),
    p_youtube_privacy_status: privacy, p_targets: targets,
  });
  if (error || !postId) return { ok: false, error: error?.message || "Could not create schedule." };
  revalidatePath("/dashboard/schedule-post");
  return { ok: true, postId };
}
