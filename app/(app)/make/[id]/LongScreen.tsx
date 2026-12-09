"use client";

/**
 * A long video's page (R7 · L4, L6): the outline instead of the clip list.
 * - A new long video gets its outline as soon as it opens, then each
 *   chapter is planned in order (each one picks up from the chapter before).
 * - Edit outline: rename, change a summary or a length, add or remove a
 *   chapter (3-8), or write the outline again. A chapter is planned again
 *   only when its summary, ending or length changed.
 * - Make all (L-D9) with the total and the balance, live progress per
 *   chapter, then the cut's progress.
 * - The result: the video, Download, Share, Schedule, YouTube chapters and
 *   Put together again after a chapter was edited (L-D14).
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowsClockwise,
  ChartBar,
  CircleNotch,
  Coins,
  FilmStrip,
  type Icon,
  ImageSquare,
  PencilSimpleLine,
  Plus,
  Sparkle,
  Trash,
  VideoCamera,
  WarningCircle,
} from "@phosphor-icons/react";
import type { Outline } from "@/lib/engine/outline";
import { cutOutOfDate, type ClipMix, type CutState, type FilmChapter, type FilmView } from "@/lib/studio/long";
import { filmViewAction, makeAllAction, planChapterAction, putTogetherAction, writeOutlineAction } from "../long-actions";
import { CutResult, CutWorking, longLength, useCutPoll } from "../../_components/LongParts";
import { block, btnGhost, btnPrimary, btnSecondary, focusRing } from "../../_components/ui";
import { field, StatusDot } from "./parts";

const MIX: { id: keyof ClipMix; icon: Icon; label: string }[] = [
  { id: "ai_video", icon: VideoCamera, label: "AI video" },
  { id: "still", icon: ImageSquare, label: "Stills" },
  { id: "stock", icon: FilmStrip, label: "Stock" },
  { id: "graphic", icon: ChartBar, label: "Graphics" },
];
const MIN_CHAPTERS = 3;
const MAX_CHAPTERS = 8;
const LENGTHS = [45, 60, 75, 90, 105, 120, 135, 150];
const POLL_MS = 5000;

/** What a chapter's clips are made of (R2a chips). */
export function MixChips({ mix }: { mix: ClipMix }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {MIX.filter((m) => mix[m.id] > 0).map((m) => (
        <span key={m.id} title={m.label} className="flex h-6 items-center gap-1 rounded-md border border-st-line px-1.5 font-mono text-[11.5px] text-st-text-2">
          <m.icon size={12} weight="fill" className="text-st-text-3" />
          {mix[m.id]}
          <span className="sr-only"> {m.label}</span>
        </span>
      ))}
    </span>
  );
}

const credits = (n: number) => n.toLocaleString("en-US");

function ChapterRow({ chapter, planning }: { chapter: FilmChapter; planning: boolean }) {
  return (
    <li className="flex flex-col gap-2 border-t border-st-line py-4 first:border-t-0 sm:flex-row sm:items-start sm:gap-4">
      <span className="w-8 flex-none font-mono text-[13px] text-st-text-3">{String(chapter.number).padStart(2, "0")}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-[15px] font-semibold text-st-text">{chapter.title}</span>
          <span className="font-mono text-[12px] text-st-text-3">{longLength(chapter.seconds)}</span>
          {planning ? (
            <span className="flex items-center gap-1.5 text-[12.5px] text-st-gold">
              <CircleNotch size={13} weight="bold" className="animate-spin motion-reduce:animate-none" />
              Planning
            </span>
          ) : chapter.status === "draft" ? (
            <span className="text-[12.5px] text-st-text-3">Not planned yet</span>
          ) : (
            <StatusDot status={chapter.status} />
          )}
        </div>
        {chapter.summary ? <p className="text-[13.5px] leading-relaxed text-st-text-2">{chapter.summary}</p> : null}
        <div className="flex flex-wrap items-center gap-3">
          {chapter.mix ? <MixChips mix={chapter.mix} /> : null}
          {chapter.credits ? (
            <span className="flex items-center gap-1 font-mono text-[12px] text-st-text-3">
              <Coins size={12} weight="fill" />
              {credits(chapter.credits)}
            </span>
          ) : null}
        </div>
      </div>
      {chapter.status !== "draft" ? (
        <Link href={`/make/${chapter.id}`} className={`${btnGhost} h-9 flex-none px-3 text-[13px]`}>
          Open
          <ArrowRight size={13} weight="bold" />
        </Link>
      ) : null}
    </li>
  );
}

