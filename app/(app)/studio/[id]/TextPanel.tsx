"use client";

import { useState } from "react";
import { ChatCircleText, Hash, Plus, TextAa, TextT, Trash, Rows } from "@phosphor-icons/react";
import type { EdlOverlay, EdlOverlayKind } from "@/lib/engine/edl-types";
import type { PlanTemplate } from "@/lib/engine/templates";
import { TEMPLATES } from "@/lib/engine/templates";
import { FIELD_LABEL, graphicFields, setGraphicFields } from "@/lib/studio/clip-edit";
import { addOverlay, deleteOverlay, editCard, editOverlay, mainTrack, OVERLAY_KINDS, setEndCard, stretchOverlay } from "@/lib/studio/timeline-edit";
import { cn } from "@/lib/utils";
import { btnGhost, btnSecondary, focusRing } from "../../_components/ui";
import { PanelSection, useEditor } from "./context";
import { clock } from "./playhead";

export const OVERLAY_LABEL: Record<EdlOverlayKind, string> = { caption_card: "Text", lower_third: "Lower third", chat: "Chat screen", counter: "Counter", title: "Title", phone: "Phone screen" };
const OVERLAY_ICON: Record<EdlOverlayKind, typeof TextT> = { caption_card: TextAa, lower_third: Rows, chat: ChatCircleText, counter: Hash, title: TextT, phone: ChatCircleText };
const SAMPLE: Record<EdlOverlayKind, string> = { caption_card: "Your words here", lower_third: "Name, what they do", chat: "where are you??", counter: "Day 1", title: "Chapter one", phone: "New message" };

export const field = `w-full rounded-lg border border-st-line bg-st-hover px-2.5 py-1.5 text-[13.5px] text-st-text outline-none placeholder:text-st-text-3 focus:border-st-line-strong ${focusRing}`;

/** A text box that changes the timeline when it loses focus (or on Enter), so typing isn't a hundred undo steps. */
export function CommitText({ value, onCommit, multiline, label, maxLength, rows = 2 }: { value: string; onCommit: (v: string) => boolean | void; multiline?: boolean; label: string; maxLength?: number; rows?: number }) {
  const [draft, setDraft] = useState(value);
  const [base, setBase] = useState(value);
  if (base !== value) {
    setBase(value);
    setDraft(value);
  }
  const commit = () => {
    if (draft === value) return;
    if (onCommit(draft) === false) setDraft(value);
  };
  const common = {
    "aria-label": label,
    value: draft,
    maxLength,
    onBlur: commit,
    className: field,
  };
  return multiline ? (
    <textarea {...common} rows={rows} onChange={(e) => setDraft(e.target.value)} className={cn(field, "resize-y")} />
  ) : (
    <input
      {...common}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
    />
  );
}

function SecondsInput({ label, value, onCommit }: { label: string; value: number; onCommit: (v: number) => void }) {
  return (
    <label className="flex items-center gap-1.5 text-[12px] text-st-text-3">
      {label}
      <CommitText label={label} value={value.toFixed(1)} onCommit={(v) => (Number.isFinite(Number(v)) ? onCommit(Number(v)) : false)} />
    </label>
  );
}

function OverlayRow({ o }: { o: EdlOverlay }) {
  const { tl, playhead, selected, select } = useEditor();
  const I = OVERLAY_ICON[o.kind];
  const on = selected.includes(o.id);
  return (
    <li className={`flex flex-col gap-2 rounded-xl p-2 ${on ? "bg-st-active" : "hover:bg-st-hover"}`}>
      <button
        type="button"
        onClick={() => {
          select([o.id]);
          playhead.seekSeconds(o.from);
        }}
        className={`flex items-center gap-2 rounded-lg text-left text-[12.5px] text-st-text-3 ${focusRing}`}
      >
        <I size={15} weight="fill" className="text-st-gold" />
        {OVERLAY_LABEL[o.kind]}
        <span className="ml-auto font-mono">
          {clock(o.from)}–{clock(o.until)}
        </span>
      </button>
      <CommitText label={`${OVERLAY_LABEL[o.kind]} words`} value={o.text} maxLength={300} multiline onCommit={(t) => tl.apply((e) => editOverlay(e, o.id, { text: t }))} />
      {on ? (
        <div className="flex flex-wrap items-center gap-2">
          <div className="grid w-[150px] grid-cols-2 gap-1.5">
            <SecondsInput label="From" value={o.from} onCommit={(v) => tl.apply((e) => stretchOverlay(e, o.id, v, o.until))} />
            <SecondsInput label="To" value={o.until} onCommit={(v) => tl.apply((e) => stretchOverlay(e, o.id, o.from, v))} />
          </div>
          <select aria-label="Kind" value={o.kind} onChange={(e) => tl.apply((x) => editOverlay(x, o.id, { kind: e.target.value as EdlOverlayKind }))} className={cn(field, "w-auto py-1")}>
            {OVERLAY_KINDS.map((k) => (
              <option key={k} value={k}>
                {OVERLAY_LABEL[k]}
              </option>
            ))}
          </select>
          <button type="button" aria-label="Delete" title="Delete" onClick={() => tl.apply((e) => deleteOverlay(e, o.id)) && select([])} className={cn(btnGhost, "ml-auto size-8 px-0")}>
            <Trash size={15} weight="fill" />
          </button>
        </div>
      ) : null}
    </li>
  );
}

