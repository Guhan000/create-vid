"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import type { RemixSeed } from "@/lib/studio/share";
import type { CastChoice } from "./CastMenu";
import { CreateBox, type CreateBoxHandle } from "./CreateBox";
import { PresetGallery } from "./PresetGallery";
import { focusRing as focus } from "./ui";

/**
 * Home's create panel plus the presets shelf under it (R2b · B3). The Presets chip scrolls to the shelf.
 * `seed` (R4 · W3): "Make one like this" from a shared video fills in the preset's sheet, or the Create box.
 */
export function HomeCreate({ planId, presets, credits, characters, seed = null, remix = false }: { planId: string | null; presets: string[]; credits: Record<string, number>; characters: CastChoice[]; seed?: RemixSeed | null; remix?: boolean }) {
  const box = useRef<CreateBoxHandle>(null);
  const shelf = useRef<HTMLElement>(null);
  const presetSeed = seed?.preset && presets.includes(seed.preset.id) ? seed : null;

  // Used once: drop the cookie and the ?from= so a reload or the next visit starts clean.
  useEffect(() => {
    if (!remix) return;
    document.cookie = "cv_from=; Max-Age=0; path=/; SameSite=Lax";
    const url = new URL(window.location.href);
    if (url.searchParams.has("from")) {
      url.searchParams.delete("from");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
  }, [remix]);

  return (
    <>
      <div className="mx-auto w-full max-w-[980px]">
        <CreateBox
          ref={box}
          planId={planId}
          characters={characters}
          seed={presetSeed ? null : seed}
          remixGone={remix && !seed}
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
        <PresetGallery ids={presets} credits={credits} planId={planId} layout="shelf" openId={presetSeed?.preset?.id ?? null} seed={presetSeed} />
      </section>
    </>
  );
}
