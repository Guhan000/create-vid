"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { Archive, ArrowCounterClockwise, CircleNotch, DotsThree, ImageSquare, PencilSimple, Play, Plus, Stop, UserCircle, WarningCircle, X } from "@phosphor-icons/react";
import { menuPanel } from "../../_components/OptionMenu";
import { btnGhost, btnPrimary, btnSecondary, focusRing as focus } from "../../_components/ui";
import { uploadStudioImage } from "../../_components/upload";
import { archiveCharacterAction, createCharacterAction, regenerateCharacterAction, updateCharacterAction } from "./actions";

export type CharacterCard = {
  id: string;
  name: string;
  look: string;
  voiceId: string | null;
  voiceName: string | null;
  faceUrl: string | null;
  sampleUrl: string | null;
  status: "ready" | "making" | "failed";
  error: string | null;
  usedIn: number;
  archived: boolean;
  source: "upload" | "generated" | "from_video";
};
export type VoiceChoice = { id: string; name: string; hint: string; previewUrl: string };
/** Credits for a new character: from photos or a description, with or without a voice. */
export type CharacterPrices = { photosVoice: number; photos: number; lookVoice: number; look: number };

const field = `w-full rounded-xl border border-st-line bg-st-surface px-3 py-2.5 text-[14px] text-st-text transition-colors placeholder:text-st-text-3 hover:border-st-line-strong ${focus}`;
const CONSENT = "This is me, or I have this person's permission.";

/** One audio player for the page: playing a voice stops the one before. */
function usePlayer() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  useEffect(() => () => audio.current?.pause(), []);
  const toggle = (url: string) => {
    if (playing === url) {
      audio.current?.pause();
      setPlaying(null);
      return;
    }
    audio.current?.pause();
    const a = new Audio(url);
    a.onended = () => setPlaying(null);
    audio.current = a;
    setPlaying(url);
    void a.play().catch(() => setPlaying(null));
  };
  return { playing, toggle };
}