function GraphicWords({ id, template, index }: { id: string; template: PlanTemplate; index: number }) {
  const { tl } = useEditor();
  const fields = graphicFields(template);
  const save = (name: string, value: string | string[]) =>
    tl.apply((e) => {
      let next: PlanTemplate;
      try {
        next = setGraphicFields(template, { ...fields, [name]: value });
      } catch (err) {
        throw new Error(`That graphic doesn't fit: ${err instanceof Error ? err.message : "check the words"}`);
      }
      return editCard(e, id, next.props);
    });
  return (
    <li className="flex flex-col gap-2 rounded-xl p-2 hover:bg-st-hover">
      <span className="text-[12.5px] text-st-text-3">
        Clip {index + 1} · {TEMPLATES[template.id].label}
      </span>
      {Object.entries(fields).map(([name, v]) =>
        Array.isArray(v) ? (
          <CommitText key={name} label={FIELD_LABEL[name] ?? name} value={v.join("\n")} multiline rows={Math.min(7, v.length + 1)} onCommit={(t) => save(name, t.split("\n").map((x) => x.trim()).filter(Boolean))} />
        ) : (
          <label key={name} className="flex flex-col gap-1 text-[12px] text-st-text-3">
            {FIELD_LABEL[name] ?? name}
            <CommitText label={FIELD_LABEL[name] ?? name} value={v} onCommit={(t) => save(name, t)} />
          </label>
        ),
      )}
    </li>
  );
}

/** Text and graphics (E6): text on screen, the words in graphic clips, and the end card. */
export function TextPanel() {
  const { tl, playhead, select } = useEditor();
  const edl = tl.edl;
  const items = mainTrack(edl);
  const graphics = items.flatMap((it, i) => (it.card?.template ? [{ id: it.id, template: { id: it.card.template.id, props: it.card.template.props } as PlanTemplate, index: i }] : []));
  const titles = items.flatMap((it, i) => (it.card && it.card.kind === "title" ? [{ id: it.id, text: it.card.text, index: i }] : []));
  const end = edl.cards.find((c) => c.kind === "end");
  const endText = end?.text ?? edl.endText ?? "";

  const add = (kind: EdlOverlayKind) => {
    const at = Math.min(playhead.seconds(), Math.max(0, edl.seconds - 1));
    const lane = edl.overlays.some((o) => (o.lane ?? 0) === 0 && o.from < at + 2.5 && o.until > at) ? 1 : 0;
    let id: string | undefined;
    tl.apply((e) => {
      const before = new Set(e.overlays.map((o) => o.id));
      const next = addOverlay(e, { kind, text: SAMPLE[kind], from: at, seconds: 2.5, lane });
      id = next.overlays.find((o) => !before.has(o.id))?.id;
      return next;
    });
    if (id) select([id]);
  };

  return (
    <>
      <PanelSection title="Text on screen">
        <div className="flex flex-wrap gap-1.5">
          {OVERLAY_KINDS.map((k) => {
            const I = OVERLAY_ICON[k];
            return (
              <button key={k} type="button" onClick={() => add(k)} className={cn(btnSecondary, "h-8 gap-1.5 px-2.5 text-[12.5px]")}>
                <I size={14} weight="fill" className="text-st-gold" />
                {OVERLAY_LABEL[k]}
              </button>
            );
          })}
        </div>
        <p className="text-[12px] text-st-text-3">
          <Plus size={11} weight="bold" className="mr-1 inline" />
          New text starts at the playhead. Drag it on the timeline to move or stretch it.
        </p>
        {edl.overlays.length ? (
          <ul className="flex flex-col gap-1">
            {edl.overlays.map((o) => (
              <OverlayRow key={o.id} o={o} />
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-st-text-3">No text on screen yet.</p>
        )}
      </PanelSection>

      {graphics.length || titles.length ? (
        <PanelSection title="Graphic clips">
          <ul className="flex flex-col gap-1">
            {titles.map((t) => (
              <li key={t.id} className="flex flex-col gap-2 rounded-xl p-2 hover:bg-st-hover">
                <span className="text-[12.5px] text-st-text-3">Clip {t.index + 1} · Title card</span>
                <CommitText label="Title card words" value={t.text} maxLength={120} onCommit={(v) => tl.apply((e) => editCard(e, t.id, v))} />
              </li>
            ))}
            {graphics.map((g) => (
              <GraphicWords key={g.id} {...g} />
            ))}
          </ul>
        </PanelSection>
      ) : null}

      <PanelSection
        title="End card"
        aside={
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(end)}
            aria-label="End card"
            onClick={() => tl.apply((e) => setEndCard(e, !end, endText || "Thanks for watching"))}
            className={`relative h-5 w-9 rounded-full transition-colors ${focusRing} ${end ? "bg-st-gold" : "bg-st-active"}`}
          >
            <span className={`absolute top-0.5 size-4 rounded-full transition-[left] ${end ? "left-[18px] bg-st-ink" : "left-0.5 bg-st-text-3"}`} />
          </button>
        }
      >
        {end ? <CommitText label="End card words" value={end.text} maxLength={80} onCommit={(v) => tl.apply((e) => setEndCard(e, true, v))} /> : <p className="text-[13px] text-st-text-3">Off. The video ends on its last clip.</p>}
      </PanelSection>
    </>
  );
}
