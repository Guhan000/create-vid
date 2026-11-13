"use client";

import { FacebookIcon, ThreadsIcon, TikTokIcon, XIcon } from "@/app/components/icons/BrandIcons";
import { Badge, type BadgeTone } from "@/app/components/ui/Badge";
import type { Json, ScheduledPostStatus, ScheduledPostTargetStatus, SocialPlatformId } from "@/lib/types/database";
import { cn } from "@/lib/utils";
import { Film, Instagram, Youtube } from "lucide-react";
import { browserTimeZone, formatInZone } from "@/lib/time/zone";
import { useSyncExternalStore } from "react";
import type { SchedulableVideo, ScheduledPostItem } from "../actions";

// The five live platforms. X publishing code remains, but X is not offered
// (lib/social/platforms.ts keeps it off). Mirrors CREATVID.publishTo in lib/content/competitors.ts.
export const VISIBLE_PLATFORMS: SocialPlatformId[] = ["youtube", "instagram", "facebook", "threads", "tiktok"];
export const PLATFORM_LABEL: Record<SocialPlatformId, string> = {
  youtube: "YouTube", instagram: "Instagram", facebook: "Facebook", threads: "Threads", tiktok: "TikTok", x: "X",
};
/** What a platform needs before it can connect, shown until an account is connected. */
export const CONNECT_HINT: Partial<Record<SocialPlatformId, string>> = {
  instagram: "Business or Creator account",
  facebook: "Posts to a Page you manage",
};
export const PLATFORM_DOT: Record<SocialPlatformId, string> = {
  youtube: "bg-cv-channel-youtube", instagram: "bg-cv-channel-instagram", facebook: "bg-cv-channel-facebook",
  threads: "bg-cv-text-primary", tiktok: "bg-cv-channel-tiktok", x: "bg-cv-text-primary",
};
export const PLATFORM_TEXT: Record<SocialPlatformId, string> = {
  youtube: "text-cv-channel-youtube", instagram: "text-cv-channel-instagram", facebook: "text-cv-channel-facebook",
  threads: "text-cv-text-primary", tiktok: "text-cv-channel-tiktok", x: "text-cv-text-primary",
};
export const STATUS_LABEL = {
  scheduled: "Scheduled", queued: "Queued", uploading: "Processing", published: "Published",
  partially_published: "Partially published", failed: "Failed", cancelled: "Cancelled",
} as const;
export const TARGET_STATUS_LABEL = {
  pending: "Scheduled", queued: "Queued", uploading: "Processing", scheduled: "Scheduled",
  published: "Published", failed: "Failed", cancelled: "Cancelled",
} as const;

const STATUS_TONE: Record<ScheduledPostStatus, BadgeTone> = {
  scheduled: "running", queued: "idle", uploading: "running", published: "success",
  partially_published: "warning", failed: "danger", cancelled: "idle",
};
const TARGET_STATUS_TONE: Record<ScheduledPostTargetStatus, BadgeTone> = {
  pending: "running", queued: "idle", uploading: "running", scheduled: "running",
  published: "success", failed: "danger", cancelled: "idle",
};
/** Dot/edge colour for compact status marks (calendar chips, target chips). */
const TONE_DOT: Record<BadgeTone, string> = {
  success: "bg-cv-success", danger: "bg-cv-danger", warning: "bg-cv-warning", info: "bg-cv-info",
  running: "bg-cv-accent", idle: "bg-cv-text-tertiary",
};

/** Mirrors the cancel button condition in the history list (display-only helper). */
export const CANCELLABLE_STATUSES: ScheduledPostStatus[] = ["scheduled", "queued", "failed"];
export const UPCOMING_STATUSES: ScheduledPostStatus[] = ["scheduled", "queued", "uploading"];
/** Target statuses the cancel / disconnect actions stop (mirrors the server filter, for confirm copy only). */
export const STOPPABLE_TARGET_STATUSES: ScheduledPostTargetStatus[] = ["pending", "queued", "scheduled", "failed"];

export function platformIcon(platform: SocialPlatformId, className = "size-5"): React.ReactNode {
  if (platform === "youtube") return <Youtube aria-hidden className={className} />;
  if (platform === "instagram") return <Instagram aria-hidden className={className} />;
  if (platform === "facebook") return <FacebookIcon className={className} />;
  if (platform === "threads") return <ThreadsIcon className={className} />;
  if (platform === "tiktok") return <TikTokIcon className={className} />;
  return <XIcon className={className} />;
}

