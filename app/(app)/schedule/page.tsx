import type { Metadata } from "next";
import type { SocialPlatformId } from "@/lib/types/database";
import { ScheduleView } from "./ScheduleView";
import type { ScheduleData } from "./types";

export const metadata: Metadata = { title: "Schedule" };

type Search = Promise<{ connect?: string; reason?: string; video?: string; at?: string; zone?: string; platforms?: string }>;

const NAMES: Record<string, string> = { youtube: "YouTube", tiktok: "TikTok", instagram: "Instagram", facebook: "Facebook", threads: "Threads" };

/** "?connect=…" from the OAuth callbacks, as a one-line notice. */
function connectNotice(connect?: string, reason?: string): { tone: "good" | "bad"; text: string } | null {
  if (!connect) return null;
  if (connect === "ok") return { tone: "good", text: "YouTube connected." };
  if (connect.endsWith("_ok")) return { tone: "good", text: `${NAMES[connect.slice(0, -3)] ?? "Channel"} connected.` };
  if (connect === "disabled") return { tone: "bad", text: "That platform isn't available on your account yet." };
  const why = reason && reason !== "invalid_state" ? reason.slice(0, 200) : "The sign-in window expired or was closed. Try again.";
  return { tone: "bad", text: `Couldn't connect. ${why}` };
}

const str = (v: unknown) => (typeof v === "string" && v ? v : null);

export default async function SchedulePage({ searchParams }: { searchParams: Search }) {
  const { connect, reason, video, at, zone, platforms } = await searchParams;
  const [{ requireStudioUser }, { getStudioD1 }, { userDb }, { r2PublicUrl }, { socialPlatformAvailability }, { finishedEpisodes }] = await Promise.all([
    import("@/lib/auth/session"),
    import("@/lib/db/runtime"),
    import("@/lib/db"),
    import("@/lib/studio/media"),
    import("@/lib/social/platforms"),
    import("@/lib/studio/make-store"),
  ]);
  const user = await requireStudioUser("/schedule");
  const d1 = await getStudioD1();
  const db = userDb(d1, user.id);
  const [accounts, videos, episodes, posts] = await Promise.all([db.social.accounts(), db.legacyVideos.latest(60), finishedEpisodes(d1, user.id, 60).catch(() => []), db.social.posts(300)]);

  const names = new Map(accounts.map((a) => [a.id, a.displayName]));
  const data: ScheduleData = {
    accounts: accounts.map((a) => ({
      id: a.id,
      platform: a.platform as SocialPlatformId,
      name: a.displayName || str(a.metadata?.email) || "Account",
      picture: str(a.metadata?.picture),
      status: a.status as ScheduleData["accounts"][number]["status"],
      connectedAt: a.createdAt,
    })),
    availability: socialPlatformAvailability(user.id),
    // Studio videos ("ep:<episode>") and Classic videos, newest first.
    videos: [
      ...episodes.flatMap((e) => {
        const src = r2PublicUrl(e.r2_key);
        return src ? [{ id: `ep:${e.id}`, title: e.title.trim() || "Untitled", src, aspect: e.aspect, durationSecs: e.duration_s, createdAt: e.created_at }] : [];
      }),
      ...videos.flatMap((v) => {
        const src = r2PublicUrl(v.videoKey);
        if (!src) return [];
        const title = v.title?.trim() || v.prompt.split("\n")[0]?.slice(0, 80) || "Untitled";
        return [{ id: v.id, title, src, aspect: v.aspect, durationSecs: v.durationSeconds, createdAt: v.createdAt }];
      }),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    posts: posts.map((p) => ({
      id: p.id,
      videoId: p.legacyVideoId ?? (p.episodeId ? `ep:${p.episodeId}` : null),
      title: p.title,
      description: p.description,
      scheduledAt: p.scheduledAt,
      timezone: p.timezone,
      status: p.status as ScheduleData["posts"][number]["status"],
      errorMessage: p.errorMessage,
      publishedAt: p.publishedAt,
      targets: p.targets.map((t) => ({
        id: t.id,
        platform: t.platform as SocialPlatformId,
        status: t.status as ScheduleData["posts"][number]["targets"][number]["status"],
        accountName: t.socialAccountId ? (names.get(t.socialAccountId) ?? null) : null,
        externalUrl: t.externalUrl,
        errorMessage: t.errorMessage,
        publishedAt: t.publishedAt,
      })),
    })),
  };

  const openVideoId = video && data.videos.some((v) => v.id === video) ? video : null;
  // R3: a series episode's Schedule button sends its next release slot and platforms.
  const prefill = openVideoId && at && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at) && zone && /^[A-Za-z_]+\/[A-Za-z_]+$/.test(zone) ? { at, zone, platforms: (platforms ?? "").split(",").filter(Boolean).slice(0, 5) } : null;
  return <ScheduleView data={data} notice={connectNotice(connect, reason)} openVideoId={openVideoId} prefill={prefill} />;
}
