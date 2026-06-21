"use client";

import { cn } from "@/lib/utils";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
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
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cv-text-tertiary">
              Publishing
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-cv-text-primary">
              Schedule Post
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-cv-text-secondary">
              Schedule completed CreatVid videos to YouTube. Instagram and TikTok
              are staged here for approval and launch later.
            </p>
          </div>
          <button
            type="button"
            onClick={openPostModal}
            disabled={data.youtubeAccounts.length === 0 || data.videos.length === 0}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-cv-gold px-5 text-sm font-semibold text-cv-bg-deep shadow-[0_0_18px_var(--cv-gold-glow)] transition hover:bg-cv-gold-hover disabled:pointer-events-none disabled:opacity-45"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Post video
          </button>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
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
          <aside className="space-y-4">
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
                <h2 className="text-lg font-semibold text-cv-text-primary">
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
                  className="inline-flex items-center gap-2 rounded-xl bg-cv-gold px-4 py-2 text-sm font-semibold text-cv-bg-deep transition hover:bg-cv-gold-hover disabled:pointer-events-none disabled:opacity-45"
                >
                  Continue
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={submitSchedule}
                  className="inline-flex items-center gap-2 rounded-xl bg-cv-gold px-4 py-2 text-sm font-semibold text-cv-bg-deep transition hover:bg-cv-gold-hover disabled:pointer-events-none disabled:opacity-45"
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
    <section className="rounded-2xl border border-cv-border bg-cv-bg-surface/80 p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-cv-text-primary">Connected apps</h2>
          <p className="mt-1 text-xs text-cv-text-tertiary">
            YouTube is available now. Other channels are staged for launch.
          </p>
        </div>
        <a
          href="/api/social/youtube/connect"
          className="inline-flex h-9 items-center justify-center rounded-lg bg-cv-gold px-3 text-xs font-semibold text-cv-bg-deep transition hover:bg-cv-gold-hover"
        >
          Add YouTube
        </a>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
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
          <div className="rounded-xl border border-cv-border-strong bg-cv-bg-elevated/50 p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-500/15 text-red-300">
                <Youtube className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-cv-text-primary">YouTube</p>
                <p className="truncate text-xs text-cv-text-tertiary">Not connected</p>
              </div>
            </div>
            <a
              href="/api/social/youtube/connect"
              className="mt-4 inline-flex h-9 w-full items-center justify-center rounded-lg bg-cv-gold text-xs font-semibold text-cv-bg-deep transition hover:bg-cv-gold-hover"
            >
              Connect YouTube
            </a>
          </div>
        )}

        <ComingSoonCard
          icon={<Instagram className="h-5 w-5" aria-hidden />}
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
    <div className="rounded-xl border border-cv-border-strong bg-cv-bg-elevated/50 p-4">
      <div className="flex items-start gap-3">
        {account.picture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={account.picture}
            alt=""
            className="h-10 w-10 rounded-lg border border-cv-border object-cover"
          />
        ) : (
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-500/15 text-red-300">
            <Youtube className="h-5 w-5" aria-hidden />
          </span>
        )}
        <div className="min-w-0">
          <p className="font-semibold text-cv-text-primary">YouTube</p>
          <p className="truncate text-xs text-cv-text-secondary">
            {account.displayName ?? "Connected account"}
          </p>
          <p className="mt-0.5 truncate text-xs text-cv-text-tertiary">
            {account.email ?? "Email unavailable"}
          </p>
        </div>
      </div>
      <dl className="mt-4 space-y-1.5 rounded-lg border border-cv-border bg-cv-bg-deep/45 p-3 text-xs">
        <div className="flex justify-between gap-3">
          <dt className="text-cv-text-tertiary">Status</dt>
          <dd className="font-medium capitalize text-emerald-200">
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
        className="mt-4 inline-flex h-9 w-full items-center justify-center rounded-lg border border-cv-border text-xs font-semibold text-cv-text-secondary transition hover:bg-cv-bg-elevated disabled:pointer-events-none disabled:opacity-50"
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
    <div className="rounded-xl border border-dashed border-cv-border bg-cv-bg-elevated/30 p-4 opacity-80">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-cv-border bg-cv-bg-deep text-cv-text-tertiary">
          {icon}
        </span>
        <div>
          <p className="font-semibold text-cv-text-primary">{title}</p>
          <p className="text-xs text-cv-text-tertiary">Coming soon</p>
        </div>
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

  return (
    <section className="rounded-2xl border border-cv-border bg-cv-bg-surface/80 p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-cv-gold-bright" aria-hidden />
          <h2 className="text-sm font-semibold text-cv-text-primary">
            Calendar
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPrev}
            className="rounded-lg border border-cv-border px-3 py-1.5 text-xs text-cv-text-secondary transition hover:bg-cv-bg-elevated"
          >
            Prev
          </button>
          <span className="min-w-36 text-center text-sm font-semibold text-cv-text-primary">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={onNext}
            className="rounded-lg border border-cv-border px-3 py-1.5 text-xs text-cv-text-secondary transition hover:bg-cv-bg-elevated"
          >
            Next
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-cv-border bg-cv-border">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
          <div
            key={day}
            className="bg-cv-bg-elevated px-2 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-cv-text-tertiary"
          >
            {day}
          </div>
        ))}
        {days.map((day) => {
          const key = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
          const posts = postsByDay.get(key) ?? [];
          const inMonth = monthKey(day) === monthKey(month);
          return (
            <div
              key={day.toISOString()}
              className={cn(
                "min-h-24 bg-cv-bg-surface p-2",
                !inMonth && "bg-cv-bg-deep/70 text-cv-text-tertiary",
              )}
            >
              <div className="text-xs font-semibold text-cv-text-secondary">
                {day.getDate()}
              </div>
              <div className="mt-2 space-y-1">
                {posts.slice(0, 3).map((post) => (
                  <div
                    key={post.id}
                    className="truncate rounded-md border border-cv-border bg-cv-bg-elevated/60 px-2 py-1 text-[11px] text-cv-text-primary"
                    title={post.title}
                  >
                    {post.title}
                  </div>
                ))}
                {posts.length > 3 ? (
                  <div className="text-[11px] text-cv-text-tertiary">
                    +{posts.length - 3} more
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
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
    <section className="rounded-2xl border border-cv-border bg-cv-bg-surface/80 p-5">
      <h2 className="text-sm font-semibold text-cv-text-primary">
        Publishing history
      </h2>
      <p className="mt-1 text-xs text-cv-text-tertiary">
        Videos scheduled, uploading, published, or failed.
      </p>
      <div className="mt-4 space-y-3">
        {upcoming.length === 0 ? (
          <div className="rounded-xl border border-dashed border-cv-border px-4 py-8 text-center text-sm text-cv-text-tertiary">
            No scheduled posts yet.
          </div>
        ) : (
          upcoming.map((post) => (
            <article
              key={post.id}
              className="rounded-xl border border-cv-border bg-cv-bg-elevated/40 p-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-cv-text-primary">
                    {post.title}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-cv-text-tertiary">
                    <Clock3 className="h-3.5 w-3.5" aria-hidden />
                    {formatDateTime(post.scheduledAt, post.timezone)}
                  </p>
                </div>
                <StatusBadge status={post.status} />
              </div>
              {post.errorMessage || post.target?.error_message ? (
                <p className="mt-2 rounded-lg border border-rose-400/25 bg-rose-500/10 px-2 py-1.5 text-xs text-rose-200">
                  {post.errorMessage ?? post.target?.error_message}
                </p>
              ) : null}
              <div className="mt-3 flex items-center justify-end gap-2">
                {post.target?.external_url ? (
                  <a
                    href={post.target.external_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cv-border px-3 py-1.5 text-xs font-semibold text-cv-text-secondary transition hover:bg-cv-bg-elevated"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    YouTube
                  </a>
                ) : null}
                {post.status === "scheduled" || post.status === "queued" || post.status === "failed" ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => onCancel(post.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cv-border px-3 py-1.5 text-xs font-semibold text-cv-text-secondary transition hover:bg-cv-bg-elevated disabled:pointer-events-none disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    Cancel
                  </button>
                ) : null}
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

function StatusBadge({
  status,
}: {
  status: ScheduledPostItem["status"];
}): React.ReactElement {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
        status === "published"
          ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
          : status === "failed"
            ? "border-rose-400/30 bg-rose-500/10 text-rose-200"
            : status === "uploading" || status === "queued"
              ? "border-sky-400/30 bg-sky-500/10 text-sky-200"
              : "border-cv-gold-muted bg-cv-gold-subtle text-cv-gold-bright",
      )}
    >
      {statusCopy[status]}
    </span>
  );
}

function ComingSoonPanel(): React.ReactElement {
  return (
    <section className="rounded-2xl border border-cv-border bg-cv-bg-surface/80 p-5">
      <h2 className="text-sm font-semibold text-cv-text-primary">Next channels</h2>
      <div className="mt-4 space-y-2 text-sm text-cv-text-secondary">
        <p>Instagram: waiting for Meta app review and content publishing approval.</p>
        <p>TikTok: waiting for Content Posting API direct-post approval.</p>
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
                ? "border-cv-border-strong ring-1 ring-cv-gold-bright/60"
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
                <span className="absolute right-2 top-2 rounded-full bg-cv-gold p-1 text-cv-bg-deep">
                  <CheckCircle2 className="h-4 w-4" aria-hidden />
                </span>
              ) : null}
            </div>
            <div className="p-3">
              <p className="line-clamp-2 text-sm font-semibold text-cv-text-primary">
                {video.title}
              </p>
              <p className="mt-1 text-xs text-cv-text-tertiary">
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
                <Youtube className="h-4 w-4 text-red-300" aria-hidden />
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
          <span className="mt-1 block text-right text-[11px] text-cv-text-tertiary">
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
