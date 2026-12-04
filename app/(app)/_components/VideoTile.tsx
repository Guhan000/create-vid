"use client";

import Link from "next/link";
import { useRef } from "react";
import { FilmSlate, Play } from "@phosphor-icons/react";
import { focusRing } from "./ui";

/** A 9:16 video card: first frame at rest, plays muted on hover; title and meta underneath. */
export function VideoTile({ href, title, src, meta, index = 0 }: { href: string; title: string; src: string | null; meta?: string; index?: number }) {
  const video = useRef<HTMLVideoElement>(null);
  return (
    <Link
      href={href}
      style={{ "--i": index } as React.CSSProperties}
      onMouseEnter={() => void video.current?.play().catch(() => {})}
      onMouseLeave={() => {
        const v = video.current;
        if (v) {
          v.pause();
          v.currentTime = 0.5;
        }
      }}
      className={`st-rise group flex flex-col gap-2.5 rounded-xl ${focusRing}`}
    >
      <span className="relative block aspect-[9/16] overflow-hidden rounded-xl border border-st-line bg-st-elevated transition-colors duration-150 group-hover:border-st-line-strong">
        {src ? (
          <video ref={video} src={`${src}#t=0.5`} muted loop playsInline preload="metadata" className="size-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]" />
        ) : (
          <span className="grid size-full place-items-center text-st-text-3">
            <FilmSlate size={28} weight="fill" />
          </span>
        )}
        {src ? (
          <span className="absolute left-2 top-2 grid size-7 place-items-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur-sm transition-opacity duration-150 group-hover:opacity-100">
            <Play size={12} weight="fill" />
          </span>
        ) : null}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5 px-0.5">
        <span className="truncate text-[13.5px] text-st-text">{title || "Untitled"}</span>
        {meta ? <span className="truncate text-[12px] text-st-text-3">{meta}</span> : null}
      </span>
    </Link>
  );
}
