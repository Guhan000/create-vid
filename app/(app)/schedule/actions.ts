"use server";

import { revalidatePath } from "next/cache";
import { fromD1, toD1 } from "@/lib/social/account-store";
import { revokeFacebookConnection } from "@/lib/social/facebook";
import { revokeInstagramConnection } from "@/lib/social/instagram";
import { isSocialPlatformEnabled } from "@/lib/social/platforms";
import { createScheduledPostD1, recomputeScheduledPostStatusD1 } from "@/lib/social/schedule-d1";
import { revokeThreadsConnection } from "@/lib/social/threads";
import { getValidTikTokAccessToken, queryTikTokCreatorInfo, revokeTikTokConnection, type TikTokCreatorInfo } from "@/lib/social/tiktok";
import { validateTarget, type ScheduleTargetInput } from "@/lib/social/validate";
import { revokeYouTubeConnection } from "@/lib/social/youtube";
import { canonicalTimeZone } from "@/lib/time/zone";
import type { ActionResult } from "./types";

async function session() {
  const [{ getStudioUser }, { getStudioD1 }, { userDb }] = await Promise.all([import("@/lib/auth/session"), import("@/lib/db/runtime"), import("@/lib/db")]);
  const user = await getStudioUser();
  if (!user) return null;
  const d1 = await getStudioD1();
  return { user, d1, db: userDb(d1, user.id) };
}

const fail = (error: unknown, fallback: string) => ({ ok: false as const, error: error instanceof Error ? error.message : fallback });

/** Revokes CreatVid's access at the provider, cancels its open posts, removes the account. */
export async function disconnectChannel(accountId: string): Promise<ActionResult> {
  const s = await session();
  if (!s) return { ok: false, error: "You must be signed in." };
  const row = await s.db.social.account(accountId);
  if (!row) return { ok: false, error: "Connected account was not found." };
  const account = fromD1(row);
  try {
    if (account.platform === "youtube") await revokeYouTubeConnection(account);
    if (account.platform === "instagram") await revokeInstagramConnection(account);
    // One Facebook login covers every Page: revoke only when the last Page goes.
    if (account.platform === "facebook" && (await s.db.social.countAccounts("facebook")) <= 1) await revokeFacebookConnection(account);
    if (account.platform === "threads") await revokeThreadsConnection(account);
    if (account.platform === "tiktok") await revokeTikTokConnection(account);
  } catch (error) {
    return fail(error, "Could not revoke access.");
  }
  const posts = await s.db.social.removeAccount(accountId);
  await Promise.all(posts.map((id) => recomputeScheduledPostStatusD1(s.d1, id)));
  revalidatePath("/schedule");
  return { ok: true };
}

export async function cancelPost(postId: string): Promise<ActionResult> {
  const s = await session();
  if (!s) return { ok: false, error: "You must be signed in." };
  if (!(await s.db.social.cancelPost(postId))) return { ok: false, error: "Post was not found." };
  await recomputeScheduledPostStatusD1(s.d1, postId);
  revalidatePath("/schedule");
  return { ok: true };
}

export async function retryTarget(targetId: string): Promise<ActionResult> {
  const s = await session();
  if (!s) return { ok: false, error: "You must be signed in." };
  const postId = await s.db.social.retryTarget(targetId);
  if (!postId) return { ok: false, error: "Failed target was not found." };
  await recomputeScheduledPostStatusD1(s.d1, postId);
  revalidatePath("/schedule");
  return { ok: true };
}

async function tiktokToken(s: NonNullable<Awaited<ReturnType<typeof session>>>, accountId: string) {
  const row = await s.db.social.account(accountId, "tiktok");
  if (!row || row.status !== "connected") throw new Error("Connect TikTok before scheduling.");
  return getValidTikTokAccessToken(fromD1(row), async (id, patch) => {
    await s.db.social.updateAccount(id, toD1(patch as never));
  });
}

/** Live creator options TikTok requires us to show before posting. */
export async function tiktokOptions(accountId: string): Promise<ActionResult<{ data: TikTokCreatorInfo }>> {
  const s = await session();
  if (!s) return { ok: false, error: "You must be signed in." };
  if (!isSocialPlatformEnabled("tiktok", s.user.id)) return { ok: false, error: "TikTok scheduling is not enabled for this account." };
  try {
    return { ok: true, data: await queryTikTokCreatorInfo(await tiktokToken(s, accountId)) };
  } catch (error) {
    return fail(error, "Could not load TikTok options.");
  }
}

