"use client";

import { IconButton, buttonClasses } from "@/app/components/ui/Button";
import { Dialog } from "@/app/components/ui/Dialog";
import { SegmentedControl } from "@/app/components/ui/SegmentedControl";
import { Tooltip } from "@/app/components/ui/Tooltip";
import { cn } from "@/lib/utils";
import { CalendarDays, ChevronLeft, ChevronRight, List } from "lucide-react";
import { zoneLabel } from "@/lib/time/zone";
import { useState } from "react";
import type { SchedulableVideo, ScheduledPostItem } from "../actions";
import {
  PLATFORM_LABEL, PlatformDot, PostStatusBadge, PostThumb, STATUS_LABEL, TARGET_STATUS_LABEL, VISIBLE_PLATFORMS,
  calendarDays, dayKey, formatDayHeading, formatTime, statusDotClass, useHydrated, useViewerTimeZone, type PostsByDay,
} from "./schedule-ui";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const CHIP_LIMIT = 2;

type View = "month" | "list";

const EMPTY: PostsByDay = new Map();

export function ScheduleCalendar({ month, postsByDay: allPostsByDay, videosById, onPrevious, onNext, onToday, onOpenPost }: {
  month: Date;
  postsByDay: PostsByDay;
  videosById: Map<string, SchedulableVideo>;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  onOpenPost: (id: string) => void;
}): React.ReactElement {
  const [view, setView] = useState<View>("month");
  const [openDay, setOpenDay] = useState<Date | null>(null);
  const hydrated = useHydrated();
  const viewerZone = useViewerTimeZone();
  const postsByDay = hydrated ? allPostsByDay : EMPTY;
  const days = calendarDays(month);
  const todayKey = hydrated ? dayKey(new Date()) : "";
  const monthLabel = month.toLocaleString("en-US", { month: "long", year: "numeric" });
  const now = new Date();
  const isCurrentMonth = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();

  const monthDays = days
    .filter((day) => day.getMonth() === month.getMonth())
    .map((day) => ({ day, posts: sortByTime(postsByDay.get(dayKey(day)) ?? []) }))
    .filter((entry) => entry.posts.length > 0);
  const monthPostCount = monthDays.reduce((total, entry) => total + entry.posts.length, 0);
  const openDayPosts = openDay ? sortByTime(postsByDay.get(dayKey(openDay)) ?? []) : [];

  return <section aria-labelledby="calendar-title" className="min-w-0 rounded-lg border border-cv-border bg-cv-bg-surface p-4 sm:p-6">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 id="calendar-title" className="text-section font-semibold text-cv-text-primary">Content calendar</h2>
        <p className="mt-1 text-body text-cv-text-secondary">
          <span className="font-semibold text-cv-text-primary">{monthLabel}</span>
          <span className="text-cv-text-tertiary"> · {monthPostCount === 0 ? "Nothing scheduled" : `${monthPostCount} ${monthPostCount === 1 ? "post" : "posts"}`}</span>
        </p>
        {/* Chip times are in the viewer's device zone; say which one, once. Client-only like the chips. */}
        <p className="mt-0.5 min-h-[1lh] text-caption text-cv-text-tertiary" title={viewerZone ?? undefined}>
          {viewerZone ? `Times in ${zoneLabel(viewerZone)}` : null}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl<View> size="sm" aria-label="Calendar view" value={view} onChange={setView} options={[
          { value: "month", label: <><CalendarDays aria-hidden className="size-3.5" />Month</> },
          { value: "list", label: <><List aria-hidden className="size-3.5" />List</> },
        ]} />
        <div className="flex items-center gap-1">
          <IconButton aria-label="Previous month" variant="secondary" size="sm" onClick={onPrevious}><ChevronLeft /></IconButton>
          <button type="button" onClick={onToday} disabled={hydrated && isCurrentMonth} className={buttonClasses({ variant: "secondary", size: "sm" })}>Today</button>
          <IconButton aria-label="Next month" variant="secondary" size="sm" onClick={onNext}><ChevronRight /></IconButton>
        </div>
      </div>
    </div>

    {view === "month" ? <div className="overflow-hidden rounded-md border border-cv-border">
      <div className="grid grid-cols-7 gap-px bg-cv-border">
        {WEEKDAYS.map((label) => <div key={label} className="bg-cv-bg-elevated py-2 text-center text-caption font-medium uppercase tracking-wide text-cv-text-tertiary">
          <span className="sm:hidden">{label.charAt(0)}</span><span className="max-sm:hidden">{label}</span>
        </div>)}
        {days.map((day) => {
          const key = dayKey(day);
          const posts = sortByTime(postsByDay.get(key) ?? []);
          const inMonth = day.getMonth() === month.getMonth();
          const isToday = key === todayKey;
          const hidden = posts.length - CHIP_LIMIT;
          return <div key={day.toISOString()} className={cn(
            "@container relative flex min-h-16 min-w-0 flex-col bg-cv-bg-surface p-1 sm:min-h-28 sm:p-1.5",
            !inMonth && "bg-cv-bg-deep/70",
            isToday && "bg-cv-accent-wash/40 shadow-[inset_0_0_0_1px_var(--cv-gold-muted)]",
          )}>
            <div className="flex items-center justify-between gap-1">
              <span className={cn(
                "flex size-6 items-center justify-center rounded-full font-mono text-caption tabular-nums",
                isToday ? "bg-cv-accent font-semibold text-cv-accent-ink" : inMonth ? "text-cv-text-secondary" : "text-cv-text-disabled",
              )}>{day.getDate()}</span>
              {isToday ? <span className="hidden text-caption font-semibold uppercase tracking-wide text-cv-accent @min-[6.5rem]:inline">Today</span> : null}
            </div>

            {/* Phones: one tap target per busy day, opening the full day list. */}
            {posts.length > 0 ? <button type="button" onClick={() => setOpenDay(day)} aria-label={`${posts.length} ${posts.length === 1 ? "post" : "posts"} on ${formatDayHeading(day)}`}
              className="mt-1 flex flex-1 flex-wrap content-start gap-1 rounded-xs p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent sm:hidden">
              {posts.slice(0, 4).map((post) => <span key={post.id} className={cn("size-1.5 rounded-full", statusDotClass(post.status))} />)}
              {posts.length > 4 ? <span className="text-caption leading-none text-cv-text-tertiary">+{posts.length - 4}</span> : null}
            </button> : null}

            <div className="mt-1.5 space-y-1 max-sm:hidden">
              {posts.slice(0, CHIP_LIMIT).map((post) => <EventChip key={post.id} post={post} onOpen={() => onOpenPost(post.id)} />)}
              {hidden > 0 ? <button type="button" onClick={() => setOpenDay(day)}
                className="w-full rounded-xs px-1.5 py-0.5 text-left text-caption font-medium text-cv-text-tertiary transition-colors duration-fast ease-cv hover:bg-white/5 hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent">
                +{hidden} more
              </button> : null}
            </div>
          </div>;
        })}
      </div>
    </div> : <AgendaList entries={monthDays} todayKey={todayKey} monthLabel={monthLabel} videosById={videosById} onOpenPost={onOpenPost} />}

    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-caption text-cv-text-tertiary">
      {VISIBLE_PLATFORMS.map((platform) => <span key={platform} className="inline-flex items-center gap-1.5"><PlatformDot platform={platform} />{PLATFORM_LABEL[platform]}</span>)}
    </div>

    <Dialog open={openDay !== null} onOpenChange={(open) => { if (!open) setOpenDay(null); }} size="md"
      title={openDay ? formatDayHeading(openDay) : ""}
      description={`${openDayPosts.length} ${openDayPosts.length === 1 ? "post" : "posts"} scheduled`}>
      <ul className="space-y-2">
        {openDayPosts.map((post) => <li key={post.id}>
          <PostRow post={post} video={videosById.get(post.videoGenerationId)} onOpen={() => { setOpenDay(null); onOpenPost(post.id); }} />
        </li>)}
      </ul>
    </Dialog>
  </section>;
}

