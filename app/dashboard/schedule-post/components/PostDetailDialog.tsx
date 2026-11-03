"use client";

import { Button, buttonClasses } from "@/app/components/ui/Button";
import { Dialog, DialogClose } from "@/app/components/ui/Dialog";
import { canonicalTimeZone, formatInZone, sameWallClock, zoneLabel } from "@/lib/time/zone";
import { cn } from "@/lib/utils";
import { ExternalLink, RotateCcw, Trash2 } from "lucide-react";
import type { ConnectedSocialAccount, SchedulableVideo, ScheduledPostItem } from "../actions";
import {
  CANCELLABLE_STATUSES, PLATFORM_LABEL, PlatformTile, PostStatusBadge, PostThumb, TargetStatusBadge,
  formatDateTime, targetCopy, useViewerTimeZone,
} from "./schedule-ui";

export function PostDetailDialog({ post, video, accounts, pending, busyKey, onClose, onCancel, onRetry }: {
  post: ScheduledPostItem | null;
  video: SchedulableVideo | undefined;
  accounts: ConnectedSocialAccount[];
  pending: boolean;
  busyKey: string | null;
  onClose: () => void;
  onCancel: (id: string) => void;
  onRetry: (id: string) => void;
}): React.ReactElement {
  const cancellable = post ? CANCELLABLE_STATUSES.includes(post.status) : false;
  // All times read in the viewer's current zone (matching the calendar and history). The zone the
  // post was scheduled from is shown separately, with its original wall-clock time when it differs.
  const viewerZone = useViewerTimeZone() ?? "UTC";
  const show = (iso: string) => formatDateTime(iso, viewerZone);
  const scheduledAt = post ? new Date(post.scheduledAt) : null;
  const sourceZone = post ? canonicalTimeZone(post.timezone) : "UTC";
  const showSourceTime = scheduledAt !== null && !Number.isNaN(scheduledAt.getTime()) && !sameWallClock(sourceZone, viewerZone, scheduledAt);
  return <Dialog open={post !== null} onOpenChange={(open) => { if (!open) onClose(); }} size="lg"
    title={<span className="block break-words">{post?.title ?? ""}</span>}
    description={post ? `Scheduled for ${show(post.scheduledAt)}` : undefined}
    footer={post ? <>
      <DialogClose asChild><button type="button" className={buttonClasses({ variant: "ghost" })}>Close</button></DialogClose>
      {cancellable ? <Button variant="danger" icon={<Trash2 />} loading={pending && busyKey === `cancel:${post.id}`} disabled={pending}
        onClick={() => onCancel(post.id)}>Cancel remaining targets</Button> : null}
    </> : null}>
    {post ? <div className="space-y-5 pb-1">
      <div className="flex flex-col gap-4 sm:flex-row">
        {video ? <video src={video.videoUrl} poster={video.thumbnailUrl ?? undefined} controls muted playsInline preload="metadata"
          className="aspect-[9/16] w-32 shrink-0 rounded-md border border-cv-border bg-cv-bg-deep object-cover max-sm:mx-auto" />
          : <PostThumb video={undefined} className="aspect-[9/16] h-auto w-32 max-sm:mx-auto" />}
        <dl className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] content-start gap-x-4 gap-y-2 text-body">
          <dt className="text-cv-text-tertiary">Status</dt>
          <dd><PostStatusBadge status={post.status} /></dd>
          <dt className="text-cv-text-tertiary">Scheduled from</dt>
          <dd className="break-words text-cv-text-secondary">
            <span title={sourceZone}>{zoneLabel(sourceZone, scheduledAt ?? new Date())}</span>
            {showSourceTime && scheduledAt ? <span className="mt-0.5 block text-caption text-cv-text-tertiary">
              {formatInZone(scheduledAt, sourceZone)} there
            </span> : null}
          </dd>
          {post.publishedAt ? <><dt className="text-cv-text-tertiary">Published</dt><dd className="text-cv-text-primary">{show(post.publishedAt)}</dd></> : null}
          <dt className="text-cv-text-tertiary">Created</dt>
          <dd className="text-cv-text-secondary">{show(post.createdAt)}</dd>
          <dt className="text-cv-text-tertiary">Destinations</dt>
          <dd className="text-cv-text-secondary">{post.targets.length}</dd>
        </dl>
      </div>

      {post.description ? <div>
        <h3 className="text-label font-semibold text-cv-text-primary">Description</h3>
        <p className="mt-1.5 whitespace-pre-wrap break-words rounded-sm border border-cv-border bg-cv-bg-deep/50 p-3 text-body text-cv-text-secondary">{post.description}</p>
      </div> : null}

      {post.errorMessage ? <p role="alert" className="whitespace-pre-wrap break-words rounded-md border border-cv-danger/30 bg-cv-danger/8 p-3 text-body text-cv-danger">{post.errorMessage}</p> : null}

      <div>
        <h3 className="text-label font-semibold text-cv-text-primary">Destinations</h3>
        <ul className="mt-2 space-y-2">{post.targets.map((target) => {
          const account = accounts.find((item) => item.id === target.socialAccountId);
          const copy = targetCopy(target.settings);
          return <li key={target.id} className={cn("rounded-md border bg-cv-bg-card p-3", target.status === "failed" ? "border-cv-danger/30" : "border-cv-border")}>
            <div className="flex flex-wrap items-center gap-3">
              <PlatformTile platform={target.platform} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-cv-text-primary">{PLATFORM_LABEL[target.platform]}</p>
                <p className="truncate text-caption text-cv-text-tertiary" title={account?.displayName ?? undefined}>
                  {account ? account.displayName ?? "Connected account" : "Account no longer connected"}
                </p>
              </div>
              <TargetStatusBadge status={target.status} />
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-caption text-cv-text-tertiary">
              <span>Attempts: <span className="font-mono tabular-nums text-cv-text-secondary">{target.attemptCount}</span></span>
              {target.publishedAt ? <span>Published {show(target.publishedAt)}</span> : null}
              {target.externalPostId ? <span className="min-w-0 break-all">ID: <span className="font-mono text-cv-text-secondary">{target.externalPostId}</span></span> : null}
            </div>
            {copy.length > 0 ? <dl className="mt-3 space-y-2 rounded-sm border border-cv-border bg-cv-bg-deep/50 p-3">
              {copy.map((item) => <div key={item.label}>
                <dt className="text-caption text-cv-text-tertiary">{item.label}</dt>
                <dd className="mt-0.5 whitespace-pre-wrap break-words text-body text-cv-text-secondary">{item.value}</dd>
              </div>)}
            </dl> : null}
            {target.errorMessage ? <p className="mt-3 whitespace-pre-wrap break-words rounded-sm border border-cv-danger/30 bg-cv-danger/8 p-2.5 text-caption text-cv-danger">{target.errorMessage}</p> : null}
            {target.status === "failed" || target.externalUrl ? <div className="mt-3 flex flex-wrap gap-2">
              {target.status === "failed" ? <Button size="sm" variant="secondary" icon={<RotateCcw />} loading={pending && busyKey === `retry:${target.id}`}
                disabled={pending} onClick={() => onRetry(target.id)}>Retry {PLATFORM_LABEL[target.platform]}</Button> : null}
              {target.externalUrl ? <a href={target.externalUrl} target="_blank" rel="noreferrer" className={buttonClasses({ variant: "secondary", size: "sm" })}>
                <ExternalLink aria-hidden /> Open on {PLATFORM_LABEL[target.platform]}
              </a> : null}
            </div> : null}
          </li>;
        })}</ul>
      </div>
    </div> : null}
  </Dialog>;
}
