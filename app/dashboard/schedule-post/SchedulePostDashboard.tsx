"use client";

import { buttonClasses } from "@/app/components/ui/Button";
import { cn } from "@/lib/utils";
import {
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  Instagram,
  Loader2,
  Play,
  Plus,
  Send,
  Trash2,
  Youtube,
} from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import {
  cancelScheduledPost,
  createYouTubeScheduledPost,
  disconnectYouTubeAccountById,
  getSchedulePageData,
  type SchedulePageData,
  type ScheduledPostItem,
  type SchedulableVideo,
  type ConnectedSocialAccount,
} from "./actions";

type ModalStep = "pick" | "details";
const DISPLAY_LOCALE = "en-US";

const statusCopy: Record<ScheduledPostItem["status"], string> = {
  scheduled: "Scheduled",
  queued: "Queued",
  uploading: "Uploading",
  published: "Published",
  failed: "Failed",
  cancelled: "Cancelled",
};

/**
 * Channel + status colors from the CreatVid design source (calendar legend,
 * history badges). YouTube red, Instagram pink, TikTok cyan.
 */
const statusTone: Record<
  ScheduledPostItem["status"],
  { dot: string; badge: string }
> = {
  scheduled: {
    dot: "bg-cv-accent",
    badge: "border-cv-gold-muted bg-cv-accent-wash text-cv-accent",
  },
  queued: {
    dot: "bg-cv-info",
    badge: "border-cv-info/30 bg-cv-info/12 text-cv-info",
  },
  uploading: {
    dot: "bg-cv-info",
    badge: "border-cv-info/30 bg-cv-info/12 text-cv-info",
  },
  published: {
    dot: "bg-cv-success",
    badge: "border-cv-success/30 bg-cv-success/12 text-cv-success",
  },
  failed: {
    dot: "bg-cv-danger",
    badge: "border-cv-danger/30 bg-cv-danger/12 text-cv-danger",
  },
  cancelled: {
    dot: "bg-cv-text-tertiary",
    badge: "border-cv-border bg-white/4 text-cv-text-tertiary",
  },
};

function toLocalInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toLocalDateValue(value: string): string {
  return value.slice(0, 10);
}

function toLocalTimeValue(value: string): string {
  return value.slice(11, 16);
}

function combineLocalDateTime(date: string, time: string): string {
  return `${date}T${time}`;
}

function quickScheduleValue(minutesFromNow: number): string {
  return toLocalInputValue(new Date(Date.now() + minutesFromNow * 60_000));
}

function formatDateTime(iso: string, timeZone = "UTC"): string {
  return new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(new Date(iso));
}

