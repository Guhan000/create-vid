"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, CircleNotch, Clock, Globe, Plus, X } from "@phosphor-icons/react";
import type { TikTokCreatorInfo } from "@/lib/social/tiktok";
import type { ScheduleTargetInput } from "@/lib/social/validate";
import { browserTimeZone, formatPublishMoment, readSavedScheduleZone, saveScheduleZone, suggestedTimeZoneOptions, utcToZonedWallTime, zonedWallTimeToUtc } from "@/lib/time/zone";
import type { TikTokPrivacyLevel, YouTubePrivacyStatus } from "@/lib/types/database";
import { btnGhost, btnPrimary, focusRing as focus } from "../_components/ui";
import { schedulePost, tiktokOptions } from "./actions";
import { PLATFORMS, PlatformIcon, type Platform } from "./platforms";
import type { ScheduleData, SchedulePrefill } from "./types";
import { cn } from "@/lib/utils";

const LIMIT = { youtubeTitle: 100, youtube: 5000, instagram: 2200, facebookTitle: 255, facebook: 5000, threads: 500, tiktok: 2200 };
const TIKTOK_PRIVACY: Record<TikTokPrivacyLevel, string> = {
  PUBLIC_TO_EVERYONE: "Everyone",
  FOLLOWER_OF_CREATOR: "Followers",
  MUTUAL_FOLLOW_FRIENDS: "Friends",
  SELF_ONLY: "Only me",
};

const field = `w-full rounded-xl border border-st-line bg-st-surface px-3 text-[14px] text-st-text transition-colors placeholder:text-st-text-3 hover:border-st-line-strong ${focus}`;

function Counter({ n, max }: { n: number; max: number }) {
  return <span className={`font-mono text-[11.5px] tabular-nums ${n > max ? "text-st-danger" : n > max * 0.9 ? "text-st-gold" : "text-st-text-3"}`}>{n.toLocaleString()}/{max.toLocaleString()}</span>;
}

function TextField({ label, value, onChange, max, rows, placeholder }: { label: string; value: string; onChange: (v: string) => void; max: number; rows?: number; placeholder?: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-center justify-between text-[12.5px] text-st-text-2">
        {label}
        <Counter n={value.length || (placeholder?.length ?? 0)} max={max} />
      </span>
      {rows ? (
        <textarea value={value} rows={rows} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`${field} resize-y py-2.5 leading-relaxed`} />
      ) : (
        <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`${field} h-10`} />
      )}
    </label>
  );
}