function VoicePicker({ voices, value, onChange, player }: { voices: VoiceChoice[]; value: string | null; onChange: (id: string | null) => void; player: ReturnType<typeof usePlayer> }) {
  if (!voices.length) return <p className="text-[13px] text-st-text-3">No voices to pick from yet. The character can get one later.</p>;
  return (
    <ul role="radiogroup" aria-label="Voice" className="flex max-h-[220px] flex-col gap-1 overflow-y-auto rounded-xl border border-st-line bg-st-surface p-1">
      {voices.map((v) => {
        const on = v.id === value;
        return (
          <li key={v.id} className={`flex items-center gap-2 rounded-lg pr-1 ${on ? "bg-st-active" : "hover:bg-st-hover"}`}>
            <button type="button" role="radio" aria-checked={on} onClick={() => onChange(on ? null : v.id)} className={`flex min-w-0 flex-1 flex-col items-start rounded-lg px-2.5 py-1.5 text-left ${focus}`}>
              <span className={`text-[13.5px] ${on ? "text-st-text" : "text-st-text-2"}`}>{v.name}</span>
              {v.hint ? <span className="text-[12px] capitalize text-st-text-3">{v.hint}</span> : null}
            </button>
            <button type="button" aria-label={`Play ${v.name}`} onClick={() => player.toggle(v.previewUrl)} className={`grid size-8 flex-none place-items-center rounded-lg text-st-text-2 hover:bg-st-hover hover:text-st-text ${focus}`}>
              {player.playing === v.previewUrl ? <Stop size={14} weight="fill" /> : <Play size={14} weight="fill" />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** New character (photos or a description, and a voice), or edit one (name, look, voice). */
function CharacterSheet({ editing, voices, prices, onClose }: { editing: CharacterCard | null; voices: VoiceChoice[]; prices: CharacterPrices; onClose: () => void }) {
  const router = useRouter();
  const player = usePlayer();
  const [name, setName] = useState(editing?.name ?? "");
  const [look, setLook] = useState(editing?.look ?? "");
  const [voiceId, setVoiceId] = useState<string | null>(editing?.voiceId ?? null);
  const [photos, setPhotos] = useState<{ url: string; key?: string }[]>([]);
  const [consent, setConsent] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const uploading = photos.some((p) => !p.key);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  function addPhotos(files: FileList | null) {
    for (const file of Array.from(files ?? []).filter((f) => f.type.startsWith("image/")).slice(0, 4 - photos.length)) {
      const url = URL.createObjectURL(file);
      urls.current.push(url);
      setPhotos((p) => [...p, { url }]);
      setConsent(false);
      uploadStudioImage(file)
        .then((up) => setPhotos((p) => p.map((x) => (x.url === url ? { ...x, key: up.key } : x))))
        .catch((err: unknown) => {
          setPhotos((p) => p.filter((x) => x.url !== url));
          setNote(err instanceof Error ? err.message : "Couldn't upload that image.");
        });
    }
  }

  const price = editing ? null : photos.length ? (voiceId ? prices.photosVoice : prices.photos) : voiceId ? prices.lookVoice : prices.look;
  const lookChanged = editing ? look.trim() !== editing.look : false;
  const voiceChanged = editing ? voiceId !== editing.voiceId : false;

  function submit() {
    setNote(null);
    start(async () => {
      const r = editing
        ? await updateCharacterAction(editing.id, { name, look, voiceId })
        : await createCharacterAction({ name, look, voiceId, photos: photos.flatMap((p) => (p.key ? [p.key] : [])), consent });
      if (!r.ok) {
        setNote(r.error);
        return;
      }
      router.refresh();
      onClose();
    });
  }

  return (
    <Dialog.Root open onOpenChange={(o) => !o && !pending && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 data-[state=open]:animate-[st-fade_0.2s_ease-out]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="st-pop studio-root fixed inset-x-0 bottom-0 z-50 flex max-h-[94dvh] flex-col overflow-hidden rounded-t-2xl border border-st-line bg-st-elevated shadow-[0_24px_64px_rgba(0,0,0,0.6)] md:inset-auto md:left-1/2 md:top-1/2 md:max-h-[min(90dvh,760px)] md:w-[min(96vw,540px)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl"
        >
          <div className="flex h-14 flex-none items-center justify-between border-b border-st-line px-4">
            <Dialog.Title className="text-[16px] font-semibold">{editing ? `Edit ${editing.name}` : "New character"}</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" disabled={pending} className={`${btnGhost} size-9 px-0`}>
                <X size={16} weight="bold" />
              </button>
            </Dialog.Close>
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] text-st-text-2">Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Mia" className={field} />
            </label>
            {!editing ? (
              <div className="flex flex-col gap-2">
                <span className="text-[13px] text-st-text-2">Photos (1 to 4), or describe the look below</span>
                <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
                <div className="flex flex-wrap gap-2">
                  {photos.map((p) => (
                    <span key={p.url} className="relative size-[64px] overflow-hidden rounded-xl border border-st-line">
                      {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the user's own upload */}
                      <img src={p.url} alt="" className="size-full object-cover" />
                      {!p.key ? <CircleNotch size={16} weight="bold" className="absolute inset-0 m-auto animate-spin text-white motion-reduce:animate-none" /> : null}
                      <button type="button" aria-label="Remove photo" onClick={() => { setPhotos((x) => x.filter((y) => y.url !== p.url)); setConsent(false); }} className={`absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-black/70 text-white ${focus}`}>
                        <X size={10} weight="bold" />
                      </button>
                    </span>
                  ))}
                  {photos.length < 4 ? (
                    <button type="button" onClick={() => fileRef.current?.click()} aria-label="Add photos" className={`grid size-[64px] place-items-center rounded-xl border border-dashed border-st-line-strong bg-st-surface text-st-text-3 hover:text-st-text ${focus}`}>
                      <ImageSquare size={22} weight="fill" />
                    </button>
                  ) : null}
                </div>
                {photos.length ? (
                  <label className="flex items-start gap-2.5 text-[13px] text-st-text">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 flex-none accent-st-gold" />
                    {CONSENT}
                  </label>
                ) : null}
              </div>
            ) : null}
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] text-st-text-2">{photos.length ? "Anything to add about the look (optional)" : "Look"}</span>
              <textarea value={look} onChange={(e) => setLook(e.target.value)} maxLength={400} rows={3} placeholder="28, short black bob, yellow raincoat, warm smile" className={`${field} resize-none`} />
            </label>
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] text-st-text-2">Voice</span>
              <VoicePicker voices={voices} value={voiceId} onChange={setVoiceId} player={player} />
            </div>
          </div>
          <div className="flex flex-none flex-wrap items-center justify-between gap-3 border-t border-st-line px-4 py-3">
            <p role="status" className={`min-w-0 flex-1 text-[13px] ${note ? "text-st-danger" : "text-st-text-2"}`}>
              {note ??
                (price !== null
                  ? `Makes a headshot, a full-body picture${voiceId ? " and a voice sample" : ""} for ${price} credits.`
                  : lookChanged || voiceChanged
                    ? `A new ${[lookChanged ? "look" : "", voiceChanged ? "voice" : ""].filter(Boolean).join(" and ")} is made again, for credits.`
                    : "Changes to the name are free.")}
            </p>
            <button type="button" onClick={submit} disabled={pending || uploading || !name.trim() || (!editing && !photos.length && !look.trim()) || (photos.length > 0 && !consent)} className={btnPrimary}>
              {pending ? <CircleNotch size={16} weight="bold" className="animate-spin motion-reduce:animate-none" /> : null}
              {editing ? "Save" : "Make character"}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Card({ c, index, onEdit, player }: { c: CharacterCard; index: number; onEdit: () => void; player: ReturnType<typeof usePlayer> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState<string | null>(null);
  const act = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) setNote(r.error ?? "Something went wrong.");
      else router.refresh();
    });
  return (
    <li style={{ "--i": index } as React.CSSProperties} className="st-rise flex flex-col gap-2.5">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-st-line bg-st-elevated">
        {/* eslint-disable-next-line @next/next/no-img-element -- R2 media, sized by the card */}
        {c.faceUrl ? <img src={c.faceUrl} alt={c.name} className="size-full object-cover" /> : <UserCircle size={56} weight="fill" className="absolute inset-0 m-auto text-st-text-3" />}
        {c.status === "making" ? (
          <span className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-1.5 rounded-lg bg-black/70 py-1.5 text-[12.5px] text-white">
            <CircleNotch size={13} weight="bold" className="animate-spin motion-reduce:animate-none" />
            Making…
          </span>
        ) : null}
        <Menu.Root>
          <Menu.Trigger asChild>
            <button type="button" aria-label={`${c.name} options`} disabled={pending} className={`absolute right-2 top-2 grid size-8 place-items-center rounded-lg bg-black/60 text-white hover:bg-black/80 ${focus}`}>
              {pending ? <CircleNotch size={14} weight="bold" className="animate-spin motion-reduce:animate-none" /> : <DotsThree size={18} weight="bold" />}
            </button>
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Content align="end" sideOffset={6} className={menuPanel}>
              {!c.archived ? (
                <>
                  <Menu.Item disabled={c.status === "making"} onSelect={onEdit} className="flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-st-text-2 outline-none data-[disabled]:opacity-45 data-[highlighted]:bg-st-hover">
                    <PencilSimple size={15} weight="fill" /> Edit
                  </Menu.Item>
                  <Menu.Item disabled={c.status === "making"} onSelect={() => act(() => regenerateCharacterAction(c.id))} className="flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-st-text-2 outline-none data-[disabled]:opacity-45 data-[highlighted]:bg-st-hover">
                    <ArrowCounterClockwise size={15} weight="fill" /> Make again
                  </Menu.Item>
                </>
              ) : null}
              <Menu.Item onSelect={() => act(() => archiveCharacterAction(c.id, !c.archived))} className="flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-st-text-2 outline-none data-[highlighted]:bg-st-hover">
                <Archive size={15} weight="fill" /> {c.archived ? "Restore" : "Archive"}
              </Menu.Item>
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
      </div>
      <div className="flex items-start justify-between gap-2 px-0.5">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-[14px] text-st-text">{c.name}</span>
          <span className="truncate text-[12.5px] text-st-text-3">
            {[c.voiceName ?? "No voice", `used in ${c.usedIn} video${c.usedIn === 1 ? "" : "s"}`].join(" · ")}
          </span>
        </div>
        {c.sampleUrl ? (
          <button type="button" aria-label={`Play ${c.name}'s voice`} onClick={() => player.toggle(c.sampleUrl!)} className={`grid size-8 flex-none place-items-center rounded-lg border border-st-line bg-st-hover text-st-text-2 hover:text-st-text ${focus}`}>
            {player.playing === c.sampleUrl ? <Stop size={13} weight="fill" /> : <Play size={13} weight="fill" />}
          </button>
        ) : null}
      </div>
      {c.status === "failed" || note ? (
        <p className="flex items-start gap-1.5 px-0.5 text-[12.5px] text-st-danger">
          <WarningCircle size={14} weight="fill" className="mt-px flex-none" />
          {note ?? c.error ?? "Not made. Try Make again."}
        </p>
      ) : null}
    </li>
  );
}

/** The Library's Characters tab (R3 · C2). */
export function CharactersView({ characters, archived, voices, prices, showArchived }: { characters: CharacterCard[]; archived: number; voices: VoiceChoice[]; prices: CharacterPrices; showArchived: boolean }) {
  const router = useRouter();
  const player = usePlayer();
  const [sheet, setSheet] = useState<{ editing: CharacterCard | null } | null>(null);
  const making = characters.some((c) => c.status === "making");
  // While a character is being made, check back every few seconds.
  useEffect(() => {
    if (!making) return;
    const t = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(t);
  }, [making, router]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] text-st-text-2">{showArchived ? "Archived characters." : "Your cast, ready for any video. Pick them with the Cast pill."}</p>
        <div className="flex gap-2">
          {archived || showArchived ? (
            <Link href={showArchived ? "/library?tab=characters" : "/library?tab=characters&archived=1"} className={btnGhost}>
              {showArchived ? "Back" : `Archived (${archived})`}
            </Link>
          ) : null}
          {!showArchived ? (
            <button type="button" onClick={() => setSheet({ editing: null })} className={btnSecondary}>
              <Plus size={16} weight="bold" />
              New character
            </button>
          ) : null}
        </div>
      </div>
      {characters.length ? (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
          {characters.map((c, i) => (
            <Card key={c.id} c={c} index={i} player={player} onEdit={() => setSheet({ editing: c })} />
          ))}
        </ul>
      ) : (
        <p className="py-10 text-center text-[14px] text-st-text-3">{showArchived ? "Nothing archived." : "No characters yet. Make one, or save one from a finished video."}</p>
      )}
      {sheet ? <CharacterSheet key={sheet.editing?.id ?? "new"} editing={sheet.editing} voices={voices} prices={prices} onClose={() => setSheet(null)} /> : null}
    </div>
  );
}
