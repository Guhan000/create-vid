"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { CaretDown, CircleNotch, FilmSlate, X } from "@phosphor-icons/react";
import type { ReleasePlan, SeriesBible } from "@/lib/engine/series";
import type { SeriesSetup } from "@/lib/studio/series";
import { btnGhost, btnPrimary, focusRing as focus } from "../_components/ui";
import { makeSeriesAction, seriesSetupAction } from "./actions";
import { BibleEditor, ChipRow, field, label, ReleaseEditor } from "./parts";

type Loaded = { setup: SeriesSetup; bible: SeriesBible; summary: string };

/**
 * Make it a series (R3 · C4): filled in from the finished video (title,
 * episode length, cast, the bible draft and a release plan). The video
 * becomes episode 1 and its cast is saved to the library.
 */
export function SeriesSetupSheet({ episodeId, onClose }: { episodeId: string; onClose: () => void }) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [title, setTitle] = useState("");
  const [seconds, setSeconds] = useState(30);
  const [bible, setBible] = useState<SeriesBible | null>(null);
  const [release, setRelease] = useState<ReleasePlan | null>(null);
  const [previously, setPreviously] = useState(false);
  const [bibleOpen, setBibleOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void seriesSetupAction(episodeId).then((r) => {
      if (!live) return;
      if (!r.ok) return setNote(r.error);
      if (r.setup.seriesId) return router.push(`/series/${r.setup.seriesId}`);
      setLoaded(r);
      setTitle(r.setup.title);
      setSeconds(r.setup.episodeSeconds);
      setBible(r.bible);
      setRelease(r.setup.release);
    });
    return () => {
      live = false;
    };
  }, [episodeId, router]);

  async function make() {
    if (!loaded || !bible || !release || busy) return;
    setBusy(true);
    setNote(null);
    const r = await makeSeriesAction(episodeId, { title, episodeSeconds: seconds, release, previouslyOn: previously, bible, summary: loaded.summary });
    if (!r.ok) {
      setBusy(false);
      setNote(r.error);
      return;
    }
    router.push(`/series/${r.seriesId}`);
  }

  return (
    <Dialog.Root open onOpenChange={(o) => !o && !busy && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 data-[state=open]:animate-[st-fade_0.2s_ease-out]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="st-pop studio-root fixed inset-x-0 bottom-0 z-50 flex max-h-[94dvh] flex-col overflow-hidden rounded-t-2xl border border-st-line bg-st-elevated shadow-[0_24px_64px_rgba(0,0,0,0.6)] md:inset-auto md:left-1/2 md:top-1/2 md:max-h-[min(90dvh,820px)] md:w-[min(96vw,620px)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl"
        >
          <div className="flex flex-none items-center gap-3 border-b border-st-line p-4">
            <FilmSlate size={22} weight="fill" className="flex-none text-st-gold" />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <Dialog.Title className="text-[16px] font-semibold">Make it a series</Dialog.Title>
              <p className="text-[13px] text-st-text-2">This video becomes episode 1. Every episode keeps the same cast, look and voices.</p>
            </div>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" disabled={busy} className={`${btnGhost} size-9 px-0`}>
                <X size={16} weight="bold" />
              </button>
            </Dialog.Close>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4 sm:p-5">
            {!loaded || !bible || !release ? (
              note ? null : (
                <div className="flex flex-col gap-3" aria-live="polite">
                  <span className="flex items-center gap-2 text-[14px] text-st-text">
                    <CircleNotch size={16} weight="bold" className="animate-spin text-st-gold motion-reduce:animate-none" />
                    Drafting the series bible
                  </span>
                  {[88, 70, 80].map((w, i) => (
                    <span key={i} style={{ width: `${w}%` }} className="h-3 animate-pulse rounded-full bg-st-hover motion-reduce:animate-none" />
                  ))}
                </div>
              )
            ) : (
              <>
                <label className="flex flex-col gap-1.5">
                  <span className={label}>Series title</span>
                  <input value={title} maxLength={80} disabled={busy} onChange={(e) => setTitle(e.target.value)} className={field} />
                </label>
                <div className="flex flex-col gap-2">
                  <span className={label}>Episode length</span>
                  <ChipRow name="Episode length" value={seconds} disabled={busy} options={[15, 30, 60, 90].map((s) => ({ id: s, label: `${s} s` }))} onChange={setSeconds} />
                  <span className="text-[12.5px] text-st-text-3">Shape {loaded.setup.aspect}, the same model and look as episode 1.</span>
                </div>
                {loaded.setup.cast.length ? (
                  <div className="flex flex-col gap-2">
                    <span className={label}>Cast</span>
                    <p className="text-[14px] text-st-text">{loaded.setup.cast.map((c) => c.name).join(", ")}</p>
                    <span className="text-[12.5px] text-st-text-3">Saved to your characters, so they look and sound the same in every episode.</span>
                  </div>
                ) : null}
                <div className="flex flex-col gap-3 border-t border-st-line pt-4">
                  <button type="button" aria-expanded={bibleOpen} onClick={() => setBibleOpen((o) => !o)} className={`flex items-center justify-between gap-3 rounded-lg text-left ${focus}`}>
                    <span className="flex flex-col gap-0.5">
                      <span className="text-[14px] font-semibold text-st-text">Series bible</span>
                      <span className="text-[12.5px] text-st-text-3">Characters, world, plot so far and open threads. Each new episode follows it, and it updates itself after every episode.</span>
                    </span>
                    <CaretDown size={13} weight="bold" className={`flex-none text-st-text-3 ${bibleOpen ? "rotate-180" : ""}`} />
                  </button>
                  {bibleOpen ? <BibleEditor value={bible} onChange={setBible} disabled={busy} /> : null}
                </div>
                <div className="flex flex-col gap-3 border-t border-st-line pt-4">
                  <span className="text-[14px] font-semibold text-st-text">Release plan</span>
                  <ReleaseEditor value={release} onChange={setRelease} disabled={busy} />
                </div>
                <label className="flex cursor-pointer items-start gap-3 border-t border-st-line pt-4">
                  <input type="checkbox" checked={previously} disabled={busy} onChange={(e) => setPreviously(e.target.checked)} className="mt-0.5 size-4 accent-[var(--st-gold)]" />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[14px] text-st-text">Start episodes with &quot;Previously on…&quot;</span>
                    <span className="text-[12.5px] text-st-text-3">A 3 second card that recaps the last episode, from episode 2 on.</span>
                  </span>
                </label>
              </>
            )}
          </div>

          <div className="flex flex-none flex-wrap items-center justify-between gap-3 border-t border-st-line px-4 py-3">
            <p role="status" className={`min-w-0 flex-1 text-[13px] ${note ? "text-st-danger" : "text-st-text-2"}`}>
              {note ?? "No credits now. Episodes cost credits when you make them."}
            </p>
            <button type="button" onClick={() => void make()} disabled={busy || !loaded || !title.trim()} className={btnPrimary}>
              {busy ? <CircleNotch size={16} weight="bold" className="animate-spin motion-reduce:animate-none" /> : <FilmSlate size={16} weight="fill" />}
              Make it a series
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
