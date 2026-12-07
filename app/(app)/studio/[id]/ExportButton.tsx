"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CalendarPlus, CheckCircle, CircleNotch, Coins, DownloadSimple, Export, WarningCircle, X } from "@phosphor-icons/react";
import type { Edl } from "@/lib/engine/edl-types";
import { mainSeconds } from "@/lib/studio/timeline-edit";
import { cn } from "@/lib/utils";
import { btnGhost, btnPrimary, btnSecondary } from "../../_components/ui";
import { exportAction } from "../actions";
import { useEditor } from "./context";
import { clock } from "./playhead";

/** What Export holds (E-D10): the assembly rate for the main track's seconds; the end card is free, as in a render. */
export const exportCredits = (edl: Edl, rate: number) => Math.ceil(rate * mainSeconds(edl));

export function downloadName(title: string, id: string): string {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  return `${base || `creatvid-${id.slice(0, 8)}`}.mp4`;
}

/** Export (E8): saves, then puts the timeline together; shows progress, then Download, Schedule and the share link. */
export function ExportButton({ shareSlot, compact }: { shareSlot?: React.ReactNode; compact?: boolean }) {
  const { tl, view, balance, setBalance, run, startRun, clearRun } = useEditor();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; billing?: boolean } | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const credits = exportCredits(tl.edl, view.exportRate);
  const exporting = run?.kind === "export" && run.state === "running";
  const finished = run?.kind === "export" && run.state !== "running" ? run : null;
  const short = balance !== null && balance < credits;
  // A planned clip (added in the editor, not made yet) would export as a placeholder card.
  const unmade = tl.edl.clips.filter((c) => !c.src).length;
  const output = finished?.state === "done" ? (finished.output ?? view.output) : null;

  // When an export ends, show how it went.
  const seen = useRef<string | null>(null);
  useEffect(() => {
    if (!finished || seen.current === finished.id) return;
    seen.current = finished.id;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- open once when the run ends
    setOpen(true);
  }, [finished]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !panel.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  const go = async () => {
    setBusy(true);
    setError(null);
    if (!(await tl.flush())) {
      setBusy(false);
      return setError({ text: tl.state === "conflict" ? "Changed elsewhere, reload before exporting." : "Save didn't finish. Try again in a moment." });
    }
    const r = await exportAction(view.episode.id);
    setBusy(false);
    if (!r.ok) return setError({ text: r.error, billing: Boolean(r.needCredits) });
    if (balance !== null) setBalance(Math.max(0, balance - r.credits));
    startRun(r.runId, "export", "Exporting your video");
  };

  const done = run?.stages.filter((s) => s.state === "done").length ?? 0;
  const total = run?.stages.length ?? 0;

  return (
    <div ref={panel} className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={cn(btnPrimary, "h-9 px-3.5", compact && "h-10 w-full")}>
        {exporting ? <CircleNotch size={16} weight="bold" className="animate-spin" /> : <Export size={16} weight="fill" />}
        {exporting ? "Exporting" : "Export"}
      </button>
      {open ? (
        <div role="dialog" aria-label="Export" className={cn("st-pop absolute right-0 top-11 z-[40] flex w-[320px] flex-col gap-3 rounded-xl border border-st-line bg-st-elevated p-4 shadow-[0_20px_48px_rgba(0,0,0,0.55)]", compact && "bottom-12 top-auto w-full")}>
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-medium text-st-text">Export</span>
            <button type="button" aria-label="Close" onClick={() => setOpen(false)} className={cn(btnGhost, "size-7 px-0")}>
              <X size={14} weight="bold" />
            </button>
          </div>

          {exporting ? (
            <div className="flex flex-col gap-2 text-[13px] text-st-text-2">
              <span className="flex items-center gap-2">
                <CircleNotch size={15} weight="bold" className="animate-spin text-st-gold" />
                Putting your video together. You can keep editing; changes after this go in the next export.
              </span>
              {total ? (
                <span className="h-1 overflow-hidden rounded-full bg-st-active">
                  <span className="block h-full bg-st-gold transition-[width]" style={{ width: `${Math.round((done / total) * 100)}%` }} />
                </span>
              ) : null}
            </div>
          ) : finished?.state === "failed" ? (
            <p className="flex items-start gap-2 text-[13px] text-st-danger">
              <WarningCircle size={16} weight="fill" className="mt-px flex-none" />
              {finished.message ?? "The export didn't work."} Your credits went back.
            </p>
          ) : output ? (
            <div className="flex flex-col gap-2">
              <span className="flex items-center gap-2 text-[13px] text-st-text">
                <CheckCircle size={16} weight="fill" className="text-st-success" />
                Your video is ready.
              </span>
              <a href={output} download={downloadName(tl.edl.title || view.episode.title, view.episode.id)} className={cn(btnPrimary, "h-9")}>
                <DownloadSimple size={16} weight="bold" />
                Download
              </a>
              <Link href={`/schedule?video=ep:${view.episode.id}`} className={cn(btnSecondary, "h-9")}>
                <CalendarPlus size={16} weight="fill" />
                Schedule
              </Link>
              {shareSlot}
            </div>
          ) : null}

          {!exporting ? (
            <div className="flex flex-col gap-2 border-t border-st-line pt-3">
              <div className="flex items-baseline justify-between text-[13px] text-st-text-2">
                <span className="flex items-center gap-1.5">
                  <Coins size={15} weight="fill" className="text-st-gold" />
                  <b className="font-mono text-[15px] font-normal text-st-text">{credits.toLocaleString("en-US")}</b> credits
                </span>
                <span className="font-mono text-[12px] text-st-text-3">{clock(tl.edl.seconds, false)} long</span>
              </div>
              <p className="text-[12px] text-st-text-3">Only putting the video together is charged. Clips already made are kept.</p>
              {unmade ? (
                <p className="text-[12.5px] text-st-gold">
                  {unmade === 1 ? "1 clip isn't" : `${unmade} clips aren't`} made yet. Make {unmade === 1 ? "it" : "them"} from Scenes first.
                </p>
              ) : null}
              {short ? (
                <p className="text-[12.5px] text-st-danger">
                  You have {balance?.toLocaleString("en-US")} credits.{" "}
                  <Link href="/billing" className="underline">
                    Get more
                  </Link>
                </p>
              ) : null}
              <button
                type="button"
                disabled={busy || short || unmade > 0 || Boolean(tl.locked) || tl.state === "conflict"}
                onClick={() => {
                  clearRun();
                  void go();
                }}
                className={cn(btnPrimary, "h-9")}
              >
                {busy ? <CircleNotch size={15} weight="bold" className="animate-spin" /> : null}
                {output || finished ? "Export again" : "Export"}
              </button>
              {error ? (
                <p role="alert" className="text-[12.5px] text-st-danger">
                  {error.text}
                  {error.billing ? (
                    <>
                      {" "}
                      <Link href="/billing" className="underline">
                        Get credits
                      </Link>
                    </>
                  ) : null}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
