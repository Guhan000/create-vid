import { THUMB_GRADIENTS } from "@/app/components/landing/thumbnails";
import type { VideoHistoryItem } from "@/app/dashboard/history/types";
import { cn } from "@/lib/utils";
import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";

/**
 * Post-login overview. Everything here is derived from real data — the credit
 * balance and the user's own generations — so the numbers always reflect the
 * account. No mock metrics.
 */

type StatusTone = {
  label: string;
  chip: string;
  dot: string;
};

function statusTone(status: VideoHistoryItem["status"]): StatusTone {
  switch (status) {
    case "completed":
      return {
        label: "Ready",
        chip: "border-emerald-400/40 bg-emerald-400/15 text-emerald-300",
        dot: "bg-emerald-400",
      };
    case "failed":
      return {
        label: "Failed",
        chip: "border-red-400/40 bg-red-400/15 text-red-300",
        dot: "bg-red-400",
      };
    default:
      return {
        label: "Rendering",
        chip: "border-cv-accent/40 bg-cv-gold-wash text-cv-gold-bright",
        dot: "bg-cv-accent",
      };
  }
}

function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diff = Date.now() - then;
  const min = Math.round(diff / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.round(hr / 24);
  if (day < 7) return `${day}d ago`;
  const wk = Math.round(day / 7);
  return `${wk}w ago`;
}

function projectTitle(item: VideoHistoryItem): string {
  const raw = (item.title ?? item.prompt ?? "Untitled video").trim();
  return raw.length > 0 ? raw : "Untitled video";
}

function StatCard({
  label,
  value,
  sub,
  subTone = "muted",
}: {
  label: string;
  value: string;
  sub: string;
  subTone?: "muted" | "accent" | "positive";
}): React.ReactElement {
  return (
    <div className="rounded-[14px] border border-cv-border bg-cv-bg-elevated p-4 sm:p-5">
      <div className="text-xs text-cv-text-secondary">{label}</div>
      <div className="mt-2 font-mono text-[clamp(1.5rem,3vw,1.875rem)] font-bold tracking-tight tabular-nums text-cv-text-primary">
        {value}
      </div>
      <div
        className={cn(
          "mt-2 font-mono text-[11.5px]",
          subTone === "accent"
            ? "text-cv-gold-bright"
            : subTone === "positive"
              ? "text-emerald-400"
              : "text-cv-text-tertiary"
        )}
      >
        {sub}
      </div>
    </div>
  );
}

function ProjectPoster({
  item,
  index,
}: {
  item: VideoHistoryItem;
  index: number;
}): React.ReactElement {
  const tone = statusTone(item.status);
  const grad = THUMB_GRADIENTS[index % THUMB_GRADIENTS.length];
  const title = projectTitle(item);

  return (
    <Link
      href={`/dashboard/history?focus=${encodeURIComponent(item.id)}`}
      className="group block"
    >
      <div
        className="relative flex aspect-[9/16] flex-col justify-end overflow-hidden rounded-[11px] border border-cv-border p-2.5 transition-transform group-hover:-translate-y-1"
        style={{ background: grad }}
      >
        {item.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- remote R2 thumbnail, unknown dimensions
          <img
            src={item.thumbnailUrl}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : null}
        <span
          className={cn(
            "absolute left-2 top-2 z-10 rounded-[5px] border px-1.5 py-[3px] font-mono text-[8px] font-semibold",
            tone.chip
          )}
        >
          {tone.label}
        </span>
        <div className="relative z-10 line-clamp-2 text-[11px] font-[800] leading-[1.15] text-white [text-shadow:0_2px_8px_rgba(0,0,0,0.75)]">
          {title}
        </div>
      </div>
      <div className="mt-2 truncate font-mono text-[11px] text-cv-text-tertiary">
        {item.aspect} · {item.durationSeconds}s · {relativeTime(item.createdAt)}
      </div>
    </Link>
  );
}

