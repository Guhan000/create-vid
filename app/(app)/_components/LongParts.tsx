"use client";

/**
 * Long-video parts shared by the series page's season cut and the long-video
 * page (R7): the finished cut with its buttons, the YouTube chapters list
 * with Copy, and a poll that follows a cut while it is put together.
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CalendarPlus, Check, CircleNotch, Copy, DownloadSimple, YoutubeLogo } from "@phosphor-icons/react";
import type { CutState } from "@/lib/studio/long";
import { cutStateAction } from "../make/long-actions";
import { ShareButton } from "./Share";
import { btnPrimary, btnSecondary } from "./ui";

const cssAspect = (a: string) => a.replace(":", " / ");

/** "4 min 05 s" from seconds. */
export function longLength(seconds: number): string {
  const s = Math.round(seconds);
  const m = Math.floor(s / 60);
  return m ? `${m} min ${String(s % 60).padStart(2, "0")} s` : `${s} s`;
}

const fileName = (title: string, id: string) => `${(title || "creatvid").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60) || id.slice(0, 8)}.mp4`;

/** The YouTube chapters list with Copy (L-D12). Shown only when YouTube would take it. */
export function YoutubeChapters({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="flex w-full flex-col gap-2 border-t border-st-line pt-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-[13.5px] font-semibold text-st-text">
          <YoutubeLogo size={16} weight="fill" className="text-st-gold" />
          YouTube chapters
        </span>
        <button type="button" onClick={() => void copy()} className={`${btnSecondary} h-8 px-3 text-[13px]`}>
          {copied ? <Check size={14} weight="bold" /> : <Copy size={14} weight="fill" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="whitespace-pre-wrap font-mono text-[12.5px] leading-relaxed text-st-text-2">{text}</pre>
      <span className="text-[12px] text-st-text-3">Paste it into the video&apos;s description on YouTube.</span>
    </div>
  );
}

/** The finished cut: the video, its length, Download, Share, Schedule and the YouTube chapters. */
export function CutResult({ cut, aspect, scheduleHref, children }: { cut: CutState; aspect: string; scheduleHref: string; children?: React.ReactNode }) {
  if (!cut.output) return null;
  return (
    <div className="flex flex-col items-center gap-4">
      <video key={cut.output.url} src={`${cut.output.url}#t=0.1`} controls playsInline preload="metadata" style={{ aspectRatio: cssAspect(aspect) }} className="max-h-[70dvh] max-w-full rounded-xl bg-black" />
      <span className="text-[13px] text-st-text-2">{longLength(cut.output.seconds)}</span>
      <div className="flex w-full max-w-xl flex-wrap gap-2">
        <a href={cut.output.url} download={fileName(cut.title, cut.id)} className={`${btnPrimary} flex-1`}>
          <DownloadSimple size={17} weight="bold" />
          Download
        </a>
        <Link href={scheduleHref} className={`${btnSecondary} flex-1`}>
          <CalendarPlus size={17} weight="fill" />
          Schedule
        </Link>
        <ShareButton kind="video" id={cut.id} initial={cut.share} wrapClassName="flex-1" className="w-full" />
        {children}
      </div>
      {cut.youtube ? <YoutubeChapters text={cut.youtube} /> : null}
    </div>
  );
}

/** Follows a cut while it is put together; calls `onDone` with its state when it stops. */
export function useCutPoll(cutId: string | null, runId: string | null, onDone: (cut: CutState) => void, everyMs = 4000) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);
  useEffect(() => {
    if (!cutId || !runId) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const r = await cutStateAction(cutId, runId).catch(() => null);
      if (!live) return;
      if (r?.ok && r.cut.status !== "rendering") return done.current(r.cut);
      timer = setTimeout(() => void tick(), everyMs);
    };
    timer = setTimeout(() => void tick(), everyMs);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [cutId, runId, everyMs]);
}

/** "Putting it together" while the cut renders. */
export function CutWorking({ label = "Putting it together" }: { label?: string }) {
  return (
    <p role="status" className="flex items-center gap-2 text-[14px] text-st-text">
      <CircleNotch size={16} weight="bold" className="animate-spin text-st-gold motion-reduce:animate-none" />
      {label}. This can take a few minutes for a long video.
    </p>
  );
}
