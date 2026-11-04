"use client";

import { Alert } from "@/app/components/ui/Alert";
import { ButtonLink, IconButton, buttonClasses } from "@/app/components/ui/Button";
import { Tooltip } from "@/app/components/ui/Tooltip";
import type { SocialPlatformId, TikTokPrivacyLevel } from "@/lib/types/database";
import { captureEvent } from "@/lib/analytics/track";
import {
  allTimeZoneOptions, browserTimeZone, formatPublishMoment, readSavedScheduleZone, sameWallClock, saveScheduleZone,
  suggestedTimeZoneOptions, utcToZonedWallTime, zoneLabel, zonedWallTimeToUtc, type TimeZoneOption,
} from "@/lib/time/zone";
import { cn } from "@/lib/utils";
import { Check as CheckIcon, Clock, Film, Loader2, Plus, Send, X } from "lucide-react";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  cancelScheduledPost, createScheduledPost, disconnectSocialAccount, getSchedulePageData,
  getTikTokPostingOptions, retryScheduledTarget, type ConnectedSocialAccount,
  type SchedulePageData, type ScheduleTargetInput, type SchedulableVideo, type TikTokCreatorInfo,
} from "./actions";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { ConnectedApps } from "./components/ConnectedApps";
import { PostDetailDialog } from "./components/PostDetailDialog";
import { PublishingHistory } from "./components/PublishingHistory";
import { ScheduleCalendar } from "./components/ScheduleCalendar";
import {
  PLATFORM_LABEL, PlatformDot, PlatformTile, STOPPABLE_TARGET_STATUSES, TARGET_STATUS_LABEL, UPCOMING_STATUSES, VISIBLE_PLATFORMS, dayKey,
} from "./components/schedule-ui";

/** `datetime-local` value for "now + N minutes" as the clock reads in the chosen timezone. */
function quickScheduleValue(minutesFromNow: number, timeZone: string): string {
  return utcToZonedWallTime(new Date(Date.now() + minutesFromNow * 60_000), timeZone);
}