export async function schedulePost(input: { videoId: string; scheduledAt: string; timezone: string; targets: ScheduleTargetInput[] }): Promise<ActionResult<{ postId: string }>> {
  const s = await session();
  if (!s) return { ok: false, error: "You must be signed in." };
  const at = new Date(input.scheduledAt);
  if (Number.isNaN(at.getTime())) return { ok: false, error: "Pick a valid publish time." };
  if (at.getTime() < Date.now() + 2 * 60_000) return { ok: false, error: "Schedule at least 2 minutes from now." };
  if (input.targets.length < 1) return { ok: false, error: "Choose at least one channel." };
  if (new Set(input.targets.map((t) => t.platform)).size !== input.targets.length) return { ok: false, error: "Choose one account per platform." };
  for (const t of input.targets) {
    if (t.platform === "x" || !isSocialPlatformEnabled(t.platform, s.user.id)) return { ok: false, error: `${t.platform} scheduling is not enabled.` };
    const invalid = validateTarget(t);
    if (invalid) return { ok: false, error: invalid };
  }

  // "ep:<id>" is a Studio episode's finished video; anything else is a Classic video.
  const episodeId = input.videoId.startsWith("ep:") ? input.videoId.slice(3) : null;
  let video: { id: string; title: string | null; prompt: string; aspect: string; durationSeconds: number | null } | null = null;
  if (episodeId) {
    const { finishedEpisode } = await import("@/lib/studio/make-store");
    const ep = /^[0-9a-f-]{36}$/i.test(episodeId) ? await finishedEpisode(s.d1, s.user.id, episodeId) : null;
    if (ep) video = { id: ep.id, title: ep.title, prompt: "", aspect: ep.aspect, durationSeconds: ep.duration_s === null ? null : Math.round(ep.duration_s) };
  } else {
    const legacy = await s.db.legacyVideos.get(input.videoId);
    if (legacy?.videoKey) video = legacy;
  }
  if (!video) return { ok: false, error: "Pick a finished video." };
  if (input.targets.some((t) => t.platform === "facebook")) {
    if (video.aspect !== "9:16") return { ok: false, error: "Facebook Reels need a 9:16 video." };
    if (video.durationSeconds && (video.durationSeconds < 4 || video.durationSeconds > 60)) return { ok: false, error: "Facebook Reels must be 4 to 60 seconds." };
  }

  const tiktok = input.targets.find((t) => t.platform === "tiktok");
  if (tiktok?.platform === "tiktok") {
    try {
      const creator = await queryTikTokCreatorInfo(await tiktokToken(s, tiktok.socialAccountId));
      if (!creator.privacyLevelOptions.includes(tiktok.settings.privacyLevel)) return { ok: false, error: "The selected TikTok visibility is no longer available." };
      if (video.durationSeconds && creator.maxVideoDurationSecs && video.durationSeconds > creator.maxVideoDurationSecs) {
        return { ok: false, error: `This TikTok account allows videos up to ${creator.maxVideoDurationSecs} seconds.` };
      }
      if (tiktok.settings.allowComment && creator.commentDisabled) return { ok: false, error: "Comments are off for this TikTok account." };
      if (tiktok.settings.allowDuet && creator.duetDisabled) return { ok: false, error: "Duet is off for this TikTok account." };
      if (tiktok.settings.allowStitch && creator.stitchDisabled) return { ok: false, error: "Stitch is off for this TikTok account." };
    } catch (error) {
      return fail(error, "Could not check TikTok publishing options.");
    }
  }

  const youtube = input.targets.find((t) => t.platform === "youtube");
  const fallbackTitle = (video.title?.trim() || video.prompt.trim() || "Scheduled video").slice(0, 100);
  try {
    const postId = await createScheduledPostD1(s.d1, s.user.id, {
      ...(episodeId ? { episodeId: video.id } : { legacyVideoId: video.id }),
      title: youtube?.platform === "youtube" ? youtube.settings.title.trim() : fallbackTitle,
      description: youtube?.platform === "youtube" ? youtube.settings.description.trim() : "",
      // The UTC instant is the source of truth; the zone is a display label.
      scheduledAt: at.toISOString(),
      timezone: canonicalTimeZone(input.timezone),
      youtubePrivacyStatus: youtube?.platform === "youtube" ? youtube.settings.privacyStatus : "public",
      targets: input.targets.map((t) => ({
        platform: t.platform,
        socialAccountId: t.socialAccountId,
        settings: t.platform === "tiktok" ? { ...t.settings, consentedAt: new Date().toISOString(), isAigc: true } : t.settings,
      })),
    });
    revalidatePath("/schedule");
    return { ok: true, postId };
  } catch (error) {
    return fail(error, "Could not schedule this post.");
  }
}
