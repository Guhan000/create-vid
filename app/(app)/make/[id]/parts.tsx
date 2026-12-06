"use client";

import { useRef, useState } from "react";
import {
  UserPlus,
  ArrowsClockwise,
  CaretDown,
  ChartBar,
  ChatCircleText,
  CheckCircle,
  Circle,
  CircleNotch,
  Coins,
  DeviceMobile,
  FilmStrip,
  ImageSquare,
  MagnifyingGlass,
  Microphone,
  TextT,
  Trash,
  UserCircle,
  VideoCamera,
  WarningCircle,
  XCircle,
  type Icon,
} from "@phosphor-icons/react";
import type { EpisodePlan, PlanBeat, PlanCast } from "@/lib/engine/plan";
import type { Stage } from "@/lib/studio/make";
import { CLIP_KIND_LABEL, clipTypeOf, FIELD_LABEL, graphicFields, MOTION_LABEL, STILL_MOTION_IDS, switchBlocked, type ClipType } from "@/lib/studio/clip-edit";
import { TEMPLATES } from "@/lib/engine/templates";
import { OptionMenu } from "../../_components/OptionMenu";
import { focusRing } from "../../_components/ui";

/** Inputs that look like text until focused. */
export const field = `w-full resize-none rounded-lg border border-transparent bg-transparent px-2.5 py-1.5 text-[14px] leading-relaxed text-st-text outline-none transition-colors [field-sizing:content] placeholder:text-st-text-3 hover:border-st-line focus:border-st-line-strong focus:bg-st-hover disabled:pointer-events-none disabled:text-st-text-2`;
const label = "font-mono text-[10.5px] uppercase tracking-[0.04em] text-st-text-3";

export function cssAspect(aspect: string): string {
  const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(aspect);
  return m ? `${m[1]} / ${m[2]}` : "9 / 16";
}

const STATUS: Record<string, { text: string; cls: string }> = {
  ready: { text: "Ready", cls: "text-st-success" },
  rendering: { text: "Making", cls: "text-st-gold" },
  failed: { text: "Failed", cls: "text-st-danger" },
  refused: { text: "Refused", cls: "text-st-danger" },
  planned: { text: "To make", cls: "text-st-text-3" },
};

export function StatusDot({ status }: { status: string }) {
  const s = STATUS[status] ?? STATUS.planned;
  return (
    <span className={`flex items-center gap-1.5 text-[12.5px] ${s.cls}`}>
      {status === "rendering" ? <CircleNotch size={13} weight="bold" className="animate-spin motion-reduce:animate-none" /> : <Circle size={7} weight="fill" />}
      {s.text}
    </span>
  );
}

const OVERLAY_ICON = { phone: DeviceMobile, chat: ChatCircleText, counter: TextT, title: TextT, lower_third: TextT, caption_card: TextT } as const;
const OVERLAY_LABEL = { phone: "Phone", chat: "Chat", counter: "Counter", title: "Title", lower_third: "Name", caption_card: "Caption" } as const;

const CLIP_ICON: Record<ClipType, Icon> = { ai_video: VideoCamera, still: ImageSquare, stock: FilmStrip, graphic: ChartBar };
const CLIP_HINT: Record<ClipType, string> = { ai_video: "Made by the video model", still: "A picture with a camera move", stock: "Real footage, no video credits", graphic: "Words and numbers, no video credits" };
const pill = `flex h-7 flex-none items-center gap-1.5 rounded-lg border border-st-line bg-st-hover px-2 text-[12.5px] text-st-text-2 transition-colors hover:border-st-line-strong hover:text-st-text data-[state=open]:bg-st-active disabled:pointer-events-none ${focusRing}`;

/** What the clip is made of, with "Change to…" (R2a · A6). */
function ClipTypeMenu({ beat, locked, onSwitch }: { beat: PlanBeat; locked: boolean; onSwitch: (to: ClipType) => void }) {
  const type = clipTypeOf(beat);
  const I = CLIP_ICON[type];
  const options = (Object.keys(CLIP_KIND_LABEL) as ClipType[]).map((id) => {
    const C = CLIP_ICON[id];
    return { id, label: CLIP_KIND_LABEL[id], hint: switchBlocked(beat, id) ?? CLIP_HINT[id], icon: <C size={14} weight="fill" /> };
  });
  return (
    <OptionMenu label="Change to…" value={type} onChange={(to) => to !== type && onSwitch(to)} options={options} locked={(id) => Boolean(switchBlocked(beat, id))} stacked>
      <button type="button" disabled={locked} aria-label={`Clip type: ${CLIP_KIND_LABEL[type]}. Change to…`} className={pill}>
        <I size={13} weight="fill" className="text-st-gold" />
        {CLIP_KIND_LABEL[type]}
        <CaretDown size={10} weight="bold" className="text-st-text-3" />
      </button>
    </OptionMenu>
  );
}

