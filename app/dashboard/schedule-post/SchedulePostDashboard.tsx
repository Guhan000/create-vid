"use client";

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
    badge: "bg-cv-gold-wash text-cv-gold-bright",
  },
  queued: {
    dot: "bg-[#4cc6e6]",
    badge: "bg-[rgba(76,198,230,0.16)] text-[#7ad6ee]",
  },
  uploading: {
    dot: "bg-[#4cc6e6]",
    badge: "bg-[rgba(76,198,230,0.16)] text-[#7ad6ee]",
  },
  published: {
    dot: "bg-[#28c840]",
    badge: "bg-[rgba(40,200,64,0.16)] text-[#5fe27a]",
  },
  failed: {
    dot: "bg-[#ff5f57]",
    badge: "bg-[rgba(255,95,87,0.16)] text-[#ff8a84]",
  },
  cancelled: {
    dot: "bg-cv-text-tertiary",
    badge: "bg-cv-bg-elevated text-cv-text-secondary",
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

/** Local HH:MM for a calendar chip — matches the local-day bucketing below. */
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
    <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 border-b border-cv-border pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-cv-text-tertiary">
              Publishing
            </p>
            <h1 className="mt-2 font-display text-[26px] font-bold tracking-tight text-cv-text-primary">
              Schedule Post
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-cv-text-secondary">
              Schedule completed CreatVid videos to YouTube. Instagram and TikTok
              are staged here for approval and launch later.
            </p>
          </div>
          <button
            type="button"
            onClick={openPostModal}
            disabled={data.youtubeAccounts.length === 0 || data.videos.length === 0}
            className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] bg-cv-accent px-[18px] text-sm font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover disabled:pointer-events-none disabled:opacity-45"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Post video
          </button>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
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
          <aside className="space-y-5">
            <QueuePanel
              posts={data.scheduledPosts}
              pending={isPending}
              onCancel={cancelPost}
            />
            <ComingSoonPanel />
          </aside>
        </div>

        {message ? (
          <p className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {message}
          </p>
        ) : null}
      </div>

      {modalOpen ? (
        <div className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-4">
          <button
            type="button"
            className="absolute inset-0 bg-cv-bg-deep/80 backdrop-blur-[4px]"
            aria-label="Close dialog"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative z-10 flex max-h-[86dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl border border-cv-border-strong bg-cv-bg-surface shadow-2xl sm:rounded-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-cv-border bg-cv-bg-elevated/30 px-5 py-4">
              <div>
                <h2 className="font-display text-lg font-semibold tracking-tight text-cv-text-primary">
                  Post video to YouTube
                </h2>
                <p className="mt-1 text-sm text-cv-text-tertiary">
                  {modalStep === "pick"
                    ? "Choose a completed rendered video."
                    : "Add YouTube details and schedule the publish time."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-cv-border px-3 py-2 text-sm text-cv-text-secondary transition hover:bg-cv-bg-elevated"
              >
                Close
              </button>
            </div>

            <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto p-4">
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

            <div className="flex items-center justify-between gap-3 border-t border-cv-border bg-cv-bg-surface/95 px-5 py-4">
              <button
                type="button"
                onClick={() =>
                  modalStep === "details" ? setModalStep("pick") : setModalOpen(false)
                }
                className="rounded-xl border border-cv-border px-4 py-2 text-sm font-semibold text-cv-text-secondary transition hover:bg-cv-bg-elevated"
              >
                {modalStep === "details" ? "Back" : "Cancel"}
              </button>
              {modalStep === "pick" ? (
                <button
                  type="button"
                  disabled={!selectedVideo}
                  onClick={() => setModalStep("details")}
                  className="inline-flex items-center gap-2 rounded-xl bg-cv-accent px-4 py-2 text-sm font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover disabled:pointer-events-none disabled:opacity-45"
                >
                  Continue
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={submitSchedule}
                  className="inline-flex items-center gap-2 rounded-xl bg-cv-accent px-4 py-2 text-sm font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover disabled:pointer-events-none disabled:opacity-45"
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
    <section className="rounded-2xl border border-cv-border bg-cv-bg-surface p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-[17px] font-semibold tracking-tight text-cv-text-primary">
            Connected apps
          </h2>
          <p className="mt-1 text-[13px] text-cv-text-secondary">
            YouTube is available now. Other channels are staged for launch.
          </p>
        </div>
        <a
          href="/api/social/youtube/connect"
          className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-[9px] bg-cv-accent px-3.5 text-[13px] font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover"
        >
          Add YouTube
        </a>
      </div>
      <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(210px,1fr))]">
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
          <div className="rounded-[13px] border border-cv-border-strong bg-cv-bg-elevated p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[11px] bg-[rgba(255,60,60,0.14)] text-[#ff4d4d]">
                <Youtube className="h-[22px] w-[22px]" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-cv-text-primary">
                  YouTube
                </p>
                <p className="truncate text-xs text-cv-text-secondary">
                  Not connected
                </p>
              </div>
            </div>
            <a
              href="/api/social/youtube/connect"
              className="mt-3.5 inline-flex h-10 w-full items-center justify-center rounded-[9px] bg-cv-accent text-[13px] font-semibold text-cv-accent-ink transition hover:bg-cv-accent-hover"
            >
              Connect YouTube
            </a>
          </div>
        )}

        <ComingSoonCard
          icon={<Instagram className="h-[22px] w-[22px]" aria-hidden />}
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
    <div className="rounded-[13px] border border-cv-border-strong bg-cv-bg-elevated p-4">
      <div className="flex items-center gap-3">
        {account.picture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={account.picture}
            alt=""
            className="h-11 w-11 shrink-0 rounded-[11px] border border-cv-border object-cover"
          />
        ) : (
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[11px] bg-[rgba(255,60,60,0.14)] text-[#ff4d4d]">
            <Youtube className="h-[22px] w-[22px]" aria-hidden />
          </span>
        )}
        <div className="min-w-0">
          <p className="font-display text-base font-bold text-cv-text-primary">
            YouTube
          </p>
          <p className="truncate text-xs text-cv-text-secondary">
            {account.displayName ?? "Connected account"}
          </p>
          <p className="mt-0.5 truncate text-xs text-cv-text-tertiary">
            {account.email ?? "Email unavailable"}
          </p>
        </div>
      </div>
      <dl className="mt-3.5 space-y-1.5 rounded-lg border border-cv-border bg-cv-bg-deep/45 p-3 text-xs">
        <div className="flex justify-between gap-3">
          <dt className="text-cv-text-tertiary">Status</dt>
          <dd className="font-medium capitalize text-[#5fe27a]">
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
        className="mt-3.5 inline-flex h-9 w-full items-center justify-center rounded-[9px] border border-cv-border text-xs font-semibold text-cv-text-secondary transition hover:bg-cv-bg-card disabled:pointer-events-none disabled:opacity-50"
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
    <div className="rounded-[13px] border border-dashed border-cv-border-strong bg-cv-bg-surface p-4 opacity-70">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[11px] bg-cv-bg-card text-cv-text-secondary">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="font-display text-base font-bold text-cv-text-primary">
            {title}
          </p>
          <p className="text-xs text-cv-text-secondary">Coming soon</p>
        </div>
      </div>
      <div className="mt-3.5 rounded-[9px] border border-cv-border py-2.5 text-center font-mono text-xs font-semibold tracking-[0.08em] text-cv-text-tertiary">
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
    <section className="rounded-2xl border border-cv-border bg-cv-bg-surface p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CalendarDays className="h-[18px] w-[18px] text-cv-gold-bright" aria-hidden />
          <h2 className="font-display text-[17px] font-semibold tracking-tight text-cv-text-primary">
            Calendar
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onPrev}
            className="rounded-full border border-cv-border-strong bg-cv-bg-elevated px-3.5 py-1.5 text-[13px] text-cv-text-primary transition hover:bg-cv-bg-card"
          >
            Prev
          </button>
          <span className="min-w-[7.5rem] text-center font-display text-[15px] font-semibold text-cv-text-primary">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={onNext}
            className="rounded-full border border-cv-border-strong bg-cv-bg-elevated px-3.5 py-1.5 text-[13px] text-cv-text-primary transition hover:bg-cv-bg-card"
          >
            Next
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-[10px] border border-cv-border bg-cv-border">
        {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((day) => (
          <div
            key={day}
            className="bg-cv-bg-elevated px-1 py-2.5 text-center font-mono text-[10.5px] font-semibold tracking-[0.1em] text-cv-text-secondary"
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
                "min-h-[86px] bg-cv-bg-surface p-2",
                !inMonth && "bg-cv-bg-deep/70",
                isToday &&
                  "[background-image:linear-gradient(var(--cv-gold-wash),var(--cv-gold-wash))]",
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={cn(
                    "font-mono text-xs",
                    inMonth ? "text-cv-text-primary" : "text-cv-text-tertiary",
                  )}
                >
                  {day.getDate()}
                </span>
                {isToday ? (
                  <span className="rounded border border-cv-accent px-1 py-px font-mono text-[8px] font-semibold tracking-[0.08em] text-cv-gold-bright">
                    TODAY
                  </span>
                ) : null}
              </div>
              <div className="mt-1.5 space-y-1">
                {posts.slice(0, 3).map((post) => (
                  <div
                    key={post.id}
                    className="flex items-center gap-1.5 rounded-[5px] border border-[rgba(255,77,77,0.34)] bg-[rgba(255,77,77,0.14)] px-1.5 py-0.5"
                    title={post.title}
                  >
                    <span
                      className="h-[5px] w-[5px] shrink-0 rounded-full bg-[#ff4d4d]"
                      aria-hidden
                    />
                    <span className="truncate text-[10px] font-semibold leading-tight text-cv-text-primary">
                      {chipTime(post.scheduledAt)} {post.title}
                    </span>
                  </div>
                ))}
                {posts.length > 3 ? (
                  <div className="px-1 font-mono text-[10px] text-cv-text-tertiary">
                    +{posts.length - 3} more
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
        <div className="flex items-center gap-2 text-xs text-cv-text-secondary">
          <span className="h-2 w-2 rounded-full bg-[#ff4d4d]" aria-hidden />
          YouTube · live
        </div>
        <div className="flex items-center gap-2 text-xs text-cv-text-secondary">
          <span className="h-2 w-2 rounded-full bg-[#d6417f]" aria-hidden />
          Instagram · staged
        </div>
        <div className="flex items-center gap-2 text-xs text-cv-text-secondary">
          <span className="h-2 w-2 rounded-full bg-[#4cc6e6]" aria-hidden />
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
    <section className="rounded-2xl border border-cv-border bg-cv-bg-surface p-5 sm:p-6">
      <h2 className="font-display text-[17px] font-semibold tracking-tight text-cv-text-primary">
        Publishing history
      </h2>
      <p className="mt-1 text-[13px] text-cv-text-secondary">
        Videos scheduled, uploading, published, or failed.
      </p>
      <div className="mt-4">
        {upcoming.length === 0 ? (
          <div className="rounded-xl border border-dashed border-cv-border px-4 py-8 text-center text-sm text-cv-text-tertiary">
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
                    <p className="truncate text-[13px] font-semibold text-cv-text-primary">
                      {post.title}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[10.5px] text-cv-text-tertiary">
                      YouTube · {formatDateTime(post.scheduledAt, post.timezone)}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-[5px] px-[7px] py-[3px] font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em]",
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
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-cv-border text-cv-text-tertiary transition hover:bg-cv-bg-elevated hover:text-cv-text-primary"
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
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-cv-border text-cv-text-tertiary transition hover:bg-cv-bg-elevated hover:text-cv-text-primary disabled:pointer-events-none disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      <span className="sr-only">Cancel post</span>
                    </button>
                  ) : null}
                </div>
                {post.errorMessage || post.target?.error_message ? (
                  <p className="ml-5 mt-2 rounded-lg border border-rose-400/25 bg-rose-500/10 px-2 py-1.5 text-xs text-rose-200">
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
    <section className="rounded-2xl border border-cv-border bg-cv-bg-surface p-5 sm:p-6">
      <h2 className="font-display text-[17px] font-semibold tracking-tight text-cv-text-primary">
        Next channels
      </h2>
      <div className="mt-3.5 space-y-3.5">
        <div className="flex gap-3">
          <span
            className="mt-1.5 h-[7px] w-[7px] shrink-0 rounded-full bg-[#d6417f]"
            aria-hidden
          />
          <p className="text-[13px] leading-relaxed text-cv-text-secondary">
            <span className="font-semibold text-cv-text-primary">Instagram:</span>{" "}
            waiting for Meta app review and content publishing approval.
          </p>
        </div>
        <div className="flex gap-3">
          <span
            className="mt-1.5 h-[7px] w-[7px] shrink-0 rounded-full bg-[#4cc6e6]"
            aria-hidden
          />
          <p className="text-[13px] leading-relaxed text-cv-text-secondary">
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
      <div className="rounded-xl border border-dashed border-cv-border px-6 py-12 text-center text-sm text-cv-text-tertiary">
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
              "overflow-hidden rounded-xl border bg-cv-bg-elevated/40 text-left transition",
              selected
                ? "border-cv-accent bg-cv-gold-wash"
                : "border-cv-border hover:border-cv-border-strong",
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
              <p className="line-clamp-2 text-sm font-semibold text-cv-text-primary">
                {video.title}
              </p>
              <p className="mt-1 font-mono text-[11px] text-cv-text-tertiary">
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
      <div className="rounded-xl border border-cv-border bg-cv-bg-elevated/40 p-3">
        <div className="aspect-video overflow-hidden rounded-lg bg-cv-bg-deep">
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
        <p className="mt-3 line-clamp-2 text-sm font-semibold text-cv-text-primary">
          {video?.title ?? "No video selected"}
        </p>
      </div>
      <div className="space-y-4">
        <label className="block">
          <span className="text-xs font-semibold uppercase tracking-wide text-cv-text-tertiary">
            YouTube account
          </span>
          <select
            value={selectedAccount?.id ?? ""}
            onChange={(e) => onAccountChange(e.target.value)}
            className="mt-2 w-full rounded-xl border border-cv-border bg-cv-bg-deep/70 px-4 py-3 text-sm text-cv-text-primary outline-none transition focus:border-cv-border-strong focus:ring-2 focus:ring-cv-gold/25"
          >
            {youtubeAccounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.displayName ?? "YouTube account"}
                {account.email ? ` (${account.email})` : ""}
              </option>
            ))}
          </select>
          {selectedAccount ? (
            <span className="mt-2 flex items-center gap-2 rounded-lg border border-cv-border bg-cv-bg-deep/45 px-3 py-2 text-xs text-cv-text-secondary">
              {selectedAccount.picture ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selectedAccount.picture}
                  alt=""
                  className="h-6 w-6 rounded-md object-cover"
                />
              ) : (
                <Youtube className="h-4 w-4 text-[#ff4d4d]" aria-hidden />
              )}
              <span className="min-w-0 truncate">
                {selectedAccount.displayName ?? "Connected account"}
                {selectedAccount.email ? ` · ${selectedAccount.email}` : ""}
              </span>
            </span>
          ) : null}
        </label>
        <label className="block">
          <span className="text-xs font-semibold uppercase tracking-wide text-cv-text-tertiary">
            YouTube title
          </span>
          <input
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            maxLength={100}
            className="mt-2 w-full rounded-xl border border-cv-border bg-cv-bg-deep/70 px-4 py-3 text-sm text-cv-text-primary outline-none transition focus:border-cv-border-strong focus:ring-2 focus:ring-cv-gold/25"
          />
          <span className="mt-1 block text-right font-mono text-[11px] tabular-nums text-cv-text-tertiary">
            {title.length}/100
          </span>
        </label>
        <label className="block">
          <span className="text-xs font-semibold uppercase tracking-wide text-cv-text-tertiary">
            Description
          </span>
          <textarea
            value={description}
            onChange={(e) => onDescriptionChange(e.target.value)}
            rows={5}
            maxLength={5000}
            placeholder="Add description, links, and hashtags..."
            className="mt-2 w-full resize-y rounded-xl border border-cv-border bg-cv-bg-deep/70 px-4 py-3 text-sm leading-relaxed text-cv-text-primary outline-none transition placeholder:text-cv-text-tertiary focus:border-cv-border-strong focus:ring-2 focus:ring-cv-gold/25"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-cv-border bg-cv-bg-deep/45 p-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-cv-text-tertiary">
              Publish schedule
            </span>
            <label className="mt-2 block">
              <span className="sr-only">Publish date and time</span>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => onScheduledAtChange(e.target.value)}
                className="w-full rounded-lg border border-cv-border bg-cv-bg-deep/70 px-3 py-2.5 text-sm text-cv-text-primary outline-none transition focus:border-cv-border-strong focus:ring-2 focus:ring-cv-gold/25"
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
                  className="w-full rounded-lg border border-cv-border bg-cv-bg-deep/70 px-3 py-2.5 text-sm text-cv-text-primary outline-none transition focus:border-cv-border-strong focus:ring-2 focus:ring-cv-gold/25"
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
                  className="w-full rounded-lg border border-cv-border bg-cv-bg-deep/70 px-3 py-2.5 text-sm text-cv-text-primary outline-none transition focus:border-cv-border-strong focus:ring-2 focus:ring-cv-gold/25"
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
                  className="rounded-full border border-cv-border bg-cv-bg-elevated/50 px-2.5 py-1 text-[11px] font-medium text-cv-text-secondary transition hover:border-cv-border-strong hover:text-cv-text-primary"
                >
                  {option.label}
                </button>
              ))}
            </div>
            <span className="mt-2 block text-[11px] text-cv-text-tertiary">
              Timezone: {timezone}
            </span>
          </div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wide text-cv-text-tertiary">
              YouTube visibility
            </span>
            <div className="mt-2 rounded-xl border border-cv-border bg-cv-bg-deep/70 px-4 py-3 text-sm font-medium text-cv-text-primary">
              Public when published
            </div>
            <input
              type="hidden"
              value={privacyStatus}
              onChange={() => onPrivacyStatusChange("public")}
            />
          </div>
        </div>
        <p className="rounded-xl border border-cv-border bg-cv-bg-deep/50 px-3 py-2 text-xs leading-relaxed text-cv-text-tertiary">
          Future YouTube posts are uploaded as private with a native YouTube
          publish time. The post moves to published in CreatVid after that window.
        </p>
      </div>
    </div>
  );
}
