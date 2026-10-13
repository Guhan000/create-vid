"use client";

import { buttonClasses } from "@/app/components/ui/Button";
import { FacebookIcon, ThreadsIcon, TikTokIcon, XIcon } from "@/app/components/icons/BrandIcons";
import type { SocialPlatformId, TikTokPrivacyLevel } from "@/lib/types/database";
import { cn } from "@/lib/utils";
import { ExternalLink, Instagram, Loader2, Plus, RotateCcw, Send, Trash2, Youtube } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import {
  cancelScheduledPost, createScheduledPost, disconnectSocialAccount, getSchedulePageData,
  getTikTokPostingOptions, retryScheduledTarget, type ConnectedSocialAccount,
  type SchedulePageData, type ScheduleTargetInput, type SchedulableVideo, type TikTokCreatorInfo,
} from "./actions";

// X publishing remains implemented, but is not currently offered in the scheduling UI.
const VISIBLE_PLATFORMS: SocialPlatformId[] = ["youtube", "instagram", "facebook", "threads", "tiktok"];
const PLATFORM_LABEL: Record<SocialPlatformId, string> = {
  youtube: "YouTube", instagram: "Instagram", facebook: "Facebook", threads: "Threads", tiktok: "TikTok", x: "X",
};
const PLATFORM_DOT: Record<SocialPlatformId, string> = {
  youtube: "bg-cv-channel-youtube", instagram: "bg-cv-channel-instagram", facebook: "bg-cv-channel-facebook",
  threads: "bg-cv-text-primary", tiktok: "bg-cv-channel-tiktok", x: "bg-cv-text-primary",
};
const STATUS_LABEL = {
  scheduled: "Scheduled", queued: "Queued", uploading: "Processing", published: "Published",
  partially_published: "Partially published", failed: "Failed", cancelled: "Cancelled",
} as const;
const TARGET_STATUS_LABEL = {
  pending: "Scheduled", queued: "Queued", uploading: "Processing", scheduled: "Scheduled",
  published: "Published", failed: "Failed", cancelled: "Cancelled",
} as const;

function platformIcon(platform: SocialPlatformId): React.ReactNode {
  if (platform === "youtube") return <Youtube aria-hidden />;
  if (platform === "instagram") return <Instagram aria-hidden />;
  if (platform === "facebook") return <FacebookIcon className="size-5" />;
  if (platform === "threads") return <ThreadsIcon className="size-5" />;
  if (platform === "tiktok") return <TikTokIcon className="size-5" />;
  return <XIcon className="size-5" />;
}
function localInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
function quickScheduleValue(minutesFromNow: number): string {
  return localInput(new Date(Date.now() + minutesFromNow * 60_000));
}
function formatDateTime(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(iso));
}
function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}
function calendarDays(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start); day.setDate(start.getDate() + index); return day;
  });
}

