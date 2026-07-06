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
  Play,
  RotateCcw,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { useEffect, useState, useTransition } from "react";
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

/** Status chips shown on the preview stage — same palette as the dashboard home. */
const statusChips: Record<Variant, { label: string; className: string }> = {
  completed: {
    label: "Ready",
    className:
      "border-[rgba(40,200,64,0.4)] bg-[#5fe27a] text-black",
  },
  running: {
    label: "Rendering",
    className:
      "border-[rgba(232,184,75,0.4)] bg-[#f0c65f] text-black",
  },
  failed: {
    label: "Failed",
    className:
      "border-[rgba(255,95,87,0.4)] bg-[#ff8a84] text-black",
  },
};

const familyLabels: Record<string, string> = {
  faceless: "Faceless",
  avatar: "Avatar",
  talking_character: "Talking",
  gameplay: "Gameplay",
  fake_text: "Fake text",
};

const aspectCss: Record<VideoHistoryItem["aspect"], string> = {
  "9:16": "9 / 16",
  "16:9": "16 / 9",
  "1:1": "1 / 1",
};

/** Placeholder-frame gradients lifted verbatim from the design file. */
const frameGradients = [
  "linear-gradient(160deg,#1a2740,#0a0f1c)",
  "linear-gradient(160deg,#2a1836,#120a1c)",
  "linear-gradient(160deg,#0f2b28,#08140f)",
  "linear-gradient(160deg,#33220f,#160c05)",
  "linear-gradient(160deg,#0d1c33,#070d18)",
  "linear-gradient(160deg,#301a1a,#150808)",
  "linear-gradient(160deg,#1c2a10,#0c1206)",
  "linear-gradient(160deg,#241033,#0e0618)",
  "linear-gradient(160deg,#08252b,#041013)",
  "linear-gradient(160deg,#2b2410,#131005)",
  "linear-gradient(160deg,#101a2e,#060b16)",
  "linear-gradient(160deg,#2c1220,#150610)",
];

function gradientFor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return frameGradients[Math.abs(hash) % frameGradients.length];
}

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
  const [retryMessage, setRetryMessage] = useState<string | null>(null);
  const [playbackOpen, setPlaybackOpen] = useState(false);
  const [isRetryPending, startRetryTransition] = useTransition();

  const canPlay = variant === "completed" && Boolean(item.videoUrl);
  const canExport = canPlay;
  const downloadName = `${(item.title ?? "creatvid").replace(/[^a-z0-9-_]/gi, "-").toLowerCase() || "creatvid"}-${item.id.slice(0, 8)}.mp4`;
  const durationLabel =
    item.videoDurationSecs && item.videoDurationSecs > 0
      ? `${Math.round(item.videoDurationSecs)}s`
      : `${item.durationSeconds}s`;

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
    <>
      <article
        data-variant={variant}
        className={cn(
          "group relative flex flex-col overflow-hidden rounded-[15px] border bg-cv-bg-surface transition duration-150",
          "border-cv-border hover:-translate-y-[3px] hover:border-cv-border-strong",
          highlight && "ring-1 ring-cv-gold-bright/60 shadow-[0_0_24px_var(--cv-gold-glow)]",
        )}
      >
        <PreviewStage item={item} variant={variant} />

        <div className="flex flex-1 flex-col p-[15px] pt-3.5">
          <h3 className="truncate text-[13.5px] font-semibold text-cv-text-primary" title={title}>
            {title}
          </h3>
          <p className="mt-[7px] flex items-center gap-2 font-mono text-[11px] font-medium text-cv-text-tertiary">
            <span className="truncate">
              {familyLabels[item.generatorFamily] ?? item.generatorFamily}
            </span>
            <span className="h-[3px] w-[3px] flex-none rounded-full bg-cv-text-tertiary" aria-hidden />
            <span className="flex-none">{durationLabel}</span>
            <span className="h-[3px] w-[3px] flex-none rounded-full bg-cv-text-tertiary" aria-hidden />
            <span className="truncate">{relative}</span>
          </p>

          <StatusRow item={item} variant={variant} />
          {retryMessage ? (
            <p className="mt-2 text-[11px] leading-snug text-rose-300/80" role="alert">
              {retryMessage}
            </p>
          ) : null}

          <div className="min-h-3 flex-1" aria-hidden />

          {variant === "failed" ? (
            <button
              type="button"
              disabled={isRetryPending}
              onClick={onRetryClick}
              className="flex w-full items-center justify-center gap-[7px] rounded-[9px] border border-cv-border-strong bg-cv-bg-elevated py-[9px] text-[12.5px] font-semibold text-cv-text-primary transition hover:bg-cv-bg-card disabled:pointer-events-none disabled:opacity-50"
              title="Start a fresh generation with the same settings"
            >
              {isRetryPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              )}
              Retry
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!canPlay}
                onClick={() => setPlaybackOpen(true)}
                className={cn(
                  "flex items-center justify-center gap-[7px] rounded-[9px] border py-[9px] text-[12.5px] font-semibold transition",
                  canPlay
                    ? "border-cv-border-strong bg-cv-bg-elevated text-cv-text-primary hover:bg-cv-bg-card"
                    : "cursor-not-allowed border-cv-border bg-cv-bg-elevated/60 text-cv-text-tertiary",
                )}
                title={canPlay ? "Play rendered video" : "Available when render finishes"}
              >
                <Play className="h-3.5 w-3.5" aria-hidden />
                Play
              </button>
              {canExport ? (
                <a
                  href={item.videoUrl!}
                  download={downloadName}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-[7px] rounded-[9px] bg-cv-accent py-[9px] text-[12.5px] font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover"
                  title="Download the rendered MP4"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden />
                  Export
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="flex cursor-not-allowed items-center justify-center gap-[7px] rounded-[9px] border border-cv-border bg-cv-bg-elevated/60 py-[9px] text-[12.5px] font-semibold text-cv-text-tertiary"
                  title="Available when render finishes"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden />
                  Export
                </button>
              )}
            </div>
          )}
        </div>
      </article>

      {playbackOpen && canPlay ? (
        <PlaybackModal item={item} title={title} onClose={() => setPlaybackOpen(false)} />
      ) : null}
    </>
  );
}

