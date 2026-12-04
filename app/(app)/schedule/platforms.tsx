"use client";

import { FacebookLogo, type Icon, InstagramLogo, ThreadsLogo, TiktokLogo, YoutubeLogo } from "@phosphor-icons/react";
import type { ScheduledPostStatus, ScheduledPostTargetStatus, SocialPlatformId } from "@/lib/types/database";

export type Platform = Exclude<SocialPlatformId, "x">;

/** Offered destinations, in display order. X stays off. */
export const PLATFORMS: { id: Platform; label: string; icon: Icon; color: string; hint: string }[] = [
  { id: "youtube", label: "YouTube", icon: YoutubeLogo, color: "#FF3B3B", hint: "Shorts" },
  { id: "tiktok", label: "TikTok", icon: TiktokLogo, color: "#F4F4F5", hint: "Videos" },
  { id: "instagram", label: "Instagram", icon: InstagramLogo, color: "#F0598B", hint: "Reels" },
  { id: "facebook", label: "Facebook", icon: FacebookLogo, color: "#4C8DFF", hint: "Page Reels" },
  { id: "threads", label: "Threads", icon: ThreadsLogo, color: "#F4F4F5", hint: "Video posts" },
];

export const platformOf = (id: string) => PLATFORMS.find((p) => p.id === id);

export function PlatformIcon({ platform, size = 18 }: { platform: string; size?: number }) {
  const p = platformOf(platform);
  if (!p) return null;
  const I = p.icon;
  return <I size={size} weight="fill" style={{ color: p.color }} aria-label={p.label} className="flex-none" />;
}

type Status = ScheduledPostStatus | ScheduledPostTargetStatus;

const STATUS: Record<Status, { label: string; tone: "muted" | "gold" | "good" | "bad" }> = {
  pending: { label: "Scheduled", tone: "muted" },
  scheduled: { label: "Scheduled", tone: "muted" },
  queued: { label: "Queued", tone: "gold" },
  uploading: { label: "Uploading", tone: "gold" },
  published: { label: "Published", tone: "good" },
  partially_published: { label: "Partly published", tone: "gold" },
  failed: { label: "Failed", tone: "bad" },
  cancelled: { label: "Cancelled", tone: "muted" },
};

const TONE = {
  muted: "border-st-line bg-st-hover text-st-text-2",
  gold: "border-st-gold/25 bg-st-gold-soft text-st-gold",
  good: "border-st-success/25 bg-st-success/10 text-st-success",
  bad: "border-st-danger/25 bg-st-danger/10 text-st-danger",
};

export function StatusBadge({ status }: { status: Status }) {
  const s = STATUS[status] ?? STATUS.scheduled;
  return (
    <span className={`inline-flex h-6 flex-none items-center gap-1.5 rounded-full border px-2 text-[11.5px] ${TONE[s.tone]}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {s.label}
    </span>
  );
}

export const UPCOMING: ScheduledPostStatus[] = ["scheduled", "queued", "uploading"];
