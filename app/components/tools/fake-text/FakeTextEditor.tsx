"use client";

import { Switch } from "../reddit-post/RedditPostEditor";
import { Button } from "../../ui/Button";
import { Field } from "../../ui/Field";
import { Input, Textarea } from "../../ui/Input";
import { SegmentedControl } from "../../ui/SegmentedControl";
import type { BubbleColor, ChatData, ChatMessage, ChatTheme, Receipt, Sender } from "./ChatScreen";
import { MAX_MESSAGES, MAX_MESSAGE_CHARS, MAX_SCRIPT_CHARS, messageId, parseScript, toScript } from "./presets";
import { cn } from "@/lib/utils";
import { ArrowDown, ArrowUp, ClipboardPaste, ImageUp, Plus, Trash2, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

const iconBtn =
  "inline-flex size-8 shrink-0 items-center justify-center rounded-md text-cv-text-tertiary transition-colors duration-fast hover:bg-cv-bg-elevated hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent disabled:pointer-events-none disabled:opacity-40";

function MessageRow({
  msg,
  index,
  total,
  contact,
  onChange,
  onMove,
  onRemove,
}: {
  msg: ChatMessage;
  index: number;
  total: number;
  contact: string;
  onChange: (patch: Partial<ChatMessage>) => void;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
}): React.ReactElement {
  const mine = msg.from === "me";
  const them = contact.trim() || "Them";
  const textRef = useRef<HTMLTextAreaElement>(null);

  // Grow with the text, and again when the column width changes.
  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const fit = (): void => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight + 2}px`;
    };
    fit();
    let width = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === width) return; // our own height change, not a new width
      width = el.clientWidth;
      fit();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [msg.text]);
  return (
    <li className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-x-2 gap-y-1 py-3 sm:grid-cols-[5rem_minmax(0,1fr)_auto]">
      <button
        type="button"
        onClick={() => onChange({ from: mine ? "them" : "me" })}
        aria-label={`Sent by ${mine ? "you" : them}. Switch sender`}
        title="Switch sender"
        className={cn(
          "mt-1 h-7 w-full truncate rounded-full border px-2 text-caption font-semibold transition-colors pointer-coarse:h-9 duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
          mine ? "border-cv-gold-muted bg-cv-accent-wash text-cv-text-primary" : "border-cv-border-strong bg-cv-bg-elevated text-cv-text-secondary",
        )}
      >
        {mine ? "Me" : them}
      </button>
      <Textarea
        ref={textRef}
        aria-label={`Message ${index + 1}`}
        rows={1}
        value={msg.text}
        maxLength={MAX_MESSAGE_CHARS}
        onChange={(e) => onChange({ text: e.target.value })}
        className="min-h-9 resize-none overflow-hidden px-3 py-1.5"
      />
      <div className="col-start-2 flex justify-end sm:col-start-auto">
        <button type="button" className={iconBtn} aria-label="Move up" disabled={index === 0} onClick={() => onMove(-1)}>
          <ArrowUp className="size-4" aria-hidden />
        </button>
        <button type="button" className={iconBtn} aria-label="Move down" disabled={index === total - 1} onClick={() => onMove(1)}>
          <ArrowDown className="size-4" aria-hidden />
        </button>
        <button type="button" className={iconBtn} aria-label="Delete message" onClick={onRemove}>
          <Trash2 className="size-4" aria-hidden />
        </button>
      </div>
    </li>
  );
}

export function FakeTextEditor({ chat, onChange }: { chat: ChatData; onChange: (patch: Partial<ChatData>) => void }): React.ReactElement {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [scriptOpen, setScriptOpen] = useState(false);
  const [script, setScript] = useState("");
  const [scriptError, setScriptError] = useState<string | null>(null);

  const messages = chat.messages;
  const full = messages.length >= MAX_MESSAGES;
  const setMessages = (next: ChatMessage[]): void => onChange({ messages: next });

  function pickAvatar(file: File | undefined): void {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setAvatarError("Pick an image file (PNG, JPG or WebP).");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError("Image is over 2 MB. Try a smaller one.");
      return;
    }
    setAvatarError(null);
    const reader = new FileReader();
    reader.onload = () => onChange({ avatar: typeof reader.result === "string" ? reader.result : null });
    reader.readAsDataURL(file);
  }

  function add(from: Sender): void {
    if (full) return;
    setMessages([...messages, { id: messageId(), from, text: "" }]);
  }

  function move(index: number, delta: -1 | 1): void {
    const to = index + delta;
    if (to < 0 || to >= messages.length) return;
    const next = [...messages];
    [next[index], next[to]] = [next[to], next[index]];
    setMessages(next);
  }

  function openScript(): void {
    setScript(toScript(chat));
    setScriptError(null);
    setScriptOpen(true);
  }

  function applyScript(): void {
    const parsed = parseScript(script);
    if (!parsed.messages.length) {
      setScriptError("No messages found. Put one message per line, like \"Me: hey\" or \"Sam: hi\".");
      return;
    }
    onChange({ messages: parsed.messages, ...(parsed.contact ? { contact: parsed.contact } : {}) });
    setScriptOpen(false);
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Contact */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field id={`${id}-contact`} label="Contact name">
          <Input id={`${id}-contact`} value={chat.contact} maxLength={30} onChange={(e) => onChange({ contact: e.target.value })} placeholder="Mom" autoComplete="off" />
        </Field>
        <Field id={`${id}-avatar`} label="Contact photo" optional error={avatarError}>
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              id={`${id}-avatar`}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="sr-only"
              onChange={(e) => {
                pickAvatar(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex h-10 min-w-0 flex-1 items-center gap-2 rounded-md border border-dashed border-cv-border-strong bg-cv-bg-deep px-3 text-body text-cv-text-secondary transition-colors duration-fast hover:border-cv-text-tertiary hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
            >
              <ImageUp className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{chat.avatar ? "Change photo" : "Initials (or upload)"}</span>
            </button>
            {chat.avatar ? (
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => onChange({ avatar: null })}
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-md border border-cv-border text-cv-text-tertiary transition-colors hover:bg-cv-bg-elevated hover:text-cv-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
              >
                <X className="size-4" aria-hidden />
              </button>
            ) : null}
          </div>
        </Field>
      </div>

      {/* Messages */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <span className="text-label font-medium text-cv-text-primary">
            Messages <span className="font-normal text-cv-text-tertiary">({messages.length}/{MAX_MESSAGES})</span>
          </span>
          <Button variant="ghost" size="sm" icon={<ClipboardPaste />} onClick={() => (scriptOpen ? setScriptOpen(false) : openScript())} aria-expanded={scriptOpen}>
            {scriptOpen ? "Close script" : "Paste a script"}
          </Button>
        </div>

        {scriptOpen ? (
          <div className="flex flex-col gap-3 rounded-md border border-cv-border bg-cv-bg-deep p-4">
            <Field
              id={`${id}-script`}
              label="Script"
              hint="One message per line. Start with “Me:” for your messages and the other person's name for theirs."
              error={scriptError}
            >
              <Textarea
                id={`${id}-script`}
                rows={8}
                value={script}
                maxLength={MAX_SCRIPT_CHARS}
                onChange={(e) => setScript(e.target.value)}
                placeholder={"Sam: are you up\nMe: it's 3am\nSam: look outside"}
                className="font-mono text-label"
                spellCheck={false}
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={applyScript}>
                Replace messages
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setScriptOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : null}

        <ol className="divide-y divide-cv-border border-y border-cv-border">
          {messages.map((m, i) => (
            <MessageRow
              key={m.id}
              msg={m}
              index={i}
              total={messages.length}
              contact={chat.contact}
              onChange={(patch) => setMessages(messages.map((x) => (x.id === m.id ? { ...x, ...patch } : x)))}
              onMove={(d) => move(i, d)}
              onRemove={() => setMessages(messages.filter((x) => x.id !== m.id))}
            />
          ))}
        </ol>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button variant="secondary" size="sm" icon={<Plus />} disabled={full} onClick={() => add("them")}>
            {chat.contact.trim() || "Them"}
          </Button>
          <Button variant="secondary" size="sm" icon={<Plus />} disabled={full} onClick={() => add("me")}>
            Me
          </Button>
        </div>
      </div>

      {/* Look */}
      <div className="flex flex-col gap-4 border-t border-cv-border pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-label font-medium text-cv-text-primary">Theme</span>
          <SegmentedControl<ChatTheme>
            aria-label="Theme"
            size="sm"
            value={chat.theme}
            onChange={(theme) => onChange({ theme })}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-label font-medium text-cv-text-primary">Your bubbles</span>
          <SegmentedControl<BubbleColor>
            aria-label="Your bubble color"
            size="sm"
            value={chat.myColor}
            onChange={(myColor) => onChange({ myColor })}
            options={[
              { value: "blue", label: "Blue" },
              { value: "green", label: "Green (SMS)" },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-label font-medium text-cv-text-primary">Under your last message</span>
          <SegmentedControl<Receipt>
            aria-label="Receipt under your last message"
            size="sm"
            value={chat.receipt}
            onChange={(receipt) => onChange({ receipt })}
            options={[
              { value: "none", label: "Nothing" },
              { value: "delivered", label: "Delivered" },
              { value: "read", label: "Read" },
            ]}
          />
        </div>
        <Switch id={`${id}-typing`} label={`${chat.contact.trim() || "They"} is typing`} checked={chat.typing} onChange={(typing) => onChange({ typing })} />
      </div>

      {/* Details */}
      <div className="grid grid-cols-2 gap-4 border-t border-cv-border pt-5 sm:grid-cols-4">
        <Field id={`${id}-day`} label="Date line" className="col-span-2">
          <Input id={`${id}-day`} value={chat.dayLabel} maxLength={30} onChange={(e) => onChange({ dayLabel: e.target.value })} placeholder="Today 9:38 PM" />
        </Field>
        <Field id={`${id}-read`} label="Read at" className="col-span-2">
          <Input
            id={`${id}-read`}
            value={chat.receiptTime}
            maxLength={12}
            disabled={chat.receipt !== "read"}
            onChange={(e) => onChange({ receiptTime: e.target.value })}
            placeholder="9:40 PM"
          />
        </Field>
        <Field id={`${id}-clock`} label="Clock" className="col-span-1">
          <Input id={`${id}-clock`} value={chat.clock} maxLength={5} onChange={(e) => onChange({ clock: e.target.value })} placeholder="9:41" className="font-mono" />
        </Field>
        <Field id={`${id}-battery`} label="Battery %" className="col-span-1">
          <Input
            id={`${id}-battery`}
            type="number"
            inputMode="numeric"
            min={1}
            max={100}
            value={chat.battery}
            onChange={(e) => onChange({ battery: Math.min(100, Math.max(1, Number(e.target.value) || 1)) })}
            className="font-mono tabular-nums"
          />
        </Field>
      </div>
    </div>
  );
}
