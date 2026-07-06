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

/** Status chips shown on the preview stage — same palette as the dashboard home. */
const statusChips: Record<Variant, { label: string; className: string }> = {
  completed: {
    label: "Ready",
    className:
      "border-[rgba(40,200,64,0.4)] bg-[rgba(40,200,64,0.16)] text-[#5fe27a]",
  },
  running: {
    label: "Rendering",
    className:
      "border-[rgba(232,184,75,0.4)] bg-[rgba(232,184,75,0.16)] text-[#f0c65f]",
  },
  failed: {
    label: "Failed",
    className:
      "border-[rgba(255,95,87,0.4)] bg-[rgba(255,95,87,0.16)] text-[#ff8a84]",
  },
};

const familyLabels: Record<string, string> = {
  faceless: "Faceless",
  avatar: "Avatar",
  talking_character: "Talking",
  gameplay: "Gameplay",
  fake_text: "Fake text",
};

/** Uniform preview stage: every aspect letterboxed into the same footprint. */
const STAGE_FRAME_HEIGHT = 172;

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
  const [isRetryPending, startRetryTransition] = useTransition();

  const canExport = variant === "completed" && Boolean(item.videoUrl);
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
        ) : canExport ? (
          <a
            href={item.videoUrl!}
            download={downloadName}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center justify-center gap-[7px] rounded-[9px] bg-cv-accent py-[9px] text-[12.5px] font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover"
            title="Download the rendered MP4"
          >
            <Download className="h-3.5 w-3.5" aria-hidden />
            Export
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="flex w-full cursor-not-allowed items-center justify-center gap-[7px] rounded-[9px] border border-cv-border bg-cv-bg-elevated/60 py-[9px] text-[12.5px] font-semibold text-cv-text-tertiary"
            title="Available when render finishes"
          >
            <Download className="h-3.5 w-3.5" aria-hidden />
            {variant === "running" ? "Rendering…" : "Export"}
          </button>
        )}
      </div>
    </article>
  );
}

/**
 * Uniform preview stage: the card footprint never changes, and each video is
 * letterboxed inside it as a frame with its true aspect ratio (9:16 pillar,
 * 16:9 wide, 1:1 square), matching the design's projects grid.
 */
function PreviewStage({
  item,
  variant,
}: {
  item: VideoHistoryItem;
  variant: Variant;
}): React.ReactElement {
  const hasVideo = variant === "completed" && Boolean(item.videoUrl);
  const chip = statusChips[variant];

  return (
    <div className="relative flex h-[196px] items-center justify-center border-b border-cv-border bg-cv-bg-deep bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.04),transparent_70%)] p-3">
      <span
        className={`absolute left-[11px] top-[11px] z-[2] rounded-[5px] border px-[7px] py-[3px] font-mono text-[8.5px] font-semibold ${chip.className}`}
      >
        {chip.label}
      </span>
      <span className="absolute right-[11px] top-[11px] z-[2] rounded-[5px] border border-white/15 bg-black/50 px-[7px] py-[3px] font-mono text-[8.5px] font-semibold text-white/85">
        {item.aspect}
      </span>

      <div
        className="relative max-w-full overflow-hidden rounded-[10px] bg-cv-bg-elevated shadow-[0_6px_20px_rgba(0,0,0,0.4)]"
        style={{
          height: STAGE_FRAME_HEIGHT,
          aspectRatio: aspectCss[item.aspect],
        }}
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
          <FramePlaceholder variant={variant} item={item} />
        )}
      </div>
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
