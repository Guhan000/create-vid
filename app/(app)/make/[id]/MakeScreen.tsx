"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CalendarPlus, FilmSlate, MagicWand, CircleNotch, ClosedCaptioning, Coins, Crown, DownloadSimple, FlagCheckered, FloppyDisk, Lightning, MusicNotes, PencilSimpleLine, Sparkle, StarFour, WarningCircle } from "@phosphor-icons/react";
import type { EpisodePlan, PlanBeat, PlanCast } from "@/lib/engine/plan";
import { STUDIO_CAPTIONS, STUDIO_LOOKS, STUDIO_MUSIC_MOODS } from "@/lib/studio/catalog";
import type { PlanEdits } from "@/lib/studio/make";
import { clipTypeOf, graphicFields, switchClipType, type ClipType } from "@/lib/studio/clip-edit";
import type { MakeView } from "@/lib/studio/make-view";
import { ShareButton } from "../../_components/Share";
import { block, btnGhost, btnPrimary, btnSecondary, focusRing, pageWrap } from "../../_components/ui";
import { uploadStudioImage } from "../../_components/upload";
import { planEpisodeAction, renderAction, savePlanAction } from "../actions";
import { saveCharacterAction } from "../../library/characters/actions";
import { BeatCard, CastCard, cssAspect, field, Stages } from "./parts";
import { SeriesSetupSheet } from "../../series/SeriesSetupSheet";

/** R3: the series this episode is in, and its Schedule link (next free slot and the series' platforms). */
export type MakeSeries = { id: string; title: string; number: number; scheduleHref: string | null };
/** R7: the long video a chapter belongs to (its cut). */
export type MakeChapterOf = { id: string; title: string; number: number };

const TIER = { good: { label: "Good", icon: Lightning }, better: { label: "Better", icon: StarFour }, best: { label: "Best", icon: Crown } } as const;
const LOOK_LABEL: Record<string, string> = Object.fromEntries(STUDIO_LOOKS.map((l) => [l.id, l.label]));
const POLL_MS = 4000;

function editsFrom(p: EpisodePlan): PlanEdits {
  return {
    title: p.title,
    captionStyle: p.captionStyle,
    musicMood: p.musicMood ?? "",
    endCard: p.endCard?.text ?? "",
    cast: p.cast.map((c) => ({ id: c.id, look: c.look, photo: c.refs?.photo ?? null })),
    beats: p.beats.map((b) => ({
      id: b.id,
      summary: b.summary ?? "",
      narration: b.narration ?? "",
      dialogue: b.dialogue.map((d) => d.text),
      shots: (b.shots ?? []).map((s) => s.action),
      overlays: b.overlays.map((o) => o.text),
      type: clipTypeOf(b),
      ...(b.motion ? { motion: b.motion } : {}),
      ...(b.stock ? { stockQuery: b.stock.query } : {}),
      ...(b.template ? { graphic: graphicFields(b.template) } : {}),
    })),
  };
}

function fileName(title: string, id: string): string {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  return `${base || `creatvid-${id.slice(0, 8)}`}.mp4`;
}

function Planning({ input, error, onRetry }: { input: string; error: string | null; onRetry: () => void }) {
  return (
    <div className={`${block} flex flex-col gap-5 p-5 sm:p-6`}>
      <p className="line-clamp-4 whitespace-pre-wrap text-[15px] leading-relaxed text-st-text-2">{input}</p>
      {error ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="flex items-center gap-1.5 text-[14px] text-st-danger">
            <WarningCircle size={16} weight="fill" />
            {error}
          </p>
          <button type="button" onClick={onRetry} className={btnSecondary}>
            Try again
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3" aria-live="polite">
          <span className="flex items-center gap-2 text-[14px] text-st-text">
            <CircleNotch size={16} weight="bold" className="animate-spin text-st-gold motion-reduce:animate-none" />
            Writing the plan
          </span>
          {[92, 78, 85, 60].map((w, i) => (
            <span key={i} style={{ width: `${w}%`, animationDelay: `${i * 120}ms` }} className="h-3 animate-pulse rounded-full bg-st-hover motion-reduce:animate-none" />
          ))}
        </div>
      )}
    </div>
  );
}