/** The outline as the user edits it: titles, summaries and lengths; 3-8 chapters. */
function OutlineEditor({ outline, busy, onSave, onRewrite, onCancel }: { outline: Outline; busy: boolean; onSave: (o: Outline) => void; onRewrite: () => void; onCancel: () => void }) {
  const [draft, setDraft] = useState<Outline>(outline);
  const [sure, setSure] = useState(false);
  const set = (i: number, patch: Partial<Outline["chapters"][number]>) => setDraft((d) => ({ ...d, chapters: d.chapters.map((c, k) => (k === i ? { ...c, ...patch } : c)) }));
  const add = () =>
    setDraft((d) => ({ ...d, chapters: [...d.chapters, { title: `Chapter ${d.chapters.length + 1}`, summary: "", seconds: 60, places: [], cast: [], ending: "" }] }));
  const remove = (i: number) => setDraft((d) => ({ ...d, chapters: d.chapters.filter((_, k) => k !== i) }));
  const ready = draft.chapters.length >= MIN_CHAPTERS && draft.chapters.every((c) => c.summary.trim());
  return (
    <section aria-label="Edit outline" className={`${block} flex flex-col gap-4 p-4 sm:p-5`}>
      <input aria-label="Title" value={draft.title} disabled={busy} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className={`${field} st-title -ml-2.5 text-[20px]`} />
      <ol className="flex flex-col">
        {draft.chapters.map((c, i) => (
          <li key={i} className="flex flex-col gap-2 border-t border-st-line py-3 first:border-t-0">
            <div className="flex items-center gap-2">
              <span className="w-8 flex-none font-mono text-[13px] text-st-text-3">{String(i + 1).padStart(2, "0")}</span>
              <input aria-label={`Chapter ${i + 1} title`} value={c.title} disabled={busy} maxLength={60} onChange={(e) => set(i, { title: e.target.value })} className={`${field} flex-1 font-semibold`} />
              <select
                aria-label={`Chapter ${i + 1} length`}
                value={LENGTHS.reduce((best, s) => (Math.abs(s - c.seconds) < Math.abs(best - c.seconds) ? s : best), LENGTHS[0])}
                disabled={busy}
                onChange={(e) => set(i, { seconds: Number(e.target.value) })}
                className={`h-9 rounded-lg border border-st-line bg-st-hover px-2 font-mono text-[12.5px] text-st-text-2 ${focusRing}`}
              >
                {LENGTHS.map((s) => (
                  <option key={s} value={s}>
                    {longLength(s)}
                  </option>
                ))}
              </select>
              <button type="button" aria-label={`Remove chapter ${i + 1}`} disabled={busy || draft.chapters.length <= MIN_CHAPTERS} onClick={() => remove(i)} className={`${btnGhost} h-9 w-9 px-0`}>
                <Trash size={15} weight="fill" />
              </button>
            </div>
            <textarea
              aria-label={`Chapter ${i + 1} summary`}
              value={c.summary}
              disabled={busy}
              maxLength={600}
              placeholder="What happens in this chapter"
              onChange={(e) => set(i, { summary: e.target.value })}
              className={`${field} ml-8 w-[calc(100%-2rem)]`}
            />
          </li>
        ))}
      </ol>
      <p className="text-[12.5px] text-st-text-3">Lengths are fitted to the video&apos;s {outline.minutes} minutes. A chapter whose words or length changed is planned again.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy || !ready} onClick={() => onSave(draft)} className={btnPrimary}>
          Save outline
        </button>
        <button type="button" disabled={busy || draft.chapters.length >= MAX_CHAPTERS} onClick={add} className={btnSecondary}>
          <Plus size={15} weight="bold" />
          Add a chapter
        </button>
        {sure ? (
          <button type="button" disabled={busy} onClick={onRewrite} className={btnSecondary}>
            <Sparkle size={15} weight="fill" />
            Yes, plan every chapter again
          </button>
        ) : (
          <button type="button" disabled={busy} onClick={() => setSure(true)} className={btnGhost}>
            <Sparkle size={15} weight="fill" />
            Write the outline again
          </button>
        )}
        <button type="button" disabled={busy} onClick={onCancel} className={btnGhost}>
          Cancel
        </button>
      </div>
    </section>
  );
}

