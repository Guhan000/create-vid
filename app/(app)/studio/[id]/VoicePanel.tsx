"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, CircleNotch, Microphone, Play, Stop } from "@phosphor-icons/react";
import type { EdlAudio } from "@/lib/engine/edl-types";
import { mainTrack } from "@/lib/studio/timeline-edit";
import { cn } from "@/lib/utils";
import { btnGhost, btnPrimary, btnSecondary, focusRing } from "../../_components/ui";
import { remakeWithLineAction, revoiceAction, revoicePriceAction, voicesAction } from "../actions";
import { PanelSection, useEditor } from "./context";
import { clock } from "./playhead";
import { field } from "./TextPanel";

type Voice = { id: string; name: string; hint: string; previewUrl: string };
type Pending = { lines: { id: string; text: string }[]; voiceId?: string; credits: number; label: string };

/** "Re-voice … for N credits", then the call. Shared by one line, all changed lines and a new narrator. */
function useRevoice() {
  const { tl, view, balance, setBalance, refreshBeats } = useEditor();
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ask = async (lines: { id: string; text: string }[], label: string, voiceId?: string) => {
    setError(null);
    const r = await revoicePriceAction(lines.map((l) => l.text));
    if (!r.ok) return setError(r.error);
    setPending({ lines, voiceId, credits: r.credits, label });
  };
  const go = async () => {
    if (!pending) return;
    setBusy(true);
    setError(null);
    if (!(await tl.flush())) {
      setBusy(false);
      return setError("Save didn't finish. Try again in a moment.");
    }
    const r = await revoiceAction(view.episode.id, { lines: pending.lines, voiceId: pending.voiceId, baseVersion: tl.version() });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    tl.adopt(r.edl, r.version);
    if (balance !== null) setBalance(Math.max(0, balance - r.credits));
    setPending(null);
    void refreshBeats();
  };
  const short = balance !== null && pending !== null && balance < pending.credits;
  const confirm = pending ? (
    <div className="flex flex-col gap-2 rounded-lg border border-st-line p-2.5 text-[12.5px] text-st-text-2">
      <span>
        {pending.label} for <b className="font-mono text-st-text">{pending.credits.toLocaleString("en-US")}</b> credits. The captions for {pending.lines.length === 1 ? "it" : "them"} are made again.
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
        <button type="button" disabled={busy || short} onClick={() => void go()} className={cn(btnPrimary, "h-8 px-3 text-[13px]")}>
          {busy ? <CircleNotch size={14} weight="bold" className="animate-spin" /> : null}
          Re-voice
        </button>
        <button type="button" disabled={busy} onClick={() => setPending(null)} className={cn(btnGhost, "h-8 px-3 text-[13px]")}>
          Cancel
        </button>
      </div>
    </div>
  ) : null;
  return { ask, confirm, error, pending };
}

function NarrationLine({ a, n, draft, setDraft, onRevoice }: { a: EdlAudio; n: number | null; draft: string; setDraft: (t: string) => void; onRevoice: () => void }) {
  const { playhead } = useEditor();
  const changed = draft.trim() !== (a.text ?? "").trim() && draft.trim().length > 0;
  return (
    <li className="flex flex-col gap-1.5 rounded-xl p-2 hover:bg-st-hover">
      <button type="button" onClick={() => playhead.seekSeconds(a.from)} className={`flex items-center gap-2 text-left text-[12px] text-st-text-3 ${focusRing}`}>
        {n !== null ? `Clip ${n + 1}` : "Narration"}
        <span className="ml-auto font-mono">{clock(a.from)}</span>
      </button>
      <textarea aria-label="Narration words" value={draft} maxLength={1000} rows={2} onChange={(e) => setDraft(e.target.value)} className={cn(field, "resize-y")} />
      {changed ? (
        <div className="flex gap-2">
          <button type="button" onClick={onRevoice} className={cn(btnSecondary, "h-8 px-3 text-[12.5px]")}>
            <Microphone size={14} weight="fill" className="text-st-gold" />
            Re-voice
          </button>
          <button type="button" onClick={() => setDraft(a.text ?? "")} className={cn(btnGhost, "h-8 px-3 text-[12.5px]")}>
            Undo change
          </button>
        </div>
      ) : null}
    </li>
  );
}

