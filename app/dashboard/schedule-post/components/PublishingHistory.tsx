"use client";

import { SegmentedControl } from "@/app/components/ui/SegmentedControl";
import { Spinner } from "@/app/components/ui/Spinner";
import { Tooltip } from "@/app/components/ui/Tooltip";
import { cn } from "@/lib/utils";
import { ExternalLink, History as HistoryIcon, RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import type { SchedulableVideo, ScheduledPostItem } from "../actions";
import {
  CANCELLABLE_STATUSES, PLATFORM_LABEL, PlatformDot, PostStatusBadge, PostThumb, TARGET_STATUS_LABEL, UPCOMING_STATUSES,
  formatDateTime, targetStatusDotClass, useViewerTimeZone,
} from "./schedule-ui";

type Filter = "all" | "upcoming" | "published" | "attention";

const FILTERS: Record<Filter, (post: ScheduledPostItem) => boolean> = {
  all: () => true,
  upcoming: (post) => UPCOMING_STATUSES.includes(post.status),
  published: (post) => post.status === "published" || post.status === "partially_published",
  attention: (post) => post.status === "failed" || post.status === "partially_published",
};
const EMPTY_COPY: Record<Filter, string> = {
  all: "No scheduled posts yet.",
  upcoming: "Nothing waiting to publish.",
  published: "Nothing has been published yet.",
  attention: "No failed destinations. Nice.",
};

export function PublishingHistory({ posts, videosById, pending, busyKey, onCancel, onRetry, onOpenPost }: {
  posts: ScheduledPostItem[];
  videosById: Map<string, SchedulableVideo>;
  pending: boolean;
  busyKey: string | null;
  onCancel: (id: string) => void;
  onRetry: (id: string) => void;
  onOpenPost: (id: string) => void;
}): React.ReactElement {
  const [filter, setFilter] = useState<Filter>("all");
  const viewerZone = useViewerTimeZone();
  const count = (key: Filter) => posts.filter(FILTERS[key]).length;
  const time = (post: ScheduledPostItem) => new Date(post.scheduledAt).getTime();
  // Upcoming reads soonest-first; everything else reads newest-first like a log.
  const visible = posts.filter(FILTERS[filter])
    .sort((a, b) => filter === "upcoming" ? time(a) - time(b) : time(b) - time(a));

  return <section aria-labelledby="history-title" className="flex min-w-0 flex-col self-start rounded-lg border border-cv-border bg-cv-bg-surface p-4 sm:p-6">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 id="history-title" className="text-section font-semibold text-cv-text-primary">Publishing history</h2>
        <p className="mt-1 text-body text-cv-text-secondary">Every destination is tracked independently.</p>
      </div>
      {pending ? <Spinner label="Updating" className="mt-1.5 text-cv-text-tertiary" /> : null}
    </div>
    <div className="cv-scroll-fade-x mt-4 max-w-full">
      <SegmentedControl<Filter> size="sm" aria-label="Filter publishing history" value={filter} onChange={setFilter} options={[
        { value: "all", label: <>All <Count n={count("all")} /></> },
        { value: "upcoming", label: <>Upcoming <Count n={count("upcoming")} /></> },
        { value: "published", label: <>Published <Count n={count("published")} /></> },
        { value: "attention", label: <>Failed <Count n={count("attention")} /></> },
      ]} />
    </div>

    <div aria-busy={pending || undefined} className={cn("cv-scrollbar-dashboard -mx-1 mt-4 px-1 transition-opacity duration-fast ease-cv xl:max-h-[min(32rem,60dvh)] xl:overflow-y-auto xl:overscroll-contain", pending && "opacity-60")}>
      {visible.length === 0 ? <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-cv-border-strong px-4 py-10 text-center">
        <HistoryIcon aria-hidden className="size-5 text-cv-text-tertiary" />
        <p className="text-body text-cv-text-secondary">{EMPTY_COPY[filter]}</p>
      </div> : <ul className="space-y-3 pb-1">{visible.map((post) => <li key={post.id}>
        <HistoryItem post={post} video={videosById.get(post.videoGenerationId)} viewerZone={viewerZone} pending={pending} busyKey={busyKey}
          onCancel={onCancel} onRetry={onRetry} onOpen={() => onOpenPost(post.id)} />
      </li>)}</ul>}
    </div>
    {visible.length > 0 ? <p className="mt-3 border-t border-cv-border pt-3 text-caption text-cv-text-tertiary">
      <span className="font-mono tabular-nums text-cv-text-secondary">{visible.length}</span> {visible.length === 1 ? "post" : "posts"}{visible.length > 3 ? " · scroll for more" : ""}
    </p> : null}
  </section>;
}

function Count({ n }: { n: number }): React.ReactElement {
  return <span className="font-mono tabular-nums text-cv-text-tertiary">{n}</span>;
}

function HistoryItem({ post, video, viewerZone, pending, busyKey, onCancel, onRetry, onOpen }: {
  post: ScheduledPostItem; video: SchedulableVideo | undefined; viewerZone: string | null; pending: boolean; busyKey: string | null;
  onCancel: (id: string) => void; onRetry: (id: string) => void; onOpen: () => void;
}): React.ReactElement {
  const cancelling = pending && busyKey === `cancel:${post.id}`;
  const firstError = post.errorMessage ?? post.targets.find((target) => target.errorMessage)?.errorMessage ?? null;
  return <article className={cn(
    "rounded-lg border bg-cv-bg-card p-3 transition-colors duration-fast ease-cv hover:border-cv-border-strong",
    post.status === "failed" ? "border-cv-danger/25" : "border-cv-border",
  )}>
    <div className="flex items-start gap-3">
      <button type="button" onClick={onOpen} aria-label={`View details for ${post.title}`}
        className="flex min-w-0 flex-1 items-start gap-3 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent">
        <PostThumb video={video} className="h-14 w-10" />
        <span className="min-w-0 flex-1">
          <Tooltip content={<span className="block break-words">{post.title}</span>}>
            <span className={cn("block truncate font-semibold text-cv-text-primary", post.status === "cancelled" && "text-cv-text-secondary line-through")}>{post.title}</span>
          </Tooltip>
          {/* Shown in the viewer's zone, so it renders after hydration (the server cannot know that zone). */}
          <span className="mt-0.5 block truncate text-caption text-cv-text-tertiary">{viewerZone ? formatDateTime(post.scheduledAt, viewerZone) : "\u00a0"}</span>
          <PostStatusBadge status={post.status} className="mt-1.5" />
        </span>
      </button>
      {CANCELLABLE_STATUSES.includes(post.status) ? <Tooltip content="Cancel remaining targets">
        <button type="button" disabled={pending} onClick={() => onCancel(post.id)} aria-label="Cancel remaining targets"
          className="cv-hit relative flex size-8 shrink-0 items-center justify-center rounded-sm text-cv-text-tertiary transition-colors duration-fast ease-cv hover:bg-cv-danger/10 hover:text-cv-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent disabled:opacity-45">
          {cancelling ? <Spinner className="size-3.5" /> : <Trash2 aria-hidden className="size-4" />}
        </button>
      </Tooltip> : null}
    </div>

    <ul className="mt-3 flex flex-wrap gap-1.5">{post.targets.map((target) => {
      const retrying = pending && busyKey === `retry:${target.id}`;
      return <li key={target.id} className={cn(
        "flex min-w-0 max-w-full items-center gap-1.5 rounded-full border py-0.5 pl-2 pr-1 text-caption",
        target.status === "failed" ? "border-cv-danger/30 bg-cv-danger/8" : "border-cv-border bg-cv-bg-deep/50",
      )}>
        <Tooltip content={<span className="block break-words">
          <span className="block font-semibold">{PLATFORM_LABEL[target.platform]} · {TARGET_STATUS_LABEL[target.status]}</span>
          {target.errorMessage ? <span className="mt-0.5 block text-cv-danger">{target.errorMessage}</span> : null}
          {target.attemptCount > 1 ? <span className="mt-0.5 block text-cv-text-secondary">{target.attemptCount} attempts</span> : null}
        </span>}>
          <span tabIndex={0} className="flex min-w-0 items-center gap-1.5 rounded-xs pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent">
            <PlatformDot platform={target.platform} />
            <span className="truncate text-cv-text-secondary">{PLATFORM_LABEL[target.platform]}</span>
            <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", targetStatusDotClass(target.status))} />
            <span className={cn("shrink-0", target.status === "failed" ? "text-cv-danger" : "text-cv-text-tertiary")}>{TARGET_STATUS_LABEL[target.status]}</span>
          </span>
        </Tooltip>
        {target.status === "failed" ? <Tooltip content="Retry target">
          <button type="button" disabled={pending} onClick={() => onRetry(target.id)} aria-label={`Retry ${PLATFORM_LABEL[target.platform]}`}
            className="cv-hit relative flex size-5 shrink-0 items-center justify-center rounded-full text-cv-accent transition-colors pointer-coarse:size-7 duration-fast ease-cv hover:bg-cv-accent-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent disabled:opacity-45">
            {retrying ? <Spinner className="size-3" /> : <RotateCcw aria-hidden className="size-3" />}
          </button>
        </Tooltip> : null}
        {target.externalUrl ? <Tooltip content={`Open on ${PLATFORM_LABEL[target.platform]}`}>
          <a href={target.externalUrl} target="_blank" rel="noreferrer" aria-label={`Open on ${PLATFORM_LABEL[target.platform]}`}
            className="cv-hit relative flex size-5 shrink-0 items-center justify-center rounded-full text-cv-text-tertiary transition-colors pointer-coarse:size-7 duration-fast ease-cv hover:bg-white/8 hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent">
            <ExternalLink aria-hidden className="size-3" />
          </a>
        </Tooltip> : null}
      </li>;
    })}</ul>
    {firstError ? <button type="button" onClick={onOpen} className="mt-2 block w-full rounded-xs text-left text-caption text-cv-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent">
      <span className="line-clamp-2 break-words">{firstError}</span>
      <span className="mt-0.5 block text-cv-text-tertiary underline-offset-2 hover:underline">View full details</span>
    </button> : null}
  </article>;
}
