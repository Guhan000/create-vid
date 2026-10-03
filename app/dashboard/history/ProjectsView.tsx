"use client";

import { Button, ButtonLink, buttonClasses, IconButton } from "@/app/components/ui/Button";
import { Dialog } from "@/app/components/ui/Dialog";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
} from "@/app/components/ui/DropdownMenu";
import { EmptyState } from "@/app/components/ui/EmptyState";
import { Input, Select } from "@/app/components/ui/Input";
import { Toolbar } from "@/app/components/ui/layout/Page";
import { SegmentedControl } from "@/app/components/ui/SegmentedControl";
import { useToast } from "@/app/components/ui/Toast";
import { modeMeta } from "@/app/dashboard/components/shared/modes";
import { stageLabelFor } from "@/app/dashboard/components/shared/PipelineSteps";
import { VideoTile, VideoTileGrid } from "@/app/dashboard/components/shared/VideoTile";
import { useRefreshCreditBalance } from "@/app/dashboard/components/create/useCreditBalance";
import type { VideoGenerationFamilyId } from "@/lib/types/database";
import { Download, Film, MoreHorizontal, Play, Plus, RotateCcw, Search, Send, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { deleteVideoGeneration, retryVideoGeneration } from "./actions";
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
export function ProjectsView({ initialItems }: { initialItems: VideoHistoryItem[] }): React.ReactElement {
  const { items, setItems, refresh } = useVideoHistory(initialItems);
  const searchParams = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const refreshCredits = useRefreshCreditBalance();
  const [pending, startTransition] = useTransition();

  const [status, setStatus] = useState<StatusFilter>("all");
  const [family, setFamily] = useState<VideoGenerationFamilyId | "all">("all");
  const [sort, setSort] = useState<SortOrder>("newest");
  const [query, setQuery] = useState("");

  const [playing, setPlaying] = useState<VideoHistoryItem | null>(null);
  const [deleting, setDeleting] = useState<VideoHistoryItem | null>(null);
  const [retrying, setRetrying] = useState<VideoHistoryItem | null>(null);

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

  function confirmDelete(): void {
    const item = deleting;
    if (!item) return;
    startTransition(async () => {
      const result = await deleteVideoGeneration(item.id);
      setDeleting(null);
      if (!result.ok) {
        toast({ tone: "danger", message: result.error });
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== item.id));
      toast({ tone: "success", message: `Deleted "${displayTitle(item)}"` });
    });
  }

  function confirmRetry(): void {
    const item = retrying;
    if (!item) return;
    startTransition(async () => {
      const result = await retryVideoGeneration(item.id);
      setRetrying(null);
      if (!result.ok) {
        toast({ tone: "danger", message: result.error });
        return;
      }
      refreshCredits();
      await refresh();
      setHighlightId(result.generationId);
      toast({ tone: "success", message: "Retry started. Progress shows on the new tile." });
    });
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
      <Toolbar>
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
        <div className="max-w-full overflow-x-auto">
          <SegmentedControl aria-label="Filter by status" options={statusOptions} value={status} onChange={setStatus} />
        </div>
        <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
          {families.length > 1 ? (
            <Select
              aria-label="Filter by format"
              value={family}
              onChange={(e) => setFamily(e.target.value as VideoGenerationFamilyId | "all")}
              className="w-44"
            >
              <option value="all">All formats</option>
              {families.map((f) => (
                <option key={f} value={f}>
                  {modeMeta[f]?.label ?? f}
                </option>
              ))}
            </Select>
          ) : null}
          <Select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as SortOrder)} className="w-36">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </Select>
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
                meta={`${modeMeta[item.generatorFamily]?.label ?? "Video"} · ${formatRelative(item.completedAt ?? item.createdAt)}`}
                note={item.status === "failed" ? item.errorMessage ?? "Generation failed." : null}
                status={item.status}
                statusLabel={item.status === "running" ? stageLabelFor(item.status, item.currentStep) : undefined}
                family={item.generatorFamily}
                thumbnailUrl={item.thumbnailUrl}
                videoUrl={item.videoUrl}
                durationSecs={item.videoDurationSecs ?? (item.status === "completed" ? item.durationSeconds : null)}
                highlight={item.id === highlightId}
                onOpen={canPlay ? () => setPlaying(item) : undefined}
                actions={
                  item.status === "running" ? null : (
                    <DropdownMenu
                      trigger={
                        <IconButton size="sm" aria-label={`Actions for ${title}`}>
                          <MoreHorizontal />
                        </IconButton>
                      }
                    >
                      {canPlay ? (
                        <>
                          <DropdownMenuItem icon={<Play />} onSelect={() => setPlaying(item)}>
                            Play
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            icon={<Download />}
                            onSelect={() => {
                              const a = document.createElement("a");
                              a.href = item.videoUrl!;
                              a.download = downloadNameFor(item);
                              a.target = "_blank";
                              a.rel = "noreferrer";
                              a.click();
                            }}
                          >
                            Download MP4
                          </DropdownMenuItem>
                          <DropdownMenuLinkItem href="/dashboard/schedule-post" icon={<Send />}>
                            Schedule post
                          </DropdownMenuLinkItem>
                        </>
                      ) : null}
                      {item.status === "failed" ? (
                        <DropdownMenuItem icon={<RotateCcw />} onSelect={() => setRetrying(item)}>
                          Retry generation
                        </DropdownMenuItem>
                      ) : null}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem tone="danger" icon={<Trash2 />} onSelect={() => setDeleting(item)}>
                        Delete project
                      </DropdownMenuItem>
                    </DropdownMenu>
                  )
                }
              />
            );
          })}
        </VideoTileGrid>
      )}

      <PlaybackDialog item={playing} onClose={() => setPlaying(null)} />

      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => !open && !pending && setDeleting(null)}
        title="Delete this project?"
        description={
          deleting
            ? `"${displayTitle(deleting)}" and its rendered video will be removed. Credits already used are not refunded.`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleting(null)} disabled={pending}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmDelete} loading={pending}>
              Delete project
            </Button>
          </>
        }
      />

      <Dialog
        open={retrying !== null}
        onOpenChange={(open) => !open && !pending && setRetrying(null)}
        title="Retry this generation?"
        description="CreatVid starts a new generation with the same settings. It uses credits again, at the same estimate as the original."
        footer={
          <>
            <Button variant="ghost" onClick={() => setRetrying(null)} disabled={pending}>
              Cancel
            </Button>
            <Button onClick={confirmRetry} loading={pending} icon={<RotateCcw />}>
              Retry generation
            </Button>
          </>
        }
      />
    </div>
  );
}

function Count({ n }: { n: number }): React.ReactElement {
  return <span className="font-mono tabular-nums text-cv-text-tertiary">{n}</span>;
}

const playerAspect: Record<VideoHistoryItem["aspect"], string> = {
  "9:16": "aspect-[9/16] h-[min(70dvh,680px)] max-w-full",
  "16:9": "aspect-video w-full",
  "1:1": "aspect-square w-[min(100%,70dvh)]",
};

function PlaybackDialog({
  item,
  onClose,
}: {
  item: VideoHistoryItem | null;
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
          ? `${modeMeta[item.generatorFamily]?.label ?? "Video"} · ${item.aspect} · ${formatRelative(item.completedAt ?? item.createdAt)}`
          : undefined
      }
      footer={
        item?.videoUrl ? (
          <>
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
          </>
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