type BeatProps = {
  index: number;
  beat: PlanBeat;
  plan: EpisodePlan;
  status: string;
  error: string | null;
  clipUrl: string | null;
  credits: number | null;
  locked: boolean;
  onChange: (beat: PlanBeat) => void;
  onRemake: () => void;
  remakeBusy: boolean;
  /** Change what the clip is made of; the plan is saved and the credits update. */
  onSwitch: (to: ClipType) => void;
};

/** A graphic's words, one field each; a list gets one line per item. Numbers stay as planned. */
function GraphicFields({ index, beat, locked, onChange }: { index: number; beat: PlanBeat; locked: boolean; onChange: (props: Record<string, unknown>) => void }) {
  const t = beat.template!;
  const props = t.props as Record<string, unknown>;
  const fields = graphicFields(t);
  return (
    <div className="flex flex-col gap-0.5">
      <span className={`${label} px-2.5`}>{TEMPLATES[t.id].label}</span>
      {Object.entries(fields).map(([name, value]) =>
        Array.isArray(value) ? (
          value.map((item, i) => (
            <div key={`${name}-${i}`} className="flex items-start gap-1">
              <span className="mt-2 w-24 flex-none truncate pl-2.5 text-[13px] text-st-text-2">{i === 0 ? FIELD_LABEL[name] ?? name : ""}</span>
              <input aria-label={`Clip ${index + 1} ${FIELD_LABEL[name] ?? name} ${i + 1}`} value={item} disabled={locked} onChange={(e) => onChange({ ...props, [name]: value.map((x, k) => (k === i ? e.target.value : x)) })} className={field} />
            </div>
          ))
        ) : (
          <div key={name} className="flex items-start gap-1">
            <span className="mt-2 w-24 flex-none truncate pl-2.5 text-[13px] text-st-text-2">{FIELD_LABEL[name] ?? name}</span>
            <textarea aria-label={`Clip ${index + 1} ${FIELD_LABEL[name] ?? name}`} value={value} rows={1} disabled={locked} onChange={(e) => onChange({ ...props, [name]: e.target.value })} className={field} />
          </div>
        ),
      )}
    </div>
  );
}

