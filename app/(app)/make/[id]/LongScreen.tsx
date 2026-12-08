"use client";

/**
 * A long video's page (R7 · L4, L6): the outline instead of the clip list.
 * A new long video gets its outline as soon as it opens, then each chapter
 * is planned in order (each one picks up from the chapter before). Every
 * chapter opens on its own Make page.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChartBar, CircleNotch, Coins, FilmStrip, type Icon, ImageSquare, VideoCamera, WarningCircle } from "@phosphor-icons/react";
import type { ClipMix, FilmChapter, FilmView } from "@/lib/studio/long";
import { filmViewAction, planChapterAction, writeOutlineAction } from "../long-actions";
import { longLength } from "../../_components/LongParts";
import { block, btnGhost } from "../../_components/ui";
import { StatusDot } from "./parts";

const MIX: { id: keyof ClipMix; icon: Icon; label: string }[] = [
  { id: "ai_video", icon: VideoCamera, label: "AI video" },
  { id: "still", icon: ImageSquare, label: "Stills" },
  { id: "stock", icon: FilmStrip, label: "Stock" },
  { id: "graphic", icon: ChartBar, label: "Graphics" },
];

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

export function ChapterRow({ chapter, planning, aside }: { chapter: FilmChapter; planning: boolean; aside?: React.ReactNode }) {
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
            <StatusDot status={chapter.status === "failed" ? "failed" : chapter.status} />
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
      <div className="flex flex-none items-center gap-2">
        {aside}
        {chapter.status !== "draft" ? (
          <Link href={`/make/${chapter.id}`} className={`${btnGhost} h-9 px-3 text-[13px]`}>
            Open
            <ArrowRight size={13} weight="bold" />
          </Link>
        ) : null}
      </div>
    </li>
  );
}

export function LongScreen({ initial, balance }: { initial: FilmView; balance: number | null }) {
  const [film, setFilm] = useState(initial);
  const [step, setStep] = useState<null | "outline" | { chapter: number }>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const started = useRef(false);

  const refresh = useCallback(async () => {
    const r = await filmViewAction(film.cutId);
    if (r.ok) setFilm(r.film);
    return r.ok ? r.film : null;
  }, [film.cutId]);

  /** Plans every chapter that isn't planned yet, in order (L-D7). Stops at the first one that fails. */
  const planAll = useCallback(async (from: FilmView) => {
    for (const c of from.chapters) {
      if (c.status !== "draft") continue;
      setStep({ chapter: c.number });
      const r = await planChapterAction(c.id);
      if (!r.ok) {
        setError(`Chapter ${c.number}: ${r.error}`);
        break;
      }
      await refresh();
    }
    setStep(null);
  }, [refresh]);

  const outline = useCallback(async () => {
    setStep("outline");
    setError(null);
    const r = await writeOutlineAction(film.cutId);
    if (!r.ok) {
      setError(r.error);
      setStep(null);
      return;
    }
    setFilm(r.film);
    setNotes(r.warnings);
    await planAll(r.film);
  }, [film.cutId, planAll]);

  // A new long video gets its outline as soon as it opens; chapters left unplanned are planned next.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!initial.outline) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- start the outline once, when a new long video opens
      void outline();
    } else if (initial.chapters.some((c) => c.status === "draft")) {
      void planAll(initial);
    }
  }, [initial, outline, planAll]);

  const planned = film.chapters.filter((c) => c.status !== "draft").length;
  const working = step !== null;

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
        <p role="alert" className="flex items-start gap-2 text-[13.5px] text-st-danger">
          <WarningCircle size={16} weight="fill" className="mt-0.5 flex-none" />
          {error}
        </p>
      ) : null}
      {notes.map((n) => (
        <p key={n} className="text-[13px] text-st-text-3">
          {n}
        </p>
      ))}

      {step === "outline" ? (
        <div className={`${block} flex items-center gap-3 p-5 text-[14px] text-st-text-2`}>
          <CircleNotch size={16} weight="bold" className="animate-spin text-st-gold motion-reduce:animate-none" />
          Writing the outline. This takes about a minute.
        </div>
      ) : null}

      {film.chapters.length ? (
        <section aria-label="Chapters" className={`${block} px-4 sm:px-5`}>
          <div className="flex items-center justify-between gap-3 border-b border-st-line py-3 text-[13px] text-st-text-3">
            <span>
              {film.chapters.length} chapters · {longLength(film.chapters.reduce((a, c) => a + c.seconds, 0))}
            </span>
            <span>{working && typeof step === "object" ? `Planning chapter ${step.chapter} of ${film.chapters.length}` : `${planned} of ${film.chapters.length} planned`}</span>
          </div>
          <ol>
            {film.chapters.map((c) => (
              <ChapterRow key={c.id} chapter={c} planning={typeof step === "object" && step?.chapter === c.number} />
            ))}
          </ol>
        </section>
      ) : null}

      {film.total !== null ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-st-text-2">
          <span className="flex items-center gap-1.5">
            <Coins size={14} weight="fill" className="text-st-gold" />
            About {credits(film.total)} credits for the whole video
          </span>
          {balance !== null ? <span className="text-st-text-3">You have {credits(balance)}</span> : null}
        </div>
      ) : null}
    </div>
  );
}
