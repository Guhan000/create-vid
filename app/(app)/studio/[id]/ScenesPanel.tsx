"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { ArrowsClockwise, Check, CircleNotch, Copy, Plus, Stack, Swap, Trash } from "@phosphor-icons/react";
import type { EdlClipType } from "@/lib/engine/edl-types";
import { filmstrip } from "@/lib/studio/frames";
import { clipTypeOf, deleteClip, duplicateClip, mainTrack, swapClipSource, type MainItem } from "@/lib/studio/timeline-edit";
import { cn } from "@/lib/utils";
import { menuPanel } from "../../_components/OptionMenu";
import { btnGhost, btnPrimary, focusRing } from "../../_components/ui";
import { makeAgainAction, pickVersionAction } from "../actions";
import { AddClip, type AddMode } from "./AddClip";
import { PanelSection, useEditor } from "./context";
import { clock, usePlayhead } from "./playhead";

export const TYPE_LABEL: Record<EdlClipType, string> = { ai: "AI video", still: "Still", stock: "Stock", graphic: "Graphic", upload: "Upload" };

type BeatText = { id: string; narration: string; lines: { speaker: string; text: string }[]; summary: string };

/** What a clip says: its narration, its first line, or its summary. */
export function clipText(item: MainItem, beats: BeatText[]): string {
  if (item.card) return item.card.text || Object.values(item.card.template?.props ?? {}).filter((v): v is string => typeof v === "string").join(" · ");
  const beatId = item.clip?.beatId;
  const b = beatId ? beats.find((x) => x.id === beatId) : null;
  if (!b) return item.clip?.label ?? "";
  if (b.narration) return b.narration;
  if (b.lines[0]) return `${b.lines[0].speaker}: ${b.lines[0].text}`;
  return b.summary;
}

