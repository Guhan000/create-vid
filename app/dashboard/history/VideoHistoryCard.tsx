"use client";

import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  Captions,
  Download,
  ImageIcon,
  Loader2,
  Mic,
  Music,
  RotateCcw,
  Smartphone,
  Square,
  RectangleHorizontal,
  Sparkles,
  Wand2,
} from "lucide-react";
import { useState, useTransition } from "react";
import { retryVideoGeneration } from "./actions";
import type { VideoHistoryItem } from "./types";

type Variant = "running" | "completed" | "failed";

const stepCopy: Record<NonNullable<VideoHistoryItem["currentStep"]>, { label: string; Icon: typeof Loader2 }> =
  {
    scripting: { label: "Generating script", Icon: Wand2 },
    voicing: { label: "Generating voiceover", Icon: Mic },
    transcribing: { label: "Generating captions", Icon: Captions },
    music: { label: "Generating music", Icon: Music },
    imaging: { label: "Generating images", Icon: ImageIcon },
    videoing: { label: "Generating AI video clips", Icon: Sparkles },
    rendering: { label: "Rendering video", Icon: Sparkles },
  };

const aspectIcons = {
  "9:16": Smartphone,
  "16:9": RectangleHorizontal,
  "1:1": Square,
} as const;

/** Builds a friendly relative-time label without bringing in a date library. */
function useRelativeTime(iso: string): string {
  return formatRelative(iso);
}

function formatRelative(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) {
    return "";
  }
  const diffSec = Math.round((then - Date.now()) / 1000);
  const abs = Math.abs(diffSec);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (abs < 60) return rtf.format(diffSec, "second");
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diffSec / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diffSec / 86400), "day");
  if (abs < 86400 * 365) return rtf.format(Math.round(diffSec / (86400 * 30)), "month");
  return rtf.format(Math.round(diffSec / (86400 * 365)), "year");
}

function deriveVariant(item: VideoHistoryItem): Variant {
  if (item.status === "completed") return "completed";
  if (item.status === "failed") return "failed";
  return "running";
}

function deriveTitle(item: VideoHistoryItem): string {
  if (item.title && item.title.trim()) return item.title;
  if (item.prompt.trim()) {
    const trimmed = item.prompt.trim();
    return trimmed.length > 64 ? `${trimmed.slice(0, 61).trimEnd()}…` : trimmed;
  }
  return "Untitled video";
}

export function VideoHistoryCard({
  item,
  highlight = false,
  onRetryStarted,
}: {
  item: VideoHistoryItem;
  highlight?: boolean;
  onRetryStarted?: (generationId: string) => void;
}): React.ReactElement {
  const variant = deriveVariant(item);
  const title = deriveTitle(item);
  const relative = useRelativeTime(
    variant === "completed" && item.completedAt ? item.completedAt : item.createdAt,
  );
  const AspectIcon = aspectIcons[item.aspect];
  const [retryMessage, setRetryMessage] = useState<string | null>(null);
  const [isRetryPending, startRetryTransition] = useTransition();

  const canExport = variant === "completed" && Boolean(item.videoUrl);
  const downloadName = `${(item.title ?? "creatvid").replace(/[^a-z0-9-_]/gi, "-").toLowerCase() || "creatvid"}-${item.id.slice(0, 8)}.mp4`;

  function onRetryClick(): void {
    if (isRetryPending) return;
    setRetryMessage(null);
    startRetryTransition(() => {
      void (async () => {
        const result = await retryVideoGeneration(item.id);
        if (result.ok) {
          window.dispatchEvent(new Event("cv:credits-refresh"));
          onRetryStarted?.(result.generationId);
        } else {
          setRetryMessage(result.error);
        }
      })();
    });
  }

  return (
    <article
      data-variant={variant}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border bg-cv-bg-surface/80 transition",
        "border-cv-border hover:border-cv-border-strong",
        highlight && "ring-1 ring-cv-gold-bright/60 shadow-[0_0_24px_var(--cv-gold-glow)]",
      )}
    >
      <Thumbnail item={item} variant={variant} />

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-cv-text-primary">
            {title}
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-cv-text-tertiary">
            <span>{relative}</span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <AspectIcon className="h-3 w-3" aria-hidden />
              {item.aspect}
            </span>
            <span aria-hidden>·</span>
            <span>
              {item.videoDurationSecs && item.videoDurationSecs > 0
                ? `${Math.round(item.videoDurationSecs)}s`
                : `${item.durationSeconds}s`}
            </span>
          </p>
        </div>

        <StatusRow item={item} variant={variant} />
        {retryMessage ? (
          <p className="text-[11px] leading-snug text-rose-300/80" role="alert">
            {retryMessage}
          </p>
        ) : null}

        <div className="mt-auto flex items-center justify-end gap-2 pt-1">
          {variant === "failed" ? (
            <button
              type="button"
              disabled={isRetryPending}
              onClick={onRetryClick}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cv-border-strong bg-cv-bg-elevated px-3 py-1.5 text-xs font-semibold text-cv-text-primary transition hover:bg-cv-bg-card disabled:pointer-events-none disabled:opacity-50"
              title="Start a fresh generation with the same settings"
            >
              {isRetryPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              )}
              Retry
            </button>
          ) : null}
          {canExport ? (
            <a
              href={item.videoUrl!}
              download={downloadName}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-cv-border-strong bg-cv-gold px-3 py-1.5 text-xs font-semibold text-cv-bg-deep shadow-[0_0_16px_var(--cv-gold-glow)] transition hover:bg-cv-gold-hover"
              title="Download the rendered MP4"
            >
              <Download className="h-3.5 w-3.5" aria-hidden />
              Export
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-cv-border bg-cv-bg-elevated/60 px-3 py-1.5 text-xs font-semibold text-cv-text-tertiary"
              title="Available when render finishes"
            >
              <Download className="h-3.5 w-3.5" aria-hidden />
              Export
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function Thumbnail({
  item,
  variant,
}: {
  item: VideoHistoryItem;
  variant: Variant;
}): React.ReactElement {
  const aspectClass =
    item.aspect === "9:16"
      ? "aspect-[9/16]"
      : item.aspect === "1:1"
        ? "aspect-square"
        : "aspect-video";

  const hasVideo = variant === "completed" && Boolean(item.videoUrl);

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden bg-cv-bg-elevated",
        aspectClass,
        "border-b border-cv-border",
      )}
    >
      {hasVideo ? (
        <video
          src={item.videoUrl!}
          poster={item.thumbnailUrl ?? undefined}
          className="absolute inset-0 h-full w-full object-cover"
          muted
          playsInline
          preload="metadata"
          controls
        />
      ) : item.thumbnailUrl ? (
        // Plain <img> on purpose — Cloudflare R2 hosts these and we don't want
        // Next/Image's remote-host config friction for asset URLs that change
        // per generation. Cache headers are set at upload time.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.thumbnailUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
        />
      ) : (
        <ThumbnailPlaceholder variant={variant} item={item} />
      )}
      {!hasVideo ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
      ) : null}
    </div>
  );
}

