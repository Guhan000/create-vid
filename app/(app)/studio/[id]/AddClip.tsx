"use client";

import { useRef, useState } from "react";
import { CircleNotch, FilmStrip, ImageSquare, MagnifyingGlass, Shapes, Sparkle, UploadSimple, X } from "@phosphor-icons/react";
import type { Edl } from "@/lib/engine/edl-types";
import { TEMPLATE_IDS, TEMPLATE_SAMPLES, TEMPLATES, type TemplateId } from "@/lib/engine/templates";
import type { EngineStockMatch } from "@/lib/studio/engine-client";
import { addClip, deleteClip, mainTrack, type ClipSpec } from "@/lib/studio/timeline-edit";
import { cn } from "@/lib/utils";
import { uploadStudioImage } from "../../_components/upload";
import { btnGhost, btnPrimary, btnSecondary, focusRing } from "../../_components/ui";
import { addPlannedClipAction, stockPickAction, stockSearchAction } from "../actions";
import { useEditor } from "./context";
import { uploadStudioVideo } from "./upload";

export type AddMode = "menu" | "graphic" | "still" | "stock" | "ai";

const CHOICES: { id: Exclude<AddMode, "menu"> | "upload"; label: string; hint: string; icon: typeof Shapes }[] = [
  { id: "graphic", label: "Graphic", hint: "Title, list, big number, chat and more", icon: Shapes },
  { id: "still", label: "Animated still", hint: "A new picture that moves (picture credits)", icon: ImageSquare },
  { id: "stock", label: "Stock clip", hint: "Search free stock video", icon: FilmStrip },
  { id: "upload", label: "Upload", hint: "Your own picture or video, up to 60 s and 200 MB", icon: UploadSimple },
  { id: "ai", label: "AI clip", hint: "A new clip from a description (clip credits)", icon: Sparkle },
];

const input = `w-full rounded-lg border border-st-line bg-st-hover px-3 py-2 text-[14px] text-st-text outline-none placeholder:text-st-text-3 focus:border-st-line-strong ${focusRing}`;

/**
 * The add menu between two clips (E-D8), also used by "Change to…" (the new
 * clip takes the old one's place). AI clips and stills become planned clips
 * that cost credits only when they're made.
 */