export function BeatCard({ index, beat, plan, status, error, clipUrl, credits, locked, onChange, onRemake, remakeBusy, onSwitch }: BeatProps) {
  const [confirm, setConfirm] = useState(false);
  const castName = (id: string) => plan.cast.find((c) => c.id === id)?.name ?? id;
  const isClip = beat.source === "ai_video";
  const set = (patch: Partial<PlanBeat>) => onChange({ ...beat, ...patch });

  return (
    <li style={{ "--i": index } as React.CSSProperties} className="st-rise flex flex-col gap-3 rounded-2xl border border-st-line bg-st-elevated p-3 sm:flex-row sm:p-4">
      <div className="flex flex-none flex-row gap-3 sm:w-[132px] sm:flex-col">
        <div style={{ aspectRatio: cssAspect(plan.aspect) }} className="relative w-[88px] flex-none overflow-hidden rounded-xl bg-st-hover sm:w-full">
          {clipUrl ? (
            <video src={`${clipUrl}#t=0.1`} controls playsInline preload="metadata" className="size-full bg-black object-cover" />
          ) : (
            <div className="grid size-full place-items-center text-st-text-3">
              {status === "rendering" ? <CircleNotch size={20} weight="bold" className="animate-spin motion-reduce:animate-none" /> : (() => {
                const C = CLIP_ICON[clipTypeOf(beat)];
                return <C size={22} weight="fill" />;
              })()}
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-1.5 px-0.5">
          <span className="font-mono text-[12px] text-st-text-2">
            {String(index + 1).padStart(2, "0")} · {beat.seconds}s
          </span>
          <ClipTypeMenu beat={beat} locked={locked} onSwitch={onSwitch} />
          <StatusDot status={status} />
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <input aria-label={`Beat ${index + 1} summary`} value={beat.summary ?? ""} disabled={locked} placeholder="What happens" onChange={(e) => set({ summary: e.target.value })} className={`${field} text-[15px] font-semibold`} />

        {(beat.shots ?? []).map((sh, i) => (
          <div key={i} className="flex flex-col gap-0.5">
            <span className={`${label} px-2.5`}>
              Shot {i + 1} · {sh.framing} · {sh.camera}
            </span>
            <textarea
              aria-label={`Beat ${index + 1} shot ${i + 1}`}
              value={sh.action}
              disabled={locked}
              rows={1}
              onChange={(e) => set({ shots: beat.shots!.map((x, k) => (k === i ? { ...x, action: e.target.value } : x)) })}
              className={field}
            />
          </div>
        ))}

        {beat.source === "still" ? (
          <div className="flex items-center gap-1">
            <span className="flex w-24 flex-none items-center gap-1.5 pl-2.5 text-[13px] text-st-text-2">Motion</span>
            <OptionMenu label="Camera move" value={beat.motion ?? "push-in"} onChange={(m) => set({ motion: m })} options={STILL_MOTION_IDS.map((m) => ({ id: m, label: MOTION_LABEL[m], ...(m === "parallax" ? { hint: "The subject lifts off the background" } : {}) }))}>
              <button type="button" disabled={locked} className={pill}>
                {MOTION_LABEL[beat.motion ?? "push-in"]}
                <CaretDown size={10} weight="bold" className="text-st-text-3" />
              </button>
            </OptionMenu>
          </div>
        ) : null}

        {beat.source === "stock" ? (
          <div className="flex items-start gap-1">
            <span className="mt-2 flex w-24 flex-none items-center gap-1.5 pl-2.5 text-[13px] text-st-text-2">
              <MagnifyingGlass size={14} weight="bold" className="flex-none text-st-text-3" />
              Search
            </span>
            <input aria-label={`Clip ${index + 1} stock search`} value={beat.stock?.query ?? ""} disabled={locked} placeholder="What the footage shows" onChange={(e) => set({ stock: { query: e.target.value } })} className={field} />
          </div>
        ) : null}

        {beat.source === "template" && beat.template ? (
          <GraphicFields index={index} beat={beat} locked={locked} onChange={(props) => set({ template: { ...beat.template!, props } as PlanBeat["template"] })} />
        ) : null}

        {beat.dialogue.map((line, i) => (
          <div key={i} className="flex items-start gap-1">
            <span className="mt-2 flex w-24 flex-none items-center gap-1.5 truncate pl-2.5 text-[13px] text-st-text-2">
              <UserCircle size={14} weight="fill" className="flex-none text-st-text-3" />
              <span className="truncate">{castName(line.speaker)}</span>
            </span>
            <textarea
              aria-label={`${castName(line.speaker)} line`}
              value={line.text}
              disabled={locked}
              rows={1}
              onChange={(e) => set({ dialogue: beat.dialogue.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)) })}
              className={field}
            />
          </div>
        ))}

        {beat.narration !== undefined ? (
          <div className="flex items-start gap-1">
            <span className="mt-2 flex w-24 flex-none items-center gap-1.5 pl-2.5 text-[13px] text-st-text-2">
              <Microphone size={14} weight="fill" className="flex-none text-st-text-3" />
              Voice
            </span>
            <textarea aria-label={`Beat ${index + 1} narration`} value={beat.narration} disabled={locked} rows={1} onChange={(e) => set({ narration: e.target.value })} className={`${field} italic text-st-text-2`} />
          </div>
        ) : null}

        {beat.overlays.map((o, i) => {
          const I = OVERLAY_ICON[o.kind];
          return (
            <div key={i} className="flex items-start gap-1">
              <span className="mt-2 flex w-24 flex-none items-center gap-1.5 pl-2.5 text-[13px] text-st-text-2">
                <I size={14} weight="fill" className="flex-none text-st-text-3" />
                {OVERLAY_LABEL[o.kind]}
              </span>
              <textarea aria-label={`${OVERLAY_LABEL[o.kind]} text`} value={o.text} disabled={locked} rows={1} onChange={(e) => set({ overlays: beat.overlays.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)) })} className={field} />
            </div>
          );
        })}

        {error && (status === "failed" || status === "refused") ? (
          <p className="flex items-start gap-1.5 px-2.5 text-[13px] leading-snug text-st-danger">
            <WarningCircle size={15} weight="fill" className="mt-px flex-none" />
            {error}
          </p>
        ) : null}

        {isClip && credits !== null && (status === "ready" || status === "failed" || status === "refused") && !locked ? (
          <div className="flex items-center gap-2 px-1 pt-1">
            {confirm ? (
              <>
                <button
                  type="button"
                  disabled={remakeBusy}
                  onClick={() => {
                    setConfirm(false);
                    onRemake();
                  }}
                  className={`flex h-8 items-center gap-1.5 rounded-lg bg-st-gold px-3 text-[13px] font-semibold text-st-ink transition-colors hover:bg-st-gold-hover disabled:opacity-50 ${focusRing}`}
                >
                  <Coins size={13} weight="fill" />
                  {credits.toLocaleString("en-US")} · make again
                </button>
                <button type="button" onClick={() => setConfirm(false)} className={`h-8 rounded-lg px-2.5 text-[13px] text-st-text-2 hover:bg-st-hover hover:text-st-text ${focusRing}`}>
                  Cancel
                </button>
              </>
            ) : (
              <button type="button" disabled={remakeBusy} onClick={() => setConfirm(true)} className={`flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] text-st-text-2 transition-colors hover:bg-st-hover hover:text-st-text disabled:opacity-50 ${focusRing}`}>
                <ArrowsClockwise size={14} weight="bold" />
                Regenerate
              </button>
            )}
          </div>
        ) : null}
      </div>
    </li>
  );
}