export function SchedulePostDashboard({ initialData, initialNotice = null }: { initialData: SchedulePageData; initialNotice?: string | null }): React.ReactElement {
  const [data, setData] = useState(initialData);
  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState<"video" | "details">("video");
  const [videoId, setVideoId] = useState(initialData.videos[0]?.id ?? "");
  const [selectedPlatforms, setSelectedPlatforms] = useState<SocialPlatformId[]>([]);
  const [accountIds, setAccountIds] = useState<Partial<Record<SocialPlatformId, string>>>({});
  // Wall-clock time in `scheduleZone` (not necessarily the device zone). Both are set when the composer opens.
  const [scheduledAt, setScheduledAt] = useState("");
  const [scheduleZone, setScheduleZone] = useState("");
  const [youtubeTitle, setYoutubeTitle] = useState(initialData.videos[0]?.title ?? "");
  const [youtubeDescription, setYoutubeDescription] = useState("");
  const [instagramCaption, setInstagramCaption] = useState("");
  const [instagramShareToFeed, setInstagramShareToFeed] = useState(true);
  const [facebookTitle, setFacebookTitle] = useState(initialData.videos[0]?.title ?? "");
  const [facebookDescription, setFacebookDescription] = useState("");
  const [threadsText, setThreadsText] = useState("");
  const [xText, setXText] = useState("");
  const [tiktokCaption, setTikTokCaption] = useState("");
  const [tiktokPrivacy, setTikTokPrivacy] = useState<TikTokPrivacyLevel | "">("");
  const [allowComment, setAllowComment] = useState(false);
  const [allowDuet, setAllowDuet] = useState(false);
  const [allowStitch, setAllowStitch] = useState(false);
  const [commercial, setCommercial] = useState(false);
  const [brandOrganic, setBrandOrganic] = useState(false);
  const [brandContent, setBrandContent] = useState(false);
  const [tiktokConsent, setTikTokConsent] = useState(false);
  const [tiktokInfo, setTikTokInfo] = useState<TikTokCreatorInfo | null>(null);
  const [tiktokLoading, setTikTokLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(initialNotice);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [isPending, startTransition] = useTransition();

  const selectedVideo = data.videos.find((video) => video.id === videoId) ?? null;
  const accountsFor = (platform: SocialPlatformId) => data.accounts.filter((account) => account.platform === platform && account.status === "connected");
  const hasVisibleAccount = data.accounts.some((account) => account.status === "connected"
    && data.availability[account.platform] && VISIBLE_PLATFORMS.includes(account.platform));
  const postsByDay = useMemo(() => {
    const output = new Map<string, SchedulePageData["scheduledPosts"]>();
    for (const post of data.scheduledPosts) {
      const key = dayKey(new Date(post.scheduledAt));
      output.set(key, [...(output.get(key) ?? []), post]);
    }
    return output;
  }, [data.scheduledPosts]);
  const messageIsSuccess = message?.endsWith("connected.") ?? false;

  function resetModal(): void {
    const video = selectedVideo ?? data.videos[0] ?? null;
    const defaults: Partial<Record<SocialPlatformId, string>> = {};
    for (const platform of VISIBLE_PLATFORMS) defaults[platform] = accountsFor(platform)[0]?.id;
    setVideoId(video?.id ?? ""); setYoutubeTitle(video?.title ?? ""); setFacebookTitle(video?.title ?? ""); setAccountIds(defaults);
    // This visit's choice, else the zone this browser last scheduled in, else the device zone.
    const zone = scheduleZone || readSavedScheduleZone() || browserTimeZone();
    setSelectedPlatforms([]); setScheduleZone(zone); setScheduledAt(quickScheduleValue(30, zone));
    setYoutubeDescription(""); setInstagramCaption(""); setFacebookDescription(""); setThreadsText(""); setXText(""); setTikTokCaption(""); setTikTokPrivacy("");
    setAllowComment(false); setAllowDuet(false); setAllowStitch(false); setCommercial(false);
    setBrandOrganic(false); setBrandContent(false); setTikTokConsent(false); setTikTokInfo(null);
    setMessage(null); setStep("video"); setModalOpen(true);
  }
  async function refresh(): Promise<void> { setData(await getSchedulePageData()); }
  async function loadTikTok(accountId: string): Promise<void> {
    if (!accountId) return;
    setTikTokLoading(true); setTikTokInfo(null);
    const result = await getTikTokPostingOptions(accountId);
    setTikTokLoading(false);
    if (!result.ok) { setMessage(result.error); return; }
    setTikTokInfo(result.data); setTikTokPrivacy("");
  }
  function togglePlatform(platform: SocialPlatformId): void {
    if (!data.availability[platform] || accountsFor(platform).length === 0) return;
    if (selectedPlatforms.includes(platform)) {
      setSelectedPlatforms((current) => current.filter((item) => item !== platform));
      return;
    }
    setSelectedPlatforms((current) => [...current, platform]);
    const id = accountIds[platform] ?? accountsFor(platform)[0]?.id ?? "";
    setAccountIds((current) => ({ ...current, [platform]: id }));
    if (platform === "tiktok") void loadTikTok(id);
  }
  function submit(): void {
    if (!selectedVideo) { setMessage("Choose a completed video."); return; }
    if (selectedPlatforms.length === 0) { setMessage("Choose at least one platform."); return; }
    if (selectedPlatforms.includes("tiktok") && (!tiktokPrivacy || !tiktokConsent || !tiktokInfo)) {
      setMessage("Choose TikTok visibility, review the account options, and confirm consent."); return;
    }
    if (commercial && !brandOrganic && !brandContent) {
      setMessage("Choose Your brand, Branded content, or both for commercial TikTok content."); return;
    }
    const targets: ScheduleTargetInput[] = [];
    for (const platform of selectedPlatforms) {
      const socialAccountId = accountIds[platform] ?? "";
      if (platform === "youtube") targets.push({ platform, socialAccountId, settings: { title: youtubeTitle, description: youtubeDescription, privacyStatus: "public" } });
      if (platform === "instagram") targets.push({ platform, socialAccountId, settings: { caption: instagramCaption, shareToFeed: instagramShareToFeed } });
      if (platform === "facebook") targets.push({ platform, socialAccountId, settings: { title: facebookTitle, description: facebookDescription } });
      if (platform === "threads") targets.push({ platform, socialAccountId, settings: { text: threadsText } });
      if (platform === "x") targets.push({ platform, socialAccountId, settings: { text: xText, madeWithAi: true } });
      if (platform === "tiktok" && tiktokPrivacy) targets.push({ platform, socialAccountId, settings: {
        caption: tiktokCaption, privacyLevel: tiktokPrivacy, allowComment, allowDuet, allowStitch,
        brandContent: commercial && brandContent, brandOrganic: commercial && brandOrganic,
        isAigc: true, consentedAt: new Date().toISOString(),
      } });
    }
    const zone = scheduleZone || browserTimeZone();
    const publishAt = zonedWallTimeToUtc(scheduledAt, zone);
    if (!publishAt) { setMessage("Pick a valid publish time."); return; }
    setMessage(null);
    startTransition(() => void (async () => {
      const result = await createScheduledPost({ videoGenerationId: selectedVideo.id,
        scheduledAt: publishAt.date.toISOString(),
        timezone: zone, targets });
      if (!result.ok) { setMessage(result.error); return; }
      captureEvent("social_post_scheduled", {
        destination_count: selectedPlatforms.length,
        platforms: selectedPlatforms.join(","),
        includes_tiktok: selectedPlatforms.includes("tiktok"),
        custom_timezone: zone !== browserTimeZone(),
      });
      saveScheduleZone(zone); // remembered per browser; the device zone clears it
      setModalOpen(false); await refresh();
    })());
  }
  function runAction(
    action: () => Promise<{ ok: true } | { ok: false; error: string }>,
    onSuccess: () => void,
  ): void {
    setMessage(null);
    startTransition(() => void (async () => {
      const result = await action();
      if (!result.ok) { setMessage(result.error); return; }
      onSuccess();
      await refresh();
    })());
  }

  // Presentation-only state: which row's action is spinning, and which post's detail popup is open.
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [detailPostId, setDetailPostId] = useState<string | null>(null);
  const videosById = useMemo(() => new Map(data.videos.map((video) => [video.id, video])), [data.videos]);
  const detailPost = data.scheduledPosts.find((post) => post.id === detailPostId) ?? null;
  const stats = useMemo(() => ({
    upcoming: data.scheduledPosts.filter((post) => UPCOMING_STATUSES.includes(post.status)).length,
    published: data.scheduledPosts.filter((post) => post.status === "published" || post.status === "partially_published").length,
    attention: data.scheduledPosts.filter((post) => post.status === "failed" || post.status === "partially_published").length,
    channels: data.accounts.filter((account) => account.status === "connected" && data.availability[account.platform] && VISIBLE_PLATFORMS.includes(account.platform)).length,
  }), [data]);
  const postBlockedReason = data.videos.length === 0 ? "Finish a video first. Only completed renders can be scheduled."
    : !hasVisibleAccount ? "Connect a channel below to start scheduling." : null;
  const track = (key: string, run: () => void): void => { setBusyKey(key); run(); };
  const onCancel = (id: string) => track(
    `cancel:${id}`,
    () => runAction(() => cancelScheduledPost(id), () => captureEvent("scheduled_post_cancelled")),
  );
  const onDisconnect = (account: ConnectedSocialAccount) => track(
    `disconnect:${account.id}`,
    () => runAction(
      () => disconnectSocialAccount(account.id, account.platform),
      () => captureEvent("social_account_disconnected", { platform: account.platform }),
    ),
  );
  // Destructive actions go through a confirm dialog first. It stays open (with a spinner) until the
  // action's transition settles, then closes on its own; errors still surface via `message`.
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [confirmSent, setConfirmSent] = useState(false);
  const confirmOpen = confirmRequest !== null && !(confirmSent && !isPending);
  const confirmLoading = confirmSent && isPending;
  const askConfirm = (request: ConfirmRequest): void => { setConfirmSent(false); setConfirmRequest(request); };
  const runConfirmed = (): void => {
    if (!confirmRequest) return;
    setConfirmSent(true);
    if (confirmRequest.kind === "cancel") onCancel(confirmRequest.postId);
    else onDisconnect(confirmRequest.account);
  };
  const confirmPost = confirmRequest?.kind === "cancel" ? data.scheduledPosts.find((post) => post.id === confirmRequest.postId) ?? null : null;
  const confirmAccount = confirmRequest?.kind === "disconnect" ? confirmRequest.account : null;
  const disconnectImpact = confirmAccount ? data.scheduledPosts.flatMap((post) => post.targets)
    .filter((target) => target.socialAccountId === confirmAccount.id && STOPPABLE_TARGET_STATUSES.includes(target.status)).length : 0;
  const onRetry = (id: string) => track(
    `retry:${id}`,
    () => runAction(() => retryScheduledTarget(id), () => captureEvent("scheduled_target_retried")),
  );
  const publishPreview = describePublishTime(scheduledAt, scheduleZone);

  useEffect(() => {
    // The full timezone list costs ~250 ms to build once; do it while idle so the picker opens instantly.
    const warm = () => { allTimeZoneOptions(); };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(warm, { timeout: 5000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(warm, 1500);
    return () => window.clearTimeout(id);
  }, []);

  const postButton = <button type="button" onClick={resetModal} disabled={data.videos.length === 0 || !hasVisibleAccount}
    className={buttonClasses({ variant: "primary" })}><Plus /> Schedule a video</button>;
  const notice = message ? <Alert tone={messageIsSuccess ? "success" : "danger"} title={<span className="break-words">{message}</span>}
    className="flex-row items-start sm:items-center [&>div:last-child]:pl-0"
    action={<IconButton aria-label="Dismiss" size="sm" onClick={() => setMessage(null)}><X /></IconButton>} /> : null;

  return (
    <div className="cv-scrollbar-dashboard -mx-[var(--cv-gutter,0px)] -mt-[var(--cv-gutter-top,0px)] min-h-0 flex-1 overflow-y-auto px-[var(--cv-gutter,0px)] pt-[var(--cv-gutter-top,0px)]">
      <div className="mx-auto flex w-full max-w-page flex-col gap-6 pb-12">
        <header className="flex flex-col gap-4 border-b border-cv-border pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="font-display text-page-title font-semibold tracking-[-0.02em] text-cv-text-primary">Schedule</h1>
            <p className="mt-1 max-w-[60ch] text-body text-cv-text-secondary">Publish finished videos to one or several connected channels.</p>
            <dl aria-label="Publishing summary" className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-body">
              <SummaryStat label="upcoming" value={stats.upcoming} />
              <SummaryStat label="published" value={stats.published} />
              <SummaryStat label={stats.attention === 1 ? "needs attention" : "need attention"} value={stats.attention} tone={stats.attention > 0 ? "danger" : undefined} />
              <SummaryStat label={stats.channels === 1 ? "channel" : "channels"} value={stats.channels} />
            </dl>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {isPending && !modalOpen ? <span role="status" className="inline-flex items-center gap-2 text-caption text-cv-text-tertiary"><Loader2 aria-hidden className="size-3.5 animate-spin" />Updating…</span> : null}
            {postBlockedReason ? <Tooltip content={postBlockedReason}><span tabIndex={0} className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent">{postButton}</span></Tooltip> : postButton}
          </div>
        </header>

        {!modalOpen ? notice : null}

        {data.videos.length === 0 ? <Alert tone="info" title="No finished videos yet"
          action={<ButtonLink href="/dashboard/create" size="sm" variant="secondary" icon={<Plus />}>Create a video</ButtonLink>}>
          Completed renders show up here automatically, ready to schedule.
        </Alert> : null}
        {data.videos.length > 0 && !hasVisibleAccount ? <Alert tone="info" title="Connect a channel to start scheduling">
          Pick a platform under Channels. You can post to several channels at once.
        </Alert> : null}

        {/* xl: calendar on the left, Channels + History stacked in a 380px rail. Below xl: Channels, Calendar, History. */}
        <div className="grid gap-x-10 gap-y-12 xl:grid-cols-[minmax(0,1fr)_380px] xl:grid-rows-[auto_1fr]">
          <ConnectedApps data={data} pending={isPending} busyKey={busyKey} className="xl:col-start-2 xl:row-start-1"
            onDisconnect={(account) => askConfirm({ kind: "disconnect", account })} />
          <ScheduleCalendar className="xl:col-start-1 xl:row-span-2 xl:row-start-1" month={month} postsByDay={postsByDay} videosById={videosById} onOpenPost={setDetailPostId}
            onPrevious={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
            onNext={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
            onToday={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))} />
          <PublishingHistory className="xl:col-start-2 xl:row-start-2" posts={data.scheduledPosts} videosById={videosById} pending={isPending} busyKey={busyKey}
            onCancel={(id) => askConfirm({ kind: "cancel", postId: id })} onRetry={onRetry} onOpenPost={setDetailPostId} />
        </div>
      </div>

      <PostDetailDialog post={detailPost} video={detailPost ? videosById.get(detailPost.videoGenerationId) : undefined}
        accounts={data.accounts} pending={isPending} busyKey={busyKey}
        onClose={() => setDetailPostId(null)} onCancel={(id) => askConfirm({ kind: "cancel", postId: id })} onRetry={onRetry} />

      <ConfirmDialog open={confirmOpen} loading={confirmLoading} onConfirm={runConfirmed} onClose={() => setConfirmRequest(null)}
        title={confirmAccount ? `Disconnect ${PLATFORM_LABEL[confirmAccount.platform]}?` : "Cancel this scheduled post?"}
        confirmLabel={confirmAccount ? "Disconnect" : "Cancel post"}
        description={confirmAccount
          ? <>CreatVid will lose access to <strong className="break-words text-cv-text-primary">{confirmAccount.displayName ?? "this account"}</strong>. You can reconnect it any time.</>
          : <>Destinations that haven&apos;t published yet won&apos;t be posted. This can&apos;t be undone.</>}>
        {confirmAccount && disconnectImpact > 0 ? <p className="rounded-md border border-cv-warning/30 bg-cv-warning/8 p-3 text-body text-cv-warning">
          {disconnectImpact} pending or failed {disconnectImpact === 1 ? "destination" : "destinations"} for this account will be cancelled.
        </p> : null}
        {confirmPost ? <div className="rounded-md border border-cv-border bg-cv-bg-card p-3">
          <p className="line-clamp-2 break-words font-semibold text-cv-text-primary">{confirmPost.title}</p>
          <ul className="mt-2 space-y-1.5">{confirmPost.targets.map((target) => {
            const stops = STOPPABLE_TARGET_STATUSES.includes(target.status);
            return <li key={target.id} className="flex items-center gap-2 text-caption">
              <PlatformDot platform={target.platform} />
              <span className="text-cv-text-secondary">{PLATFORM_LABEL[target.platform]}</span>
              <span className={cn("ml-auto", stops ? "text-cv-danger" : "text-cv-text-tertiary")}>{stops ? "Will be cancelled" : `${TARGET_STATUS_LABEL[target.status]} · unchanged`}</span>
            </li>;
          })}</ul>
        </div> : null}
      </ConfirmDialog>

      {modalOpen ? <div className="fixed inset-0 z-modal flex items-end justify-center sm:items-center sm:p-4">
        <button type="button" aria-label="Close dialog" className="cv-animate-overlay-in absolute inset-0 bg-cv-backdrop backdrop-blur-[4px]" onClick={() => setModalOpen(false)} />
        <section role="dialog" aria-modal="true" aria-labelledby="schedule-title" className="cv-animate-dialog-in relative flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-xl border border-cv-border-strong bg-cv-bg-elevated shadow-modal sm:rounded-xl">
          <header className="flex items-start gap-4 border-b border-cv-border px-5 py-4 sm:px-6">
            <div className="min-w-0 flex-1">
              <h2 id="schedule-title" className="text-section font-semibold text-cv-text-primary">Schedule video</h2>
              <p className="mt-1 text-body text-cv-text-secondary">{step === "video" ? "Choose a completed render." : "Choose destinations and platform settings."}</p>
              <ol aria-label="Steps" className="mt-3 flex items-center gap-2 text-caption">
                <StepPill index={1} label="Video" state={step === "video" ? "current" : "done"} />
                <span aria-hidden className="h-px w-6 bg-cv-border-strong" />
                <StepPill index={2} label="Destinations & details" state={step === "details" ? "current" : "upcoming"} />
              </ol>
            </div>
            <IconButton aria-label="Close" size="sm" onClick={() => setModalOpen(false)} className="-mr-1.5 -mt-1"><X /></IconButton>
          </header>
          <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
            {step === "video" ? <VideoPicker videos={data.videos} selectedId={videoId} onSelect={(video) => { setVideoId(video.id); setYoutubeTitle(video.title); setFacebookTitle(video.title); }} />
              : <DetailsForm data={data} video={selectedVideo} selectedPlatforms={selectedPlatforms} accountIds={accountIds}
                  scheduledAt={scheduledAt} scheduleZone={scheduleZone} youtubeTitle={youtubeTitle} youtubeDescription={youtubeDescription}
                  instagramCaption={instagramCaption} instagramShareToFeed={instagramShareToFeed}
                  facebookTitle={facebookTitle} facebookDescription={facebookDescription} threadsText={threadsText} xText={xText}
                  tiktokCaption={tiktokCaption} tiktokPrivacy={tiktokPrivacy} tiktokInfo={tiktokInfo}
                  tiktokLoading={tiktokLoading} allowComment={allowComment} allowDuet={allowDuet} allowStitch={allowStitch}
                  commercial={commercial} brandOrganic={brandOrganic} brandContent={brandContent} tiktokConsent={tiktokConsent}
                  onTogglePlatform={togglePlatform} onAccountChange={(platform, id) => { setAccountIds((current) => ({ ...current, [platform]: id })); if (platform === "tiktok") void loadTikTok(id); }}
                  onScheduledAt={setScheduledAt} onScheduleZone={setScheduleZone} onYoutubeTitle={setYoutubeTitle} onYoutubeDescription={setYoutubeDescription}
                  onInstagramCaption={setInstagramCaption} onInstagramShareToFeed={setInstagramShareToFeed}
                  onFacebookTitle={setFacebookTitle} onFacebookDescription={setFacebookDescription} onThreadsText={setThreadsText} onXText={setXText}
                  onTikTokCaption={setTikTokCaption} onTikTokPrivacy={setTikTokPrivacy}
                  onAllowComment={setAllowComment} onAllowDuet={setAllowDuet} onAllowStitch={setAllowStitch}
                  onCommercial={setCommercial} onBrandOrganic={setBrandOrganic} onBrandContent={setBrandContent}
                  onTikTokConsent={setTikTokConsent} />}
          </div>
          {notice ? <div className="border-t border-cv-border px-5 pt-4 sm:px-6">{notice}</div> : null}
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-cv-border px-5 py-4 sm:px-6">
            <button type="button" className={buttonClasses({ variant: "ghost" })} onClick={() => step === "details" ? setStep("video") : setModalOpen(false)}>{step === "details" ? "Back" : "Cancel"}</button>
            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-3">
              {step === "video" && selectedVideo ? <span className="min-w-0 max-w-full truncate text-caption text-cv-text-tertiary max-sm:hidden">Selected: <span className="text-cv-text-secondary">{selectedVideo.title}</span></span> : null}
              {step === "details" ? <span className="flex min-w-0 items-center gap-2 text-caption text-cv-text-tertiary max-sm:hidden">
                {selectedPlatforms.length > 0 ? <span className="flex items-center gap-1">{selectedPlatforms.map((platform) => <PlatformDot key={platform} platform={platform} />)}</span> : null}
                <span className="truncate">{selectedPlatforms.length === 0 ? "No destinations yet" : `${selectedPlatforms.length} ${selectedPlatforms.length === 1 ? "destination" : "destinations"}`}{publishPreview ? ` · ${publishPreview.primary}` : ""}</span>
              </span> : null}
              {step === "video" ? <button type="button" disabled={!selectedVideo} onClick={() => setStep("details")} className={buttonClasses()}>Continue</button>
                : <button type="button" disabled={isPending} onClick={submit} className={buttonClasses()}>{isPending ? <Loader2 className="animate-spin" /> : <Send />} Schedule {selectedPlatforms.length || ""} {selectedPlatforms.length === 1 ? "post" : "posts"}</button>}
            </div>
          </footer>
        </section>
      </div> : null}
    </div>
  );
}

type ConfirmRequest = { kind: "cancel"; postId: string } | { kind: "disconnect"; account: ConnectedSocialAccount };

type PublishPreview = {
  /** "Tue, Nov 4 at 9:00 AM EST", in the chosen zone. */
  primary: string;
  /** Same moment on the viewer's device clock, only when it reads differently. */
  local: string | null;
  /** DST gap/overlap explanation, when the typed wall time is not a single real moment. */
  note: string | null;
};

/** Composer preview, or null while the picker is empty/invalid. Display only. */
function describePublishTime(value: string, timeZone: string): PublishPreview | null {
  if (!value || !timeZone) return null;
  const resolved = zonedWallTimeToUtc(value, timeZone);
  if (!resolved) return null;
  const { date, kind } = resolved;
  const device = browserTimeZone();
  // The typed wall time itself (zone-less), for the DST notes.
  const typed = new Date(`${value.slice(0, 16)}:00Z`);
  const typedTime = typed.toLocaleTimeString("en-US", { timeZone: "UTC", hour: "numeric", minute: "2-digit" });
  const typedDay = typed.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
  const note = kind === "skipped"
    ? `Clocks jump forward on ${typedDay} in this timezone, so ${typedTime} doesn’t exist. It will publish at the time shown above.`
    : kind === "repeated"
      ? `Clocks fall back on ${typedDay} in this timezone, so ${typedTime} happens twice. It will publish at the first one, shown above.`
      : null;
  return {
    primary: formatPublishMoment(date, timeZone),
    local: sameWallClock(timeZone, device, date) ? null : formatPublishMoment(date, device),
    note,
  };
}

/**
 * Native select (matches the other composer selects, works well on mobile, type-to-find by city).
 * The ~400-zone group fills in after mount; the device and suggested zones render immediately.
 */
function TimeZoneSelect({ value, onChange }: { value: string; onChange: (zone: string) => void }): React.ReactElement {
  const device = browserTimeZone();
  const [all, setAll] = useState<TimeZoneOption[] | null>(null);
  const [deviceOption, ...suggested] = useMemo(() => suggestedTimeZoneOptions(device, value), [device, value]);
  useEffect(() => {
    const id = window.setTimeout(() => setAll(allTimeZoneOptions()), 0);
    return () => window.clearTimeout(id);
  }, []);
  return <select value={value} onChange={(event) => onChange(event.target.value)} className={cn(FIELD, "mt-2 h-10")}>
    <optgroup label="Your device"><option value={deviceOption.value}>{deviceOption.label}</option></optgroup>
    <optgroup label="Suggested">{suggested.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</optgroup>
    <optgroup label="All timezones">{all
      ? all.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)
      : <option value="" disabled>Loading timezones…</option>}</optgroup>
  </select>;
}

/** One figure in the header's summary line: "4 upcoming". Reads as a sentence, not a row of stat boxes. */
function SummaryStat({ label, value, tone }: { label: string; value: number; tone?: "danger" }): React.ReactElement {
  return <div className="flex flex-row-reverse items-baseline gap-1.5">
    <dt className={tone === "danger" ? "text-cv-danger" : "text-cv-text-secondary"}>{label}</dt>
    <dd className={cn("font-mono font-semibold tabular-nums", tone === "danger" ? "text-cv-danger" : "text-cv-text-primary")}>{value}</dd>
  </div>;
}

function StepPill({ index, label, state }: { index: number; label: string; state: "done" | "current" | "upcoming" }): React.ReactElement {
  return <li aria-current={state === "current" ? "step" : undefined} className={cn("flex items-center gap-1.5", state === "upcoming" ? "text-cv-text-tertiary" : "text-cv-text-primary")}>
    <span className={cn(
      "flex size-5 items-center justify-center rounded-full border font-mono tabular-nums",
      state === "current" && "border-transparent bg-cv-accent font-semibold text-cv-accent-ink",
      state === "done" && "border-cv-success/40 bg-cv-success/12 text-cv-success",
      state === "upcoming" && "border-cv-border-strong",
    )}>{state === "done" ? <CheckIcon aria-hidden className="size-3" /> : index}</span>
    <span className={cn(state === "current" && "font-semibold")}>{label}</span>
  </li>;
}

function VideoPicker({ videos, selectedId, onSelect }: { videos: SchedulableVideo[]; selectedId: string; onSelect: (video: SchedulableVideo) => void }): React.ReactElement {
  if (videos.length === 0) {
    return <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-cv-border-strong px-4 py-12 text-center">
      <Film aria-hidden className="size-5 text-cv-text-tertiary" />
      <p className="text-body text-cv-text-secondary">No completed videos yet.</p>
    </div>;
  }
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{videos.map((video) => {
    const selected = selectedId === video.id;
    return <button key={video.id} type="button" aria-pressed={selected} onClick={() => onSelect(video)} className={cn(
      "group overflow-hidden rounded-lg border bg-cv-bg-card text-left transition-colors duration-fast ease-cv",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
      selected ? "border-cv-accent ring-2 ring-cv-accent/25" : "border-cv-border hover:border-cv-border-strong",
    )}>
      <span className="relative block">
        <video src={video.videoUrl} poster={video.thumbnailUrl ?? undefined} muted playsInline preload="metadata" className="aspect-video w-full bg-cv-bg-deep object-cover" />
        {video.durationSecs ? <span className="absolute bottom-2 right-2 rounded-xs bg-cv-bg-deep/80 px-1.5 py-0.5 font-mono text-caption tabular-nums text-cv-text-primary">{Math.round(video.durationSecs)}s</span> : null}
        {selected ? <span className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-cv-accent text-cv-accent-ink"><CheckIcon aria-hidden className="size-3.5" /></span> : null}
      </span>
      <span className="block p-3">
        <Tooltip content={<span className="block break-words">{video.title}</span>}>
          <span className="line-clamp-2 font-semibold text-cv-text-primary">{video.title}</span>
        </Tooltip>
        <span className="mt-1 block text-caption text-cv-text-tertiary">{video.aspect}{video.completedAt ? ` · ${new Date(video.completedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : ""}</span>
      </span>
    </button>;
  })}</div>;
}

type DetailsProps = {
  data: SchedulePageData; video: SchedulableVideo | null; selectedPlatforms: SocialPlatformId[];
  accountIds: Partial<Record<SocialPlatformId, string>>; scheduledAt: string; scheduleZone: string; youtubeTitle: string; youtubeDescription: string;
  instagramCaption: string; instagramShareToFeed: boolean; tiktokCaption: string; tiktokPrivacy: TikTokPrivacyLevel | "";
  facebookTitle: string; facebookDescription: string; threadsText: string; xText: string;
  tiktokInfo: TikTokCreatorInfo | null; tiktokLoading: boolean;
  allowComment: boolean; allowDuet: boolean; allowStitch: boolean; commercial: boolean; brandOrganic: boolean; brandContent: boolean; tiktokConsent: boolean;
  onTogglePlatform: (platform: SocialPlatformId) => void; onAccountChange: (platform: SocialPlatformId, id: string) => void;
  onScheduledAt: (value: string) => void; onScheduleZone: (zone: string) => void; onYoutubeTitle: (value: string) => void; onYoutubeDescription: (value: string) => void;
  onInstagramCaption: (value: string) => void; onInstagramShareToFeed: (value: boolean) => void;
  onFacebookTitle: (value: string) => void; onFacebookDescription: (value: string) => void; onThreadsText: (value: string) => void; onXText: (value: string) => void;
  onTikTokCaption: (value: string) => void; onTikTokPrivacy: (value: TikTokPrivacyLevel | "") => void;
  onAllowComment: (value: boolean) => void; onAllowDuet: (value: boolean) => void; onAllowStitch: (value: boolean) => void;
  onCommercial: (value: boolean) => void; onBrandOrganic: (value: boolean) => void; onBrandContent: (value: boolean) => void; onTikTokConsent: (value: boolean) => void;
};

const FIELD = "w-full rounded-md border border-cv-border bg-cv-bg-deep px-3 text-body text-cv-text-primary pointer-coarse:text-base transition-colors duration-fast ease-cv hover:border-cv-border-strong focus:border-cv-accent focus:outline-none focus:ring-2 focus:ring-cv-accent/25";

function DetailsForm(props: DetailsProps): React.ReactElement {
  const publishPreview = describePublishTime(props.scheduledAt, props.scheduleZone);
  const deviceZone = browserTimeZone();
  return <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
    <aside className="self-start rounded-lg border border-cv-border bg-cv-bg-card p-3 lg:sticky lg:top-0">
      {/* Below lg the details form stacks under this card: video + title as one compact row. */}
      <div className="max-lg:flex max-lg:items-center max-lg:gap-3">
        <video src={props.video?.videoUrl} poster={props.video?.thumbnailUrl ?? undefined} muted playsInline controls className="aspect-video w-full rounded-md bg-cv-bg-deep object-cover max-lg:w-36 max-lg:shrink-0" />
        <div className="min-w-0">
          <Tooltip content={<span className="block break-words">{props.video?.title}</span>}>
            <p className="mt-3 line-clamp-2 break-words font-semibold text-cv-text-primary max-lg:mt-0">{props.video?.title}</p>
          </Tooltip>
          {props.video ? <p className="mt-0.5 text-caption text-cv-text-tertiary">{props.video.aspect}{props.video.durationSecs ? ` · ${Math.round(props.video.durationSecs)}s` : ""}</p> : null}
        </div>
      </div>
      <div className="mt-4 border-t border-cv-border pt-4">
        <label className="block text-label font-medium text-cv-text-primary">Publish time<input type="datetime-local" value={props.scheduledAt} onChange={(event) => props.onScheduledAt(event.target.value)} className={cn(FIELD, "mt-2 h-10 [color-scheme:dark]")} /></label>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {[{ label: "30m", minutes: 30 }, { label: "2h", minutes: 120 }, { label: "Tomorrow", minutes: 1440 }].map((option) => <button key={option.label} type="button" onClick={() => props.onScheduledAt(quickScheduleValue(option.minutes, props.scheduleZone))} className="cv-hit relative rounded-full border border-cv-border bg-cv-bg-deep/50 px-2.5 py-1 text-caption text-cv-text-secondary transition-colors pointer-coarse:px-3 pointer-coarse:py-1.5 duration-fast ease-cv hover:border-cv-border-strong hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent">+{option.label}</button>)}
        </div>
        {/* Changing the zone keeps the typed clock time ("9:00 AM in New York") and moves the moment. */}
        <label className="mt-3 block text-label font-medium text-cv-text-primary">Timezone{props.scheduleZone ? <TimeZoneSelect value={props.scheduleZone} onChange={props.onScheduleZone} /> : null}</label>
        {props.scheduleZone && props.scheduleZone !== deviceZone ? <p className="mt-1.5 text-caption text-cv-text-tertiary">
          Not your device timezone.{" "}
          <button type="button" onClick={() => props.onScheduleZone(deviceZone)} className="cv-hit relative rounded-xs text-cv-accent underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent">
            {`Use ${zoneLabel(deviceZone)}`}
          </button>
        </p> : null}
        {publishPreview ? <p className="mt-3 flex items-start gap-1.5 text-caption">
          <Clock aria-hidden className="mt-0.5 size-3.5 shrink-0 text-cv-text-tertiary" />
          <span className="min-w-0">
            <span className="block text-cv-text-secondary">Publishes {publishPreview.primary}</span>
            {publishPreview.local ? <span className="mt-0.5 block text-cv-text-tertiary">{`= ${publishPreview.local} your time`}</span> : null}
          </span>
        </p> : null}
        {publishPreview?.note ? <p role="status" className="mt-2 break-words rounded-sm border border-cv-warning/30 bg-cv-warning/8 p-2 text-caption text-cv-warning">{publishPreview.note}</p> : null}
      </div>
    </aside>
    <div className="min-w-0 space-y-4">
      <div><p className="text-label font-medium text-cv-text-primary">Publish to</p><div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{VISIBLE_PLATFORMS.map((platform) => {
        const accounts = props.data.accounts.filter((account) => account.platform === platform && account.status === "connected");
        const selected = props.selectedPlatforms.includes(platform);
        const available = props.data.availability[platform];
        return <button key={platform} type="button" aria-pressed={selected} disabled={!props.data.availability[platform] || accounts.length === 0} onClick={() => props.onTogglePlatform(platform)} className={cn(
          "flex items-center gap-3 rounded-md border p-2.5 text-left text-body transition-colors duration-fast ease-cv",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
          selected ? "border-cv-accent bg-cv-accent-wash text-cv-text-primary" : "border-cv-border bg-cv-bg-card text-cv-text-secondary hover:border-cv-border-strong hover:text-cv-text-primary",
          "disabled:cursor-not-allowed disabled:opacity-45",
        )}>
          <PlatformTile platform={platform} size="sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{PLATFORM_LABEL[platform]}</span>
            <span className="block truncate text-caption text-cv-text-tertiary">{!available ? "Private beta" : accounts.length === 0 ? "Not connected" : `${accounts.length} ${accounts.length === 1 ? "account" : "accounts"}`}</span>
          </span>
          <span aria-hidden className={cn("flex size-5 shrink-0 items-center justify-center rounded-full border", selected ? "border-transparent bg-cv-accent text-cv-accent-ink" : "border-cv-border-strong")}>
            {selected ? <CheckIcon className="size-3" /> : null}
          </span>
        </button>;
      })}</div></div>
      {props.selectedPlatforms.length === 0 ? <div className="rounded-lg border border-dashed border-cv-border-strong px-4 py-8 text-center text-body text-cv-text-secondary">Choose one or more destinations above to set their captions and options.</div> : null}
      {props.selectedPlatforms.map((platform) => {
        const accounts = props.data.accounts.filter((account) => account.platform === platform && account.status === "connected");
        return <section key={platform} className="rounded-lg border border-cv-border bg-cv-bg-card p-4">
          <div className="flex items-center gap-2.5"><PlatformTile platform={platform} size="sm" /><h3 className="font-sans text-title font-semibold tracking-normal text-cv-text-primary">{PLATFORM_LABEL[platform]} settings</h3></div>
          <label className="mt-4 block text-label text-cv-text-primary">Account<select value={props.accountIds[platform] ?? ""} onChange={(event) => props.onAccountChange(platform, event.target.value)} className={cn(FIELD, "mt-2 h-10")}>{accounts.map((account) => <option key={account.id} value={account.id}>{account.displayName ?? `${PLATFORM_LABEL[platform]} account`}</option>)}</select></label>
          {platform === "youtube" ? <div className="mt-4 space-y-3"><TextInput label="Title" value={props.youtubeTitle} maxLength={100} onChange={props.onYoutubeTitle} /><TextArea label="Description" value={props.youtubeDescription} maxLength={5000} onChange={props.onYoutubeDescription} /><p className="text-caption text-cv-text-tertiary">Visibility: Public</p></div> : null}
          {platform === "instagram" ? <div className="mt-4 space-y-3"><TextArea label="Reel caption" value={props.instagramCaption} maxLength={2200} onChange={props.onInstagramCaption} /><Check label="Also share this Reel to Feed" checked={props.instagramShareToFeed} onChange={props.onInstagramShareToFeed} /></div> : null}
          {platform === "facebook" ? <div className="mt-4 space-y-3"><TextInput label="Reel title" value={props.facebookTitle} maxLength={255} onChange={props.onFacebookTitle} /><TextArea label="Reel description" value={props.facebookDescription} maxLength={5000} onChange={props.onFacebookDescription} /><p className="text-caption text-cv-text-tertiary">Facebook Pages accept 9:16 Reels between 4 and 60 seconds.</p></div> : null}
          {platform === "threads" ? <div className="mt-4 space-y-3"><TextArea label="Post text" value={props.threadsText} maxLength={500} onChange={props.onThreadsText} /></div> : null}
          {platform === "x" ? <div className="mt-4 space-y-3"><TextArea label="Post text" value={props.xText} maxLength={280} onChange={props.onXText} /><p className="text-caption text-cv-text-tertiary">The video is attached as one X media item. CreatVid sends X&apos;s AI-generated media disclosure automatically.</p></div> : null}
          {platform === "tiktok" ? <div className="mt-4 space-y-3">
            {props.tiktokLoading ? <p className="flex items-center gap-2 text-caption text-cv-text-secondary"><Loader2 className="size-4 animate-spin" /> Loading current creator options…</p> : null}
            {props.tiktokInfo ? <div className="rounded-md border border-cv-border bg-cv-bg-deep/50 p-3 text-caption text-cv-text-secondary"><p className="break-words">Posting as <strong className="text-cv-text-primary">{props.tiktokInfo.nickname}</strong>{props.tiktokInfo.username ? ` (@${props.tiktokInfo.username})` : ""}</p><p className="mt-1">Maximum video length: {props.tiktokInfo.maxVideoDurationSecs}s</p></div> : null}
            <TextArea label="Caption" value={props.tiktokCaption} maxLength={2200} onChange={props.onTikTokCaption} />
            <label className="block text-label text-cv-text-primary">Visibility<select value={props.tiktokPrivacy} onChange={(event) => props.onTikTokPrivacy(event.target.value as TikTokPrivacyLevel | "")} className={cn(FIELD, "mt-2 h-10")}><option value="">Choose visibility…</option>{props.tiktokInfo?.privacyLevelOptions.map((value) => <option key={value} value={value} disabled={props.brandContent && value === "SELF_ONLY"}>{value.replaceAll("_", " ").toLowerCase()}</option>)}</select></label>
            <div className="grid gap-2 sm:grid-cols-3"><Check label="Allow comments" checked={props.allowComment} disabled={props.tiktokInfo?.commentDisabled} onChange={props.onAllowComment} /><Check label="Allow Duet" checked={props.allowDuet} disabled={props.tiktokInfo?.duetDisabled} onChange={props.onAllowDuet} /><Check label="Allow Stitch" checked={props.allowStitch} disabled={props.tiktokInfo?.stitchDisabled} onChange={props.onAllowStitch} /></div>
            <Check label="This content promotes a brand, product, or service" checked={props.commercial} onChange={props.onCommercial} />
            {props.commercial ? <div className="ml-5 space-y-2"><Check label="Your brand" checked={props.brandOrganic} onChange={props.onBrandOrganic} /><Check label="Branded content / paid partnership" checked={props.brandContent} onChange={props.onBrandContent} /></div> : null}
            <div className="rounded-md border border-cv-border bg-cv-bg-deep/50 p-3"><Check label={props.brandContent ? "I consent to publish and agree to TikTok’s Branded Content Policy and Music Usage Confirmation." : "I consent to publish and agree to TikTok’s Music Usage Confirmation."} checked={props.tiktokConsent} onChange={props.onTikTokConsent} /><p className="mt-2 text-caption text-cv-text-tertiary">CreatVid identifies this video as AI-generated. TikTok may take a few minutes to process it after the scheduled time.</p></div>
          </div> : null}
        </section>;
      })}
    </div>
  </div>;
}

function Counter({ length, max }: { length: number; max: number }): React.ReactElement {
  return <span className={cn("mt-1 block text-right font-mono text-caption tabular-nums", length >= max ? "text-cv-danger" : length >= max * 0.9 ? "text-cv-warning" : "text-cv-text-tertiary")}>{length}/{max}</span>;
}
function TextInput({ label, value, maxLength, onChange }: { label: string; value: string; maxLength: number; onChange: (value: string) => void }): React.ReactElement {
  return <label className="block text-label text-cv-text-primary">{label}<input value={value} maxLength={maxLength} onChange={(event) => onChange(event.target.value)} className={cn(FIELD, "mt-2 h-10")} /><Counter length={value.length} max={maxLength} /></label>;
}
function TextArea({ label, value, maxLength, onChange }: { label: string; value: string; maxLength: number; onChange: (value: string) => void }): React.ReactElement {
  return <label className="block text-label text-cv-text-primary">{label}<textarea value={value} rows={4} maxLength={maxLength} onChange={(event) => onChange(event.target.value)} className={cn(FIELD, "mt-2 resize-y py-2")} /><Counter length={value.length} max={maxLength} /></label>;
}
function Check({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (value: boolean) => void }): React.ReactElement {
  return <label className={cn("flex items-start gap-2 text-caption text-cv-text-secondary", disabled ? "opacity-45" : "cursor-pointer hover:text-cv-text-primary")}><input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} className="mt-0.5 size-3.5 shrink-0 accent-cv-accent" /><span>{label}</span></label>;
}
