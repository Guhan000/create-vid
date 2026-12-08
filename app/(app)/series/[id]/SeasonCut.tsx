"use client";

/**
 * The season cut (R7 · L3): a finished series joined into one video with
 * chapter cards. The card shows the cut (video, length, Download, Share,
 * Schedule, YouTube chapters, Make it again); the sheet picks the episodes,
 * the cards, the shape and shows the price first.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowsClockwise, CircleNotch, FilmStrip, Lock, X } from "@phosphor-icons/react";
import { OVERHEAD_CREDITS_PER_SECOND } from "@/lib/studio/catalog";
import type { CutState, SeasonCutSheet } from "@/lib/studio/long";
import { cutSeconds } from "@/lib/studio/long-kind";
import { CutResult, CutWorking, longLength, useCutPoll } from "../../_components/LongParts";
import { block, btnGhost, btnPrimary, btnSecondary } from "../../_components/ui";
import { makeSeasonCutAction, seasonCutSheetAction } from "../../make/long-actions";
import { ChipRow, label } from "../parts";

type Sheet = SeasonCutSheet & { locked: string | null };

/** The price shown before anything is made: the same assembly rate the engine holds (L-D16). */
const priceOf = (lengths: number[], cards: boolean) => Math.ceil(OVERHEAD_CREDITS_PER_SECOND * cutSeconds(lengths, cards));