type CastProps = {
  cast: PlanCast;
  image: string | null;
  locked: boolean;
  onChange: (cast: PlanCast) => void;
  onPhoto: (file: File) => Promise<void>;
  /** R3 · C2: on a finished video, **Save character** puts this one in the library (D13). */
  onSave?: () => Promise<{ ok: boolean; error?: string }>;
};

export function CastCard({ cast, image, locked, onChange, onPhoto, onSave }: CastProps) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [save, setSave] = useState<{ state: "idle" | "saving" | "saved" } | { state: "error"; error: string }>({ state: cast.savedId ? "saved" : "idle" });
  return (
    <li className="flex gap-3 py-3 first:pt-0 last:pb-0">
      <div className="relative size-14 flex-none overflow-hidden rounded-xl bg-st-hover">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- R2 image, any size
          <img src={image} alt={cast.name} className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center text-st-text-3">
            <UserCircle size={26} weight="fill" />
          </span>
        )}
        {busy ? (
          <span className="absolute inset-0 grid place-items-center bg-black/60">
            <CircleNotch size={18} weight="bold" className="animate-spin text-white motion-reduce:animate-none" />
          </span>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-center justify-between gap-2 px-2.5">
          <span className="truncate text-[14px] font-semibold text-st-text">{cast.name}</span>
          {!locked ? (
            <span className="flex flex-none items-center">
              <input
                ref={input}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  setBusy(true);
                  await onPhoto(f).finally(() => setBusy(false));
                }}
              />
              <button type="button" aria-label={`Photo for ${cast.name}`} onClick={() => input.current?.click()} className={`grid size-7 place-items-center rounded-lg text-st-text-3 transition-colors hover:bg-st-hover hover:text-st-text ${focusRing}`}>
                <ImageSquare size={15} weight="fill" />
              </button>
              {cast.refs?.photo ? (
                <button
                  type="button"
                  aria-label={`Remove ${cast.name}'s photo`}
                  onClick={() => onChange({ ...cast, refs: undefined })}
                  className={`grid size-7 place-items-center rounded-lg text-st-text-3 transition-colors hover:bg-st-hover hover:text-st-text ${focusRing}`}
                >
                  <Trash size={14} weight="fill" />
                </button>
              ) : null}
            </span>
          ) : null}
        </div>
        <textarea aria-label={`${cast.name} look`} value={cast.look} disabled={locked} rows={1} onChange={(e) => onChange({ ...cast, look: e.target.value })} className={`${field} text-[13px] text-st-text-2`} />
        {onSave ? (
          <div className="flex items-center gap-2 px-2.5 pt-1 text-[12.5px]">
            {save.state === "saved" ? (
              <span className="flex items-center gap-1 text-st-text-3">
                <CheckCircle size={13} weight="fill" className="text-st-success" />
                In your characters
              </span>
            ) : (
              <button
                type="button"
                disabled={save.state === "saving"}
                onClick={async () => {
                  setSave({ state: "saving" });
                  const r = await onSave();
                  setSave(r.ok ? { state: "saved" } : { state: "error", error: r.error ?? "Couldn't save." });
                }}
                className={`flex items-center gap-1 rounded-md text-st-text-2 hover:text-st-text disabled:opacity-50 ${focusRing}`}
              >
                <UserPlus size={13} weight="fill" />
                {save.state === "saving" ? "Saving…" : "Save character"}
              </button>
            )}
            {save.state === "error" ? <span className="text-st-danger">{save.error}</span> : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}

export function Stages({ stages }: { stages: Stage[] }) {
  return (
    <ol className="flex flex-col gap-2.5">
      {stages.map((s) => (
        <li key={s.id} className="flex items-center gap-2.5 text-[14px]">
          {s.state === "done" ? (
            <CheckCircle size={17} weight="fill" className="text-st-success" />
          ) : s.state === "failed" ? (
            <XCircle size={17} weight="fill" className="text-st-danger" />
          ) : s.state === "working" ? (
            <CircleNotch size={17} weight="bold" className="animate-spin text-st-gold motion-reduce:animate-none" />
          ) : (
            <Circle size={17} weight="regular" className="text-st-text-3" />
          )}
          <span className={s.state === "waiting" || s.state === "skipped" ? "text-st-text-3" : "text-st-text"}>{s.label}</span>
          {s.total > 1 ? (
            <span className="ml-auto font-mono text-[12px] text-st-text-3">
              {s.done}/{s.total}
            </span>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
