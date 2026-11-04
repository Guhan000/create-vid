"use client";

import { Button } from "@/app/components/ui/Button";
import { EmptyState } from "@/app/components/ui/EmptyState";
import { Section } from "@/app/components/ui/layout/Page";
import { PipelineSteps } from "@/app/dashboard/components/shared/PipelineSteps";
import { modeMeta } from "@/app/dashboard/components/shared/modes";
import { VideoTile, VideoTileGrid } from "@/app/dashboard/components/shared/VideoTile";
import type { VideoHistoryItem } from "@/app/dashboard/history/types";
import { displayTitle, formatRelative, useVideoHistory } from "@/app/dashboard/history/useVideoHistory";
import { cn } from "@/lib/utils";
import { ArrowRight, Film, Plus } from "lucide-react";
import Link from "next/link";

const RECENT_COUNT = 6;

/** Home's live sections: "In progress" (only while jobs run) and "Recent projects". */
export function HomeProjects({ initialItems, initialNow }: { initialItems: VideoHistoryItem[]; initialNow: number }): React.ReactElement {
  const { items, relativeNow } = useVideoHistory(initialItems, initialNow);
  const running = items.filter((it) => it.status === "running");
  const recent = items.filter((it) => it.status !== "running").slice(0, RECENT_COUNT);

  return (
    <>
      {running.length > 0 ? (
        <Section title="In progress">
          <ul className="divide-y divide-cv-border border-y border-cv-border">
            {running.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-4 py-4 lg:flex-row lg:items-center lg:gap-10"
              >
                <div className="flex min-w-0 items-center gap-3 lg:w-80 lg:shrink-0">
                  <span
                    aria-hidden
                    className={cn(
                      "relative h-14 w-10 shrink-0 overflow-hidden rounded-sm shadow-[inset_0_0_0_1px_var(--cv-border)]",
                      modeMeta[item.generatorFamily]?.gradientClass ?? "bg-cv-bg-card",
                    )}
                  >
                    {item.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- R2-hosted thumbnails, already sized
                      <img src={item.thumbnailUrl} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
                    ) : null}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-body font-semibold text-cv-text-primary" title={displayTitle(item)}>
                      {displayTitle(item)}
                    </p>
                    <p className="truncate text-caption text-cv-text-tertiary">
                      {modeMeta[item.generatorFamily]?.label ?? "Video"} · started {formatRelative(item.createdAt, relativeNow)}
                    </p>
                  </div>
                </div>
                <PipelineSteps
                  status={item.status}
                  currentStep={item.currentStep}
                  family={item.generatorFamily}
                  queue={item.queue}
                  now={relativeNow}
                  className="min-w-0 flex-1"
                />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section
        title="Recent"
        action={
          recent.length > 0 ? (
            <Link
              href="/dashboard/history"
              className="inline-flex items-center gap-1 rounded-sm text-label font-medium text-cv-text-secondary transition-colors duration-fast hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
            >
              All projects
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          ) : null
        }
      >
        {recent.length > 0 ? (
          <VideoTileGrid className="lg:grid-cols-6">
            {recent.map((item) => (
              <VideoTile
                key={item.id}
                href={item.status === "completed" ? `/dashboard/history?play=${item.id}` : "/dashboard/history"}
                title={displayTitle(item)}
                meta={`${modeMeta[item.generatorFamily]?.label ?? "Video"} · ${formatRelative(item.completedAt ?? item.createdAt, relativeNow)}`}
                status={item.status}
                family={item.generatorFamily}
                thumbnailUrl={item.thumbnailUrl}
                durationSecs={item.videoDurationSecs}
                videoUrl={item.status === "completed" ? item.videoUrl : null}
              />
            ))}
          </VideoTileGrid>
        ) : running.length > 0 ? (
          <p className="text-body text-cv-text-tertiary">Finished videos will appear here.</p>
        ) : (
          <EmptyState
            icon={<Film />}
            title="Your videos will appear here"
            description="Describe a topic above. Most videos are ready in a few minutes."
            action={
              <Button
                variant="secondary"
                icon={<Plus />}
                onClick={() => {
                  const field = document.querySelector<HTMLTextAreaElement>("#home-composer textarea");
                  field?.focus();
                  field?.scrollIntoView({ block: "center", behavior: "smooth" });
                }}
              >
                Start your first video
              </Button>
            }
          />
        )}
      </Section>
    </>
  );
}
