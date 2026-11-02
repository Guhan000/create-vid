"use client";

import { Badge, type BadgeTone } from "@/app/components/ui/Badge";
import type { VideoGenerationFamilyId, VideoGenerationStatus } from "@/lib/types/database";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { modeMeta } from "./modes";

const statusBadge: Record<VideoGenerationStatus, { tone: BadgeTone; label: string }> = {
  completed: { tone: "success", label: "Ready" },
  running: { tone: "running", label: "Generating" },
  failed: { tone: "danger", label: "Failed" },
};

const aspectClass = { "9:16": "aspect-[9/16]", "16:9": "aspect-video", "1:1": "aspect-square" } as const;

export function formatDuration(seconds: number | null | undefined): string | null {
  if (seconds == null || !Number.isFinite(seconds)) return null;
  const total = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * Project thumbnail: media (radius lg) with status top-left and mono duration
 * bottom-right, title + meta below. Hover plays the video muted when one exists.
 * With no thumbnail image (e.g. an AI Clip made without a start frame), a
 * finished video shows its own frame as the poster, loaded once the tile is
 * near the viewport. Otherwise falls back to the mode gradient.
 */
export function VideoTile({
  href,
  onOpen,
  highlight = false,
  title,
  meta,
  note,
  status,
  statusLabel,
  family,
  thumbnailUrl,
  videoUrl,
  durationSecs,
  aspect = "9:16",
  actions,
  className,
}: {
  href?: string;
  /** Click handler for the media (e.g. open playback). Ignored when `href` is set. */
  onOpen?: () => void;
  /** Briefly ring a just-created tile. */
  highlight?: boolean;
  title: string;
  /** e.g. "Faceless · 2h ago" */
  meta?: React.ReactNode;
  /** Danger-colored line under meta, e.g. a failure reason. */
  note?: string | null;
  status: VideoGenerationStatus;
  /** Override badge text, e.g. current pipeline stage "Voice". */
  statusLabel?: string;
  family: VideoGenerationFamilyId;
  thumbnailUrl?: string | null;
  videoUrl?: string | null;
  durationSecs?: number | null;
  aspect?: keyof typeof aspectClass;
  /** Overflow menu (DropdownMenu) rendered beside the title. */
  actions?: React.ReactNode;
  className?: string;
}): React.ReactElement {
  const [imageFailed, setImageFailed] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const [nearViewport, setNearViewport] = useState(false);
  const mediaRef = useRef<HTMLDivElement | null>(null);
  const badge = statusBadge[status];
  const duration = formatDuration(durationSecs);
  const showImage = Boolean(thumbnailUrl) && !imageFailed;
  const canPreview = Boolean(videoUrl) && status === "completed";
  const needsVideoPoster = !showImage && canPreview && !posterFailed;

  useEffect(() => {
    if (!needsVideoPoster || nearViewport) return;
    const node = mediaRef.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setNearViewport(true);
        observer.disconnect();
      }
    }, { rootMargin: "200px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [needsVideoPoster, nearViewport]);

  const media = (
    <div
      ref={mediaRef}
      className={cn(
        "relative w-full max-w-full overflow-hidden rounded-lg border border-cv-border transition-shadow duration-slow ease-cv",
        highlight && "ring-2 ring-cv-accent/70 ring-offset-2 ring-offset-cv-bg-deep",
        aspectClass[aspect],
        modeMeta[family]?.gradientClass ?? "bg-cv-bg-card",
      )}
      // Mouse only: on touch, pointerenter fires on the tap that opens playback.
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovering(true)}
      onPointerLeave={() => setHovering(false)}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- R2-hosted thumbnails, already sized
        <img
          src={thumbnailUrl ?? undefined}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setImageFailed(true)}
          className="absolute inset-0 size-full object-cover"
        />
      ) : null}
      {needsVideoPoster && nearViewport ? (
        // A paused first frame as the poster; `#t` makes browsers paint a frame, not black.
        <video
          src={videoUrl?.includes("#") ? videoUrl : `${videoUrl}#t=0.1`}
          muted
          playsInline
          preload="metadata"
          aria-hidden
          tabIndex={-1}
          onError={() => setPosterFailed(true)}
          className="pointer-events-none absolute inset-0 size-full object-cover"
        />
      ) : null}
      {canPreview && hovering ? (
        <video
          src={videoUrl ?? undefined}
          muted
          loop
          playsInline
          autoPlay
          preload="none"
          className="absolute inset-0 size-full object-cover motion-reduce:hidden"
        />
      ) : null}
      <Badge tone={badge.tone} overlay className="absolute left-2 top-2">
        {statusLabel ?? badge.label}
      </Badge>
      {duration ? (
        <span className="absolute bottom-2 right-2 rounded-xs bg-cv-bg-deep/80 px-1.5 py-0.5 font-mono text-caption tabular-nums text-cv-text-primary">
          {duration}
        </span>
      ) : null}
    </div>
  );

  const interactiveClass =
    "block w-full rounded-lg text-left transition-[filter,scale] duration-fast ease-cv hover:brightness-110 active:brightness-110 pointer-coarse:active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-deep";

  return (
    <div className={cn("group flex min-w-0 flex-col gap-2", className)}>
      {href ? (
        <Link href={href} aria-label={title} className={interactiveClass}>
          {media}
        </Link>
      ) : onOpen ? (
        <button type="button" onClick={onOpen} aria-label={`Play ${title}`} className={interactiveClass}>
          {media}
        </button>
      ) : (
        media
      )}
      <div className="flex min-w-0 items-start gap-1">
        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-semibold text-cv-text-primary" title={title}>
            {title}
          </p>
          {meta ? <p className="truncate text-caption text-cv-text-tertiary">{meta}</p> : null}
          {note ? (
            <p className="mt-0.5 line-clamp-2 text-caption text-cv-danger" title={note}>
              {note}
            </p>
          ) : null}
        </div>
        {actions ? <div className="-mr-1 -mt-1 shrink-0">{actions}</div> : null}
      </div>
    </div>
  );
}

/** Matching skeleton: same aspect, radius, and text rows. */
export function VideoTileSkeleton({ aspect = "9:16" }: { aspect?: keyof typeof aspectClass }): React.ReactElement {
  return (
    <div aria-hidden className="flex min-w-0 flex-col gap-2">
      <div className={cn("cv-skeleton w-full rounded-lg", aspectClass[aspect])} />
      <div className="cv-skeleton h-3.5 w-4/5 rounded-xs" />
      <div className="cv-skeleton h-3 w-2/5 rounded-xs" />
    </div>
  );
}

/** Responsive gallery grid for VideoTiles. Fixed 2 columns on phones: auto-fill drops to 1 below ~336px. */
export function VideoTileGrid({ className, children }: { className?: string; children: React.ReactNode }): React.ReactElement {
  return (
    <div className={cn("grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))] sm:gap-5 lg:grid-cols-[repeat(auto-fill,minmax(210px,1fr))]", className)}>
      {children}
    </div>
  );
}
