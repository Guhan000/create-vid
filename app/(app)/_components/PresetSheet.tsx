"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { CaretDown, Check, CircleNotch, ImageSquare, MagicWand, X } from "@phosphor-icons/react";
import { STUDIO_ASPECTS, STUDIO_CAPTIONS, STUDIO_LENGTHS, STUDIO_LOOKS, STUDIO_TIERS, STUDIO_VISUALS, tierUnlocked, type StudioAspect, type StudioCaption, type StudioLength, type StudioLook, type StudioTier, type StudioVisuals } from "@/lib/studio/catalog";
import type { CreateBrief } from "@/lib/studio/make";
import type { StudioPreset } from "@/lib/studio/presets";
import { sheetPrefill } from "@/lib/studio/remix";
import type { RemixSeed } from "@/lib/studio/share";
import { createEpisodeAction } from "../make/actions";
import { OptionMenu } from "./OptionMenu";
import { PresetCover } from "./PresetCard";
import { btnGhost, btnPrimary, focusRing as focus } from "./ui";
import { uploadStudioImage } from "./upload";

const field = `w-full rounded-xl border border-st-line bg-st-surface px-3 py-2.5 text-[14px] text-st-text transition-colors placeholder:text-st-text-3 hover:border-st-line-strong ${focus}`;
const pill = `flex h-8 items-center gap-1.5 rounded-lg border border-st-line bg-st-hover px-2.5 text-[13px] text-st-text transition-colors duration-150 hover:border-st-line-strong hover:bg-st-active data-[state=open]:bg-st-active ${focus}`;

type Settings = { look: StudioLook; length: StudioLength; aspect: StudioAspect; tier: StudioTier; captionStyle: StudioCaption; visuals: StudioVisuals; music: boolean };

function Pill<T extends string>({ label, value, options, onChange, locked }: { label: string; value: T; options: readonly { id: T; label: string; hint?: string }[]; onChange: (v: T) => void; locked?: (id: T) => boolean }) {
  return (
    <OptionMenu label={label} value={value} options={options} onChange={onChange} locked={locked}>
      <button type="button" className={pill}>
        <span className="text-st-text-3">{label}</span>
        {options.find((o) => o.id === value)?.label ?? value}
        <CaretDown size={11} weight="bold" className="text-st-text-3" />
      </button>
    </OptionMenu>
  );
}

/**
 * A preset's sheet (R2b · B3): its fields, the photo with the consent box
 * (D12), the main settings folded under "Settings", and **Make it**, which
 * opens the Plan screen (D9). Only settings the user changes are sent; the
 * server fills the rest from the preset.
 */