/**
 * History cards use a uniform 9:16 poster, like the dashboard recent grid.
 * Playback keeps the true render aspect inside the modal.
 */
function PreviewStage({
  item,
  variant,
}: {
  item: VideoHistoryItem;
  variant: Variant;
}): React.ReactElement {
  const chip = statusChips[variant];

  return (
    <div className="relative aspect-[9/16] overflow-hidden border-b border-cv-border bg-cv-bg-elevated">
      <span
        className={`absolute left-[11px] top-[11px] z-[2] rounded-[5px] border px-[7px] py-[3px] font-mono text-[8.5px] font-semibold ${chip.className}`}
      >
        {chip.label}
      </span>

      {item.thumbnailUrl ? (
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
        <FramePlaceholder variant={variant} item={item} />
      )}
    </div>
  );
}

function modalFrameStyle(aspect: VideoHistoryItem["aspect"]) {
  if (aspect === "16:9") {
    return { height: "min(78vh, 560px)", aspectRatio: aspectCss[aspect] };
  }
  if (aspect === "1:1") {
    return { width: "min(92vw, 78vh, 720px)", aspectRatio: aspectCss[aspect] };
  }
  return { height: "min(78vh, 760px)", aspectRatio: aspectCss[aspect] };
}

function PlaybackModal({
  item,
  title,
  onClose,
}: {
  item: VideoHistoryItem;
  title: string;
  onClose: () => void;
}): React.ReactElement {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
        aria-label="Close video preview"
        onClick={onClose}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={`history-video-title-${item.id}`}
        className="relative z-[1] max-w-[calc(100vw-2rem)] rounded-2xl border border-cv-border-strong bg-cv-bg-surface p-3 shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
      >
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <div className="min-w-0">
            <h2
              id={`history-video-title-${item.id}`}
              className="truncate text-sm font-semibold text-cv-text-primary"
            >
              {title}
            </h2>
            <p className="mt-0.5 font-mono text-[11px] text-cv-text-tertiary">
              {item.aspect}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 flex-none items-center justify-center rounded-full border border-cv-border bg-cv-bg-deep text-cv-text-secondary transition hover:border-cv-border-strong hover:text-cv-text-primary"
            aria-label="Close video preview"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <div
          className="relative mx-auto overflow-hidden rounded-xl border border-cv-border bg-black"
          style={modalFrameStyle(item.aspect)}
        >
          <video
            src={item.videoUrl ?? undefined}
            poster={item.thumbnailUrl ?? undefined}
            className="absolute inset-0 h-full w-full object-contain"
            controls
            autoPlay
            playsInline
            preload="metadata"
          />
        </div>
      </section>
    </div>
  );
}

function FramePlaceholder({
  variant,
  item,
}: {
  variant: Variant;
  item: VideoHistoryItem;
}): React.ReactElement {
  if (variant === "failed") {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[linear-gradient(160deg,#301a1a,#150808)] text-rose-300/80">
        <AlertTriangle className="h-5 w-5" aria-hidden />
      </div>
    );
  }
  const Icon = (item.currentStep ? stepCopy[item.currentStep] : null)?.Icon ?? Sparkles;
  return (
    <div
      className="absolute inset-0 flex items-center justify-center"
      style={{ background: gradientFor(item.id) }}
    >
      <div className="relative flex h-10 w-10 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-cv-gold-bright/15" />
        <span className="absolute inset-0.5 rounded-full border border-white/15 bg-black/40 backdrop-blur-[3px]" />
        <Icon className="relative h-4 w-4 text-cv-gold-bright" aria-hidden />
      </div>
    </div>
  );
}

function StatusRow({
  item,
  variant,
}: {
  item: VideoHistoryItem;
  variant: Variant;
}): React.ReactElement | null {
  if (variant === "completed") {
    // The "Ready" chip on the preview stage already says it.
    return null;
  }
  if (variant === "failed") {
    return (
      <div className="mt-2.5 flex items-start gap-2">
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
    <div className="mt-2.5 flex items-center gap-2">
      <Loader2 className="h-3.5 w-3.5 animate-spin text-cv-gold-bright" aria-hidden />
      <span className="text-xs font-medium text-cv-text-secondary">
        {step?.label ?? "Starting"}
        <span className="text-cv-text-tertiary">…</span>
      </span>
    </div>
  );
}
