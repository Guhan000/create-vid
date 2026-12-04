"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowRight, MagicWand } from "@phosphor-icons/react";
import type { PRESET_CARDS } from "@/lib/studio/showcase";
import { CreateBox, type CreateBoxHandle } from "./CreateBox";
import { focusRing as focus } from "./ui";

type Preset = (typeof PRESET_CARDS)[number];

const FORMAT_LABEL = { clip: "Clip", drama: "Drama", narrated: "Narrated" } as const;

function PresetCard({ preset, onUse, index }: { preset: Preset; onUse: () => void; index: number }) {
  const video = useRef<HTMLVideoElement>(null);
  return (
    <button
      type="button"
      onClick={onUse}
      style={{ "--i": index } as React.CSSProperties}
      onMouseEnter={() => void video.current?.play().catch(() => {})}
      onMouseLeave={() => video.current?.pause()}
      className={`st-rise group flex w-[168px] flex-none flex-col gap-2.5 rounded-xl text-left sm:w-[188px] ${focus}`}
    >
      <span className="relative block aspect-[9/14] w-full overflow-hidden rounded-xl border border-st-line bg-st-elevated transition-colors duration-150 group-hover:border-st-line-strong">
        <video ref={video} src={preset.video} poster={preset.poster} muted loop playsInline preload="none" className="size-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]" />
        <span className="absolute inset-x-2 bottom-2 flex translate-y-1 items-center justify-center gap-1.5 rounded-lg bg-st-gold py-2 text-[12.5px] font-semibold text-st-ink opacity-0 transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 motion-reduce:translate-y-0">
          <MagicWand size={14} weight="fill" />
          Use preset
        </span>
      </span>
      <span className="flex flex-col gap-0.5 px-0.5">
        <span className="truncate text-[14px] text-st-text">{preset.name}</span>
        <span className="text-[12.5px] text-st-text-3">{FORMAT_LABEL[preset.format]}</span>
      </span>
    </button>
  );
}

/** Home's create panel plus the presets shelf that fills it. */
export function HomeCreate({ planId, presets }: { planId: string | null; presets: Preset[] }) {
  const box = useRef<CreateBoxHandle>(null);
  return (
    <>
      <div className="mx-auto w-full max-w-[980px]">
        <CreateBox ref={box} planId={planId} />
      </div>
      <section aria-labelledby="presets-h" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="presets-h" className="text-[17px] font-semibold tracking-[-0.01em]">
            Trending presets
          </h2>
          <Link href="/presets" className={`flex h-8 flex-none items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-[13px] text-st-text-2 transition-colors hover:bg-st-hover hover:text-st-text ${focus}`}>
            See all
            <ArrowRight size={13} weight="bold" />
          </Link>
        </div>
        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-8 sm:px-8 lg:-mx-10 lg:px-10">
          {presets.map((p, i) => (
            <PresetCard
              key={p.name}
              index={i}
              preset={p}
              onUse={() => {
                box.current?.usePreset(p.prompt, p.format);
                window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
              }}
            />
          ))}
        </div>
      </section>
    </>
  );
}