function sortByTime(posts: ScheduledPostItem[]): ScheduledPostItem[] {
  return [...posts].sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
}

function ChipTooltip({ post }: { post: ScheduledPostItem }): React.ReactElement {
  return <span className="block">
    <span className="block break-words font-semibold">{post.title}</span>
    <span className="mt-0.5 block text-cv-text-secondary">{formatTime(post.scheduledAt)} · {STATUS_LABEL[post.status]}</span>
    <span className="mt-1 block space-y-0.5">
      {post.targets.map((target) => <span key={target.id} className="flex items-center gap-1.5 text-cv-text-secondary">
        <PlatformDot platform={target.platform} className="size-1.5" />{PLATFORM_LABEL[target.platform]} · {TARGET_STATUS_LABEL[target.status]}
      </span>)}
    </span>
  </span>;
}

function EventChip({ post, onOpen }: { post: ScheduledPostItem; onOpen: () => void }): React.ReactElement {
  return <Tooltip content={<ChipTooltip post={post} />}>
    <button type="button" onClick={onOpen} aria-label={`${post.title}, ${formatTime(post.scheduledAt)}, ${STATUS_LABEL[post.status]}`}
      className={cn(
        "flex w-full min-w-0 flex-col gap-0.5 rounded-xs border bg-cv-bg-card px-1.5 py-1 text-left text-caption transition-colors duration-fast ease-cv",
        "hover:border-cv-border-strong hover:bg-cv-bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
        post.status === "failed" ? "border-cv-danger/30" : post.status === "published" ? "border-cv-success/25" : "border-cv-border",
        post.status === "cancelled" && "opacity-60",
      )}>
      <span className="flex min-w-0 items-center gap-1.5">
        <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", statusDotClass(post.status))} />
        <span className="truncate font-mono tabular-nums text-cv-text-tertiary">{formatTime(post.scheduledAt)}</span>
        <span className="ml-auto hidden shrink-0 items-center gap-0.5 @min-[6rem]:flex">
          {post.targets.map((target) => <PlatformDot key={target.id} platform={target.platform} className="size-1.5" />)}
        </span>
      </span>
      <span className={cn("hidden truncate text-cv-text-secondary @min-[5rem]:block", post.status === "cancelled" && "line-through")}>{post.title}</span>
    </button>
  </Tooltip>;
}

