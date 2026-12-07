"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowRight, MagicWand } from "@phosphor-icons/react";
import type { RemixSeed } from "@/lib/studio/share";
import { REMIX_COOKIE } from "@/lib/studio/watch-path";
import type { CastChoice } from "./CastMenu";
import { CreateBox, type CreateBoxHandle } from "./CreateBox";
import { PresetGallery } from "./PresetGallery";
import { focusRing as focus } from "./ui";

/**
 * Home's create panel plus the presets shelf under it (R2b · B3). The Presets chip scrolls to the shelf.
 * With a seed from "Make one like this" (R4 · W3) the box, or the preset's sheet, starts filled in.
 */
export function HomeCreate({ planId, presets, credits, characters, seed = null, clearFrom = false }: { planId: string | null; presets: string[]; credits: Record<string, number>; characters: CastChoice[]; seed?: RemixSeed | null; clearFrom?: boolean }) {
  const box = useRef<CreateBoxHandle>(null);
  const shelf = useRef<HTMLElement>(null);
  // Fill in once: forget the remix cookie and the ?from= so a reload or a later visit starts clean.
  useEffect(() => {
    if (!clearFrom) return;
    document.cookie = `${REMIX_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;
    const url = new URL(window.location.href);
    if (url.searchParams.has("from")) {
      url.searchParams.delete("from");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
  }, [clearFrom]);
  return (
    <>
      <div className="mx-auto flex w-full max-w-[980px] flex-col gap-3">
        {seed ? (
          <p className="flex items-center gap-2 text-[13.5px] text-st-text-2">
            <MagicWand size={16} weight="fill" className="text-st-gold" />
            {seed.idea ? "Filled in from the video you watched, idea included. Make it yours." : "Filled in with the settings of the video you watched. Add your own idea."}
          </p>
        ) : null}
        <CreateBox
          seed={seed?.preset ? null : seed}
          ref={box}
          planId={planId}
          characters={characters}
          onPresets={() => shelf.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" })}
        />
      </div>
      <section ref={shelf} id="presets" aria-labelledby="presets-h" className="flex scroll-mt-6 flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="presets-h" className="text-[17px] font-semibold tracking-[-0.01em]">
            Presets
          </h2>
          <Link href="/presets" className={`flex h-8 flex-none items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-[13px] text-st-text-2 transition-colors hover:bg-st-hover hover:text-st-text ${focus}`}>
            See all
            <ArrowRight size={13} weight="bold" />
          </Link>
        </div>
        <PresetGallery ids={presets} credits={credits} planId={planId} layout="shelf" seed={seed?.preset ? seed : null} />
      </section>
    </>
  );
}