function Tick({ label, checked, onChange, disabled, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; hint?: string }) {
  return (
    <label className={`flex items-start gap-2.5 text-[13px] ${disabled ? "cursor-not-allowed opacity-45" : "cursor-pointer text-st-text-2 hover:text-st-text"}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 flex-none cursor-[inherit] accent-[#F5C443]" />
      <span className="flex flex-col gap-0.5">
        {label}
        {hint ? <span className="text-[12px] text-st-text-3">{hint}</span> : null}
      </span>
    </label>
  );
}

const now = () => Date.now();

/** Next half hour at least 60 minutes out, as a wall time in `zone`. */
function soon(zone: string) {
  const d = new Date(Date.now() + 60 * 60_000);
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0);
  return utcToZonedWallTime(d, zone);
}
/** Tomorrow at `hour` in `zone`. */
function tomorrowAt(zone: string, hour: number) {
  const tomorrow = utcToZonedWallTime(new Date(Date.now() + 24 * 3600_000), zone).slice(0, 10);
  return `${tomorrow}T${String(hour).padStart(2, "0")}:00`;
}

const SECTION = "flex flex-col gap-4 border-b border-st-line px-5 py-5 last:border-b-0 sm:px-6";

export function Composer({ data, initialVideoId, initialDay, prefill = null, onClose, onDone }: { data: ScheduleData; initialVideoId: string | null; initialDay: Date | null; /** R3: a series episode's next release slot and platforms. */ prefill?: SchedulePrefill | null; onClose: () => void; onDone: () => void }) {
  const [videoId, setVideoId] = useState(initialVideoId ?? data.videos[0]?.id ?? "");
  const video = data.videos.find((v) => v.id === videoId) ?? null;
  const connected = (p: Platform) => data.accounts.filter((a) => a.platform === p && a.status === "connected");

  const [picked, setPicked] = useState<Platform[]>(() => (prefill?.platforms ?? []).filter((p): p is Platform => PLATFORMS.some((x) => x.id === p) && data.availability[p as Platform] && connected(p as Platform).length > 0));
  const [accountIds, setAccountIds] = useState<Partial<Record<Platform, string>>>(() => Object.fromEntries(PLATFORMS.map((p) => [p.id, connected(p.id)[0]?.id ?? ""])));
  const [caption, setCaption] = useState("");
  const [ytTitle, setYtTitle] = useState(video?.title.slice(0, LIMIT.youtubeTitle) ?? "");
  const [ytDesc, setYtDesc] = useState("");
  const [ytPrivacy, setYtPrivacy] = useState<YouTubePrivacyStatus>("public");
  const [igCaption, setIgCaption] = useState("");
  const [igFeed, setIgFeed] = useState(true);
  const [fbTitle, setFbTitle] = useState(video?.title.slice(0, LIMIT.facebookTitle) ?? "");
  const [fbDesc, setFbDesc] = useState("");
  const [thText, setThText] = useState("");
  const [tt, setTt] = useState({ caption: "", privacy: "" as TikTokPrivacyLevel | "", comment: false, duet: false, stitch: false, commercial: false, own: false, branded: false, consent: false });
  /** TikTok creator options, per account (loaded when TikTok is picked). */
  const [ttLoaded, setTtLoaded] = useState<{ account: string; info: TikTokCreatorInfo | null } | null>(null);

  const deviceZone = useMemo(() => browserTimeZone(), []);
  const [zone, setZone] = useState(() => prefill?.zone || readSavedScheduleZone() || deviceZone);
  const [when, setWhen] = useState(() => {
    const z = prefill?.zone || readSavedScheduleZone() || browserTimeZone();
    if (prefill) {
      const at = zonedWallTimeToUtc(prefill.at, z);
      if (at && at.date.getTime() > now() + 5 * 60_000) return prefill.at;
    }
    if (!initialDay) return soon(z);
    const day = `${initialDay.getFullYear()}-${String(initialDay.getMonth() + 1).padStart(2, "0")}-${String(initialDay.getDate()).padStart(2, "0")}T10:00`;
    const at = zonedWallTimeToUtc(day, z);
    return at && at.date.getTime() > now() + 5 * 60_000 ? day : soon(z);
  });
  const zones = useMemo(() => suggestedTimeZoneOptions(deviceZone, zone), [deviceZone, zone]);
  const publishAt = zonedWallTimeToUtc(when, zone);

  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const ttAccount = accountIds.tiktok ?? "";
  const wantsTikTok = picked.includes("tiktok");
  const ttInfo = ttLoaded?.account === ttAccount ? ttLoaded.info : null;
  const ttLoading = wantsTikTok && Boolean(ttAccount) && ttLoaded?.account !== ttAccount;
  useEffect(() => {
    if (!wantsTikTok || !ttAccount) return;
    let live = true;
    void tiktokOptions(ttAccount).then((r) => {
      if (!live) return;
      setTtLoaded({ account: ttAccount, info: r.ok ? r.data : null });
      if (!r.ok) setError(r.error);
    });
    return () => {
      live = false;
    };
  }, [wantsTikTok, ttAccount]);

  function toggle(p: Platform) {
    if (!data.availability[p] || !connected(p).length) return;
    setPicked((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));
    setError(null);
  }

  const text = (own: string) => (own.trim() ? own : caption);

  function submit() {
    setError(null);
    if (!video) return setError("Pick a video.");
    if (!picked.length) return setError("Choose at least one channel.");
    if (!publishAt) return setError("Pick a valid date and time.");
    if (publishAt.date.getTime() < now() + 2 * 60_000) return setError("Pick a time at least 2 minutes from now.");
    if (wantsTikTok) {
      if (!ttInfo) return setError("TikTok options are still loading.");
      if (!tt.privacy) return setError("Choose who can see the TikTok post.");
      if (tt.commercial && !tt.own && !tt.branded) return setError("For promotional TikTok posts, choose Your brand, Branded content, or both.");
      if (!tt.consent) return setError("Confirm the TikTok publishing consent.");
    }
    const targets: ScheduleTargetInput[] = picked.map((p): ScheduleTargetInput => {
      const socialAccountId = accountIds[p] ?? "";
      switch (p) {
        case "youtube":
          return { platform: p, socialAccountId, settings: { title: ytTitle, description: text(ytDesc), privacyStatus: ytPrivacy } };
        case "instagram":
          return { platform: p, socialAccountId, settings: { caption: text(igCaption), shareToFeed: igFeed } };
        case "facebook":
          return { platform: p, socialAccountId, settings: { title: fbTitle, description: text(fbDesc) } };
        case "threads":
          return { platform: p, socialAccountId, settings: { text: text(thText) } };
        case "tiktok":
          return {
            platform: p,
            socialAccountId,
            settings: {
              caption: text(tt.caption),
              privacyLevel: tt.privacy as TikTokPrivacyLevel,
              allowComment: tt.comment,
              allowDuet: tt.duet,
              allowStitch: tt.stitch,
              brandContent: tt.commercial && tt.branded,
              brandOrganic: tt.commercial && tt.own,
              isAigc: true,
              consentedAt: new Date().toISOString(),
            },
          };
      }
    });
    start(async () => {
      const r = await schedulePost({ videoId: video.id, scheduledAt: publishAt.date.toISOString(), timezone: zone, targets });
      if (!r.ok) return setError(r.error);
      saveScheduleZone(zone);
      onDone();
    });
  }

  const quick = [
    { label: "In 1 hour", value: soon(zone) },
    { label: "Tomorrow 9 AM", value: tomorrowAt(zone, 9) },
    { label: "Tomorrow 7 PM", value: tomorrowAt(zone, 19) },
  ];

  return (
    <Dialog.Root open onOpenChange={(o) => !o && !pending && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 data-[state=open]:animate-[st-fade_0.2s_ease-out]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="st-pop studio-root fixed inset-x-0 bottom-0 z-50 flex h-[94dvh] flex-col overflow-hidden rounded-t-2xl border border-st-line bg-st-elevated shadow-[0_24px_64px_rgba(0,0,0,0.6)] md:inset-auto md:left-1/2 md:top-1/2 md:h-[min(90dvh,820px)] md:w-[min(96vw,1060px)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl"
        >
          <div className="flex h-14 flex-none items-center justify-between border-b border-st-line px-5">
            <Dialog.Title className="text-[16px] font-semibold">New post</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" disabled={pending} className={cn(btnGhost, `size-9 px-0`)}>
                <X size={16} weight="bold" />
              </button>
            </Dialog.Close>
          </div>

          <div className="grid min-h-0 flex-1 md:grid-cols-[300px_minmax(0,1fr)]">
            {/* Video */}
            <div className="flex min-h-0 flex-col border-b border-st-line bg-st-surface md:border-b-0 md:border-r">
              <div className="flex items-center gap-4 p-4 md:flex-col md:items-stretch">
                <div className="aspect-[9/16] w-[88px] flex-none overflow-hidden rounded-xl border border-st-line bg-black md:mx-auto md:w-[168px]">
                  {video ? <video key={video.id} src={`${video.src}#t=0.1`} muted playsInline preload="metadata" controls className="size-full object-cover" /> : null}
                </div>
                <div className="min-w-0 md:text-center">
                  <div className="truncate text-[14px] font-medium">{video?.title ?? "No video"}</div>
                  <div className="text-[12.5px] text-st-text-3">{video ? [video.aspect, video.durationSecs ? `${Math.round(video.durationSecs)}s` : null].filter(Boolean).join(" · ") : ""}</div>
                </div>
              </div>
              <div className="px-4 pb-2 text-[12px] text-st-text-3">Your videos</div>
              <ul role="radiogroup" aria-label="Video" className="flex min-h-0 flex-1 gap-2 overflow-x-auto px-4 pb-4 md:flex-col md:overflow-y-auto md:overflow-x-hidden">
                {data.videos.map((v) => {
                  const on = v.id === videoId;
                  return (
                    <li key={v.id} className="flex-none md:flex-auto">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => {
                          // Titles follow the video unless they were edited.
                          if (ytTitle === (video?.title.slice(0, LIMIT.youtubeTitle) ?? "")) setYtTitle(v.title.slice(0, LIMIT.youtubeTitle));
                          if (fbTitle === (video?.title.slice(0, LIMIT.facebookTitle) ?? "")) setFbTitle(v.title.slice(0, LIMIT.facebookTitle));
                          setVideoId(v.id);
                        }}
                        className={`flex w-[200px] items-center gap-3 rounded-xl border p-1.5 pr-3 text-left transition-colors md:w-full ${focus} ${on ? "border-st-gold/40 bg-st-gold-soft" : "border-transparent hover:bg-st-hover"}`}
                      >
                        <span className="h-[52px] w-[30px] flex-none overflow-hidden rounded-md bg-black">
                          <video src={`${v.src}#t=0.1`} muted playsInline preload="metadata" className="size-full object-cover" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px]">{v.title}</span>
                          <span className="block text-[11.5px] text-st-text-3">{new Date(v.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                        </span>
                        {on ? <Check size={14} weight="bold" className="flex-none text-st-gold" /> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Settings */}
            <div className="min-h-0 overflow-y-auto">
              <section className={SECTION} aria-labelledby="c-channels">
                <h3 id="c-channels" className="text-[14px] font-semibold">
                  Channels
                </h3>
                <div className="flex flex-wrap gap-2">
                  {PLATFORMS.map((p) => {
                    const accounts = connected(p.id);
                    const usable = data.availability[p.id] && accounts.length > 0;
                    const on = picked.includes(p.id);
                    return usable ? (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggle(p.id)}
                        className={`flex h-10 items-center gap-2 rounded-xl border px-3 text-[13.5px] transition-colors ${focus} ${on ? "border-st-gold/45 bg-st-gold-soft text-st-text" : "border-st-line bg-st-hover text-st-text-2 hover:border-st-line-strong hover:text-st-text"}`}
                      >
                        <PlatformIcon platform={p.id} size={17} />
                        {p.label}
                        <span className={`grid size-4 place-items-center rounded-full border ${on ? "border-transparent bg-st-gold text-st-ink" : "border-st-line-strong"}`}>{on ? <Check size={10} weight="bold" /> : null}</span>
                      </button>
                    ) : data.availability[p.id] ? (
                      <a key={p.id} href={`/api/social/${p.id}/connect`} className={`flex h-10 items-center gap-2 rounded-xl border border-dashed border-st-line px-3 text-[13px] text-st-text-3 transition-colors hover:border-st-line-strong hover:text-st-text ${focus}`}>
                        <PlatformIcon platform={p.id} size={17} />
                        Connect {p.label}
                      </a>
                    ) : null;
                  })}
                </div>
                <TextField label="Caption" value={caption} onChange={setCaption} max={picked.includes("threads") ? LIMIT.threads : LIMIT.instagram} rows={3} />
                <p className="-mt-2 text-[12.5px] text-st-text-3">Used on every channel unless you write one for that channel below.</p>
              </section>

              {picked.map((id) => {
                const p = PLATFORMS.find((x) => x.id === id)!;
                const accounts = connected(id);
                return (
                  <section key={id} className={`${SECTION} st-rise`} aria-label={`${p.label} settings`}>
                    <div className="flex items-center gap-2.5">
                      <PlatformIcon platform={id} size={20} />
                      <h3 className="flex-1 text-[14px] font-semibold">{p.label}</h3>
                      {accounts.length > 1 ? (
                        <select aria-label={`${p.label} account`} value={accountIds[id] ?? ""} onChange={(e) => setAccountIds((c) => ({ ...c, [id]: e.target.value }))} className={`${field} h-9 w-auto max-w-[220px]`}>
                          {accounts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="truncate text-[12.5px] text-st-text-3">{accounts[0]?.name}</span>
                      )}
                    </div>

                    {id === "youtube" ? (
                      <>
                        <TextField label="Title" value={ytTitle} onChange={setYtTitle} max={LIMIT.youtubeTitle} />
                        <TextField label="Description" value={ytDesc} onChange={setYtDesc} max={LIMIT.youtube} rows={3} placeholder={caption} />
                        <label className="flex flex-col gap-1.5">
                          <span className="text-[12.5px] text-st-text-2">Visibility</span>
                          <select value={ytPrivacy} onChange={(e) => setYtPrivacy(e.target.value as YouTubePrivacyStatus)} className={`${field} h-10 w-auto max-w-[220px]`}>
                            <option value="public">Public</option>
                            <option value="unlisted">Unlisted</option>
                            <option value="private">Private</option>
                          </select>
                        </label>
                      </>
                    ) : null}

                    {id === "instagram" ? (
                      <>
                        <TextField label="Reel caption" value={igCaption} onChange={setIgCaption} max={LIMIT.instagram} rows={3} placeholder={caption} />
                        <Tick label="Also share to your feed" checked={igFeed} onChange={setIgFeed} />
                      </>
                    ) : null}

                    {id === "facebook" ? (
                      <>
                        <TextField label="Reel title" value={fbTitle} onChange={setFbTitle} max={LIMIT.facebookTitle} />
                        <TextField label="Reel description" value={fbDesc} onChange={setFbDesc} max={LIMIT.facebook} rows={3} placeholder={caption} />
                        <p className="text-[12.5px] text-st-text-3">Facebook Pages take 9:16 Reels between 4 and 60 seconds.</p>
                      </>
                    ) : null}

                    {id === "threads" ? <TextField label="Post text" value={thText} onChange={setThText} max={LIMIT.threads} rows={3} placeholder={caption} /> : null}

                    {id === "tiktok" ? (
                      <>
                        {ttLoading ? (
                          <p className="flex items-center gap-2 text-[13px] text-st-text-2">
                            <CircleNotch size={15} weight="bold" className="animate-spin motion-reduce:animate-none" />
                            Loading this account&rsquo;s options…
                          </p>
                        ) : null}
                        {ttInfo ? (
                          <p className="rounded-xl border border-st-line bg-st-hover/60 px-3 py-2.5 text-[13px] text-st-text-2">
                            Posting as <span className="text-st-text">{ttInfo.nickname}</span>
                            {ttInfo.username ? ` (@${ttInfo.username})` : ""} · videos up to {ttInfo.maxVideoDurationSecs}s
                          </p>
                        ) : null}
                        <TextField label="Caption" value={tt.caption} onChange={(v) => setTt((s) => ({ ...s, caption: v }))} max={LIMIT.tiktok} rows={3} placeholder={caption} />
                        <label className="flex flex-col gap-1.5">
                          <span className="text-[12.5px] text-st-text-2">Who can see it</span>
                          <select value={tt.privacy} disabled={!ttInfo} onChange={(e) => setTt((s) => ({ ...s, privacy: e.target.value as TikTokPrivacyLevel | "" }))} className={`${field} h-10 w-auto max-w-[260px] disabled:opacity-45`}>
                            <option value="">Choose…</option>
                            {ttInfo?.privacyLevelOptions.map((v) => (
                              <option key={v} value={v} disabled={tt.branded && v === "SELF_ONLY"}>
                                {TIKTOK_PRIVACY[v] ?? v}
                              </option>
                            ))}
                          </select>
                        </label>
                        <div className="flex flex-wrap gap-x-6 gap-y-2">
                          <Tick label="Allow comments" checked={tt.comment} disabled={ttInfo?.commentDisabled ?? true} onChange={(v) => setTt((s) => ({ ...s, comment: v }))} />
                          <Tick label="Allow Duet" checked={tt.duet} disabled={ttInfo?.duetDisabled ?? true} onChange={(v) => setTt((s) => ({ ...s, duet: v }))} />
                          <Tick label="Allow Stitch" checked={tt.stitch} disabled={ttInfo?.stitchDisabled ?? true} onChange={(v) => setTt((s) => ({ ...s, stitch: v }))} />
                        </div>
                        <Tick label="This promotes a brand, product or service" checked={tt.commercial} onChange={(v) => setTt((s) => ({ ...s, commercial: v, own: v && s.own, branded: v && s.branded }))} />
                        {tt.commercial ? (
                          <div className="flex flex-col gap-2 pl-6">
                            <Tick label="Your brand" hint="You're promoting yourself or your own business." checked={tt.own} onChange={(v) => setTt((s) => ({ ...s, own: v }))} />
                            <Tick
                              label="Branded content"
                              hint="Paid partnership with a third party. Can't be set to Only me."
                              checked={tt.branded}
                              onChange={(v) => setTt((s) => ({ ...s, branded: v, privacy: v && s.privacy === "SELF_ONLY" ? "" : s.privacy }))}
                            />
                          </div>
                        ) : null}
                        <div className="rounded-xl border border-st-line bg-st-hover/60 p-3">
                          <Tick
                            label={tt.branded ? "I agree to TikTok's Branded Content Policy and Music Usage Confirmation, and consent to publish." : "I agree to TikTok's Music Usage Confirmation and consent to publish."}
                            checked={tt.consent}
                            onChange={(v) => setTt((s) => ({ ...s, consent: v }))}
                          />
                          <p className="mt-2 pl-6 text-[12px] text-st-text-3">CreatVid marks this video as AI-generated. TikTok can take a few minutes to process it after the scheduled time.</p>
                        </div>
                      </>
                    ) : null}
                  </section>
                );
              })}

              <section className={SECTION} aria-labelledby="c-when">
                <h3 id="c-when" className="text-[14px] font-semibold">
                  When
                </h3>
                <div className="flex flex-wrap gap-2">
                  {quick.map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      onClick={() => setWhen(q.value)}
                      className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors ${focus} ${when === q.value ? "border-st-gold/45 bg-st-gold-soft text-st-text" : "border-st-line bg-st-hover text-st-text-2 hover:border-st-line-strong hover:text-st-text"}`}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                  <label className="flex flex-col gap-1.5">
                    <span className="flex items-center gap-1.5 text-[12.5px] text-st-text-2">
                      <Clock size={14} weight="fill" className="text-st-text-3" />
                      Date and time
                    </span>
                    <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={`${field} h-10 [color-scheme:dark]`} />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="flex items-center gap-1.5 text-[12.5px] text-st-text-2">
                      <Globe size={14} weight="fill" className="text-st-text-3" />
                      Time zone
                    </span>
                    <select value={zone} onChange={(e) => setZone(e.target.value)} className={`${field} h-10`}>
                      {zones.map((z) => (
                        <option key={z.value} value={z.value}>
                          {z.label}
                          {z.value === deviceZone ? " (this device)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {publishAt?.kind === "skipped" ? <p className="text-[12.5px] text-st-gold">That time doesn&rsquo;t exist on the clock-change day; it posts at the next valid minute.</p> : null}
              </section>
            </div>
          </div>

          <div className="flex flex-none flex-wrap items-center justify-between gap-3 border-t border-st-line px-5 py-3">
            <p role="status" className={`min-w-0 flex-1 text-[13px] ${error ? "text-st-danger" : "text-st-text-2"}`}>
              {error ??
                (publishAt && picked.length
                  ? `Posts ${formatPublishMoment(publishAt.date, zone)} to ${picked.length} channel${picked.length === 1 ? "" : "s"}.`
                  : "Pick channels and a time.")}
            </p>
            <div className="flex gap-2">
              <Dialog.Close asChild>
                <button type="button" disabled={pending} className={btnGhost}>
                  Cancel
                </button>
              </Dialog.Close>
              <button type="button" disabled={pending} onClick={submit} className={btnPrimary}>
                {pending ? <CircleNotch size={16} weight="bold" className="animate-spin motion-reduce:animate-none" /> : <Plus size={16} weight="bold" />}
                {pending ? "Scheduling…" : "Schedule"}
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