export function Thumb({ item, className }: { item: MainItem; className?: string }) {
  const src = item.clip ? filmstrip(item.clip, 1, 200)[0] : undefined;
  return (
    <span className={`relative block overflow-hidden rounded-lg bg-st-hover ${className ?? ""}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      ) : (
        <span className="absolute inset-0 bg-[linear-gradient(150deg,var(--st-elevated),var(--st-active))]" />
      )}
    </span>
  );
}

const small = cn(btnGhost, "h-8 gap-1.5 px-2 text-[12.5px]");

function CardActions({ item, index, onChange }: { item: MainItem; index: number; onChange: (i: number) => void }) {
  const { tl, view, linked, balance, setView, startRun, select, run } = useEditor();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clip = item.clip;
  const beatId = clip?.beatId;
  const beat = beatId ? view.beats.find((b) => b.id === beatId) : undefined;
  const takes = beatId ? (view.versions[beatId] ?? []) : [];
  const price = beat?.remakeCredits ?? null;
  const canMake = Boolean(clip && beat && price !== null && (beat.source === "ai_video" || beat.source === "still"));
  const made = Boolean(clip?.src);
  const short = balance !== null && price !== null && balance < price;

  const pickTake = async (versionId: string) => {
    if (!beatId) return;
    setError(null);
    const r = await pickVersionAction(view.episode.id, beatId, versionId);
    if (!r.ok) return setError(r.error);
    // Every clip cut from this one shows the new take.
    const ids = tl.edl.clips.filter((c) => c.beatId === beatId && c.kind !== "image").map((c) => c.id);
    tl.apply((e) => ids.reduce((acc, id) => swapClipSource(acc, id, { src: r.url }), e));
    setView((v) => ({ ...v, versions: { ...v.versions, [beatId]: (v.versions[beatId] ?? []).map((t) => ({ ...t, selected: t.id === versionId })) } }));
  };

  const makeAgain = async () => {
    if (!beatId) return;
    setBusy(true);
    setError(null);
    if (!(await tl.flush())) {
      setBusy(false);
      return setError("Save didn't finish. Try again in a moment.");
    }
    const r = await makeAgainAction(view.episode.id, beatId);
    setBusy(false);
    setConfirm(false);
    if (!r.ok) return setError(r.error);
    tl.lock("A clip is being made. Edits open when it's done.");
    startRun(r.runId, "remake", made ? `Making clip ${index + 1} again` : `Making clip ${index + 1}`);
  };

  return (
    <div className="flex flex-col gap-2 pl-[84px]">
      <div className="flex flex-wrap items-center gap-0.5">
        {takes.length > 1 ? (
          <Menu.Root>
            <Menu.Trigger asChild>
              <button type="button" className={small}>
                <Stack size={14} weight="fill" />
                Versions
              </button>
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Content align="start" sideOffset={6} className={menuPanel}>
                <Menu.Label className="px-2.5 pb-1 pt-1.5 text-[12px] text-st-text-3">Pick a take (free)</Menu.Label>
                {takes.map((t, i) => (
                  <Menu.Item key={t.id} onSelect={() => void pickTake(t.id)} className="flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 outline-none data-[highlighted]:bg-st-hover">
                    <span className="flex-1">Take {takes.length - i}</span>
                    <span className="font-mono text-[11.5px] text-st-text-3">{new Date(t.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                    {t.selected ? <Check size={14} weight="bold" className="text-st-gold" /> : <span className="w-3.5" />}
                  </Menu.Item>
                ))}
              </Menu.Content>
            </Menu.Portal>
          </Menu.Root>
        ) : null}
        {canMake ? (
          <button type="button" disabled={Boolean(run && run.state === "running")} onClick={() => setConfirm(true)} className={small}>
            <ArrowsClockwise size={14} weight="fill" />
            {made ? "Make again" : "Make it"}
          </button>
        ) : null}
        <button type="button" onClick={() => onChange(index)} className={small}>
          <Swap size={14} weight="fill" />
          Change to…
        </button>
        <button type="button" aria-label="Duplicate" title="Duplicate" onClick={() => tl.apply((e) => duplicateClip(e, item.id, { linked }))} className={cn(small, "px-1.5")}>
          <Copy size={14} weight="fill" />
        </button>
        <button
          type="button"
          aria-label="Delete"
          title="Delete"
          onClick={() => tl.apply((e) => deleteClip(e, item.id, { linked })) && select([])}
          className={cn(small, "px-1.5")}
        >
          <Trash size={14} weight="fill" />
        </button>
      </div>
      {confirm && price !== null ? (
        <div className="flex flex-col gap-2 rounded-lg border border-st-line p-2.5 text-[12.5px] text-st-text-2">
          <span>
            {made ? "Make this clip again" : "Make this clip"} for <b className="font-mono text-st-text">{price.toLocaleString("en-US")}</b> credits. It takes this clip&apos;s place and keeps your edits.
          </span>
          {short ? (
            <span className="text-st-danger">
              You have {balance?.toLocaleString("en-US")} credits.{" "}
              <Link href="/billing" className="underline">
                Get more
              </Link>
            </span>
          ) : null}
          <div className="flex gap-2">
            <button type="button" disabled={busy || short} onClick={() => void makeAgain()} className={cn(btnPrimary, "h-8 px-3 text-[13px]")}>
              {busy ? <CircleNotch size={14} weight="bold" className="animate-spin" /> : null}
              {made ? "Make again" : "Make it"}
            </button>
            <button type="button" onClick={() => setConfirm(false)} className={cn(btnGhost, "h-8 px-3 text-[13px]")}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
      {error ? <p role="alert" className="text-[12.5px] text-st-danger">{error}</p> : null}
    </div>
  );
}

/** Scenes (E3, E5): one card per clip, its actions, and + between cards to add one. */
export function ScenesPanel() {
  const { tl, view, playhead, select, selected } = useEditor();
  const { frame } = usePlayhead(playhead);
  const [adding, setAdding] = useState<{ index: number; replace?: string; mode?: AddMode } | null>(null);
  const now = frame / playhead.fps;
  const items = mainTrack(tl.edl);
  const locked = Boolean(tl.locked);

  const gap = (index: number) =>
    adding && adding.index === index && !adding.replace ? (
      <li>
        <AddClip index={index} initialMode={adding.mode} onDone={() => setAdding(null)} />
      </li>
    ) : (
      <li className="group/gap relative flex h-3 items-center justify-center">
        <button
          type="button"
          aria-label={`Add a clip ${index === 0 ? "at the start" : `after clip ${index}`}`}
          disabled={locked}
          onClick={() => setAdding({ index })}
          className={`z-[1] grid size-6 place-items-center rounded-full border border-st-line bg-st-elevated text-st-text-3 opacity-0 transition-opacity hover:text-st-gold focus-visible:opacity-100 group-hover/gap:opacity-100 disabled:hidden ${focusRing}`}
        >
          <Plus size={12} weight="bold" />
        </button>
        <span className="absolute inset-x-2 top-1/2 h-px bg-st-line opacity-0 group-hover/gap:opacity-100" />
      </li>
    );

  return (
    <PanelSection title={`${items.length} ${items.length === 1 ? "clip" : "clips"}`} aside={<span className="font-mono text-[12px] text-st-text-3">{clock(tl.edl.seconds)}</span>}>
      <ol className="flex flex-col">
        {gap(0)}
        {items.map((item, i) => {
          const on = now >= item.from && now < item.from + item.length;
          const sel = selected.includes(item.id);
          const planned = item.clip && !item.clip.src;
          return (
            <Fragment key={item.id}>
              <li className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={(e) => {
                    playhead.seekSeconds(item.from);
                    select([item.id], e.shiftKey);
                  }}
                  className={`flex w-full items-start gap-3 rounded-xl p-2 text-left transition-colors ${focusRing} ${sel ? "bg-st-active" : on ? "bg-st-hover" : "hover:bg-st-hover"}`}
                >
                  <Thumb item={item} className="aspect-video w-[72px] flex-none" />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex items-center gap-2 text-[12px] text-st-text-3">
                      <span className="font-mono">{i + 1}</span>
                      <span className="rounded-full border border-st-line px-2 py-px">{TYPE_LABEL[clipTypeOf(item)]}</span>
                      {planned ? <span className="text-st-gold">Not made yet</span> : null}
                      <span className="ml-auto font-mono">{item.length.toFixed(1)}s</span>
                    </span>
                    <span className="line-clamp-2 text-[13.5px] leading-snug text-st-text-2">{clipText(item, view.beats) || "No words"}</span>
                  </span>
                </button>
                {sel && selected.length === 1 && !locked ? (
                  adding?.replace === item.id ? (
                    <AddClip index={i} replace={item.id} onDone={() => setAdding(null)} />
                  ) : (
                    <CardActions item={item} index={i} onChange={(idx) => setAdding({ index: idx, replace: item.id })} />
                  )
                ) : null}
              </li>
              {gap(i + 1)}
            </Fragment>
          );
        })}
      </ol>
    </PanelSection>
  );
}
