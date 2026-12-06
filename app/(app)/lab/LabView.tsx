"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, CircleNotch, Crown, Flask, Lightning, StarFour } from "@phosphor-icons/react";
import type { StudioAspect, StudioLength, StudioTier } from "@/lib/studio/catalog";
import { STUDIO_ASPECTS, STUDIO_LENGTHS } from "@/lib/studio/catalog";
import { PageHeader } from "../_components/PageHeader";
import { Segmented } from "../_components/Segmented";
import { block, btnPrimary, focusRing, pageWrap } from "../_components/ui";
import { planEpisodeAction } from "../make/actions";
import { cssAspect } from "../make/[id]/parts";
import { labCreateAction } from "./actions";

type LabRow = {
  id: string;
  tier: string;
  status: string;
  title: string;
  estimate: number;
  beats: number;
  /** What the clips are made of, e.g. "3 AI video · 2 still". */
  mix: string;
  seconds: number;
  usd: number | null;
  credits: number | null;
  runSeconds: number | null;
  video: string | null;
  aspect: string;
};
type Group = { lab: string; input: string; createdAt: string; episodes: LabRow[] };

const TIERS: { id: StudioTier; label: string; icon: typeof Lightning }[] = [
  { id: "good", label: "Good", icon: Lightning },
  { id: "better", label: "Better", icon: StarFour },
  { id: "best", label: "Best", icon: Crown },
];
const CREDIT_USD = 50 / 4000;

function Cell({ e }: { e: LabRow }) {
  const t = TIERS.find((x) => x.id === e.tier) ?? TIERS[1];
  const I = t.icon;
  const margin = e.usd !== null && e.credits ? Math.round((1 - e.usd / (e.credits * CREDIT_USD)) * 100) : null;
  return (
    <Link href={`/make/${e.id}`} className={`${block} group flex flex-col gap-3 p-3 transition-colors hover:border-st-line-strong ${focusRing}`}>
      <span className="flex items-center justify-between gap-2 text-[14px] text-st-text">
        <span className="flex items-center gap-1.5">
          <I size={15} weight="fill" className="text-st-gold" />
          {t.label}
        </span>
        <span className="text-[12px] text-st-text-3">{e.status}</span>
      </span>
      {e.video ? (
        <video src={`${e.video}#t=0.1`} controls playsInline preload="metadata" style={{ aspectRatio: cssAspect(e.aspect) }} className="w-full rounded-lg bg-black" />
      ) : (
        <span style={{ aspectRatio: cssAspect(e.aspect) }} className="grid w-full place-items-center rounded-lg bg-st-hover text-[12px] text-st-text-3">
          {e.status === "draft" ? "Not planned" : e.status === "rendering" ? "Rendering" : "No video"}
        </span>
      )}
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[12px]">
        <dt className="text-st-text-3">plan</dt>
        <dd className="text-right text-st-text-2">
          {e.beats} beats · {Math.round(e.seconds)}s
        </dd>
        {e.mix ? (
          <>
            <dt className="text-st-text-3">clips</dt>
            <dd className="text-right text-st-text-2">{e.mix}</dd>
          </>
        ) : null}
        <dt className="text-st-text-3">estimate</dt>
        <dd className="text-right text-st-text-2">{e.estimate.toLocaleString("en-US")} cr</dd>
        <dt className="text-st-text-3">charged</dt>
        <dd className="text-right text-st-text-2">{e.credits !== null ? `${e.credits.toLocaleString("en-US")} cr` : "—"}</dd>
        <dt className="text-st-text-3">spent</dt>
        <dd className="text-right text-st-text-2">{e.usd !== null ? `$${e.usd.toFixed(3)}` : "—"}</dd>
        <dt className="text-st-text-3">margin</dt>
        <dd className="text-right text-st-text-2">{margin !== null ? `${margin}%` : "—"}</dd>
        <dt className="text-st-text-3">time</dt>
        <dd className="text-right text-st-text-2">{e.runSeconds !== null ? `${e.runSeconds}s` : "—"}</dd>
      </dl>
      <span className="flex items-center gap-1 text-[12.5px] text-st-text-3 group-hover:text-st-text">
        Open <ArrowRight size={12} weight="bold" />
      </span>
    </Link>
  );
}

