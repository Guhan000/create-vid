"use client";

import Link from "next/link";
import { useRef } from "react";
import { FilmSlate } from "@phosphor-icons/react";

/** A 9:16 video card: first frame at rest, plays muted on hover. */
export function VideoTile({ href, title, src }: { href: string; title: string; src: string | null }) {
  const video = useRef<HTMLVideoElement>(null);
  return (
    <Link
      href={href}
      onMouseEnter={() => void video.current?.play().catch(() => {})}
      onMouseLeave={() => {
        const v = video.current;
        if (v) {
          v.pause();
          v.currentTime = 0.5;
        }
      }}
      className="group relative block aspect-[9/16] overflow-hidden rounded-[22px] border border-st-line bg-st-surface shadow-[0_24px_50px_-28px_rgba(0,0,0,0.9)] transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-st-gold/40 hover:shadow-st-glow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/70"
    >
      {src ? (
        <video ref={video} src={`${src}#t=0.5`} muted loop playsInline preload="metadata" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
      ) : (
        <span className="grid size-full place-items-center text-st-text-3">
          <FilmSlate size={28} weight="light" />
        </span>
      )}
      <span className="pointer-events-none absolute inset-x-0 bottom-0 line-clamp-2 bg-gradient-to-t from-black/80 to-transparent px-3 pb-3 pt-10 text-[13px] leading-snug text-st-text">
        {title || "Untitled"}
      </span>
    </Link>
  );
}