export function MakeScreen({ initial, balance, lab, presetId = null, series = null, chapterOf = null }: { initial: MakeView; balance: number | null; lab: boolean; /** R2b: the preset this video started from ("Make another"). */ presetId?: string | null; series?: MakeSeries | null; /** R7: a long video's chapter: back to the long video; no Share, Schedule or series of its own. */ chapterOf?: MakeChapterOf | null }) {
  const router = useRouter();
  const [view, setView] = useState(initial);
  const [draft, setDraft] = useState<EpisodePlan | null>(initial.plan);
  const [runHint, setRunHint] = useState<string | undefined>(initial.run?.id);
  const [busy, setBusy] = useState<null | "plan" | "save" | "render" | string>(null);
  const [keepEdits, setKeepEdits] = useState(true);
  const [error, setError] = useState<{ text: string; billing?: boolean } | null>(null);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [confirmReplan, setConfirmReplan] = useState(false);
  const [seriesSheet, setSeriesSheet] = useState(false);
  const planned = useRef(false);

  const ep = view.episode;
  const rendering = ep.status === "rendering";
  const plan = view.plan;
  const dirty = useMemo(() => Boolean(draft && plan && JSON.stringify(editsFrom(draft)) !== JSON.stringify(editsFrom(plan))), [draft, plan]);
  const locked = rendering || busy !== null;

  const refresh = useCallback(
    async (run?: string) => {
      const q = run ?? runHint;
      const res = await fetch(`/api/studio/episodes/${ep.id}${q ? `?run=${encodeURIComponent(q)}` : ""}`, { cache: "no-store" });
      if (!res.ok) return null;
      const next = (await res.json()) as MakeView;
      setView(next);
      return next;
    },
    [ep.id, runHint],
  );

  // A saved plan from the server replaces the draft unless the user is mid-edit.
  const lastPlan = useRef(initial.plan);
  useEffect(() => {
    if (view.plan === lastPlan.current) return;
    const wasDirty = draft && lastPlan.current && JSON.stringify(editsFrom(draft)) !== JSON.stringify(editsFrom(lastPlan.current));
    lastPlan.current = view.plan;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follow the server's plan when there are no local edits
    if (!wasDirty) setDraft(view.plan);
  }, [view.plan, draft]);

  const plan_ = useCallback(async () => {
    setBusy("plan");
    setError(null);
    const r = await planEpisodeAction(ep.id);
    if (!r.ok) setError({ text: r.error });
    const next = await refresh();
    if (next?.plan) setDraft(next.plan);
    setBusy(null);
  }, [ep.id, refresh]);

  // A new episode is planned as soon as it opens.
  useEffect(() => {
    if (ep.status !== "draft" || planned.current) return;
    planned.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start planning once, when a new episode opens
    void plan_();
  }, [ep.status, plan_]);

  // While it renders, follow the run; when it ends, refresh the page (credits in the sidebar).
  useEffect(() => {
    if (!rendering) return;
    let stop = false;
    const tick = async () => {
      if (stop) return;
      const next = await refresh().catch(() => null);
      if (stop) return;
      if (next && next.episode.status !== "rendering") {
        router.refresh();
        return;
      }
      timer = setTimeout(tick, POLL_MS);
    };
    let timer = setTimeout(tick, POLL_MS);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [rendering, refresh, router]);

  async function save(edited: EpisodePlan | null = draft): Promise<boolean> {
    if (!edited || !plan || JSON.stringify(editsFrom(edited)) === JSON.stringify(editsFrom(plan))) return true;
    setBusy("save");
    const r = await savePlanAction(ep.id, editsFrom(edited));
    setBusy(null);
    if (!r.ok) {
      setError({ text: r.error });
      return false;
    }
    const next = await refresh();
    if (next?.plan) {
      lastPlan.current = next.plan;
      setDraft(next.plan);
    }
    return true;
  }

  async function render(remake?: string) {
    setError(null);
    if (!(await save())) return;
    setBusy(remake ?? "render");
    // R4 · E-D3: after timeline edits, a render keeps them unless "Start over from the plan" is picked.
    const edits = view.timelineEdited ? { keepEdits } : {};
    const r = await renderAction(ep.id, remake ? { remake, ...edits } : edits);
    if (!r.ok) {
      setBusy(null);
      setError({ text: r.error, billing: Boolean(r.needCredits) });
      return;
    }
    setRunHint(r.runId);
    await refresh(r.runId);
    setBusy(null);
  }

  async function addPhoto(castId: string, file: File) {
    try {
      const up = await uploadStudioImage(file);
      setPhotoUrls((m) => ({ ...m, [castId]: up.url }));
      setDraft((d) => (d ? { ...d, cast: d.cast.map((c) => (c.id === castId ? { ...c, refs: { photo: up.key } } : c)) } : d));
    } catch (err) {
      setError({ text: err instanceof Error ? err.message : "Couldn't upload that image." });
    }
  }

  const setBeat = (b: PlanBeat) => setDraft((d) => (d ? { ...d, beats: d.beats.map((x) => (x.id === b.id ? b : x)) } : d));
  /** "Change to…": the clip changes type and the plan is saved at once, so the credits shown are right. */
  async function switchBeat(b: PlanBeat, to: ClipType) {
    if (!draft) return;
    setError(null);
    let next: EpisodePlan;
    try {
      next = { ...draft, beats: draft.beats.map((x) => (x.id === b.id ? switchClipType(draft, x, to) : x)) };
    } catch (err) {
      setError({ text: err instanceof Error ? err.message : "That clip can't change." });
      return;
    }
    setDraft(next);
    await save(next);
  }
  const setCast = (c: PlanCast) => setDraft((d) => (d ? { ...d, cast: d.cast.map((x) => (x.id === c.id ? c : x)) } : d));

  const tier = TIER[(plan?.tier ?? ep.tier) as keyof typeof TIER] ?? TIER.better;
  const TierIcon = tier.icon;
  const seconds = plan ? plan.beats.reduce((a, b) => a + b.seconds, 0) : ep.targetSeconds;
  const facts = [
    { label: "Model", value: tier.label },
    { label: "Aspect", value: plan?.aspect ?? ep.aspect },
    { label: "Length", value: `${Math.round(seconds)}s` },
    { label: "Look", value: LOOK_LABEL[plan?.look ?? ep.look] ?? (plan?.look ?? ep.look).replace(/^\w/, (c) => c.toUpperCase()) },
  ];
  const hasOutput = Boolean(view.output);
  const allReady = Boolean(plan && plan.beats.every((b) => b.source !== "ai_video" || view.readyBeats.includes(b.id)));
  const renderLabel = !hasOutput ? "Render" : allReady && !dirty ? "Put together again" : "Update video";
  const toMake = plan ? plan.beats.filter((b) => b.source === "ai_video" && !view.readyBeats.includes(b.id)).length : 0;
  /** What the main button will do, in one line. */
  const renderNote = !plan
    ? null
    : !hasOutput
      ? `Makes ${toMake} clip${toMake === 1 ? "" : "s"}, then the voice, music, captions and the final video.`
      : allReady && !dirty
        ? "Keeps every clip. Redoes the voice, music, captions and the final video."
        : dirty
          ? "Saves your changes, makes any changed clips again and keeps the rest, then puts the video together."
          : `Makes the ${toMake} missing clip${toMake === 1 ? "" : "s"} and keeps the rest, then puts the video together.`;
  const captionHint = STUDIO_CAPTIONS.find((c) => c.id === draft?.captionStyle)?.hint ?? STUDIO_CAPTIONS[0].hint;
  const short = balance !== null && balance < view.nextCredits;
  /** The photo being edited, else the saved photo, else the headshot the engine made. */
  const castImage = (c: PlanCast): string | null => {
    const saved = plan?.cast.find((x) => x.id === c.id)?.refs;
    if (c.refs?.photo && photoUrls[c.id]) return photoUrls[c.id];
    if (c.refs?.photo) return c.refs.photo === saved?.photo ? (view.castImages[c.id]?.photo ?? null) : null;
    return saved?.photo ? null : (view.castImages[c.id]?.headshot ?? null);
  };

  return (
    <div className={`${pageWrap} gap-6`}>
      <Link href={chapterOf ? `/make/${chapterOf.id}` : series ? `/series/${series.id}` : "/home"} className={`${btnGhost} -ml-3 h-9 w-fit px-3 text-[13px]`}>
        <ArrowLeft size={15} weight="bold" />
        {chapterOf ? `${chapterOf.title} · Chapter ${chapterOf.number}` : series ? `${series.title} · Episode ${series.number}` : "Home"}
      </Link>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-5">
          {draft ? (
            <input aria-label="Title" value={draft.title} disabled={locked} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className={`${field} st-title -ml-2.5 text-[26px] sm:text-[30px]`} />
          ) : (
            <h1 className="st-title text-[26px] sm:text-[30px]">{ep.title || "New video"}</h1>
          )}

          {!plan ? <Planning input={ep.input} error={busy === "plan" ? null : (error?.text ?? null)} onRetry={() => void plan_()} /> : null}

          {view.output && !rendering ? (
            <div className={`${block} flex flex-col items-center gap-4 p-3 sm:p-5`}>
              <video key={view.output.url} src={`${view.output.url}#t=0.1`} controls playsInline preload="metadata" style={{ aspectRatio: cssAspect(plan?.aspect ?? ep.aspect) }} className="max-h-[70dvh] max-w-full rounded-xl bg-black" />
              <div className="flex w-full max-w-md flex-wrap gap-2">
                <a href={view.output.url} download={fileName(plan?.title ?? ep.title, ep.id)} className={`${btnPrimary} flex-1`}>
                  <DownloadSimple size={17} weight="bold" />
                  Download
                </a>
                {chapterOf ? null : (
                  <Link href={series?.scheduleHref ?? `/schedule?video=ep:${ep.id}`} className={`${btnSecondary} flex-1`}>
                    <CalendarPlus size={17} weight="fill" />
                    Schedule
                  </Link>
                )}
                <Link href={`/studio/${ep.id}`} className={`${btnSecondary} flex-1`}>
                  <PencilSimpleLine size={17} weight="fill" />
                  Open in editor
                </Link>
                {chapterOf ? null : <ShareButton kind="video" id={ep.id} initial={view.share} wrapClassName="flex-1" className="w-full" />}
                {presetId ? (
                  <Link href={`/presets?preset=${encodeURIComponent(presetId)}`} className={`${btnGhost} flex-1`}>
                    <MagicWand size={17} weight="fill" />
                    Make another
                  </Link>
                ) : null}
                {chapterOf ? (
                  <Link href={`/make/${chapterOf.id}`} className={`${btnGhost} flex-1`}>
                    <FilmSlate size={17} weight="fill" />
                    Back to the long video
                  </Link>
                ) : series ? (
                  <Link href={`/series/${series.id}`} className={`${btnGhost} flex-1`}>
                    <FilmSlate size={17} weight="fill" />
                    Next episode
                  </Link>
                ) : (
                  <button type="button" onClick={() => setSeriesSheet(true)} className={`${btnGhost} flex-1`}>
                    <FilmSlate size={17} weight="fill" />
                    Make it a series
                  </button>
                )}
              </div>
            </div>
          ) : null}

          {draft ? (
            <ol className="flex flex-col gap-3">
              {draft.beats.map((b, i) => {
                const v = view.beats.find((x) => x.id === b.id);
                return (
                  <BeatCard
                    key={b.id}
                    index={i}
                    beat={b}
                    plan={draft}
                    status={v?.status ?? "planned"}
                    error={v?.error ?? null}
                    clipUrl={v?.clipUrl ?? null}
                    credits={b.source === "ai_video" ? (view.beatCredits[b.id] ?? 0) + view.assemblyCredits : null}
                    locked={locked}
                    onChange={setBeat}
                    onRemake={() => void render(b.id)}
                    onSwitch={(to) => void switchBeat(b, to)}
                    remakeBusy={busy !== null}
                  />
                );
              })}
            </ol>
          ) : null}
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
          {/* Action */}
          <section className={`${block} flex flex-col gap-4 p-4`}>
            {rendering && view.run ? (
              <>
                <span className="flex items-center gap-2 text-[14px] font-semibold text-st-text">
                  <Sparkle size={16} weight="fill" className="text-st-gold" />
                  Making your video
                </span>
                <Stages stages={view.run.stages} />
              </>
            ) : (
              <>
                {view.run && view.run.state === "failed" && view.run.message ? (
                  <p className="flex items-start gap-1.5 text-[13.5px] leading-snug text-st-danger">
                    <WarningCircle size={16} weight="fill" className="mt-px flex-none" />
                    {view.run.message}
                  </p>
                ) : null}
                <div className="flex items-baseline justify-between gap-3">
                  <span className="flex items-baseline gap-1.5 text-st-text">
                    <Coins size={18} weight="fill" className="self-center text-st-gold" />
                    <span className="font-mono text-[22px]">{plan ? view.nextCredits.toLocaleString("en-US") : "—"}</span>
                    <span className="text-[13px] text-st-text-3">credits</span>
                  </span>
                  {balance !== null ? <span className={`font-mono text-[12.5px] ${short ? "text-st-danger" : "text-st-text-3"}`}>{balance.toLocaleString("en-US")} left</span> : null}
                </div>
                <button type="button" disabled={!plan || busy !== null || !view.engineReady} onClick={() => void render()} className={`${btnPrimary} h-12 text-[15px]`}>
                  {busy === "render" ? <CircleNotch size={17} weight="bold" className="animate-spin motion-reduce:animate-none" /> : null}
                  {renderLabel}
                </button>
                {renderNote ? <p className="-mt-1 text-[12.5px] leading-snug text-st-text-3">{renderNote}</p> : null}
                {view.timelineEdited ? (
                  <fieldset className="flex flex-col gap-1 text-[13px] text-st-text-2">
                    <legend className="mb-1 text-[12.5px] text-st-text-3">You edited this video&apos;s timeline</legend>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input type="radio" name="keep-edits" checked={keepEdits} onChange={() => setKeepEdits(true)} className="accent-[var(--st-gold)]" />
                      Keep my timeline edits
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input type="radio" name="keep-edits" checked={!keepEdits} onChange={() => setKeepEdits(false)} className="accent-[var(--st-gold)]" />
                      Start over from the plan
                    </label>
                  </fieldset>
                ) : null}
                {dirty ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-st-hover px-3 py-2">
                    <span className="text-[12.5px] text-st-text-2">Unsaved changes</span>
                    <button type="button" disabled={busy !== null} onClick={() => void save()} className={`flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] text-st-text hover:bg-st-active ${focusRing}`}>
                      {busy === "save" ? <CircleNotch size={14} weight="bold" className="animate-spin motion-reduce:animate-none" /> : <FloppyDisk size={14} weight="fill" />}
                      Save
                    </button>
                  </div>
                ) : null}
                {error && plan ? (
                  <p role="alert" className="text-[13px] leading-snug text-st-danger">
                    {error.text}{" "}
                    {error.billing ? (
                      <Link href="/billing" className="underline underline-offset-2 hover:text-st-text">
                        Get credits
                      </Link>
                    ) : null}
                  </p>
                ) : null}
                {plan ? (
                  confirmReplan ? (
                    <div className="flex items-center justify-between gap-2 text-[13px] text-st-text-2">
                      Replace this plan?
                      <span className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmReplan(false);
                            void plan_();
                          }}
                          className={`h-8 rounded-lg bg-st-hover px-3 text-st-text hover:bg-st-active ${focusRing}`}
                        >
                          Plan again
                        </button>
                        <button type="button" onClick={() => setConfirmReplan(false)} className={`h-8 rounded-lg px-2.5 hover:bg-st-hover hover:text-st-text ${focusRing}`}>
                          Cancel
                        </button>
                      </span>
                    </div>
                  ) : (
                    <button type="button" disabled={busy !== null} onClick={() => setConfirmReplan(true)} className={`${btnGhost} h-9 text-[13px]`}>
                      {busy === "plan" ? <CircleNotch size={14} weight="bold" className="animate-spin motion-reduce:animate-none" /> : null}
                      Plan again
                    </button>
                  )
                ) : null}
              </>
            )}
          </section>

          {/* Settings */}
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-st-line bg-st-line">
            {facts.map((f) => (
              <div key={f.label} className="flex flex-col gap-1 bg-st-elevated px-4 py-3">
                <dt className="text-[12px] text-st-text-3">{f.label}</dt>
                <dd className="flex items-center gap-1.5 truncate text-[14px] text-st-text">
                  {f.label === "Model" ? <TierIcon size={14} weight="fill" className="text-st-gold" /> : null}
                  {f.value}
                </dd>
              </div>
            ))}
          </dl>

          {/* Cast */}
          {draft?.cast.length ? (
            <section className={`${block} flex flex-col gap-3 p-4`}>
              <h2 className="text-[13px] text-st-text-3">Cast</h2>
              <ul className="flex flex-col divide-y divide-st-line">
                {draft.cast.map((c) => (
                  <CastCard key={c.id} cast={c} image={castImage(c)} locked={locked} onChange={setCast} onPhoto={(f) => addPhoto(c.id, f)} onSave={view.output && !rendering ? () => saveCharacterAction(ep.id, c.id) : undefined} />
                ))}
              </ul>
            </section>
          ) : null}

          {/* Finishing touches: none of these remake clips */}
          {draft ? (
            <section className={`${block} flex flex-col gap-5 p-4`}>
              <div className="flex flex-col gap-0.5">
                <h2 className="text-[14px] font-semibold text-st-text">Finishing touches</h2>
                <p className="text-[12.5px] leading-snug text-st-text-3">Changing these only puts the video together again. No clips are made again.</p>
              </div>

              <fieldset className="flex flex-col gap-2" disabled={locked}>
                <legend className="mb-2 flex items-center gap-1.5 text-[13px] text-st-text">
                  <ClosedCaptioning size={15} weight="fill" className="text-st-text-3" />
                  Captions
                </legend>
                <div className="flex flex-wrap gap-1.5">
                  {STUDIO_CAPTIONS.map((c) => {
                    const on = draft.captionStyle === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setDraft({ ...draft, captionStyle: c.id })}
                        className={`h-8 rounded-lg border px-2.5 text-[13px] transition-colors disabled:opacity-50 ${focusRing} ${on ? "border-st-gold/60 bg-st-active text-st-text" : "border-st-line text-st-text-2 hover:border-st-line-strong hover:text-st-text"}`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[12.5px] leading-snug text-st-text-3">{captionHint}</p>
              </fieldset>

              <label className="flex flex-col gap-2">
                <span className="flex items-center gap-1.5 text-[13px] text-st-text">
                  <MusicNotes size={15} weight="fill" className="text-st-text-3" />
                  Music
                </span>
                <select value={draft.musicMood ?? ""} disabled={locked} onChange={(e) => setDraft({ ...draft, musicMood: e.target.value })} className={`h-9 rounded-lg border border-st-line bg-st-hover px-2.5 text-[14px] text-st-text outline-none hover:border-st-line-strong focus:border-st-line-strong disabled:opacity-50 ${focusRing}`}>
                  <option value="">No music</option>
                  {[...STUDIO_MUSIC_MOODS, ...(draft.musicMood && !(STUDIO_MUSIC_MOODS as readonly string[]).includes(draft.musicMood) ? [draft.musicMood] : [])].map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <span className="text-[12.5px] leading-snug text-st-text-3">{draft.musicMood ? "An instrumental track under the whole video, quieter while people speak." : "The video plays with its own sound and voices only."}</span>
              </label>

              <label className="flex flex-col gap-2">
                <span className="flex items-center gap-1.5 text-[13px] text-st-text">
                  <FlagCheckered size={15} weight="fill" className="text-st-text-3" />
                  End card
                </span>
                <input
                  value={draft.endCard?.text ?? ""}
                  disabled={locked}
                  maxLength={120}
                  placeholder="Follow for part 2"
                  onChange={(e) => setDraft({ ...draft, endCard: e.target.value ? { text: e.target.value } : undefined })}
                  className={`h-9 rounded-lg border border-st-line bg-st-hover px-2.5 text-[14px] text-st-text outline-none placeholder:text-st-text-3 hover:border-st-line-strong focus:border-st-line-strong disabled:opacity-50 ${focusRing}`}
                />
                <span className="text-[12.5px] leading-snug text-st-text-3">A closing line on screen at the very end. Leave it empty for none.</span>
              </label>
            </section>
          ) : null}

          {lab ? (
            <section className={`${block} flex flex-col gap-2 p-4 font-mono text-[12px] text-st-text-2`}>
              <span className="text-st-text-3">Lab</span>
              {view.totals ? (
                <span>
                  ${view.totals.usd.toFixed(3)} spent · {view.totals.credits.toLocaleString("en-US")} credits charged
                  {view.totals.credits ? ` · ${Math.round((1 - view.totals.usd / (view.totals.credits * 0.0125)) * 100)}% margin` : ""}
                </span>
              ) : null}
              {view.run?.startedAt && view.run.finishedAt ? <span>{Math.round((Date.parse(view.run.finishedAt) - Date.parse(view.run.startedAt)) / 1000)}s to render</span> : null}
              {plan ? (
                <details>
                  <summary className="cursor-pointer text-st-text-3 hover:text-st-text">Raw plan</summary>
                  <pre className="mt-2 max-h-[50dvh] overflow-auto whitespace-pre-wrap break-all rounded-lg bg-st-hover p-2 text-[11px]">{JSON.stringify(plan, null, 2)}</pre>
                </details>
              ) : null}
            </section>
          ) : null}
        </aside>
      </div>
      {seriesSheet ? <SeriesSetupSheet episodeId={ep.id} onClose={() => setSeriesSheet(false)} /> : null}
    </div>
  );
}