export function LibraryHome({
  items,
  credits
}: {
  items: VideoHistoryItem[];
  credits: number
}): React.ReactElement {
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${now.getMonth()}`;
  const videosThisMonth = items.filter((it) => {
    const d = new Date(it.createdAt);
    return `${d.getFullYear()}-${d.getMonth()}` === monthKey;
  }).length;
  const running = items.filter((it) => it.status === "running");
  const completed = items.filter((it) => it.status === "completed");
  const recent = items.slice(0, 8);

  // Videos created per day for the last 7 days (real, from createdAt).
  const dayLabels = ["S", "M", "T", "W", "T", "F", "S"];
  const days: { label: string; count: number }[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const start = d.getTime();
    const end = start + 86400000;
    const count = items.filter((it) => {
      const t = new Date(it.createdAt).getTime();
      return t >= start && t < end;
    }).length;
    days.push({ label: dayLabels[d.getDay()], count });
  }
  const maxCount = Math.max(1, ...days.map((d) => d.count));

  const subtitle =
    running.length > 0
      ? `${running.length} video${running.length === 1 ? "" : "s"} rendering right now.`
      : items.length > 0
        ? `${items.length} video${items.length === 1 ? "" : "s"} in your library.`
        : "Start your first video — it takes about 90 seconds.";

  return (
    <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto overscroll-contain pb-8 pr-1">
      {/* header */}
      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-cv-text-primary sm:text-[1.65rem]">
            Analytics
          </h1>
          <p className="mt-1 text-sm text-cv-text-secondary">Your credits, output and schedule at a glance.</p>
        </div>
        <Link
          href="/dashboard/create/faceless"
          className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-[10px] bg-cv-accent px-[18px] text-sm font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New video
        </Link>
      </header>

      {/* stats */}
      <div className="mb-7 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Credits left"
          value={credits.toLocaleString()}
          sub="Available balance"
          subTone="accent"
        />
        <StatCard
          label="Videos this month"
          value={String(videosThisMonth)}
          sub={`${items.length} all-time`}
          subTone={videosThisMonth > 0 ? "positive" : "muted"}
        />
        <StatCard
          label="Rendering now"
          value={String(running.length)}
          sub={running.length > 0 ? "In the queue" : "Queue is clear"}
          subTone={running.length > 0 ? "accent" : "muted"}
        />
        <StatCard
          label="Completed"
          value={String(completed.length)}
          sub="Ready to post"
          subTone="positive"
        />
      </div>

      {/* two column */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* recent + activity */}
        <div className="min-w-0">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-[17px] font-semibold text-cv-text-primary">
              Recent projects
            </h2>
            <Link
              href="/dashboard/history"
              className="inline-flex items-center gap-1 text-[13px] text-cv-gold-bright transition hover:text-cv-accent-hover"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>

          {recent.length > 0 ? (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-4">
              {recent.map((item, i) => (
                <ProjectPoster key={item.id} item={item} index={i} />
              ))}
            </div>
          ) : (
            <Link
              href="/dashboard/create/faceless"
              className="flex flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-cv-border-strong bg-cv-bg-elevated/50 px-6 py-14 text-center transition hover:border-cv-accent hover:bg-cv-bg-elevated"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-cv-gold-wash text-cv-gold-bright">
                <Plus className="h-5 w-5" aria-hidden />
              </span>
              <span className="text-sm font-semibold text-cv-text-primary">
                No videos yet
              </span>
              <span className="max-w-xs text-xs leading-relaxed text-cv-text-tertiary">
                Create your first faceless short and it will show up here.
              </span>
            </Link>
          )}

          {/* activity */}
          <div className="mt-6 rounded-[14px] border border-cv-border bg-cv-bg-elevated p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-[15px] font-semibold text-cv-text-primary">
                Videos created · last 7 days
              </h3>
              <span className="font-mono text-xs text-cv-text-secondary">
                {days.reduce((a, d) => a + d.count, 0)} total
              </span>
            </div>
            <div className="flex h-[120px] items-end gap-3">
              {days.map((d, i) => (
                <div
                  key={i}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                >
                  <div
                    className={cn(
                      "w-full rounded-t-[6px]",
                      d.count > 0 ? "bg-cv-accent" : "bg-cv-bg-card"
                    )}
                    style={{
                      height: `${Math.max(6, (d.count / maxCount) * 100)}%`,
                    }}
                    title={`${d.count} video${d.count === 1 ? "" : "s"}`}
                  />
                  <span className="font-mono text-[10px] text-cv-text-tertiary">
                    {d.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* side rail */}
        <div className="flex flex-col gap-4">
          <div className="rounded-[14px] border border-cv-border bg-cv-bg-elevated p-5">
            <h3 className="mb-3 font-display text-[15px] font-semibold text-cv-text-primary">
              Render queue
            </h3>
            {running.length > 0 ? (
              <div>
                {running.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 border-t border-cv-border py-2.5 first:border-t-0"
                  >
                    <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-cv-accent" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12.5px] font-semibold text-cv-text-primary">
                        {projectTitle(item)}
                      </div>
                      <div className="font-mono text-[10.5px] text-cv-text-tertiary">
                        {item.currentStep
                          ? `${item.currentStep}…`
                          : "Rendering…"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-cv-text-tertiary">
                Nothing rendering. Your queue is clear.
              </p>
            )}
          </div>

          <div className="rounded-[14px] border border-cv-border bg-cv-bg-elevated p-5">
            <h3 className="mb-3 font-display text-[15px] font-semibold text-cv-text-primary">
              Recently completed
            </h3>
            {completed.length > 0 ? (
              <div>
                {completed.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 border-t border-cv-border py-2.5 first:border-t-0"
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12.5px] font-semibold text-cv-text-primary">
                        {projectTitle(item)}
                      </div>
                      <div className="font-mono text-[10.5px] text-cv-text-tertiary">
                        {item.aspect} · {item.durationSeconds}s ·{" "}
                        {relativeTime(item.completedAt ?? item.createdAt)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-cv-text-tertiary">
                Completed videos will appear here, ready to post.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
