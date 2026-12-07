"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowSquareOut, Check, CircleNotch, Copy, ShareNetwork } from "@phosphor-icons/react";
import type { ShareState } from "@/lib/studio/share";
import { cn } from "@/lib/utils";
import { shareSeriesAction, shareVideoAction } from "../studio/actions";
import { btnGhost, btnSecondary, focusRing } from "./ui";

const noop = () => () => {};
/** The site's origin, read in the browser (the server renders the path alone). */
function useOrigin(): string {
  return useSyncExternalStore(noop, () => window.location.origin, () => "");
}

export const shareHref = (kind: "video" | "series", slug: string) => `/${kind === "video" ? "v" : "s"}/${slug}`;

function Toggle({ on, busy, onChange, label }: { on: boolean; busy: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={busy}
      onClick={() => onChange(!on)}
      className={`relative h-5 w-9 flex-none rounded-full transition-colors disabled:opacity-60 ${focusRing} ${on ? "bg-st-gold" : "bg-st-active"}`}
    >
      <span className={`absolute top-0.5 size-4 rounded-full transition-[left] ${on ? "left-[18px] bg-st-ink" : "left-0.5 bg-st-text-3"}`} />
    </button>
  );
}

/**
 * Share (R4 · W2): the switch, the link with Copy, and for a video Share my
 * idea (W-D3). Every change is saved right away on the server.
 */
export function SharePanel({ kind, id, value, onChange }: { kind: "video" | "series"; id: string; value: ShareState; onChange: (s: ShareState) => void }) {
  const origin = useOrigin();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const path = value.slug ? shareHref(kind, value.slug) : null;
  const url = path ? `${origin}${path}` : "";

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  const change = async (patch: { shared?: boolean; idea?: boolean }) => {
    setBusy(true);
    setError(null);
    const r = kind === "video" ? await shareVideoAction(id, patch) : await shareSeriesAction(id, Boolean(patch.shared));
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onChange(r.share);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      field.current?.select();
      setError("Copy didn't work here. The link is selected, so copy it yourself.");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <ShareNetwork size={18} weight="fill" className="mt-0.5 flex-none text-st-gold" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[13.5px] text-st-text">{kind === "video" ? "Share this video" : "Share this series"}</span>
          <span className="text-[12px] leading-snug text-st-text-3">
            {kind === "video" ? "Anyone with the link can watch it. Turn this off and the link stops working." : "Anyone with the link can watch the finished episodes, in order."}
          </span>
        </div>
        {busy ? <CircleNotch size={15} weight="bold" className="mt-0.5 animate-spin text-st-text-3" /> : null}
        <Toggle label={kind === "video" ? "Share this video" : "Share this series"} on={value.shared} busy={busy} onChange={(v) => void change({ shared: v })} />
      </div>

      {value.shared && path ? (
        <div className="flex flex-col gap-2">
          <input
            ref={field}
            readOnly
            aria-label="Share link"
            value={url || path}
            onFocus={(e) => e.target.select()}
            className={`h-9 w-full truncate rounded-lg border border-st-line bg-st-hover px-2.5 font-mono text-[12px] text-st-text-2 outline-none ${focusRing}`}
          />
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => void copy()} className={cn(btnSecondary, "h-9 flex-1 px-3 text-[13px]")}>
              {copied ? <Check size={15} weight="bold" className="text-st-success" /> : <Copy size={15} weight="fill" />}
              {copied ? "Copied" : "Copy link"}
            </button>
            <a href={path} target="_blank" rel="noreferrer" className={cn(btnGhost, "h-9 flex-none px-3 text-[13px]")}>
              <ArrowSquareOut size={15} weight="fill" />
              Open
            </a>
          </div>
        </div>
      ) : null}

      {kind === "video" ? (
        <label className={`flex cursor-pointer items-start gap-2.5 text-[13px] font-normal tracking-normal text-st-text ${busy ? "opacity-60" : ""}`}>
          <input type="checkbox" checked={value.idea} disabled={busy} onChange={(e) => void change({ idea: e.target.checked })} className="mt-0.5 accent-[var(--st-gold)]" />
          <span className="flex flex-col gap-0.5">
            Share my idea
            <span className="text-[12px] leading-snug text-st-text-3">Make one like this copies your idea too. When off, it copies only the settings.</span>
          </span>
        </label>
      ) : null}

      {error ? (
        <p role="alert" className="text-[12.5px] text-st-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** A Share button with the panel in a popover (editor top bar, Make page, Library, series page). */
export function ShareButton({
  kind,
  id,
  initial,
  value: controlled,
  onChange,
  align = "right",
  className,
  wrapClassName,
  label = "Share",
}: {
  kind: "video" | "series";
  id: string;
  /** Uncontrolled: the state when the page loaded. */
  initial?: ShareState;
  /** Controlled (the editor keeps it in its view). */
  value?: ShareState;
  onChange?: (s: ShareState) => void;
  align?: "left" | "right";
  className?: string;
  /** Classes for the wrapper (e.g. flex-1 in a row of buttons). */
  wrapClassName?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  // Where the popover sits, relative to the button: on the preferred side, kept inside the window.
  const [left, setLeft] = useState(0);
  const [local, setLocal] = useState<ShareState>(initial ?? { slug: null, shared: false, idea: false });
  const value = controlled ?? local;
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={box} className={cn("relative", wrapClassName)}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          const r = box.current?.getBoundingClientRect();
          if (r && !open) {
            const w = Math.min(340, window.innerWidth - 32);
            const want = align === "right" ? r.right - w : r.left;
            setLeft(Math.min(Math.max(16, want), window.innerWidth - 16 - w) - r.left);
          }
          setOpen((o) => !o);
        }}
        className={cn(btnSecondary, className)}
      >
        <ShareNetwork size={16} weight="fill" className={value.shared ? "text-st-gold" : undefined} />
        {label}
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label={kind === "video" ? "Share this video" : "Share this series"}
          style={{ left }}
          className="st-pop absolute top-full z-[40] mt-2 w-[min(340px,calc(100vw-2rem))] rounded-xl border border-st-line bg-st-elevated p-4 shadow-[0_20px_48px_rgba(0,0,0,0.55)]"
        >
          <SharePanel
            kind={kind}
            id={id}
            value={value}
            onChange={(s) => {
              setLocal(s);
              onChange?.(s);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