/** A tappable post row used in the day popup and the list view. */
export function PostRow({ post, video, onOpen }: { post: ScheduledPostItem; video: SchedulableVideo | undefined; onOpen: () => void }): React.ReactElement {
  return <button type="button" onClick={onOpen}
    className="flex w-full min-w-0 items-center gap-3 rounded-md border border-cv-border bg-cv-bg-card p-2.5 text-left transition-colors duration-fast ease-cv hover:border-cv-border-strong hover:bg-cv-bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent">
    <PostThumb video={video} className="h-12 w-9" />
    <span className="min-w-0 flex-1">
      <span className="block truncate font-semibold text-cv-text-primary" title={post.title}>{post.title}</span>
      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-cv-text-tertiary">
        <span className="font-mono tabular-nums">{formatTime(post.scheduledAt)}</span>
        <span className="flex items-center gap-1">{post.targets.map((target) => <PlatformDot key={target.id} platform={target.platform} />)}</span>
      </span>
    </span>
    <PostStatusBadge status={post.status} />
  </button>;
}

function AgendaList({ entries, todayKey, monthLabel, videosById, onOpenPost }: {
  entries: { day: Date; posts: ScheduledPostItem[] }[];
  todayKey: string;
  monthLabel: string;
  videosById: Map<string, SchedulableVideo>;
  onOpenPost: (id: string) => void;
}): React.ReactElement {
  if (entries.length === 0) {
    return <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-cv-border-strong px-4 py-12 text-center">
      <CalendarDays aria-hidden className="size-5 text-cv-text-tertiary" />
      <p className="text-body text-cv-text-secondary">Nothing scheduled in {monthLabel}.</p>
    </div>;
  }
  return <ol className="space-y-5">
    {entries.map(({ day, posts }) => {
      const isToday = dayKey(day) === todayKey;
      return <li key={day.toISOString()}>
        <h3 className="mb-2 flex items-center gap-2 text-label font-semibold text-cv-text-secondary">
          {formatDayHeading(day)}
          {isToday ? <span className="rounded-full bg-cv-accent px-2 text-caption font-semibold text-cv-accent-ink">Today</span> : null}
          <span className="font-mono text-caption font-normal tabular-nums text-cv-text-tertiary">{posts.length}</span>
        </h3>
        <ul className="space-y-2">
          {posts.map((post) => <li key={post.id}><PostRow post={post} video={videosById.get(post.videoGenerationId)} onOpen={() => onOpenPost(post.id)} /></li>)}
        </ul>
      </li>;
    })}
  </ol>;
}