function ThumbnailPlaceholder({
  variant,
  item,
}: {
  variant: Variant;
  item: VideoHistoryItem;
}): React.ReactElement {
  if (variant === "failed") {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-rose-300/80">
        <AlertTriangle className="h-7 w-7" aria-hidden />
        <span className="text-xs font-medium">Generation failed</span>
      </div>
    );
  }
  const step = item.currentStep ? stepCopy[item.currentStep] : null;
  const Icon = step?.Icon ?? Sparkles;
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[radial-gradient(ellipse_at_center,var(--cv-gold-subtle),transparent_60%)] text-cv-text-secondary">
      <div className="relative flex h-12 w-12 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-cv-gold-bright/15" />
        <span className="absolute inset-1 rounded-full border border-cv-border-strong bg-cv-bg-deep/60" />
        <Icon className="relative h-5 w-5 text-cv-gold-bright" aria-hidden />
      </div>
      <span className="text-[11px] font-medium uppercase tracking-wide text-cv-text-tertiary">
        {step?.label ?? "Queued"}
      </span>
    </div>
  );
}

function StatusRow({
  item,
  variant,
}: {
  item: VideoHistoryItem;
  variant: Variant;
}): React.ReactElement {
  if (variant === "completed") {
    return (
      <div className="flex items-center gap-2">
        <span className="inline-flex h-2 w-2 rounded-full bg-cv-gold-bright" aria-hidden />
        <span className="text-xs font-medium text-cv-text-primary">Ready</span>
      </div>
    );
  }
  if (variant === "failed") {
    return (
      <div className="flex items-start gap-2">
        <span className="mt-1 inline-flex h-2 w-2 shrink-0 rounded-full bg-rose-400" aria-hidden />
        <div className="min-w-0">
          <span className="block text-xs font-medium text-rose-200">Failed</span>
          {item.errorMessage ? (
            <p
              className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-rose-300/80"
              title={item.errorMessage}
            >
              {item.errorMessage}
            </p>
          ) : null}
        </div>
      </div>
    );
  }
  const step = item.currentStep ? stepCopy[item.currentStep] : null;
  return (
    <div className="flex items-center gap-2">
      <Loader2 className="h-3.5 w-3.5 animate-spin text-cv-gold-bright" aria-hidden />
      <span className="text-xs font-medium text-cv-text-secondary">
        {step?.label ?? "Starting"}
        <span className="text-cv-text-tertiary">…</span>
      </span>
    </div>
  );
}
