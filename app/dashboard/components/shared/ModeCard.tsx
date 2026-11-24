"use client";

import { SelectedCheck } from "@/app/dashboard/components/create/ui";
import { useAiModesEnabled } from "@/app/dashboard/components/create/useAiModes";
import { cn } from "@/lib/utils";
import { ArrowUpRight, Loader2 } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { useRef, useState } from "react";
import { type CreateMode, visibleCreateModes } from "./create-modes";
import { usePlayWhenVisible } from "./usePlayWhenVisible";

/**
 * Portrait format card: the sample clip is the card. No border at rest (a
 * hairline inset ring keeps the edge), label and one line on a scrim. The
 * mode gradient is the fallback when the clip fails and the only frame under
 * reduced motion. The current format (All formats panel) gets the selected-tile
 * recipe: 2px gold ring + gold check.
 */
export function ModeCard({
  mode,
  onNavigate,
  current = false,
  className,
}: {
  mode: CreateMode;
  onNavigate?: () => void;
  /** The format the user is on now (All formats panel). */
  current?: boolean;
  className?: string;
}): React.ReactElement {
  const [failed, setFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hasVideo = Boolean(mode.sampleVideo) && !failed;
  usePlayWhenVisible(videoRef, hasVideo);
  const Icon = mode.icon;

  return (
    <Link
      href={mode.href}
      onClick={onNavigate}
      aria-current={current ? "page" : undefined}
      className={cn(
        "group relative flex aspect-[9/14] w-full max-w-full flex-col justify-end overflow-hidden rounded-lg p-4",
        "transition-[scale] duration-fast ease-cv pointer-coarse:active:scale-[0.98]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-deep",
        mode.gradientClass,
        className,
      )}
    >
      {hasVideo ? (
        <video
          ref={videoRef}
          src={mode.sampleVideo}
          poster={mode.samplePoster}
          muted
          loop
          playsInline
          preload="metadata"
          disablePictureInPicture
          aria-hidden
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover transition-transform duration-slow ease-cv group-hover:scale-[1.04] motion-reduce:hidden"
        />
      ) : null}
      {current ? (
        <span className="absolute left-3 top-3 rounded-xs border border-cv-border-strong bg-cv-bg-deep/80 px-1.5 py-0.5 text-caption font-semibold text-cv-text-primary">
          Current
        </span>
      ) : mode.badge ? (
        <span className="absolute left-3 top-3 rounded-xs border border-cv-border-strong bg-cv-bg-deep/80 px-1.5 py-0.5 text-caption font-semibold text-cv-text-primary">
          {mode.badge}
        </span>
      ) : null}
      {current ? (
        <SelectedCheck className="absolute right-3 top-3" />
      ) : (
        <span
          aria-hidden
          className="absolute right-3 top-3 flex size-8 items-center justify-center rounded-full bg-cv-bg-deep/70 text-cv-text-primary opacity-0 transition-opacity duration-fast ease-cv group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          <ArrowUpRight className="size-4" />
        </span>
      )}
      <CardPending />
      {/* Legibility scrim under the text, only as tall as the text block needs. */}
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-cv-bg-deep via-cv-bg-deep/70 to-transparent" />
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 rounded-lg transition-[box-shadow] duration-fast ease-cv",
          current
            ? "shadow-[inset_0_0_0_2px_var(--cv-accent)]"
            : "shadow-[inset_0_0_0_1px_var(--cv-border)] group-hover:shadow-[inset_0_0_0_1px_var(--cv-border-strong)]",
        )}
      />
      <span className="relative flex flex-col gap-1">
        <span className="flex items-center gap-2 text-title font-semibold text-cv-text-primary">
          <Icon className="size-4 shrink-0 text-cv-text-secondary" aria-hidden />
          {mode.label}
        </span>
        <span className="line-clamp-2 text-pretty text-caption text-cv-text-secondary">{mode.description}</span>
      </span>
    </Link>
  );
}

/**
 * Spinner badge (top right, over the hover arrow) while the card's page loads,
 * so a tap reads as taken even when the server is slow to answer.
 */
function CardPending(): React.ReactElement | null {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span aria-hidden className="absolute right-3 top-3 z-10 flex size-8 items-center justify-center rounded-full bg-cv-bg-deep/80 text-cv-text-primary">
      <Loader2 className="size-4 animate-spin" />
    </span>
  );
}

/**
 * Every format in one row: all six fit across at xl; below that (or once
 * there are more formats) the row scrolls sideways with snap and edge fades.
 */
export function ModeRail(): React.ReactElement {
  const aiModes = useAiModesEnabled();
  const modes = visibleCreateModes(aiModes);
  return (
    <ul
      className={cn(
        "cv-scroll-fade-x -m-1 grid snap-x snap-mandatory grid-flow-col gap-3 p-1 sm:gap-4",
        "auto-cols-[44%] sm:auto-cols-[30%] md:auto-cols-[23%] lg:auto-cols-[calc((100%-4*1rem)/5)] xl:auto-cols-[calc((100%-5*1rem)/6)]",
      )}
    >
      {modes.map((mode) => (
        <li key={mode.href} className="min-w-0 snap-start">
          <ModeCard mode={mode} />
        </li>
      ))}
    </ul>
  );
}
