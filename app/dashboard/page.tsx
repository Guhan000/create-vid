import { CreateModeGrid } from "./components/create/CreateModeGrid";
import { getCreditAccount } from "@/lib/billing/server";
import { createClient } from "@/lib/supabase/server";
import type {
  VideoGenerationFamilyId,
  VideoGenerationScene,
  VideoGenerationStatus,
} from "@/lib/types/database";
import { Clapperboard, Plus } from "lucide-react";
import Link from "next/link";

type RecentVideo = {
  id: string;
  title: string;
  status: VideoGenerationStatus;
  thumbnailUrl: string | null;
  durationSecs: number | null;
  family: VideoGenerationFamilyId;
};

type RecentRow = {
  id: string;
  title: string | null;
  prompt: string;
  status: VideoGenerationStatus;
  scenes: VideoGenerationScene[] | null;
  video_duration_secs: number | null;
  generator_family: VideoGenerationFamilyId;
};

const familyLabels: Record<string, string> = {
  faceless: "Faceless",
  avatar: "Avatar",
  talking_character: "Talking",
  gameplay: "Gameplay",
  fake_text: "Fake text",
};

const statusChips: Record<
  VideoGenerationStatus,
  { label: string; className: string }
> = {
  completed: {
    label: "Ready",
    className:
      "border-[rgba(40,200,64,0.4)] bg-[rgba(40,200,64,0.16)] text-[#5fe27a]",
  },
  running: {
    label: "Rendering",
    className: "border-cv-gold-muted bg-cv-gold-wash text-cv-gold-bright",
  },
  failed: {
    label: "Failed",
    className:
      "border-[rgba(255,95,87,0.4)] bg-[rgba(255,95,87,0.16)] text-[#ff8a84]",
  },
};

/** First scene image URL, if any. */
function pickThumbnail(scenes: VideoGenerationScene[] | null): string | null {
  if (!scenes || scenes.length === 0) return null;
  for (const scene of [...scenes].sort((a, b) => a.index - b.index)) {
    if (scene.image?.url) return scene.image.url;
    if (scene.video?.thumbnailUrl) return scene.video.thumbnailUrl;
  }
  return null;
}

function toRecentVideo(row: RecentRow): RecentVideo {
  const title = row.title?.trim() || row.prompt.trim() || "Untitled video";
  return {
    id: row.id,
    title: title.length > 60 ? `${title.slice(0, 57).trimEnd()}...` : title,
    status: row.status,
    thumbnailUrl: pickThumbnail(row.scenes),
    durationSecs: row.video_duration_secs,
    family: row.generator_family,
  };
}

function firstNameFromEmail(email: string | null): string | null {
  if (!email) return null;
  const letters = email.split("@")[0].replace(/[^a-zA-Z]/g, "");
  if (!letters) return null;
  return letters[0].toUpperCase() + letters.slice(1).toLowerCase();
}

export default async function DashboardPage(): Promise<React.ReactElement> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let credits = 0;
  let scheduledCount = 0;
  let recentVideos: RecentVideo[] = [];

  if (user) {
    const [account, scheduledResult, recentResult] = await Promise.all([
      getCreditAccount(supabase, user.id),
      supabase
        .from("scheduled_posts")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("status", "scheduled")
        .gte("scheduled_at", new Date().toISOString()),
      supabase
        .from("video_generations")
        .select(
          "id, title, prompt, status, scenes, video_duration_secs, generator_family",
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(6),
    ]);
    credits = account?.balance ?? 0;
    scheduledCount = scheduledResult.count ?? 0;
    recentVideos = ((recentResult.data ?? []) as unknown as RecentRow[]).map(
      toRecentVideo,
    );
  }

  const name = firstNameFromEmail(user?.email ?? null);
  const subtitle =
    scheduledCount > 0
      ? `You have ${scheduledCount} ${scheduledCount === 1 ? "post" : "posts"} scheduled.`
      : "Turn a topic into a publishable short in minutes.";

  return (
    <section className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto px-1 pb-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-cv-border pb-5">
          <div className="min-w-0">
            <h1 className="font-display text-[22px] font-bold tracking-tight text-cv-text-primary">
              Welcome back{name ? `, ${name}` : ""}
            </h1>
            <p className="mt-1 text-[13px] text-cv-text-secondary">{subtitle}</p>
          </div>
          <div className="flex flex-none items-center gap-2.5">
            <div className="hidden items-center gap-2 rounded-[10px] border border-cv-border bg-cv-bg-surface px-3.5 py-2 sm:flex">
              <span
                className="h-[7px] w-[7px] rounded-full bg-cv-accent"
                aria-hidden
              />
              <span className="font-mono text-[13px] font-semibold tabular-nums text-cv-text-primary">
                {credits.toLocaleString()}
              </span>
              <span className="text-xs text-cv-text-tertiary">credits</span>
            </div>
            <Link
              href="/dashboard/create/faceless"
              className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-cv-accent px-4 text-sm font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover"
            >
              <Plus className="h-4 w-4" aria-hidden />
              New video
            </Link>
          </div>
        </header>

        <div>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-cv-gold-bright">
                Start a project
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-cv-text-primary">
                Choose a video mode
              </h2>
              <p className="mt-1.5 text-sm text-cv-text-secondary">
                Every mode outputs a vertical 9:16 short, ready to post.
              </p>
            </div>
            <div className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-cv-border bg-cv-bg-surface px-3.5 py-1.5 text-xs font-semibold text-cv-text-secondary sm:flex">
              <span className="font-mono text-cv-text-primary">9:16</span>
              <span aria-hidden>·</span>
              1080×1920
            </div>
          </div>
          <div className="mt-5">
            <CreateModeGrid />
          </div>
        </div>

        {recentVideos.length > 0 ? (
          <div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold tracking-tight text-cv-text-primary">
                  Recent projects
                </h2>
                <p className="mt-1 text-[13px] text-cv-text-secondary">
                  Pick up where you left off.
                </p>
              </div>
              <Link
                href="/dashboard/history"
                className="whitespace-nowrap text-[13px] font-medium text-cv-gold-bright transition hover:text-cv-accent-hover"
              >
                View all →
              </Link>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-3.5 lg:grid-cols-6">
              {recentVideos.map((video) => {
                const chip = statusChips[video.status];
                return (
                  <Link
                    key={video.id}
                    href="/dashboard/history"
                    className="group min-w-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-gold focus-visible:ring-offset-2 focus-visible:ring-offset-cv-bg-deep"
                  >
                    <div className="relative aspect-[9/16] overflow-hidden rounded-xl border border-cv-border bg-cv-bg-elevated transition-colors group-hover:border-cv-border-strong">
                      {video.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- R2 scene thumbnails have unknown dimensions
                        <img
                          src={video.thumbnailUrl}
                          alt=""
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-cover"
                        />
                      ) : (
                        <span
                          className="absolute inset-0 flex items-center justify-center text-cv-text-tertiary/70"
                          aria-hidden
                        >
                          <Clapperboard className="h-5 w-5" />
                        </span>
                      )}
                      <span
                        className={`absolute left-2 top-2 rounded-[5px] border px-1.5 py-0.5 font-mono text-[8.5px] font-semibold ${chip.className}`}
                      >
                        {chip.label}
                      </span>
                    </div>
                    <p className="mt-2 truncate text-xs font-semibold text-cv-text-primary">
                      {video.title}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-cv-text-tertiary">
                      {familyLabels[video.family] ?? video.family}
                      {video.durationSecs
                        ? ` · ${Math.round(video.durationSecs)}s`
                        : ""}
                    </p>
                  </Link>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