function CharacterLine({ beatId, index, speaker, text, clipN, credits }: { beatId: string; index: number; speaker: string; text: string; clipN: number | null; credits: number | null }) {
  const { tl, view, balance, startRun, run } = useEditor();
  const [draft, setDraft] = useState(text);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = draft.trim() !== text.trim() && draft.trim().length > 0;
  const short = balance !== null && credits !== null && balance < credits;
  const go = async () => {
    setBusy(true);
    setError(null);
    if (!(await tl.flush())) {
      setBusy(false);
      return setError("Save didn't finish. Try again in a moment.");
    }
    const r = await remakeWithLineAction(view.episode.id, beatId, index, draft);
    setBusy(false);
    setConfirm(false);
    if (!r.ok) return setError(r.error);
    tl.lock("A clip is being made. Edits open when it's done.");
    startRun(r.runId, "remake", `Making clip ${clipN !== null ? clipN + 1 : ""} again with the new line`.replace("  ", " "));
  };
  return (
    <li className="flex flex-col gap-1.5 rounded-xl p-2 hover:bg-st-hover">
      <span className="text-[12px] text-st-text-3">
        {speaker}
        {clipN !== null ? ` · Clip ${clipN + 1}` : ""}
      </span>
      <textarea aria-label={`${speaker}'s line`} value={draft} maxLength={300} rows={2} onChange={(e) => setDraft(e.target.value)} className={cn(field, "resize-y")} />
      {changed && credits !== null && !confirm ? (
        <button type="button" disabled={Boolean(run && run.state === "running")} onClick={() => setConfirm(true)} className={cn(btnSecondary, "h-8 w-fit px-3 text-[12.5px]")}>
          Remake clip with this line
        </button>
      ) : null}
      {changed && credits === null ? <p className="text-[12px] text-st-text-3">This clip can&apos;t be made again here.</p> : null}
      {confirm && credits !== null ? (
        <div className="flex flex-col gap-2 rounded-lg border border-st-line p-2.5 text-[12.5px] text-st-text-2">
          <span>
            The clip is made again with the new line for <b className="font-mono text-st-text">{credits.toLocaleString("en-US")}</b> credits, so the mouth matches the words. Your edits stay.
          </span>
          {short ? <span className="text-st-danger">You have {balance?.toLocaleString("en-US")} credits.</span> : null}
          <div className="flex gap-2">
            <button type="button" disabled={busy || short} onClick={() => void go()} className={cn(btnPrimary, "h-8 px-3 text-[13px]")}>
              {busy ? <CircleNotch size={14} weight="bold" className="animate-spin" /> : null}
              Remake clip
            </button>
            <button type="button" onClick={() => setConfirm(false)} className={cn(btnGhost, "h-8 px-3 text-[13px]")}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
      {error ? <p role="alert" className="text-[12.5px] text-st-danger">{error}</p> : null}
    </li>
  );
}

/** Voice (E7): narration lines with Re-voice, the narrator voice, and characters' lines. */
export function VoicePanel() {
  const { tl, view } = useEditor();
  const edl = tl.edl;
  const items = mainTrack(edl);
  const clipIndex = (id?: string) => (id ? items.findIndex((i) => i.id === id) : -1);
  const narration = edl.audio.filter((a) => a.kind === "narration").sort((a, b) => a.from - b.from);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const draftOf = (a: EdlAudio) => drafts[a.id] ?? a.text ?? "";
  const changed = narration.filter((a) => draftOf(a).trim() && draftOf(a).trim() !== (a.text ?? "").trim());
  const rv = useRevoice();

  const [voices, setVoices] = useState<Voice[] | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const current = narration.find((a) => a.voiceId)?.voiceId ?? view.narratorVoiceId;
  useEffect(() => {
    let live = true;
    void voicesAction().then((r) => live && r.ok && setVoices(r.voices));
    return () => {
      live = false;
      audio.current?.pause();
    };
  }, []);
  const preview = (v: Voice) => {
    audio.current?.pause();
    if (playing === v.id) return setPlaying(null);
    const a = new Audio(v.previewUrl);
    audio.current = a;
    a.onended = () => setPlaying(null);
    void a.play().catch(() => setPlaying(null));
    setPlaying(v.id);
  };

  const characterLines = view.beats.flatMap((b) => b.lines.map((l, i) => ({ beatId: b.id, index: i, speaker: l.speaker, text: l.text, credits: b.source === "ai_video" ? b.remakeCredits : null })));

  return (
    <>
      <PanelSection title="Narration" aside={changed.length > 1 ? <button type="button" onClick={() => void rv.ask(changed.map((a) => ({ id: a.id, text: draftOf(a).trim() })), `Re-voice ${changed.length} lines`)} className="text-[12.5px] text-st-gold hover:underline">Re-voice all changed</button> : null}>
        {rv.confirm}
        {rv.error ? <p role="alert" className="text-[12.5px] text-st-danger">{rv.error}</p> : null}
        {narration.length ? (
          <ul className="flex flex-col gap-1">
            {narration.map((a) => {
              const n = clipIndex(a.clipId);
              return (
                <NarrationLine
                  key={`${a.id}:${a.text ?? ""}`}
                  a={a}
                  n={n >= 0 ? n : null}
                  draft={draftOf(a)}
                  setDraft={(t) => setDrafts((d) => ({ ...d, [a.id]: t }))}
                  onRevoice={() => void rv.ask([{ id: a.id, text: draftOf(a).trim() }], "Re-voice this line")}
                />
              );
            })}
          </ul>
        ) : (
          <p className="text-[13px] text-st-text-3">This video has no narration.</p>
        )}
      </PanelSection>

      {narration.length ? (
        <PanelSection title="Narrator voice">
          <p className="text-[12px] text-st-text-3">A new voice re-voices every line. The price shows before anything is spent.</p>
          {!voices ? <CircleNotch size={16} weight="bold" className="animate-spin text-st-text-3" /> : null}
          <ul className="flex flex-col gap-0.5">
            {voices?.map((v) => {
              const on = v.id === current;
              return (
                <li key={v.id} className={`flex items-center gap-2 rounded-lg px-1 py-1 ${on ? "bg-st-active" : "hover:bg-st-hover"}`}>
                  <button type="button" aria-label={playing === v.id ? `Stop ${v.name}` : `Play ${v.name}`} onClick={() => preview(v)} className={cn(btnGhost, "size-8 flex-none px-0")}>
                    {playing === v.id ? <Stop size={14} weight="fill" /> : <Play size={14} weight="fill" />}
                  </button>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[13.5px] text-st-text">{v.name}</span>
                    <span className="truncate text-[11.5px] text-st-text-3">{v.hint}</span>
                  </span>
                  {on ? (
                    <Check size={15} weight="bold" className="mr-2 text-st-gold" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => void rv.ask(narration.map((a) => ({ id: a.id, text: draftOf(a).trim() || a.text || "" })).filter((l) => l.text), `Re-voice every line as ${v.name}`, v.id)}
                      className={cn(btnGhost, "h-8 px-2 text-[12.5px]")}
                    >
                      Use
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </PanelSection>
      ) : null}

      {characterLines.length ? (
        <PanelSection title="Characters' lines">
          <p className="text-[12px] text-st-text-3">A new line means the clip is made again, so the mouth matches the words.</p>
          <ul className="flex flex-col gap-1">
            {characterLines.map((l) => {
              const n = items.findIndex((it) => it.clip?.beatId === l.beatId);
              return <CharacterLine key={`${l.beatId}-${l.index}-${l.text}`} {...l} clipN={n >= 0 ? n : null} />;
            })}
          </ul>
        </PanelSection>
      ) : null}
    </>
  );
}