/** Local HH:MM for a calendar chip - matches the local-day bucketing below. */
function chipTime(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}`;
}

function calendarDays(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
}

export function SchedulePostDashboard({
  initialData,
}: {
  initialData: SchedulePageData;
}): React.ReactElement {
  const [data, setData] = useState(initialData);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalStep, setModalStep] = useState<ModalStep>("pick");
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(
    initialData.videos[0]?.id ?? null,
  );
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    initialData.youtubeAccounts[0]?.id ?? null,
  );
  const [title, setTitle] = useState(initialData.videos[0]?.title ?? "");
  const [description, setDescription] = useState("");
  const [scheduledAt, setScheduledAt] = useState(() =>
    toLocalInputValue(new Date(Date.now() + 30 * 60_000)),
  );
  const [privacyStatus, setPrivacyStatus] =
    useState<"public" | "unlisted" | "private">("public");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const selectedVideo = data.videos.find((video) => video.id === selectedVideoId) ?? null;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const selectedAccount =
    data.youtubeAccounts.find((account) => account.id === selectedAccountId) ??
    data.youtubeAccounts[0] ??
    null;
  const postsByDay = useMemo(() => {
    const map = new Map<string, ScheduledPostItem[]>();
    for (const post of data.scheduledPosts) {
      const day = new Date(post.scheduledAt);
      const key = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
      map.set(key, [...(map.get(key) ?? []), post]);
    }
    return map;
  }, [data.scheduledPosts]);

  function openPostModal(): void {
    const video = selectedVideo ?? data.videos[0] ?? null;
    setSelectedVideoId(video?.id ?? null);
    setSelectedAccountId(selectedAccount?.id ?? data.youtubeAccounts[0]?.id ?? null);
    setTitle(video?.title ?? "");
    setDescription("");
    setScheduledAt(toLocalInputValue(new Date(Date.now() + 30 * 60_000)));
    setPrivacyStatus("public");
    setMessage(null);
    setModalStep("pick");
    setModalOpen(true);
  }

  function chooseVideo(video: SchedulableVideo): void {
    setSelectedVideoId(video.id);
    setTitle(video.title);
  }

  function submitSchedule(): void {
    if (!selectedVideo) {
      setMessage("Choose a completed video.");
      return;
    }
    if (!selectedAccount) {
      setMessage("Choose a connected YouTube account.");
      return;
    }
    setMessage(null);
    startTransition(() => {
      void (async () => {
        const result = await createYouTubeScheduledPost({
          socialAccountId: selectedAccount.id,
          videoGenerationId: selectedVideo.id,
          title,
          description,
          scheduledAt: new Date(scheduledAt).toISOString(),
          timezone,
          privacyStatus,
        });
        if (!result.ok) {
          setMessage(result.error);
          return;
        }
        setModalOpen(false);
        setData(await getSchedulePageData());
      })();
    });
  }

  function disconnectYouTube(accountId: string): void {
    startTransition(() => {
      void (async () => {
        const result = await disconnectYouTubeAccountById(accountId);
        if (!result.ok) {
          setMessage(result.error);
          return;
        }
        setData(await getSchedulePageData());
      })();
    });
  }

  function cancelPost(postId: string): void {
    startTransition(() => {
      void (async () => {
        const result = await cancelScheduledPost(postId);
        if (!result.ok) {
          setMessage(result.error);
          return;
        }
        setData(await getSchedulePageData());
      })();
    });
  }

  return (
    <div className="cv-scrollbar-dashboard -mx-[var(--cv-gutter,0px)] -mt-[var(--cv-gutter-top,0px)] min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-[var(--cv-gutter,0px)] pt-[var(--cv-gutter-top,0px)]">
      <div className="mx-auto flex w-full max-w-page flex-col gap-6 pb-12">
        <div className="flex flex-col gap-3 border-b border-cv-border pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="font-display text-page-title font-semibold tracking-[-0.02em] text-cv-text-primary">
              Schedule post
            </h1>
            <p className="mt-0.5 max-w-[60ch] text-body text-cv-text-secondary">
              Schedule completed CreatVid videos to YouTube. Instagram and TikTok are coming soon.
            </p>
          </div>
          <button
            type="button"
            onClick={openPostModal}
            disabled={data.youtubeAccounts.length === 0 || data.videos.length === 0}
            className={buttonClasses({ variant: "primary", size: "md" })}
          >
            <Plus className="h-4 w-4" aria-hidden />
            Post video
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-6">
            <PlatformPanel
              youtubeAccounts={data.youtubeAccounts}
              onDisconnect={disconnectYouTube}
              pending={isPending}
            />
            <CalendarPanel
              month={calendarMonth}
              postsByDay={postsByDay}
              onPrev={() =>
                setCalendarMonth(
                  new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1),
                )
              }
              onNext={() =>
                setCalendarMonth(
                  new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1),
                )
              }
            />
          </div>
          <aside className="min-w-0 space-y-6">
            <QueuePanel
              posts={data.scheduledPosts}
              pending={isPending}
              onCancel={cancelPost}
            />
          </aside>
        </div>

        {message ? (
          <p role="alert" className="rounded-lg border border-cv-danger/30 bg-cv-danger/8 px-4 py-3 text-body text-cv-danger">
            {message}
          </p>
        ) : null}
      </div>

      {modalOpen ? (
        <div className="fixed inset-0 z-modal flex items-end justify-center p-0 sm:items-center sm:p-4">
          <button
            type="button"
            className="cv-animate-overlay-in absolute inset-0 bg-cv-backdrop backdrop-blur-[4px]"
            aria-label="Close dialog"
            onClick={() => setModalOpen(false)}
          />
          <div className="cv-animate-dialog-in relative flex max-h-[86dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-xl border border-cv-border-strong bg-cv-bg-elevated shadow-modal sm:rounded-xl">
            <div className="flex items-start justify-between gap-4 border-b border-cv-border px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <h2 className="font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">
                  Post video to YouTube
                </h2>
                <p className="mt-1 text-body text-cv-text-secondary">
                  {modalStep === "pick"
                    ? "Choose a completed rendered video."
                    : "Add YouTube details and schedule the publish time."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className={buttonClasses({ variant: "ghost", size: "sm" })}
              >
                Close
              </button>
            </div>

            <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
              {modalStep === "pick" ? (
                <VideoPicker
                  videos={data.videos}
                  selectedVideoId={selectedVideoId}
                  onSelect={chooseVideo}
                />
              ) : (
                <ScheduleDetailsForm
                  video={selectedVideo}
                  youtubeAccounts={data.youtubeAccounts}
                  selectedAccountId={selectedAccount?.id ?? ""}
                  title={title}
                  description={description}
                  scheduledAt={scheduledAt}
                  privacyStatus={privacyStatus}
                  timezone={timezone}
                  onAccountChange={setSelectedAccountId}
                  onTitleChange={setTitle}
                  onDescriptionChange={setDescription}
                  onScheduledAtChange={setScheduledAt}
                  onPrivacyStatusChange={setPrivacyStatus}
                />
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-cv-border px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
              <button
                type="button"
                onClick={() =>
                  modalStep === "details" ? setModalStep("pick") : setModalOpen(false)
                }
                className={buttonClasses({ variant: "ghost", size: "md" })}
              >
                {modalStep === "details" ? "Back" : "Cancel"}
              </button>
              {modalStep === "pick" ? (
                <button
                  type="button"
                  disabled={!selectedVideo}
                  onClick={() => setModalStep("details")}
                  className={buttonClasses({ variant: "primary", size: "md" })}
                >
                  Continue
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={submitSchedule}
                  className={buttonClasses({ variant: "primary", size: "md" })}
                >
                  {isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <Send className="h-4 w-4" aria-hidden />
                  )}
                  Schedule YouTube post
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PlatformPanel({
  youtubeAccounts,
  onDisconnect,
  pending,
}: {
  youtubeAccounts: ConnectedSocialAccount[];
  onDisconnect: (accountId: string) => void;
  pending: boolean;
}): React.ReactElement {
  return (
    <section className="rounded-lg border border-cv-border bg-cv-bg-surface p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">
            Connected apps
          </h2>
          <p className="mt-1 text-body text-cv-text-secondary">
            YouTube is available now. Other channels are staged for launch.
          </p>
        </div>
        <a
          href="/api/social/youtube/connect"
          className={buttonClasses({ variant: "secondary", size: "sm" })}
        >
          Add YouTube
        </a>
      </div>
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(210px,1fr))]">
        {youtubeAccounts.length > 0 ? (
          youtubeAccounts.map((account) => (
            <YouTubeAccountCard
              key={account.id}
              account={account}
              pending={pending}
              onDisconnect={onDisconnect}
            />
          ))
        ) : (
          <div className="flex flex-col rounded-lg border border-cv-border bg-cv-bg-card p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-cv-channel-youtube/14 text-cv-channel-youtube">
                <Youtube className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="font-sans text-title font-semibold text-cv-text-primary">
                  YouTube
                </p>
                <p className="truncate text-caption text-cv-text-secondary">
                  Not connected
                </p>
              </div>
            </div>
            <a
              href="/api/social/youtube/connect"
              className={buttonClasses({ variant: "primary", size: "md", className: "mt-4 w-full" })}
            >
              Connect YouTube
            </a>
          </div>
        )}

        <ComingSoonCard
          icon={<Instagram className="size-5" aria-hidden />}
          title="Instagram"
        />
        <ComingSoonCard
          icon={<Play className="h-5 w-5" aria-hidden fill="currentColor" />}
          title="TikTok"
        />
      </div>
    </section>
  );
}

function YouTubeAccountCard({
  account,
  pending,
  onDisconnect,
}: {
  account: ConnectedSocialAccount;
  pending: boolean;
  onDisconnect: (accountId: string) => void;
}): React.ReactElement {
  return (
    <div className="flex flex-col rounded-lg border border-cv-border bg-cv-bg-card p-4">
      <div className="flex items-center gap-3">
        {account.picture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={account.picture}
            alt=""
            className="size-11 shrink-0 rounded-md border border-cv-border object-cover"
          />
        ) : (
          <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-cv-channel-youtube/14 text-cv-channel-youtube">
            <Youtube className="size-5" aria-hidden />
          </span>
        )}
        <div className="min-w-0">
          <p className="font-sans text-title font-semibold text-cv-text-primary">
            YouTube
          </p>
          <p className="truncate text-caption text-cv-text-secondary">
            {account.displayName ?? "Connected account"}
          </p>
          <p className="mt-0.5 truncate text-caption text-cv-text-tertiary">
            {account.email ?? "Email unavailable"}
          </p>
        </div>
      </div>
      <dl className="mt-4 space-y-1.5 rounded-sm border border-cv-border bg-cv-bg-deep/50 p-3 text-caption">
        <div className="flex justify-between gap-3">
          <dt className="text-cv-text-tertiary">Status</dt>
          <dd className="font-medium capitalize text-cv-success">
            {account.status.replace("_", " ")}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-cv-text-tertiary">Connected</dt>
          <dd className="text-right font-medium text-cv-text-secondary">
            {formatDateTime(account.connectedAt)}
          </dd>
        </div>
        {account.platformAccountId ? (
          <div className="flex justify-between gap-3">
            <dt className="text-cv-text-tertiary">Google ID</dt>
            <dd className="max-w-32 truncate text-right font-medium text-cv-text-secondary">
              {account.platformAccountId}
            </dd>
          </div>
        ) : null}
      </dl>
      <button
        type="button"
        onClick={() => onDisconnect(account.id)}
        disabled={pending}
        className={buttonClasses({ variant: "secondary", size: "sm", className: "mt-4 w-full" })}
      >
        Disconnect
      </button>
    </div>
  );
}

function ComingSoonCard({
  icon,
  title,
}: {
  icon: React.ReactNode;
  title: string;
}): React.ReactElement {
  return (
    <div className="flex flex-col rounded-lg border border-dashed border-cv-border-strong p-4">
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-cv-bg-card text-cv-text-tertiary">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="font-sans text-title font-semibold text-cv-text-primary">
            {title}
          </p>
          <p className="text-caption text-cv-text-tertiary">Coming soon</p>
        </div>
      </div>
      <div className="mt-4 rounded-md border border-cv-border py-2 text-center text-caption font-medium uppercase tracking-[0.06em] text-cv-text-tertiary">
        STAGED
      </div>
    </div>
  );
}

function CalendarPanel({
  month,
  postsByDay,
  onPrev,
  onNext,
}: {
  month: Date;
  postsByDay: Map<string, ScheduledPostItem[]>;
  onPrev: () => void;
  onNext: () => void;
}): React.ReactElement {
  const days = calendarDays(month);
  const monthLabel = new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    month: "long",
    year: "numeric",
  }).format(month);
  const todayKey = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  })();

  return (
    <section className="rounded-lg border border-cv-border bg-cv-bg-surface p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="size-[18px] text-cv-text-tertiary" aria-hidden />
          <h2 className="font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">
            Calendar
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onPrev}
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            Prev
          </button>
          <span className="min-w-[7.5rem] text-center text-body font-semibold tabular-nums text-cv-text-primary">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={onNext}
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            Next
          </button>
        </div>
      </div>
      <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-px overflow-hidden rounded-md border border-cv-border bg-cv-border">
        {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((day) => (
          <div
            key={day}
            className="truncate bg-cv-bg-elevated px-0.5 py-2 text-center text-caption font-medium tracking-[0.06em] text-cv-text-tertiary"
          >
            {day}
          </div>
        ))}
        {days.map((day) => {
          const key = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
          const posts = postsByDay.get(key) ?? [];
          const inMonth = monthKey(day) === monthKey(month);
          const isToday = key === todayKey;
          return (
            <div
              key={day.toISOString()}
              className={cn(
                "min-h-[64px] min-w-0 bg-cv-bg-surface p-1 sm:min-h-[88px] sm:p-2",
                !inMonth && "bg-cv-bg-deep/70",
                isToday &&
                  "[background-image:linear-gradient(var(--cv-gold-wash),var(--cv-gold-wash))]",
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={cn(
                    "font-mono text-caption tabular-nums",
                    inMonth ? "text-cv-text-primary" : "text-cv-text-tertiary",
                  )}
                >
                  {day.getDate()}
                </span>
                {isToday ? (
                  <span className="hidden rounded-xs border border-cv-gold-muted px-1 text-caption font-medium text-cv-accent sm:inline">
                    TODAY
                  </span>
                ) : null}
              </div>
              <div className="mt-1.5 space-y-1">
                {posts.slice(0, 3).map((post) => (
                  <div
                    key={post.id}
                    className="flex min-w-0 items-center justify-center gap-1.5 rounded-xs border border-cv-border bg-cv-bg-card px-1 py-1 sm:justify-start sm:px-1.5 sm:py-0.5"
                    title={`${chipTime(post.scheduledAt)} ${post.title}`}
                  >
                    <span
                      className="size-1.5 shrink-0 rounded-full bg-cv-channel-youtube"
                      aria-hidden
                    />
                    <span className="hidden min-w-0 truncate text-caption font-medium text-cv-text-primary sm:inline">
                      {chipTime(post.scheduledAt)} {post.title}
                    </span>
                  </div>
                ))}
                {posts.length > 3 ? (
                  <div className="truncate px-0.5 text-center text-caption text-cv-text-tertiary sm:px-1 sm:text-left">
                    +{posts.length - 3}<span className="hidden sm:inline"> more</span>
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
        <div className="flex items-center gap-2 text-caption text-cv-text-secondary">
          <span className="size-2 rounded-full bg-cv-channel-youtube" aria-hidden />
          YouTube · live
        </div>
        <div className="flex items-center gap-2 text-caption text-cv-text-secondary">
          <span className="size-2 rounded-full bg-cv-channel-instagram" aria-hidden />
          Instagram · staged
        </div>
        <div className="flex items-center gap-2 text-caption text-cv-text-secondary">
          <span className="size-2 rounded-full bg-cv-channel-tiktok" aria-hidden />
          TikTok · staged
        </div>
      </div>
    </section>
  );
}

function QueuePanel({
  posts,
  pending,
  onCancel,
}: {
  posts: ScheduledPostItem[];
  pending: boolean;
  onCancel: (postId: string) => void;
}): React.ReactElement {
  const upcoming = posts.filter((post) => post.status !== "cancelled");
  return (
    <section className="rounded-lg border border-cv-border bg-cv-bg-surface p-5 sm:p-6">
      <h2 className="font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">
        Publishing history
      </h2>
      <p className="mt-1 text-body text-cv-text-secondary">
        Videos scheduled, uploading, published, or failed.
      </p>
      <div className="mt-4">
        {upcoming.length === 0 ? (
          <div className="rounded-lg border border-dashed border-cv-border-strong px-4 py-8 text-center text-body text-cv-text-secondary">
            No scheduled posts yet.
          </div>
        ) : (
          upcoming.map((post) => {
            const tone = statusTone[post.status];
            const cancellable =
              post.status === "scheduled" ||
              post.status === "queued" ||
              post.status === "failed";
            return (
              <article
                key={post.id}
                className="border-t border-cv-border py-3 first:border-t-0 first:pt-1 last:pb-0"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={cn("h-2 w-2 shrink-0 rounded-full", tone.dot)}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-semibold text-cv-text-primary">
                      {post.title}
                    </p>
                    <p className="mt-0.5 truncate text-caption tabular-nums text-cv-text-tertiary">
                      YouTube · {formatDateTime(post.scheduledAt, post.timezone)}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "inline-flex h-[22px] shrink-0 items-center rounded-full border px-2 text-caption font-medium",
                      tone.badge,
                    )}
                  >
                    {statusCopy[post.status]}
                  </span>
                  {post.target?.external_url ? (
                    <a
                      href={post.target.external_url}
                      target="_blank"
                      rel="noreferrer"
                      title="Open on YouTube"
                      className="flex size-8 shrink-0 items-center justify-center rounded-md text-cv-text-tertiary transition-colors duration-fast hover:bg-cv-bg-elevated hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                      <span className="sr-only">Open on YouTube</span>
                    </a>
                  ) : null}
                  {cancellable ? (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => onCancel(post.id)}
                      title="Cancel post"
                      className="flex size-8 shrink-0 items-center justify-center rounded-md text-cv-text-tertiary transition-colors duration-fast hover:bg-cv-danger/10 hover:text-cv-danger disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      <span className="sr-only">Cancel post</span>
                    </button>
                  ) : null}
                </div>
                {post.errorMessage || post.target?.error_message ? (
                  <p className="ml-5 mt-2 break-words rounded-lg border border-cv-danger/30 bg-cv-danger/8 px-3 py-2 text-caption text-cv-danger">
                    {post.errorMessage ?? post.target?.error_message}
                  </p>
                ) : null}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}

function ComingSoonPanel(): React.ReactElement {
  return (
    <section className="rounded-lg border border-cv-border bg-cv-bg-surface p-5 sm:p-6">
      <h2 className="font-sans text-section font-semibold tracking-[-0.01em] text-cv-text-primary">
        Next channels
      </h2>
      <div className="mt-4 space-y-3">
        <div className="flex gap-3">
          <span
            className="mt-1.5 size-2 shrink-0 rounded-full bg-cv-channel-instagram"
            aria-hidden
          />
          <p className="text-body text-cv-text-secondary">
            <span className="font-semibold text-cv-text-primary">Instagram:</span>{" "}
            waiting for Meta app review and content publishing approval.
          </p>
        </div>
        <div className="flex gap-3">
          <span
            className="mt-1.5 size-2 shrink-0 rounded-full bg-cv-channel-tiktok"
            aria-hidden
          />
          <p className="text-body text-cv-text-secondary">
            <span className="font-semibold text-cv-text-primary">TikTok:</span>{" "}
            waiting for Content Posting API direct-post approval.
          </p>
        </div>
      </div>
    </section>
  );
}

function VideoPicker({
  videos,
  selectedVideoId,
  onSelect,
}: {
  videos: SchedulableVideo[];
  selectedVideoId: string | null;
  onSelect: (video: SchedulableVideo) => void;
}): React.ReactElement {
  if (videos.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-cv-border-strong px-6 py-12 text-center text-body text-cv-text-secondary">
        No completed videos are ready to schedule yet.
      </div>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {videos.map((video) => {
        const selected = selectedVideoId === video.id;
        return (
          <button
            key={video.id}
            type="button"
            onClick={() => onSelect(video)}
            className={cn(
              "overflow-hidden rounded-lg border text-left transition-colors duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
              selected
                ? "border-cv-gold-muted bg-cv-accent-wash"
                : "border-cv-border bg-cv-bg-card hover:border-cv-border-strong",
            )}
          >
            <div className="relative aspect-video bg-cv-bg-deep">
              {video.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={video.thumbnailUrl}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : (
                <video
                  src={video.videoUrl}
                  className="absolute inset-0 h-full w-full object-cover"
                  muted
                  playsInline
                  preload="metadata"
                />
              )}
              {selected ? (
                <span className="absolute right-2 top-2 rounded-full bg-cv-accent p-1 text-cv-accent-ink">
                  <CheckCircle2 className="h-4 w-4" aria-hidden />
                </span>
              ) : null}
            </div>
            <div className="p-3">
              <p className="line-clamp-2 text-body font-semibold text-cv-text-primary">
                {video.title}
              </p>
              <p className="mt-1 font-mono text-caption tabular-nums text-cv-text-tertiary">
                {video.durationSecs ? `${Math.round(video.durationSecs)}s` : "Rendered"} · {video.aspect}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function ScheduleDetailsForm({
  video,
  youtubeAccounts,
  selectedAccountId,
  title,
  description,
  scheduledAt,
  privacyStatus,
  timezone,
  onAccountChange,
  onTitleChange,
  onDescriptionChange,
  onScheduledAtChange,
  onPrivacyStatusChange,
}: {
  video: SchedulableVideo | null;
  youtubeAccounts: ConnectedSocialAccount[];
  selectedAccountId: string;
  title: string;
  description: string;
  scheduledAt: string;
  privacyStatus: "public" | "unlisted" | "private";
  timezone: string;
  onAccountChange: (value: string) => void;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onScheduledAtChange: (value: string) => void;
  onPrivacyStatusChange: (value: "public" | "unlisted" | "private") => void;
}): React.ReactElement {
  const scheduleDate = toLocalDateValue(scheduledAt);
  const scheduleTime = toLocalTimeValue(scheduledAt);
  const selectedAccount =
    youtubeAccounts.find((account) => account.id === selectedAccountId) ??
    youtubeAccounts[0] ??
    null;
  const setQuickTime = (minutesFromNow: number) => {
    onScheduledAtChange(quickScheduleValue(minutesFromNow));
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
      <div className="self-start rounded-lg border border-cv-border bg-cv-bg-card p-3">
        <div className="aspect-video overflow-hidden rounded-sm bg-cv-bg-deep">
          {video ? (
            <video
              src={video.videoUrl}
              poster={video.thumbnailUrl ?? undefined}
              className="h-full w-full object-cover"
              muted
              playsInline
              preload="metadata"
            />
          ) : null}
        </div>
        <p className="mt-3 line-clamp-2 text-body font-semibold text-cv-text-primary">
          {video?.title ?? "No video selected"}
        </p>
      </div>
      <div className="space-y-4">
        <label className="block">
          <span className="text-label font-medium text-cv-text-primary">
            YouTube account
          </span>
          <select
            value={selectedAccount?.id ?? ""}
            onChange={(e) => onAccountChange(e.target.value)}
            className="mt-2 h-10 px-3 w-full rounded-md border border-cv-border bg-cv-bg-deep text-body text-cv-text-primary outline-none transition-[border-color,box-shadow] duration-fast ease-cv placeholder:text-cv-text-tertiary hover:border-cv-border-strong focus:border-cv-border-strong focus:ring-3 focus:ring-cv-accent/35"
          >
            {youtubeAccounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.displayName ?? "YouTube account"}
                {account.email ? ` (${account.email})` : ""}
              </option>
            ))}
          </select>
          {selectedAccount ? (
            <span className="mt-2 flex items-center gap-2 rounded-md border border-cv-border bg-cv-bg-deep/50 px-3 py-2 text-caption text-cv-text-secondary">
              {selectedAccount.picture ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selectedAccount.picture}
                  alt=""
                  className="h-6 w-6 rounded-md object-cover"
                />
              ) : (
                <Youtube className="size-4 text-cv-channel-youtube" aria-hidden />
              )}
              <span className="min-w-0 truncate">
                {selectedAccount.displayName ?? "Connected account"}
                {selectedAccount.email ? ` · ${selectedAccount.email}` : ""}
              </span>
            </span>
          ) : null}
        </label>
        <label className="block">
          <span className="text-label font-medium text-cv-text-primary">
            YouTube title
          </span>
          <input
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            maxLength={100}
            className="mt-2 h-10 px-3 w-full rounded-md border border-cv-border bg-cv-bg-deep text-body text-cv-text-primary outline-none transition-[border-color,box-shadow] duration-fast ease-cv placeholder:text-cv-text-tertiary hover:border-cv-border-strong focus:border-cv-border-strong focus:ring-3 focus:ring-cv-accent/35"
          />
          <span className="mt-1 block text-right font-mono text-caption tabular-nums text-cv-text-tertiary">
            {title.length}/100
          </span>
        </label>
        <label className="block">
          <span className="text-label font-medium text-cv-text-primary">
            Description
          </span>
          <textarea
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            rows={5}
            maxLength={5000}
            placeholder="Add description, links, and hashtags..."
            className="mt-2 resize-y px-3 py-2.5 w-full rounded-md border border-cv-border bg-cv-bg-deep text-body text-cv-text-primary outline-none transition-[border-color,box-shadow] duration-fast ease-cv placeholder:text-cv-text-tertiary hover:border-cv-border-strong focus:border-cv-border-strong focus:ring-3 focus:ring-cv-accent/35"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-cv-border bg-cv-bg-deep/50 p-3">
            <span className="text-label font-medium text-cv-text-primary">
              Publish schedule
            </span>
            <label className="mt-2 block">
              <span className="sr-only">Publish date and time</span>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => onScheduledAtChange(e.target.value)}
                className="h-10 px-3 w-full rounded-md border border-cv-border bg-cv-bg-deep text-body text-cv-text-primary outline-none transition-[border-color,box-shadow] duration-fast ease-cv placeholder:text-cv-text-tertiary hover:border-cv-border-strong focus:border-cv-border-strong focus:ring-3 focus:ring-cv-accent/35"
              />
            </label>
            <div className="mt-2 grid grid-cols-[minmax(0,1fr)_120px] gap-2">
              <label className="block">
                <span className="sr-only">Publish date</span>
                <input
                  type="date"
                  value={scheduleDate}
                  onChange={(e) =>
                    onScheduledAtChange(
                      combineLocalDateTime(e.target.value, scheduleTime || "09:00"),
                    )
                  }
                  className="h-10 px-3 w-full rounded-md border border-cv-border bg-cv-bg-deep text-body text-cv-text-primary outline-none transition-[border-color,box-shadow] duration-fast ease-cv placeholder:text-cv-text-tertiary hover:border-cv-border-strong focus:border-cv-border-strong focus:ring-3 focus:ring-cv-accent/35"
                />
              </label>
              <label className="block">
                <span className="sr-only">Publish time</span>
                <input
                  type="time"
                  value={scheduleTime}
                  onChange={(e) =>
                    onScheduledAtChange(
                      combineLocalDateTime(scheduleDate, e.target.value || "09:00"),
                    )
                  }
                  className="h-10 px-3 w-full rounded-md border border-cv-border bg-cv-bg-deep text-body text-cv-text-primary outline-none transition-[border-color,box-shadow] duration-fast ease-cv placeholder:text-cv-text-tertiary hover:border-cv-border-strong focus:border-cv-border-strong focus:ring-3 focus:ring-cv-accent/35"
                />
              </label>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[
                { label: "30m", minutes: 30 },
                { label: "2h", minutes: 120 },
                { label: "Tomorrow", minutes: 24 * 60 },
              ].map((option) => (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => setQuickTime(option.minutes)}
                  className="inline-flex h-7 items-center rounded-full border border-cv-border bg-cv-bg-card px-2.5 text-caption font-medium text-cv-text-secondary transition-colors duration-fast hover:border-cv-border-strong hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
                >
                  {option.label}
                </button>
              ))}
            </div>
            <span className="mt-2 block text-caption text-cv-text-tertiary">
              Timezone: {timezone}
            </span>
          </div>
          <div>
            <span className="text-label font-medium text-cv-text-primary">
              YouTube visibility
            </span>
            <div className="mt-2 flex h-10 items-center rounded-md border border-cv-border bg-cv-bg-deep/50 px-3 text-body text-cv-text-secondary">
              Public when published
            </div>
            <input
              type="hidden"
              value={privacyStatus}
              onChange={() => onPrivacyStatusChange("public")}
            />
          </div>
        </div>
        <p className="rounded-md border border-cv-border bg-cv-bg-deep/50 px-3 py-2 text-caption text-cv-text-tertiary">
          Future YouTube posts are uploaded as private with a native YouTube
          publish time. The post moves to published in CreatVid after that window.
        </p>
      </div>
    </div>
  );
}