export function AddClip({ index, replace, onDone, initialMode = "menu" }: { index: number; replace?: string; onDone: () => void; initialMode?: AddMode }) {
  const { tl, view, linked, refreshBeats, select } = useEditor();
  const [mode, setMode] = useState<AddMode>(initialMode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [seconds, setSeconds] = useState(5);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<EngineStockMatch[] | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const old = replace ? mainTrack(tl.edl).find((i) => i.id === replace) : undefined;
  const slot = old?.length;

  /** Adds locally (one undo step), removing the old clip when this is a "Change to…". */
  const place = (spec: ClipSpec) => {
    let newId: string | undefined;
    const ok = tl.apply((e) => {
      const before = new Set(mainTrack(e).map((i) => i.id));
      let next = addClip(e, index, spec);
      newId = mainTrack(next).find((i) => !before.has(i.id))?.id;
      if (replace) next = deleteClip(next, replace, { linked });
      return next;
    });
    if (ok) {
      if (newId) select([newId]);
      onDone();
    }
  };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const planned = (kind: "ai" | "still") =>
    run(async () => {
      if (!(await tl.flush())) throw new Error("Save didn't finish. Try again in a moment.");
      const r = await addPlannedClipAction(view.episode.id, { kind, text, seconds: slot ? Math.round(slot) : seconds, index, baseVersion: tl.version() });
      if (!r.ok) throw new Error(r.error);
      tl.adopt(r.edl, r.version);
      if (replace) tl.apply((e: Edl) => deleteClip(e, replace, { linked }));
      select([r.beatId]);
      await refreshBeats();
      onDone();
    });

  const search = () =>
    run(async () => {
      const q = query.trim();
      if (!q) throw new Error("Type what the clip should show.");
      const r = await stockSearchAction(q, tl.edl.aspect, slot ?? 5);
      if (!r.ok) throw new Error(r.error);
      setMatches(r.matches);
    });

  const pick = (m: EngineStockMatch) =>
    run(async () => {
      const r = await stockPickAction(m);
      if (!r.ok) throw new Error(r.error);
      place({ kind: "stock", src: r.src, sourceSeconds: r.seconds, ...(slot ? { seconds: slot } : {}) });
    });

  const upload = (f: File) =>
    run(async () => {
      if (f.type.startsWith("image/")) {
        const { url } = await uploadStudioImage(f);
        place({ kind: "upload", src: url, media: "image", ...(slot ? { seconds: slot } : {}) });
      } else {
        const { url, seconds: own } = await uploadStudioVideo(f);
        // A video keeps its own length, trimmed to the slot it replaces.
        place({ kind: "upload", src: url, media: "video", sourceSeconds: own, ...(slot ? { seconds: Math.min(own, slot) } : {}) });
      }
    });

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-st-line-strong bg-st-elevated p-3">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-st-text">{replace ? "Change to…" : mode === "menu" ? "Add here" : CHOICES.find((c) => c.id === mode)?.label}</span>
        <button type="button" aria-label="Close" onClick={onDone} className={cn(btnGhost, "size-7 px-0")}>
          <X size={14} weight="bold" />
        </button>
      </div>

      {mode === "menu" ? (
        <ul className="flex flex-col gap-0.5">
          {CHOICES.map((c) => {
            const I = c.icon;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => (c.id === "upload" ? file.current?.click() : setMode(c.id))}
                  className={`flex w-full items-start gap-3 rounded-lg px-2 py-2 text-left hover:bg-st-hover ${focusRing}`}
                >
                  <I size={18} weight="fill" className="mt-0.5 text-st-gold" />
                  <span className="flex flex-col">
                    <span className="text-[13.5px] text-st-text">{c.label}</span>
                    <span className="text-[12px] text-st-text-3">{c.hint}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      {mode === "graphic" ? (
        <div className="grid grid-cols-2 gap-1.5">
          {TEMPLATE_IDS.map((id: TemplateId) => (
            <button
              key={id}
              type="button"
              onClick={() => place({ kind: "graphic", template: { id, props: TEMPLATE_SAMPLES[id] }, seconds: slot ?? Math.max(TEMPLATES[id].minSeconds, 3) })}
              className={`rounded-lg border border-st-line px-2.5 py-2 text-left text-[13px] text-st-text-2 hover:border-st-line-strong hover:text-st-text ${focusRing}`}
            >
              {TEMPLATES[id].label}
            </button>
          ))}
          <p className="col-span-2 text-[12px] text-st-text-3">It starts with sample words. Change them in Text.</p>
        </div>
      ) : null}

      {mode === "still" || mode === "ai" ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void planned(mode);
          }}
        >
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={3} placeholder={mode === "ai" ? "What happens in the clip" : "What the picture shows"} className={input} />
          {slot ? null : (
            <label className="flex items-center gap-2 text-[12.5px] text-st-text-2">
              Length
              <input type="number" min={3} max={15} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} className={cn(input, "w-20 py-1")} />s
            </label>
          )}
          <p className="text-[12px] text-st-text-3">Nothing is spent yet. The clip shows as planned; make it from its card when you&apos;re ready.</p>
          <button type="submit" disabled={busy || !text.trim()} className={cn(btnPrimary, "h-9")}>
            {busy ? <CircleNotch size={15} weight="bold" className="animate-spin" /> : null}
            Add it
          </button>
        </form>
      ) : null}

      {mode === "stock" ? (
        <div className="flex flex-col gap-2">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void search();
            }}
          >
            <input value={query} onChange={(e) => setQuery(e.target.value)} maxLength={100} placeholder="City at night, rain" className={input} />
            <button type="submit" aria-label="Search" disabled={busy} className={cn(btnSecondary, "h-9 px-3")}>
              {busy ? <CircleNotch size={15} weight="bold" className="animate-spin" /> : <MagnifyingGlass size={15} weight="bold" />}
            </button>
          </form>
          {matches && !matches.length ? <p className="text-[12.5px] text-st-text-3">Nothing found. Try other words.</p> : null}
          {matches?.length ? (
            <ul className="grid grid-cols-2 gap-1.5">
              {matches.map((m) => (
                <li key={`${m.provider}-${m.sourceId}`}>
                  <button type="button" disabled={busy} onClick={() => void pick(m)} className={`group relative block aspect-video w-full overflow-hidden rounded-lg bg-st-hover ${focusRing}`}>
                    <video src={m.downloadUrl} muted loop playsInline preload="metadata" onMouseEnter={(e) => void e.currentTarget.play().catch(() => {})} onMouseLeave={(e) => e.currentTarget.pause()} className="size-full object-cover" />
                    <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1 font-mono text-[10.5px] text-white">{Math.round(m.seconds)}s</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {matches?.length ? <p className="text-[11.5px] text-st-text-3">From Pexels and Pixabay, free to use.</p> : null}
        </div>
      ) : null}

      <input
        ref={file}
        type="file"
        accept="image/png,image/jpeg,image/webp,video/mp4,video/quicktime"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void upload(f);
        }}
      />
      {busy && mode === "menu" ? (
        <p className="flex items-center gap-2 text-[12.5px] text-st-text-2">
          <CircleNotch size={14} weight="bold" className="animate-spin text-st-gold" /> Uploading
        </p>
      ) : null}
      {error ? <p role="alert" className="text-[12.5px] text-st-danger">{error}</p> : null}
    </div>
  );
}