export function LabView({ groups }: { groups: Group[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [mode, setMode] = useState<"idea" | "script">("idea");
  const [length, setLength] = useState<StudioLength>("30");
  const [aspect, setAspect] = useState<StudioAspect>("9:16");
  const [tiers, setTiers] = useState<StudioTier[]>(["good", "better", "best"]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !text.trim()) return;
    setBusy(true);
    setNote(null);
    const created = await labCreateAction({ mode, text, format: "auto", look: "auto", length, aspect, refs: [] }, tiers);
    if (!created.ok) {
      setBusy(false);
      setNote(created.error);
      return;
    }
    // Plan every tier at once; each episode's Make page renders it.
    const results = await Promise.all(created.ids.map((id) => planEpisodeAction(id)));
    const failed = results.filter((r) => !r.ok).map((r) => (r.ok ? "" : r.error));
    setBusy(false);
    setNote(failed.length ? `${failed.length} plan(s) failed: ${failed[0]}` : null);
    setText("");
    router.refresh();
  }

  return (
    <div className={`${pageWrap} gap-8`}>
      <PageHeader title="Lab" />

      <form onSubmit={run} className={`${block} flex flex-col gap-3 p-4`}>
        <textarea
          aria-label="Idea or script"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={mode === "script" ? 6 : 3}
          maxLength={mode === "script" ? 20000 : 2000}
          placeholder={mode === "script" ? "Paste a script" : "One idea, planned on every tier"}
          className="w-full resize-y rounded-xl bg-st-hover px-3 py-2.5 text-[15px] leading-relaxed text-st-text outline-none placeholder:text-st-text-3 focus:ring-2 focus:ring-st-gold/60"
        />
        <div className="flex flex-wrap items-center gap-2">
          <Segmented id="lab-mode" label="Input" size="sm" value={mode} onChange={(v) => setMode(v as "idea" | "script")} items={[{ id: "idea", label: "Idea" }, { id: "script", label: "Script" }]} />
          <Segmented id="lab-length" label="Length" size="sm" value={length} onChange={(v) => setLength(v as StudioLength)} items={STUDIO_LENGTHS.filter((l) => l.id !== "long").map((l) => ({ id: l.id, label: l.label }))} />
          <Segmented id="lab-aspect" label="Aspect" size="sm" value={aspect} onChange={(v) => setAspect(v as StudioAspect)} items={STUDIO_ASPECTS.map((a) => ({ id: a.id, label: a.label }))} />
          <div role="group" aria-label="Tiers" className="flex gap-1">
            {TIERS.map((t) => {
              const on = tiers.includes(t.id);
              const I = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setTiers((x) => (on ? x.filter((y) => y !== t.id) : [...x, t.id]))}
                  className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] transition-colors ${focusRing} ${on ? "border-st-line-strong bg-st-active text-st-text" : "border-st-line text-st-text-3 hover:text-st-text"}`}
                >
                  <I size={13} weight="fill" className={on ? "text-st-gold" : ""} />
                  {t.label}
                </button>
              );
            })}
          </div>
          <button type="submit" disabled={busy || !text.trim() || !tiers.length} className={`${btnPrimary} ml-auto`}>
            {busy ? <CircleNotch size={16} weight="bold" className="animate-spin motion-reduce:animate-none" /> : <Flask size={16} weight="fill" />}
            Plan
          </button>
        </div>
        {note ? (
          <p role="status" className="text-[13px] text-st-danger">
            {note}
          </p>
        ) : null}
      </form>

      {groups.map((g) => (
        <section key={g.lab} className="flex flex-col gap-3">
          <p className="line-clamp-2 text-[14px] text-st-text-2">{g.input}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {g.episodes.map((e) => (
              <Cell key={e.id} e={e} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
