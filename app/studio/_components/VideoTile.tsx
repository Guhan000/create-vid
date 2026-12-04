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
      className="group relative block aspect-[9/16] overflow-hidden rounded-2xl border border-st-line bg-st-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-st-gold/60"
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