export function LongScreen({ initial, initialCut, aspect, scheduleHref, balance }: { initial: FilmView; initialCut: CutState | null; aspect: string; scheduleHref: string; balance: number | null }) {
  const router = useRouter();
  const [film, setFilm] = useState(initial);
  const [cut, setCut] = useState<CutState | null>(initialCut);
  const [run, setRun] = useState<string | null>(initial.status === "rendering" ? (initialCut?.run?.id ?? null) : null);
  const [step, setStep] = useState<null | "outline" | "save" | "start" | { chapter: number }>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<{ text: string; billing?: boolean } | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const started = useRef(false);

  const refresh = useCallback(async () => {
    const r = await filmViewAction(film.cutId);
    if (r.ok) setFilm(r.film);
    return r.ok ? r.film : null;
  }, [film.cutId]);

  /** Plans every chapter that isn't planned yet, in order (L-D7). Stops at the first one that fails. */
  const planAll = useCallback(
    async (from: FilmView) => {
      for (const c of from.chapters) {
        if (c.status !== "draft") continue;
        setStep({ chapter: c.number });
        const r = await planChapterAction(c.id);
        if (!r.ok) {
          setError({ text: `Chapter ${c.number}: ${r.error}` });
          break;
        }
        await refresh();
      }
      setStep(null);
    },
    [refresh],
  );

  const writeOutline = useCallback(
    async (edited?: Outline) => {
      setStep(edited ? "save" : "outline");
      setError(null);
      const r = await writeOutlineAction(film.cutId, edited);
      if (!r.ok) {
        setError({ text: r.error });
        setStep(null);
        return;
      }
      setFilm(r.film);
      setNotes(r.warnings);
      setEditing(false);
      await planAll(r.film);
    },
    [film.cutId, planAll],
  );

  // A new long video gets its outline as soon as it opens; chapters left unplanned are planned next.
  useEffect(() => {
    if (started.current || initial.status === "rendering") return;
    started.current = true;
    if (!initial.outline) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- start the outline once, when a new long video opens
      void writeOutline();
    } else if (initial.chapters.some((c) => c.status === "draft")) {
      void planAll(initial);
    }
  }, [initial, writeOutline, planAll]);

  // While it is being made: each chapter's state, then the cut's.
  useEffect(() => {
    if (!run) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      await refresh().catch(() => null);
      if (live) timer = setTimeout(() => void tick(), POLL_MS);
    };
    timer = setTimeout(() => void tick(), POLL_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [run, refresh]);
  const onDone = useCallback(
    (c: CutState) => {
      setCut(c);
      setRun(null);
      void refresh();
      router.refresh();
    },
    [refresh, router],
  );
  useCutPoll(run ? film.cutId : null, run, onDone);

  async function makeAll() {
    setStep("start");
    setError(null);
    const r = await makeAllAction(film.cutId);
    setStep(null);
    if (!r.ok) {
      setError({ text: r.error, billing: Boolean(r.needCredits) });
      return;
    }
    setRun(r.runId);
    await refresh();
  }

  async function putTogether() {
    setStep("start");
    setError(null);
    const r = await putTogetherAction(film.cutId);
    setStep(null);
    if (!r.ok) {
      setError({ text: r.error, billing: Boolean(r.needCredits) });
      return;
    }
    setRun(r.runId);
  }

  const working = step !== null || run !== null;
  const madeCount = film.chapters.filter((c) => c.status === "ready").length;
  const allMade = film.chapters.length > 0 && madeCount === film.chapters.length;
  const planning = typeof step === "object" && step !== null ? step.chapter : null;
  const failed = !run && cut?.run?.state === "failed" ? (cut.run.message ?? "Making the video stopped. Credits for anything not made went back.") : null;
  // The video is out of date when a chapter isn't made, or was made again after it was put together.
  const stale = Boolean(cut?.output && cutOutOfDate(film.chapters, cut.output.finishedAt));
  const unplanned = film.chapters.some((c) => c.status === "draft");

  return (
    <div className="mx-auto flex w-full max-w-[920px] flex-col gap-6 px-4 pb-16 pt-8 sm:px-8 sm:pt-10">
      <Link href="/home" className={`${btnGhost} -ml-3 h-9 w-fit px-3 text-[13px]`}>
        <ArrowLeft size={14} weight="bold" />
        Home
      </Link>
      <header className="flex flex-col gap-2">
        <span className="text-[12.5px] uppercase tracking-[0.08em] text-st-text-3">
          {film.kind === "explainer" ? "Long explainer" : "Story film"} · {film.minutes} min
        </span>
        <h1 className="st-title text-[26px] sm:text-[30px]">{film.title || "New long video"}</h1>
        {film.outline?.logline ? <p className="max-w-[64ch] text-[14.5px] leading-relaxed text-st-text-2">{film.outline.logline}</p> : null}
      </header>

      {error ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-[13.5px] text-st-danger">
          <span className="flex items-start gap-2">
            <WarningCircle size={16} weight="fill" className="mt-0.5 flex-none" />
            {error.text}
          </span>
          {error.billing ? (
            <Link href="/billing" className={`${btnSecondary} h-8 px-3 text-[13px]`}>
              Get credits
            </Link>
          ) : null}
        </div>
      ) : null}
      {notes.map((n) => (
        <p key={n} className="text-[13px] text-st-text-3">
          {n}
        </p>
      ))}

      {cut?.output && !run ? (
        <section className={`${block} flex flex-col gap-3 p-3 sm:p-5`}>
          <CutResult cut={cut} aspect={aspect} scheduleHref={scheduleHref}>
            {allMade ? (
              <button type="button" disabled={working} onClick={() => void putTogether()} className={`${btnSecondary} flex-1`}>
                <ArrowsClockwise size={17} weight="fill" />
                Put together again
              </button>
            ) : null}
          </CutResult>
          <p className="text-center text-[12.5px] text-st-text-3">
            {!stale
              ? "Edit a chapter, then Put together again."
              : allMade
                ? "A chapter was made again since this video was put together. Put together again to use it."
                : "A chapter changed since this video was made. Make all to make it and put the video together again."}
          </p>
        </section>
      ) : null}

      {run ? (
        <div className={`${block} flex flex-col gap-2 p-4 sm:p-5`}>
          {allMade ? <CutWorking /> : <CutWorking label={`Making the chapters: ${madeCount} of ${film.chapters.length} made`} />}
          <span className="text-[12.5px] text-st-text-3">You can leave this page. Each chapter keeps its credits only if it&apos;s made.</span>
        </div>
      ) : null}
      {failed ? <p className="text-[13.5px] text-st-danger">{failed}</p> : null}

      {!film.outline && !working && error ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" onClick={() => void writeOutline()} className={btnPrimary}>
            <Sparkle size={16} weight="fill" />
            Write the outline
          </button>
        </div>
      ) : null}

      {step === "outline" ? (
        <div className={`${block} flex items-center gap-3 p-5 text-[14px] text-st-text-2`}>
          <CircleNotch size={16} weight="bold" className="animate-spin text-st-gold motion-reduce:animate-none" />
          Writing the outline. This takes about a minute.
        </div>
      ) : null}

      {editing && film.outline ? (
        <OutlineEditor key={JSON.stringify(film.outline)} outline={film.outline} busy={step !== null} onSave={(o) => void writeOutline(o)} onRewrite={() => void writeOutline()} onCancel={() => setEditing(false)} />
      ) : film.chapters.length ? (
        <section aria-label="Chapters" className={`${block} px-4 sm:px-5`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-st-line py-3 text-[13px] text-st-text-3">
            <span>
              {film.chapters.length} chapters · {longLength(film.chapters.reduce((a, c) => a + c.seconds, 0))}
            </span>
            <span className="flex items-center gap-3">
              {planning ? `Planning chapter ${planning} of ${film.chapters.length}` : `${madeCount} of ${film.chapters.length} made`}
              {film.outline ? (
                <button type="button" disabled={working} onClick={() => setEditing(true)} className={`${btnGhost} h-8 px-2.5 text-[13px]`}>
                  <PencilSimpleLine size={14} weight="fill" />
                  Edit outline
                </button>
              ) : null}
            </span>
          </div>
          <ol>
            {film.chapters.map((c) => (
              <ChapterRow key={c.id} chapter={c} planning={planning === c.number} />
            ))}
          </ol>
        </section>
      ) : null}

      {!editing && !run && film.chapters.length > 0 && (!cut?.output || !allMade) ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" disabled={working || film.total === null} onClick={() => void makeAll()} className={btnPrimary}>
            {step === "start" ? <CircleNotch size={16} weight="bold" className="animate-spin motion-reduce:animate-none" /> : <FilmStrip size={16} weight="fill" />}
            Make all
          </button>
          {film.total !== null ? (
            <span className="flex items-center gap-1.5 text-[13.5px] text-st-text-2">
              <Coins size={14} weight="fill" className="text-st-gold" />
              About {credits(film.total)} credits
              {balance !== null ? <span className="text-st-text-3"> · you have {credits(balance)}</span> : null}
            </span>
          ) : unplanned && !working ? (
            <button type="button" onClick={() => void planAll(film)} className={btnSecondary}>
              <Sparkle size={15} weight="fill" />
              Plan the chapters
            </button>
          ) : (
            <span className="text-[13px] text-st-text-3">Every chapter is planned first.</span>
          )}
        </div>
      ) : null}
    </div>
  );
}