/** "Nov 4, 2026, 9:00 PM GMT+5:30" / "… EST" — always names the zone it is shown in. */
export function formatDateTime(iso: string, timeZone: string): string {
  return formatInZone(iso, timeZone);
}
/** Calendar chip time in the viewer's zone; the calendar header names that zone once. */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}
export function formatDayHeading(date: Date): string {
  return date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}
export function calendarDays(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start); day.setDate(start.getDate() + index); return day;
  });
}

export function statusDotClass(status: ScheduledPostStatus): string {
  return TONE_DOT[STATUS_TONE[status]];
}
export function targetStatusDotClass(status: ScheduledPostTargetStatus): string {
  return TONE_DOT[TARGET_STATUS_TONE[status]];
}

export function PostStatusBadge({ status, className }: { status: ScheduledPostStatus; className?: string }): React.ReactElement {
  return <Badge tone={STATUS_TONE[status]} className={className}>{STATUS_LABEL[status]}</Badge>;
}
export function TargetStatusBadge({ status, className }: { status: ScheduledPostTargetStatus; className?: string }): React.ReactElement {
  return <Badge tone={TARGET_STATUS_TONE[status]} className={className}>{TARGET_STATUS_LABEL[status]}</Badge>;
}

export function PlatformDot({ platform, className }: { platform: SocialPlatformId; className?: string }): React.ReactElement {
  return <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-full", PLATFORM_DOT[platform], className)} />;
}

/** Brand glyph on a quiet tile — the only place channel colour is used at icon size. */
export function PlatformTile({ platform, size = "md" }: { platform: SocialPlatformId; size?: "sm" | "md" }): React.ReactElement {
  return (
    <span className={cn(
      "flex shrink-0 items-center justify-center rounded-md border border-cv-border bg-white/5",
      size === "sm" ? "size-7" : "size-10",
      PLATFORM_TEXT[platform],
    )}>
      {platformIcon(platform, size === "sm" ? "size-3.5" : "size-5")}
    </span>
  );
}

/** Poster frame for a scheduled post, falling back to a neutral tile when the render is not in the recent-videos list. */
export function PostThumb({ video, className }: { video: SchedulableVideo | undefined; className?: string }): React.ReactElement {
  return (
    <span className={cn("relative flex shrink-0 items-center justify-center overflow-hidden rounded-sm border border-cv-border bg-cv-bg-deep text-cv-text-tertiary", className)}>
      {video?.thumbnailUrl ? (
        // Scene images live on R2 / provider hosts that are not routed through next/image.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={video.thumbnailUrl} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      ) : <Film aria-hidden className="size-4" />}
    </span>
  );
}

/** Reads the human-entered copy out of a target's stored settings for display. */
export function targetCopy(settings: Json): { label: string; value: string }[] {
  if (typeof settings !== "object" || settings === null || Array.isArray(settings)) return [];
  const fields: [string, string][] = [["title", "Title"], ["caption", "Caption"], ["text", "Post text"], ["description", "Description"]];
  const output: { label: string; value: string }[] = [];
  for (const [key, label] of fields) {
    const value = settings[key];
    if (typeof value === "string" && value.trim()) output.push({ label, value });
  }
  const privacy = settings.privacyLevel ?? settings.privacyStatus;
  if (typeof privacy === "string" && privacy) output.push({ label: "Visibility", value: privacy.replaceAll("_", " ").toLowerCase() });
  return output;
}

export type PostsByDay = Map<string, ScheduledPostItem[]>;

const noopSubscribe = () => () => {};
/**
 * False during SSR and the hydration pass, true afterwards. Calendar placement depends on the
 * viewer's timezone, which the server cannot know, so day-bucketed content renders client-side only.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

/**
 * The viewer's device timezone (e.g. "Asia/Kolkata", "America/New_York"), or null during SSR and
 * hydration. Every schedule time is shown in this zone so the calendar, history and detail views agree.
 */
export function useViewerTimeZone(): string | null {
  return useSyncExternalStore(noopSubscribe, browserTimeZone, () => null);
}