export function SchedulePostDashboard({ initialData, initialNotice = null }: { initialData: SchedulePageData; initialNotice?: string | null }): React.ReactElement {
  const [data, setData] = useState(initialData);
  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState<"video" | "details">("video");
  const [videoId, setVideoId] = useState(initialData.videos[0]?.id ?? "");
  const [selectedPlatforms, setSelectedPlatforms] = useState<SocialPlatformId[]>([]);
  const [accountIds, setAccountIds] = useState<Partial<Record<SocialPlatformId, string>>>({});
  const [scheduledAt, setScheduledAt] = useState(() => localInput(new Date(Date.now() + 30 * 60_000)));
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
    setSelectedPlatforms([]); setScheduledAt(localInput(new Date(Date.now() + 30 * 60_000)));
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
    setMessage(null);
    startTransition(() => void (async () => {
      const result = await createScheduledPost({ videoGenerationId: selectedVideo.id,
        scheduledAt: new Date(scheduledAt).toISOString(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", targets });
      if (!result.ok) { setMessage(result.error); return; }
      setModalOpen(false); await refresh();
    })());
  }
  function runAction(action: () => Promise<{ ok: true } | { ok: false; error: string }>): void {
    setMessage(null);
    startTransition(() => void (async () => {
      const result = await action();
      if (!result.ok) { setMessage(result.error); return; }
      await refresh();
    })());
  }

  return (
    <div className="cv-scrollbar-dashboard -mx-[var(--cv-gutter,0px)] -mt-[var(--cv-gutter-top,0px)] min-h-0 flex-1 overflow-y-auto px-[var(--cv-gutter,0px)] pt-[var(--cv-gutter-top,0px)]">
      <div className="mx-auto flex w-full max-w-page flex-col gap-6 pb-12">
        <header className="flex flex-col gap-3 border-b border-cv-border pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div><h1 className="font-display text-page-title font-semibold text-cv-text-primary">Schedule post</h1>
            <p className="mt-1 text-body text-cv-text-secondary">Publish one completed video to one or several connected channels.</p></div>
          <button type="button" onClick={resetModal} disabled={data.videos.length === 0 || !hasVisibleAccount}
            className={buttonClasses({ variant: "primary" })}><Plus /> Post video</button>
        </header>
        <ConnectedApps data={data} pending={isPending}
          onDisconnect={(account) => runAction(() => disconnectSocialAccount(account.id, account.platform))} />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <Calendar month={month} postsByDay={postsByDay}
            onPrevious={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
            onNext={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} />
          <History posts={data.scheduledPosts} pending={isPending}
            onCancel={(id) => runAction(() => cancelScheduledPost(id))}
            onRetry={(id) => runAction(() => retryScheduledTarget(id))} />
        </div>
        {message ? <p role="alert" className={cn("rounded-lg border px-4 py-3 text-body", messageIsSuccess ? "border-cv-success/30 bg-cv-success/8 text-cv-success" : "border-cv-danger/30 bg-cv-danger/8 text-cv-danger")}>{message}</p> : null}
      </div>

      {modalOpen ? <div className="fixed inset-0 z-modal flex items-end justify-center sm:items-center sm:p-4">
        <button type="button" aria-label="Close dialog" className="absolute inset-0 bg-cv-backdrop backdrop-blur-[4px]" onClick={() => setModalOpen(false)} />
        <section role="dialog" aria-modal="true" aria-labelledby="schedule-title" className="relative flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-xl border border-cv-border-strong bg-cv-bg-elevated shadow-modal sm:rounded-xl">
          <header className="flex items-start justify-between border-b border-cv-border px-5 py-4 sm:px-6">
            <div><h2 id="schedule-title" className="text-section font-semibold text-cv-text-primary">Schedule video</h2>
              <p className="mt-1 text-body text-cv-text-secondary">{step === "video" ? "Choose a completed render." : "Choose destinations and platform settings."}</p></div>
            <button type="button" onClick={() => setModalOpen(false)} className={buttonClasses({ variant: "ghost", size: "sm" })}>Close</button>
          </header>
          <div className="cv-scrollbar-dashboard min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
            {step === "video" ? <VideoPicker videos={data.videos} selectedId={videoId} onSelect={(video) => { setVideoId(video.id); setYoutubeTitle(video.title); setFacebookTitle(video.title); }} />
              : <DetailsForm data={data} video={selectedVideo} selectedPlatforms={selectedPlatforms} accountIds={accountIds}
                  scheduledAt={scheduledAt} youtubeTitle={youtubeTitle} youtubeDescription={youtubeDescription}
                  instagramCaption={instagramCaption} instagramShareToFeed={instagramShareToFeed}
                  facebookTitle={facebookTitle} facebookDescription={facebookDescription} threadsText={threadsText} xText={xText}
                  tiktokCaption={tiktokCaption} tiktokPrivacy={tiktokPrivacy} tiktokInfo={tiktokInfo}
                  tiktokLoading={tiktokLoading} allowComment={allowComment} allowDuet={allowDuet} allowStitch={allowStitch}
                  commercial={commercial} brandOrganic={brandOrganic} brandContent={brandContent} tiktokConsent={tiktokConsent}
                  onTogglePlatform={togglePlatform} onAccountChange={(platform, id) => { setAccountIds((current) => ({ ...current, [platform]: id })); if (platform === "tiktok") void loadTikTok(id); }}
                  onScheduledAt={setScheduledAt} onYoutubeTitle={setYoutubeTitle} onYoutubeDescription={setYoutubeDescription}
                  onInstagramCaption={setInstagramCaption} onInstagramShareToFeed={setInstagramShareToFeed}
                  onFacebookTitle={setFacebookTitle} onFacebookDescription={setFacebookDescription} onThreadsText={setThreadsText} onXText={setXText}
                  onTikTokCaption={setTikTokCaption} onTikTokPrivacy={setTikTokPrivacy}
                  onAllowComment={setAllowComment} onAllowDuet={setAllowDuet} onAllowStitch={setAllowStitch}
                  onCommercial={setCommercial} onBrandOrganic={setBrandOrganic} onBrandContent={setBrandContent}
                  onTikTokConsent={setTikTokConsent} />}
          </div>
          <footer className="flex items-center justify-between border-t border-cv-border px-5 py-4 sm:px-6">
            <button type="button" className={buttonClasses({ variant: "ghost" })} onClick={() => step === "details" ? setStep("video") : setModalOpen(false)}>{step === "details" ? "Back" : "Cancel"}</button>
            {step === "video" ? <button type="button" disabled={!selectedVideo} onClick={() => setStep("details")} className={buttonClasses()}>Continue</button>
              : <button type="button" disabled={isPending} onClick={submit} className={buttonClasses()}>{isPending ? <Loader2 className="animate-spin" /> : <Send />} Schedule {selectedPlatforms.length || ""} {selectedPlatforms.length === 1 ? "post" : "posts"}</button>}
          </footer>
        </section>
      </div> : null}
    </div>
  );
}

function ConnectedApps({ data, pending, onDisconnect }: { data: SchedulePageData; pending: boolean; onDisconnect: (account: ConnectedSocialAccount) => void }): React.ReactElement {
  return <section className="rounded-lg border border-cv-border bg-cv-bg-surface p-5 sm:p-6">
    <div className="mb-4"><h2 className="text-section font-semibold text-cv-text-primary">Connected apps</h2><p className="mt-1 text-body text-cv-text-secondary">Connect the accounts CreatVid may publish to.</p></div>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">{VISIBLE_PLATFORMS.map((platform) => {
      const accounts = data.accounts.filter((account) => account.platform === platform);
      const enabled = data.availability[platform];
      return <div key={platform} className="rounded-lg border border-cv-border bg-cv-bg-card p-4">
        <div className="flex items-center gap-3"><span className={cn("flex size-10 items-center justify-center rounded-md bg-white/5", platform === "youtube" && "text-cv-channel-youtube", platform === "instagram" && "text-cv-channel-instagram", platform === "facebook" && "text-cv-channel-facebook", (platform === "threads" || platform === "x") && "text-cv-text-primary", platform === "tiktok" && "text-cv-channel-tiktok")}>{platformIcon(platform)}</span>
          <div className="min-w-0"><p className="font-semibold text-cv-text-primary">{PLATFORM_LABEL[platform]}</p><p className="truncate text-caption text-cv-text-tertiary">{enabled ? `${accounts.length} connected` : "Private beta"}</p></div></div>
        {accounts.map((account) => <div key={account.id} className="mt-3 flex items-center gap-2 rounded-md border border-cv-border bg-cv-bg-deep/50 p-2">
          {/* Provider profile images use short-lived remote hosts that cannot be safely allowlisted. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {account.picture ? <img src={account.picture} alt="" className="size-7 rounded-full object-cover" /> : null}
          <span className="min-w-0 flex-1 truncate text-caption text-cv-text-secondary">{account.displayName ?? "Connected account"}</span>
          <button type="button" disabled={pending} onClick={() => onDisconnect(account)} className="text-caption text-cv-danger hover:underline">Disconnect</button>
        </div>)}
        {enabled ? <a href={`/api/social/${platform}/connect`} className={buttonClasses({ variant: accounts.length ? "secondary" : "primary", size: "sm", className: "mt-4 w-full" })}>{accounts.length ? "Add another" : `Connect ${PLATFORM_LABEL[platform]}`}</a>
          : <div className="mt-4 rounded-md border border-cv-border px-3 py-2 text-center text-caption text-cv-text-tertiary">Enable after platform approval</div>}
      </div>;
    })}</div>
  </section>;
}

function VideoPicker({ videos, selectedId, onSelect }: { videos: SchedulableVideo[]; selectedId: string; onSelect: (video: SchedulableVideo) => void }): React.ReactElement {
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{videos.map((video) => <button key={video.id} type="button" onClick={() => onSelect(video)} className={cn("overflow-hidden rounded-lg border bg-cv-bg-card text-left", selectedId === video.id ? "border-cv-accent ring-2 ring-cv-accent/25" : "border-cv-border")}>
    <video src={video.videoUrl} poster={video.thumbnailUrl ?? undefined} muted playsInline preload="metadata" className="aspect-video w-full bg-cv-bg-deep object-cover" />
    <div className="p-3"><p className="line-clamp-2 font-semibold text-cv-text-primary">{video.title}</p><p className="mt-1 text-caption text-cv-text-tertiary">{video.aspect}{video.durationSecs ? ` · ${Math.round(video.durationSecs)}s` : ""}</p></div>
  </button>)}</div>;
}

type DetailsProps = {
  data: SchedulePageData; video: SchedulableVideo | null; selectedPlatforms: SocialPlatformId[];
  accountIds: Partial<Record<SocialPlatformId, string>>; scheduledAt: string; youtubeTitle: string; youtubeDescription: string;
  instagramCaption: string; instagramShareToFeed: boolean; tiktokCaption: string; tiktokPrivacy: TikTokPrivacyLevel | "";
  facebookTitle: string; facebookDescription: string; threadsText: string; xText: string;
  tiktokInfo: TikTokCreatorInfo | null; tiktokLoading: boolean;
  allowComment: boolean; allowDuet: boolean; allowStitch: boolean; commercial: boolean; brandOrganic: boolean; brandContent: boolean; tiktokConsent: boolean;
  onTogglePlatform: (platform: SocialPlatformId) => void; onAccountChange: (platform: SocialPlatformId, id: string) => void;
  onScheduledAt: (value: string) => void; onYoutubeTitle: (value: string) => void; onYoutubeDescription: (value: string) => void;
  onInstagramCaption: (value: string) => void; onInstagramShareToFeed: (value: boolean) => void;
  onFacebookTitle: (value: string) => void; onFacebookDescription: (value: string) => void; onThreadsText: (value: string) => void; onXText: (value: string) => void;
  onTikTokCaption: (value: string) => void; onTikTokPrivacy: (value: TikTokPrivacyLevel | "") => void;
  onAllowComment: (value: boolean) => void; onAllowDuet: (value: boolean) => void; onAllowStitch: (value: boolean) => void;
  onCommercial: (value: boolean) => void; onBrandOrganic: (value: boolean) => void; onBrandContent: (value: boolean) => void; onTikTokConsent: (value: boolean) => void;
};

function DetailsForm(props: DetailsProps): React.ReactElement {
  return <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
    <aside className="self-start rounded-lg border border-cv-border bg-cv-bg-card p-3"><video src={props.video?.videoUrl} poster={props.video?.thumbnailUrl ?? undefined} muted playsInline controls className="aspect-video w-full rounded-md bg-cv-bg-deep object-cover" /><p className="mt-3 font-semibold text-cv-text-primary">{props.video?.title}</p>
      <label className="mt-4 block text-label font-medium text-cv-text-primary">Publish time<input type="datetime-local" value={props.scheduledAt} onChange={(event) => props.onScheduledAt(event.target.value)} className="mt-2 h-10 w-full rounded-md border border-cv-border bg-cv-bg-deep px-3 text-body text-cv-text-primary" /></label>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {[{ label: "30m", minutes: 30 }, { label: "2h", minutes: 120 }, { label: "Tomorrow", minutes: 1440 }].map((option) => <button key={option.label} type="button" onClick={() => props.onScheduledAt(quickScheduleValue(option.minutes))} className="rounded-full border border-cv-border bg-cv-bg-card px-2.5 py-1 text-caption text-cv-text-secondary hover:border-cv-border-strong hover:text-cv-text-primary">{option.label}</button>)}
        <span className="text-caption text-cv-text-tertiary">Timezone: {Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"}</span>
      </div>
      <p className="mt-2 text-caption text-cv-text-tertiary">Timezone: {Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"}</p></aside>
    <div className="space-y-4">
      <div><p className="text-label font-medium text-cv-text-primary">Publish to</p><div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{VISIBLE_PLATFORMS.map((platform) => {
        const accounts = props.data.accounts.filter((account) => account.platform === platform && account.status === "connected");
        const selected = props.selectedPlatforms.includes(platform);
        return <button key={platform} type="button" disabled={!props.data.availability[platform] || accounts.length === 0} onClick={() => props.onTogglePlatform(platform)} className={cn("flex items-center gap-2 rounded-md border px-3 py-3 text-left text-body", selected ? "border-cv-accent bg-cv-accent-wash text-cv-text-primary" : "border-cv-border bg-cv-bg-card text-cv-text-secondary", "disabled:cursor-not-allowed disabled:opacity-45")}>
          <span className={cn("size-2 rounded-full", PLATFORM_DOT[platform])} />{PLATFORM_LABEL[platform]}</button>;
      })}</div></div>
      {props.selectedPlatforms.map((platform) => {
        const accounts = props.data.accounts.filter((account) => account.platform === platform && account.status === "connected");
        return <section key={platform} className="rounded-lg border border-cv-border bg-cv-bg-card p-4">
          <div className="flex items-center gap-2"><span className={cn("size-2 rounded-full", PLATFORM_DOT[platform])} /><h3 className="font-semibold text-cv-text-primary">{PLATFORM_LABEL[platform]} settings</h3></div>
          <label className="mt-4 block text-label text-cv-text-primary">Account<select value={props.accountIds[platform] ?? ""} onChange={(event) => props.onAccountChange(platform, event.target.value)} className="mt-2 h-10 w-full rounded-md border border-cv-border bg-cv-bg-deep px-3 text-body text-cv-text-primary">{accounts.map((account) => <option key={account.id} value={account.id}>{account.displayName ?? `${PLATFORM_LABEL[platform]} account`}</option>)}</select></label>
          {platform === "youtube" ? <div className="mt-4 space-y-3"><TextInput label="Title" value={props.youtubeTitle} maxLength={100} onChange={props.onYoutubeTitle} /><TextArea label="Description" value={props.youtubeDescription} maxLength={5000} onChange={props.onYoutubeDescription} /><p className="text-caption text-cv-text-tertiary">Visibility: Public</p></div> : null}
          {platform === "instagram" ? <div className="mt-4 space-y-3"><TextArea label="Reel caption" value={props.instagramCaption} maxLength={2200} onChange={props.onInstagramCaption} /><Check label="Also share this Reel to Feed" checked={props.instagramShareToFeed} onChange={props.onInstagramShareToFeed} /></div> : null}
          {platform === "facebook" ? <div className="mt-4 space-y-3"><TextInput label="Reel title" value={props.facebookTitle} maxLength={255} onChange={props.onFacebookTitle} /><TextArea label="Reel description" value={props.facebookDescription} maxLength={5000} onChange={props.onFacebookDescription} /><p className="text-caption text-cv-text-tertiary">Facebook Pages accept 9:16 Reels between 4 and 60 seconds.</p></div> : null}
          {platform === "threads" ? <div className="mt-4 space-y-3"><TextArea label="Post text" value={props.threadsText} maxLength={500} onChange={props.onThreadsText} /></div> : null}
          {platform === "x" ? <div className="mt-4 space-y-3"><TextArea label="Post text" value={props.xText} maxLength={280} onChange={props.onXText} /><p className="text-caption text-cv-text-tertiary">The video is attached as one X media item. CreatVid sends X&apos;s AI-generated media disclosure automatically.</p></div> : null}
          {platform === "tiktok" ? <div className="mt-4 space-y-3">
            {props.tiktokLoading ? <p className="flex items-center gap-2 text-caption text-cv-text-secondary"><Loader2 className="size-4 animate-spin" /> Loading current creator options…</p> : null}
            {props.tiktokInfo ? <div className="rounded-md border border-cv-border bg-cv-bg-deep/50 p-3 text-caption text-cv-text-secondary"><p>Posting as <strong className="text-cv-text-primary">{props.tiktokInfo.nickname}</strong>{props.tiktokInfo.username ? ` (@${props.tiktokInfo.username})` : ""}</p><p className="mt-1">Maximum video length: {props.tiktokInfo.maxVideoDurationSecs}s</p></div> : null}
            <TextArea label="Caption" value={props.tiktokCaption} maxLength={2200} onChange={props.onTikTokCaption} />
            <label className="block text-label text-cv-text-primary">Visibility<select value={props.tiktokPrivacy} onChange={(event) => props.onTikTokPrivacy(event.target.value as TikTokPrivacyLevel | "")} className="mt-2 h-10 w-full rounded-md border border-cv-border bg-cv-bg-deep px-3 text-body text-cv-text-primary"><option value="">Choose visibility…</option>{props.tiktokInfo?.privacyLevelOptions.map((value) => <option key={value} value={value} disabled={props.brandContent && value === "SELF_ONLY"}>{value.replaceAll("_", " ").toLowerCase()}</option>)}</select></label>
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

function TextInput({ label, value, maxLength, onChange }: { label: string; value: string; maxLength: number; onChange: (value: string) => void }): React.ReactElement {
  return <label className="block text-label text-cv-text-primary">{label}<input value={value} maxLength={maxLength} onChange={(event) => onChange(event.target.value)} className="mt-2 h-10 w-full rounded-md border border-cv-border bg-cv-bg-deep px-3 text-body text-cv-text-primary" /><span className="mt-1 block text-right text-caption text-cv-text-tertiary">{value.length}/{maxLength}</span></label>;
}
function TextArea({ label, value, maxLength, onChange }: { label: string; value: string; maxLength: number; onChange: (value: string) => void }): React.ReactElement {
  return <label className="block text-label text-cv-text-primary">{label}<textarea value={value} rows={4} maxLength={maxLength} onChange={(event) => onChange(event.target.value)} className="mt-2 w-full resize-y rounded-md border border-cv-border bg-cv-bg-deep px-3 py-2 text-body text-cv-text-primary" /><span className="mt-1 block text-right text-caption text-cv-text-tertiary">{value.length}/{maxLength}</span></label>;
}
function Check({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (value: boolean) => void }): React.ReactElement {
  return <label className={cn("flex items-start gap-2 text-caption text-cv-text-secondary", disabled && "opacity-45")}><input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} className="mt-0.5 accent-cv-accent" /><span>{label}</span></label>;
}

function Calendar({ month, postsByDay, onPrevious, onNext }: { month: Date; postsByDay: Map<string, SchedulePageData["scheduledPosts"]>; onPrevious: () => void; onNext: () => void }): React.ReactElement {
  const days = calendarDays(month);
  return <section className="rounded-lg border border-cv-border bg-cv-bg-surface p-5 sm:p-6"><div className="mb-4 flex items-center justify-between"><div><h2 className="text-section font-semibold text-cv-text-primary">Content calendar</h2><p className="mt-1 text-body text-cv-text-secondary">{month.toLocaleString("en-US", { month: "long", year: "numeric" })}</p></div><div className="flex gap-2"><button type="button" onClick={onPrevious} className={buttonClasses({ variant: "secondary", size: "sm" })}>Previous</button><button type="button" onClick={onNext} className={buttonClasses({ variant: "secondary", size: "sm" })}>Next</button></div></div>
    <div className="grid grid-cols-7 gap-px overflow-hidden rounded-md border border-cv-border bg-cv-border">{["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((label) => <div key={label} className="bg-cv-bg-elevated py-2 text-center text-caption text-cv-text-tertiary">{label}</div>)}{days.map((day) => { const posts = postsByDay.get(dayKey(day)) ?? []; const inMonth = day.getMonth() === month.getMonth(); return <div key={day.toISOString()} className={cn("min-h-20 bg-cv-bg-surface p-2", !inMonth && "bg-cv-bg-deep/70")}><span className="text-caption text-cv-text-tertiary">{day.getDate()}</span><div className="mt-2 space-y-1">{posts.slice(0, 2).map((post) => <div key={post.id} title={post.title} className="truncate rounded-sm border border-cv-border bg-cv-bg-card px-1.5 py-1 text-caption text-cv-text-secondary"><span className="mr-1.5">{new Date(post.scheduledAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>{post.targets.map((target) => <span key={target.id} className={cn("mr-1 inline-block size-1.5 rounded-full", PLATFORM_DOT[target.platform])} />)}</div>)}</div></div>; })}</div>
  </section>;
}

function History({ posts, pending, onCancel, onRetry }: { posts: SchedulePageData["scheduledPosts"]; pending: boolean; onCancel: (id: string) => void; onRetry: (id: string) => void }): React.ReactElement {
  return <section className="rounded-lg border border-cv-border bg-cv-bg-surface p-5 sm:p-6"><h2 className="text-section font-semibold text-cv-text-primary">Publishing history</h2><p className="mt-1 text-body text-cv-text-secondary">Every destination is tracked independently.</p><div className="mt-4 space-y-3">{posts.length === 0 ? <div className="rounded-lg border border-dashed border-cv-border-strong px-4 py-8 text-center text-body text-cv-text-secondary">No scheduled posts yet.</div> : posts.map((post) => <article key={post.id} className="rounded-lg border border-cv-border bg-cv-bg-card p-3"><div className="flex items-start gap-2"><div className="min-w-0 flex-1"><p className="truncate font-semibold text-cv-text-primary">{post.title}</p><p className="mt-0.5 text-caption text-cv-text-tertiary">{formatDateTime(post.scheduledAt, post.timezone)} · {STATUS_LABEL[post.status]}</p></div>{["scheduled", "queued", "failed"].includes(post.status) ? <button type="button" disabled={pending} onClick={() => onCancel(post.id)} title="Cancel remaining targets" className="text-cv-text-tertiary hover:text-cv-danger"><Trash2 className="size-4" /></button> : null}</div>
      <div className="mt-3 space-y-2">{post.targets.map((target) => <div key={target.id} className="flex items-center gap-2 rounded-md border border-cv-border bg-cv-bg-deep/50 px-2.5 py-2"><span className={cn("size-2 rounded-full", PLATFORM_DOT[target.platform])} /><span className="min-w-0 flex-1 text-caption text-cv-text-secondary">{PLATFORM_LABEL[target.platform]} · {TARGET_STATUS_LABEL[target.status]}</span>{target.status === "failed" ? <button type="button" disabled={pending} onClick={() => onRetry(target.id)} title="Retry target" className="text-cv-accent"><RotateCcw className="size-4" /></button> : null}{target.externalUrl ? <a href={target.externalUrl} target="_blank" rel="noreferrer" title={`Open on ${PLATFORM_LABEL[target.platform]}`} className="text-cv-text-tertiary hover:text-cv-text-primary"><ExternalLink className="size-4" /></a> : null}{target.errorMessage ? <span title={target.errorMessage} className="max-w-24 truncate text-caption text-cv-danger">{target.errorMessage}</span> : null}</div>)}</div>
    </article>)}</div></section>;
}