function SeasonCutSheetView({ seriesId, onClose, onStarted }: { seriesId: string; onClose: () => void; onStarted: (cutId: string, runId: string) => void }) {
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [cards, setCards] = useState(true);
  const [wide, setWide] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; needCredits?: number } | null>(null);

  useEffect(() => {
    let live = true;
    void seasonCutSheetAction(seriesId).then((r) => {
      if (!live) return;
      if (!r.ok) return setNote({ text: r.error });
      setSheet(r);
      setPicked(r.settings.episodes ?? r.episodes.map((e) => e.id));
      setCards(r.settings.cards);
      setWide(r.settings.wide);
    });
    return () => {
      live = false;
    };
  }, [seriesId]);

  const chosen = useMemo(() => (sheet?.episodes ?? []).filter((e) => picked.includes(e.id)), [sheet, picked]);
  const seconds = cutSeconds(chosen.map((e) => e.seconds), cards);
  const credits = priceOf(chosen.map((e) => e.seconds), cards);
  const tooLong = sheet ? seconds > sheet.maxSeconds : false;

  async function make() {
    if (!sheet || busy || !chosen.length) return;
    setBusy(true);
    setNote(null);
    const r = await makeSeasonCutAction(seriesId, { episodes: chosen.map((e) => e.id), cards, wide });
    if (!r.ok) {
      setBusy(false);
      setNote({ text: r.error, needCredits: r.needCredits });
      return;
    }
    onStarted(r.cutId, r.runId);
  }

  return (
    <Dialog.Root open onOpenChange={(o) => !o && !busy && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 data-[state=open]:animate-[st-fade_0.2s_ease-out]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="st-pop studio-root fixed inset-x-0 bottom-0 z-50 flex max-h-[94dvh] flex-col overflow-hidden rounded-t-2xl border border-st-line bg-st-elevated shadow-[0_24px_64px_rgba(0,0,0,0.6)] md:inset-auto md:left-1/2 md:top-1/2 md:max-h-[min(90dvh,760px)] md:w-[min(96vw,560px)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl"
        >
          <div className="flex flex-none items-center gap-3 border-b border-st-line p-4">
            <FilmStrip size={22} weight="fill" className="flex-none text-st-gold" />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <Dialog.Title className="text-[16px] font-semibold">Make the season cut</Dialog.Title>
              <p className="text-[13px] text-st-text-2">Your finished episodes in one video, with a title card before each.</p>
            </div>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" disabled={busy} className={`${btnGhost} size-9 px-0`}>
                <X size={16} weight="bold" />
              </button>
            </Dialog.Close>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4 sm:p-5">
            {!sheet ? (
              note ? null : (
                <span className="flex items-center gap-2 text-[14px] text-st-text">
                  <CircleNotch size={16} weight="bold" className="animate-spin text-st-gold motion-reduce:animate-none" />
                  Loading your episodes
                </span>
              )
            ) : (
              <>
                <fieldset className="flex flex-col gap-2">
                  <legend className={`${label} mb-2`}>Episodes</legend>
                  {sheet.episodes.length ? (
                    <ul className="flex flex-col divide-y divide-st-line border-y border-st-line">
                      {sheet.episodes.map((e) => (
                        <li key={e.id}>
                          <label className="flex cursor-pointer items-center gap-3 py-2.5">
                            <input
                              type="checkbox"
                              checked={picked.includes(e.id)}
                              disabled={busy}
                              onChange={(ev) => setPicked((p) => (ev.target.checked ? [...p, e.id] : p.filter((x) => x !== e.id)))}
                              className="size-4 accent-[var(--st-gold)]"
                            />
                            <span className="w-20 flex-none font-mono text-[12.5px] text-st-text-3">Episode {e.number}</span>
                            <span className="min-w-0 flex-1 truncate text-[14px] text-st-text">{e.title}</span>
                            <span className="flex-none text-[12.5px] text-st-text-3">{longLength(e.seconds)}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[14px] text-st-text-2">No finished episodes yet. Make an episode first.</p>
                  )}
                </fieldset>
                <label className="flex cursor-pointer items-start gap-3">
                  <input type="checkbox" checked={cards} disabled={busy} onChange={(e) => setCards(e.target.checked)} className="mt-0.5 size-4 accent-[var(--st-gold)]" />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[14px] text-st-text">Chapter cards</span>
                    <span className="text-[12.5px] text-st-text-3">A 2 second card before each episode, like &quot;Episode 2 · The Storm&quot;.</span>
                  </span>
                </label>
                <div className="flex flex-col gap-2">
                  <span className={label}>Shape</span>
                  <ChipRow
                    name="Shape"
                    value={wide ? "wide" : "series"}
                    disabled={busy}
                    options={[
                      { id: "series", label: `Same as the series (${sheet.aspect})` },
                      ...(sheet.aspect === "16:9" ? [] : [{ id: "wide", label: "Wide for YouTube (16:9)" }]),
                    ]}
                    onChange={(v) => setWide(v === "wide")}
                  />
                  {wide ? <span className="text-[12.5px] text-st-text-3">Each clip sits whole in the middle over a blurred copy of itself.</span> : null}
                </div>
              </>
            )}
          </div>

          <div className="flex flex-none flex-wrap items-center justify-between gap-3 border-t border-st-line px-4 py-3">
            <p role="status" className={`min-w-0 flex-1 text-[13px] ${note ? "text-st-danger" : "text-st-text-2"}`}>
              {note ? (
                <>
                  {note.text}
                  {note.needCredits ? (
                    <>
                      {" "}
                      <Link href="/billing" className="underline">
                        Get credits
                      </Link>
                    </>
                  ) : null}
                </>
              ) : sheet?.locked ? (
                <span className="flex items-center gap-1.5">
                  <Lock size={14} weight="fill" />
                  Pro plan or higher
                </span>
              ) : tooLong ? (
                "A season cut can be up to 30 minutes. Leave an episode out."
              ) : chosen.length ? (
                `${longLength(seconds)} · ${credits.toLocaleString("en-US")} credits`
              ) : (
                "Pick at least one episode."
              )}
            </p>
            {sheet?.locked ? (
              <Link href="/billing" className={btnPrimary}>
                See plans
              </Link>
            ) : (
              <button type="button" onClick={() => void make()} disabled={busy || !sheet || !chosen.length || tooLong} className={btnPrimary}>
                {busy ? <CircleNotch size={16} weight="bold" className="animate-spin motion-reduce:animate-none" /> : <FilmStrip size={16} weight="fill" />}
                Make the season cut
              </button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The Season cut card on the series page (L3). */
export function SeasonCut({ seriesId, initial, readyEpisodes, aspect, scheduleHref }: { seriesId: string; initial: CutState | null; readyEpisodes: number; aspect: string; scheduleHref: string | null }) {
  const router = useRouter();
  const [cut, setCut] = useState<CutState | null>(initial);
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState<{ cutId: string; runId: string } | null>(initial?.status === "rendering" && initial.run ? { cutId: initial.id, runId: initial.run.id } : null);
  const onDone = useCallback(
    (c: CutState) => {
      setCut(c);
      setRun(null);
      router.refresh();
    },
    [router],
  );
  useCutPoll(run?.cutId ?? null, run?.runId ?? null, onDone);

  if (!readyEpisodes && !cut) return null;
  const shape = cut?.settings.wide ? "16:9" : aspect;
  const failed = !run && cut?.run?.state === "failed" ? (cut.run.message ?? "Putting it together failed. Your credits went back.") : null;
  return (
    <section className={`${block} flex flex-col gap-4 p-4 sm:p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold">
            <FilmStrip size={17} weight="fill" className="text-st-gold" />
            Season cut
          </h2>
          <p className="text-[13px] text-st-text-2">The whole season as one video, with a chapter card before each episode.</p>
        </div>
        {!cut?.output && !run ? (
          <button type="button" onClick={() => setOpen(true)} className={btnPrimary}>
            <FilmStrip size={16} weight="fill" />
            Make the season cut
          </button>
        ) : null}
      </div>
      {run ? <CutWorking /> : null}
      {failed ? <p className="text-[13px] text-st-danger">{failed}</p> : null}
      {cut?.output && !run ? (
        <CutResult cut={cut} aspect={shape} scheduleHref={scheduleHref ?? `/schedule?video=ep:${cut.id}`}>
          <button type="button" onClick={() => setOpen(true)} className={`${btnSecondary} flex-1`}>
            <ArrowsClockwise size={17} weight="fill" />
            Make it again
          </button>
        </CutResult>
      ) : null}
      {open ? (
        <SeasonCutSheetView
          seriesId={seriesId}
          onClose={() => setOpen(false)}
          onStarted={(cutId, runId) => {
            setOpen(false);
            setRun({ cutId, runId });
          }}
        />
      ) : null}
    </section>
  );
}
