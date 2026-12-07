import type { ScheduledPostStatus, ScheduledPostTargetStatus, SocialAccountStatus, SocialPlatformId } from "@/lib/types/database";

/** Data the schedule screen gets from the server (no tokens). */
export type ChannelAccount = {
  id: string;
  platform: SocialPlatformId;
  name: string;
  picture: string | null;
  status: SocialAccountStatus;
  connectedAt: string;
};
export type ScheduleVideo = { id: string; title: string; src: string; aspect: string; durationSecs: number | null; createdAt: string };
export type ScheduleTarget = {
  id: string;
  platform: SocialPlatformId;
  status: ScheduledPostTargetStatus;
  accountName: string | null;
  externalUrl: string | null;
  errorMessage: string | null;
  publishedAt: string | null;
};
export type SchedulePost = {
  id: string;
  videoId: string | null;
  title: string;
  description: string;
  scheduledAt: string;
  timezone: string;
  status: ScheduledPostStatus;
  errorMessage: string | null;
  publishedAt: string | null;
  targets: ScheduleTarget[];
};
export type ScheduleData = {
  accounts: ChannelAccount[];
  availability: Record<SocialPlatformId, boolean>;
  videos: ScheduleVideo[];
  posts: SchedulePost[];
};
/** A series episode's suggested post (R3 · C5): the next free release slot as a wall time in `zone`, and the series' platforms. */
export type SchedulePrefill = { at: string; zone: string; platforms: string[] };
export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };
