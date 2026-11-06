"use client";

import { Button, ButtonLink, buttonClasses } from "@/app/components/ui/Button";
import { Dialog } from "@/app/components/ui/Dialog";
import { EmptyState } from "@/app/components/ui/EmptyState";
import { Input, Select } from "@/app/components/ui/Input";
import { Toolbar } from "@/app/components/ui/layout/Page";
import { SegmentedControl } from "@/app/components/ui/SegmentedControl";
import { modeMeta } from "@/app/dashboard/components/shared/modes";
import { stageLabelFor } from "@/app/dashboard/components/shared/PipelineSteps";
import { queueBadgeLabel } from "@/app/dashboard/components/shared/queue-status";
import { VideoTile, VideoTileGrid } from "@/app/dashboard/components/shared/VideoTile";
import type { VideoGenerationFamilyId } from "@/lib/types/database";
import { ArrowRight, Clapperboard, Download, Film, Plus, RotateCcw, Search, Send } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { VideoHistoryItem } from "./types";
import { displayTitle, formatRelative, useVideoHistory } from "./useVideoHistory";

type StatusFilter = "all" | "completed" | "running" | "failed";
type SortOrder = "newest" | "oldest";

const HIGHLIGHT_MS = 6_000;

function downloadNameFor(item: VideoHistoryItem): string {
  const base = (item.title ?? "creatvid").replace(/[^a-z0-9-_]/gi, "-").toLowerCase() || "creatvid";
  return `${base}-${item.id.slice(0, 8)}.mp4`;
}

/**
 * Projects: every generation, filterable, with live pipeline status. Merges
 * the old History grid and Library page. Query params:
 *   ?play=<id>                 open playback
 *   ?new=<id> | ?highlight=<id> ring the just-created tile
 */
export function ProjectsView({ initialItems, initialNow }: { initialItems: VideoHistoryItem[]; initialNow: number }): React.ReactElement {
  const { items, refresh, relativeNow } = useVideoHistory(initialItems, initialNow);
  const searchParams = useSearchParams();
  const router = useRouter();

  const [status, setStatus] = useState<StatusFilter>("all");
  const [family, setFamily] = useState<VideoGenerationFamilyId | "all">("all");
  const [sort, setSort] = useState<SortOrder>("newest");
  const [query, setQuery] = useState("");

  const [playing, setPlaying] = useState<VideoHistoryItem | null>(null);

  const highlightParam = searchParams.get("new") ?? searchParams.get("highlight");
  const [highlightId, setHighlightId] = useState<string | null>(highlightParam);

  // Landing from a fresh "Generate": the row may not be in the server snapshot yet.
  useEffect(() => {
    if (highlightParam && !items.some((it) => it.id === highlightParam)) void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on arrival
  }, [highlightParam]);

  useEffect(() => {
    if (!highlightId) return;
    const t = setTimeout(() => setHighlightId(null), HIGHLIGHT_MS);
    return () => clearTimeout(t);
  }, [highlightId]);

  // ?play=<id> from Home's recent strip.
  const playParam = searchParams.get("play");
  useEffect(() => {
    if (!playParam) return;
    const item = items.find((it) => it.id === playParam && it.status === "completed" && it.videoUrl);
    if (item) setPlaying(item);
    router.replace("/dashboard/history", { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on arrival
  }, [playParam]);

  const counts = useMemo(
    () => ({
      all: items.length,
      completed: items.filter((it) => it.status === "completed").length,
      running: items.filter((it) => it.status === "running").length,
      failed: items.filter((it) => it.status === "failed").length,
    }),
    [items],
  );

  const families = useMemo(
    () => Array.from(new Set(items.map((it) => it.generatorFamily))),
    [items],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = items.filter((it) => {
      if (status !== "all" && it.status !== status) return false;
      if (family !== "all" && it.generatorFamily !== family) return false;
      if (!q) return true;
      return (it.title ?? "").toLowerCase().includes(q) || it.prompt.toLowerCase().includes(q);
    });
    return sort === "oldest" ? [...filtered].reverse() : filtered;
  }, [items, status, family, sort, query]);

  function clearFilters(): void {
    setStatus("all");
    setFamily("all");
    setQuery("");
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Film />}
        title="No projects yet"
        description="Every video you generate lands here with its status, so you can play, download, or schedule it."
        action={
          <ButtonLink href="/dashboard/create/faceless" icon={<Plus />}>
            Create your first video
          </ButtonLink>
        }
      />
    );
  }

  const statusOptions = [
    { value: "all" as const, label: <>All <Count n={counts.all} /></> },
    { value: "completed" as const, label: <>Ready <Count n={counts.completed} /></> },
    { value: "running" as const, label: <>Generating <Count n={counts.running} /></> },
    { value: "failed" as const, label: <>Failed <Count n={counts.failed} /></> },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Sticky so filters stay in reach on a long library; solid page ground, no glass. The
          upward shadow fills the scroll area's top padding so tiles don't peek above the bar;
          the page header sits on z-header so the shadow never covers it at rest. */}
      <Toolbar className="sticky top-0 z-sticky -mx-1 -my-2 bg-cv-bg-deep px-1 py-2 shadow-[0_calc(-1*var(--cv-gutter-top,0px))_0_0_var(--cv-bg-deep)]">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-cv-text-tertiary" aria-hidden />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects"
            aria-label="Search projects"
            className="pl-9"
          />
        </div>
        <div className="cv-scroll-fade-x max-w-full">
          <SegmentedControl aria-label="Filter by status" options={statusOptions} value={status} onChange={setStatus} />
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto sm:flex-1 sm:flex-wrap sm:justify-end">
          {families.length > 1 ? (
            <div className="min-w-0 flex-1 sm:flex-none">
            <Select
              aria-label="Filter by format"
              value={family}
              onChange={(e) => setFamily(e.target.value as VideoGenerationFamilyId | "all")}
              className="sm:w-44"
            >
              <option value="all">All formats</option>
              {families.map((f) => (
                <option key={f} value={f}>
                  {modeMeta[f]?.label ?? f}
                </option>
              ))}
            </Select>
            </div>
          ) : null}
          <div className="min-w-0 flex-1 sm:flex-none">
          <Select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as SortOrder)} className="sm:w-36">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </Select>
          </div>
        </div>
      </Toolbar>

      {visible.length === 0 ? (
        <EmptyState
          variant="page"
          icon={<Search />}
          title="No projects match"
          description="Try a different status or format, or clear the search."
          action={
            <Button variant="secondary" onClick={clearFilters}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <VideoTileGrid>
          {visible.map((item) => {
            const title = displayTitle(item);
            const canPlay = item.status === "completed" && Boolean(item.videoUrl);
            return (
              <VideoTile
                key={item.id}
                title={title}
                meta={`${modeMeta[item.generatorFamily]?.label ?? "Video"} · ${formatRelative(item.completedAt ?? item.createdAt, relativeNow)}`}
                note={item.status === "failed" ? item.errorMessage ?? "Generation failed." : null}
                status={item.status}
                statusLabel={item.status === "running"
                  ? (item.queue ? queueBadgeLabel(item.queue) : stageLabelFor(item.status, item.currentStep, item.generatorFamily))
                  : undefined}
                family={item.generatorFamily}
                thumbnailUrl={item.thumbnailUrl}
                videoUrl={item.videoUrl}
                durationSecs={item.videoDurationSecs ?? (item.status === "completed" ? item.durationSeconds : null)}
                highlight={item.id === highlightId}
                onOpen={canPlay ? () => setPlaying(item) : undefined}
                actions={<TileActions item={item} canPlay={canPlay} />}
              />
            );
          })}
        </VideoTileGrid>
      )}

      <PlaybackDialog item={playing} relativeNow={relativeNow} onClose={() => setPlaying(null)} />
    </div>
  );
}

function Count({ n }: { n: number }): React.ReactElement {
  // Inherits the chip's text color (ink on the gold selected chip), dimmed.
  return <span className="font-mono tabular-nums opacity-70">{n}</span>;
}

// Tonal, borderless: a dozen tiles' worth of outlined buttons reads as clutter.
const tileButton =
  "w-full border-transparent bg-white/6 px-2.5 hover:bg-white/10 active:bg-white/12 pointer-coarse:h-9 [&_svg]:@max-[13.5rem]:hidden";

/**
 * The tile's actions as visible buttons (they used to hide behind a "…" menu).
 * Play is the thumbnail itself. Two columns once the tile is wide enough,
 * stacked full-width on narrow (phone) tiles so labels never truncate.
 */
function TileActions({ item, canPlay }: { item: VideoHistoryItem; canPlay: boolean }): React.ReactElement | null {
  const isFilm = item.generatorFamily === "ai_film";
  const isClip = item.generatorFamily === "ai_clip";

  if ((isFilm || isClip) && item.status === "failed") {
    return (
      <ButtonLink
        href={`/dashboard/create/${isClip ? "ai-clip" : "ai-film"}?from=${item.id}&as=retry`}
        variant="secondary"
        size="sm"
        icon={<RotateCcw />}
        className={tileButton}
      >
        Try again
      </ButtonLink>
    );
  }
  if (!canPlay) return null;

  const next = isFilm
    ? { href: `/dashboard/create/ai-film?from=${item.id}`, label: "Next episode", icon: <Clapperboard /> }
    : isClip
      ? { href: `/dashboard/create/ai-clip?from=${item.id}`, label: "Another clip", icon: <Plus /> }
      : null;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-1 gap-1.5 @min-[12rem]:grid-cols-2">
        <a
          href={item.videoUrl!}
          download={downloadNameFor(item)}
          target="_blank"
          rel="noreferrer"
          className={buttonClasses({ variant: "secondary", size: "sm", className: tileButton })}
        >
          <Download />
          Download
        </a>
        <ButtonLink
          href="/dashboard/schedule-post"
          variant="secondary"
          size="sm"
          icon={<Send />}
          className={tileButton}
        >
          Schedule
        </ButtonLink>
      </div>
      {next ? (
        <ButtonLink
          href={next.href}
          variant="ghost"
          size="sm"
          icon={next.icon}
          className="group/next w-full justify-start px-2.5 pointer-coarse:h-9"
        >
          {next.label}
          <ArrowRight className="ml-auto transition-transform duration-fast ease-cv group-hover/next:translate-x-0.5 motion-reduce:transition-none" />
        </ButtonLink>
      ) : null}
    </div>
  );
}

const playerAspect: Record<VideoHistoryItem["aspect"], string> = {
  "9:16": "aspect-[9/16] h-[min(52dvh,680px)] max-w-full sm:h-[min(70dvh,680px)]",
  "16:9": "aspect-video w-full",
  "1:1": "aspect-square w-[min(100%,70dvh)]",
};

function PlaybackDialog({
  item,
  relativeNow,
  onClose,
}: {
  item: VideoHistoryItem | null;
  relativeNow: number;
  onClose: () => void;
}): React.ReactElement {
  return (
    <Dialog
      open={item !== null}
      onOpenChange={(open) => !open && onClose()}
      size={item?.aspect === "16:9" ? "lg" : "md"}
      title={item ? displayTitle(item) : ""}
      description={
        item
          ? `${modeMeta[item.generatorFamily]?.label ?? "Video"} · ${item.aspect} · ${formatRelative(item.completedAt ?? item.createdAt, relativeNow)}`
          : undefined
      }
      footer={
        item?.videoUrl ? (
          <div className="flex gap-2 max-sm:[&>*]:flex-1">
            {item.generatorFamily === "ai_film" ? (
              <ButtonLink href={`/dashboard/create/ai-film?from=${item.id}`} variant="secondary" icon={<Clapperboard />}>
                Next episode
              </ButtonLink>
            ) : null}
            <ButtonLink href="/dashboard/schedule-post" variant="secondary" icon={<Send />}>
              Schedule post
            </ButtonLink>
            <a
              href={item.videoUrl}
              download={downloadNameFor(item)}
              target="_blank"
              rel="noreferrer"
              className={buttonClasses({ variant: "primary" })}
            >
              <Download />
              Download MP4
            </a>
          </div>
        ) : null
      }
    >
      {item?.videoUrl ? (
        <div className="flex justify-center">
          <video
            key={item.id}
            src={item.videoUrl}
            poster={item.thumbnailUrl ?? undefined}
            controls
            autoPlay
            playsInline
            preload="metadata"
            className={`${playerAspect[item.aspect]} rounded-lg border border-cv-border bg-black object-contain`}
          />
        </div>
      ) : null}
    </Dialog>
  );
}
