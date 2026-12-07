"use client";

import Link from "next/link";
import { WarningCircle } from "@phosphor-icons/react";
import { btnPrimary, btnSecondary } from "../../_components/ui";

/** The editor hit a problem it couldn't recover from (E9). Saved edits are safe; unsaved ones from the last second may be lost. */
export default function EditorError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto flex min-h-[64dvh] max-w-md flex-col items-center justify-center gap-5 px-6 py-16 text-center">
      <WarningCircle size={44} weight="fill" className="text-st-danger" />
      <div className="flex flex-col gap-2">
        <h1 className="st-title text-[28px]">The editor stopped</h1>
        <p className="text-[15px] leading-relaxed text-st-text-2">Your edits are saved about a second after each change, so almost nothing is lost. Open it again to carry on.</p>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={reset} className={btnPrimary}>
          Open again
        </button>
        <Link href="/studio" className={btnSecondary}>
          All videos
        </Link>
      </div>
    </div>
  );
}