export function PresetSheet({ preset, planId, credits, onClose, seed = null }: { preset: StudioPreset; planId: string | null; credits: number | null; onClose: () => void; /** R4 · W3: "Make one like this" from a shared video of this preset. */ seed?: RemixSeed | null }) {
  const router = useRouter();
  const d = preset.defaults;
  const [prefill] = useState(() => (seed ? sheetPrefill(preset, seed, planId) : null));
  const [text, setText] = useState(prefill?.text ?? "");
  const [chips, setChips] = useState<Record<string, string>>(() => prefill?.chips ?? Object.fromEntries(preset.inputs.flatMap((i) => (i.kind === "chips" ? [[i.id, i.default]] : []))));
  const [photo, setPhoto] = useState<{ url: string; key?: string } | null>(null);
  const [consent, setConsent] = useState(false);
  const [settings, setSettings] = useState<Settings>(prefill?.settings ?? { look: d.look, length: d.length, aspect: d.aspect, tier: tierUnlocked(d.tier, planId) ? d.tier : "better", captionStyle: d.captionStyle, visuals: d.visuals, music: true });
  // The shared video's settings are sent as if picked, so the new video matches it.
  const [touched, setTouched] = useState<Partial<Settings>>(prefill?.settings ?? {});
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const photoUrl = photo?.url;
  useEffect(() => () => (photoUrl ? URL.revokeObjectURL(photoUrl) : undefined), [photoUrl]);

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => {
    setSettings((s) => ({ ...s, [k]: v }));
    setTouched((t) => ({ ...t, [k]: v }));
  };

  function pickPhoto(files: FileList | null) {
    const file = files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    const local = { url: URL.createObjectURL(file) };
    setPhoto(local);
    setConsent(false);
    setNote(null);
    uploadStudioImage(file)
      .then((up) => setPhoto((p) => (p?.url === local.url ? { ...p, key: up.key } : p)))
      .catch((err: unknown) => {
        setPhoto(null);
        setNote(err instanceof Error ? err.message : "Couldn't upload that image.");
      });
  }

  const photoInput = preset.inputs.find((i) => i.kind === "photo");
  const textInput = preset.inputs.find((i) => i.kind === "text");
  const uploading = Boolean(photo && !photo.key);

  async function make() {
    if (busy || uploading) return;
    setBusy(true);
    setNote(null);
    const brief: Partial<CreateBrief> = {
      presetId: preset.id,
      presetInputs: { text, ...chips, ...(photo?.key ? { photo: photo.key, consent } : {}) },
      ...touched,
    };
    const r = await createEpisodeAction(brief);
    if (!r.ok) {
      setBusy(false);
      setNote(r.error);
      return;
    }
    router.push(`/make/${r.id}`);
  }

  const tierInfo = STUDIO_TIERS.find((t) => t.id === settings.tier) ?? STUDIO_TIERS[1];
  const fellBack = d.tier !== settings.tier && !touched.tier;

  return (
    <Dialog.Root open onOpenChange={(o) => !o && !busy && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 data-[state=open]:animate-[st-fade_0.2s_ease-out]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="st-pop studio-root fixed inset-x-0 bottom-0 z-50 flex max-h-[94dvh] flex-col overflow-hidden rounded-t-2xl border border-st-line bg-st-elevated shadow-[0_24px_64px_rgba(0,0,0,0.6)] md:inset-auto md:left-1/2 md:top-1/2 md:max-h-[min(90dvh,760px)] md:w-[min(96vw,560px)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl"
        >
          <div className="flex flex-none items-center gap-3.5 border-b border-st-line p-4">
            <span className="block h-[72px] w-[54px] flex-none overflow-hidden rounded-lg border border-st-line">
              <PresetCover preset={preset} compact className="size-full" />
            </span>
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-[16px] font-semibold">{preset.name}</Dialog.Title>
              <p className="text-[13px] text-st-text-2">{preset.line}</p>
            </div>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" disabled={busy} className={`${btnGhost} size-9 px-0`}>
                <X size={16} weight="bold" />
              </button>
            </Dialog.Close>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
            {prefill ? (
              <p className="flex items-center gap-2 text-[13px] text-st-text-2">
                <MagicWand size={15} weight="fill" className="flex-none text-st-gold" />
                {prefill.text ? "Copied from a shared video, with its idea. Change anything you like." : "Settings copied from a shared video. Add your own twist."}
              </p>
            ) : null}
            {preset.inputs.map((input) => {
              if (input.kind === "text") {
                return (
                  <label key={input.id} className="flex flex-col gap-1.5">
                    <span className="text-[13px] text-st-text-2">{input.label}</span>
                    <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={input.max} rows={3} placeholder={input.example} className={`${field} resize-none`} />
                  </label>
                );
              }
              if (input.kind === "chips") {
                return (
                  <div key={input.id} className="flex flex-col gap-1.5">
                    <span className="text-[13px] text-st-text-2">{input.label}</span>
                    <div role="radiogroup" aria-label={input.label} className="flex flex-wrap gap-2">
                      {input.options.map((o) => {
                        const on = chips[input.id] === o.id;
                        return (
                          <button key={o.id} type="button" role="radio" aria-checked={on} onClick={() => setChips((c) => ({ ...c, [input.id]: o.id }))} className={`${pill} ${on ? "border-st-gold/60 bg-st-active" : ""}`}>
                            {on ? <Check size={12} weight="bold" className="text-st-gold" /> : null}
                            {o.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              }
              return (
                <div key={input.id} className="flex flex-col gap-2">
                  <span className="text-[13px] text-st-text-2">{input.label}</span>
                  <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pickPhoto(e.target.files)} />
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => fileRef.current?.click()} className={`grid size-[72px] flex-none place-items-center overflow-hidden rounded-xl border border-dashed border-st-line-strong bg-st-surface text-st-text-3 transition-colors hover:text-st-text ${focus}`} aria-label={photo ? "Change the photo" : "Add a photo"}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the user's own upload */}
                      {photo ? <img src={photo.url} alt="" className="size-full object-cover" /> : <ImageSquare size={24} weight="fill" />}
                    </button>
                    <div className="flex min-w-0 flex-col gap-1 text-[12.5px] text-st-text-3">
                      <span>{uploading ? "Uploading…" : photo ? "Photo added" : input.hint}</span>
                      {photo ? (
                        <button type="button" onClick={() => { setPhoto(null); setConsent(false); }} className={`self-start text-st-text-2 underline-offset-2 hover:underline ${focus}`}>
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                  {photo ? (
                    <label className="flex items-start gap-2.5 text-[13px] text-st-text">
                      <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 flex-none accent-st-gold" />
                      {input.consent}
                    </label>
                  ) : null}
                </div>
              );
            })}

            <div className="border-t border-st-line pt-4">
              <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`flex w-full items-center justify-between rounded-lg text-[13px] text-st-text-2 hover:text-st-text ${focus}`}>
                <span>Settings</span>
                <span className="flex items-center gap-1.5 text-st-text-3">
                  {[STUDIO_LOOKS.find((l) => l.id === settings.look)?.label, `${settings.length}s`, settings.aspect, tierInfo.label].join(" · ")}
                  <CaretDown size={12} weight="bold" className={open ? "rotate-180" : ""} />
                </span>
              </button>
              {open ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Pill label="Look" value={settings.look} options={STUDIO_LOOKS} onChange={(v) => set("look", v)} />
                  <Pill label="Length" value={settings.length} options={STUDIO_LENGTHS.filter((l) => l.id !== "long")} onChange={(v) => set("length", v)} />
                  <Pill label="Shape" value={settings.aspect} options={STUDIO_ASPECTS} onChange={(v) => set("aspect", v)} />
                  <Pill label="Model" value={settings.tier} options={STUDIO_TIERS.map((t) => ({ id: t.id, label: t.label, hint: t.model }))} onChange={(v) => set("tier", v)} locked={(t) => !tierUnlocked(t, planId)} />
                  <Pill label="Captions" value={settings.captionStyle} options={STUDIO_CAPTIONS} onChange={(v) => set("captionStyle", v)} />
                  <Pill label="Visuals" value={settings.visuals} options={STUDIO_VISUALS} onChange={(v) => set("visuals", v)} />
                  <Pill label="Music" value={settings.music ? "on" : "off"} options={[{ id: "on", label: "On" }, { id: "off", label: "Off" }]} onChange={(v) => set("music", v === "on")} />
                </div>
              ) : null}
              {fellBack ? <p className="mt-2 text-[12.5px] text-st-text-3">This preset uses Best on the Pro plan. You&apos;ll get Better.</p> : null}
            </div>
          </div>

          <div className="flex flex-none flex-wrap items-center justify-between gap-3 border-t border-st-line px-4 py-3">
            <p role="status" className={`min-w-0 flex-1 text-[13px] ${note ? "text-st-danger" : "text-st-text-2"}`}>
              {note ?? (credits !== null ? `From ${credits.toLocaleString("en-US")} credits. You'll see the plan first.` : "You'll see the plan and its credits first.")}
            </p>
            <button type="button" onClick={() => void make()} disabled={busy || uploading || (textInput?.required && !text.trim()) || (photoInput?.required && !photo) || Boolean(photo && !consent)} className={btnPrimary}>
              {busy ? <CircleNotch size={16} weight="bold" className="animate-spin motion-reduce:animate-none" /> : <MagicWand size={16} weight="fill" />}
              Make it
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
