"use client";

import { SAMPLES } from "../../landing/landing-samples";
import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Button } from "../../ui/Button";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { ChatScreen, SCREEN_HEIGHT, SCREEN_WIDTH, type ChatData } from "./ChatScreen";
import { FakeTextEditor } from "./FakeTextEditor";
import { DEFAULT_CHAT, EXAMPLE_CHATS, chatToBrief } from "./presets";
import { makeZip } from "./zip";
import { trackGoal } from "@/lib/analytics/track";
import { Check, Copy, Download, FileArchive, RotateCcw, Shuffle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

type Mode = "screen" | "bubbles";
type Stage = "plain" | "short";
type Scale = 2 | 3;
type Frame = { upTo: number; typing: boolean };
type Status =
  | { kind: "idle" }
  | { kind: "busy"; progress?: string }
  | { kind: "done"; what: "download" | "copy" | "zip" }
  | { kind: "error"; message: string };

function slug(data: ChatData): string {
  return (data.contact.trim() || "chat").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "chat";
}

/** Scales a fixed-width child to fit its container. */
function useFitScale(width: number): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.8);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setScale(Math.min(1, entry.contentRect.width / width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  return [ref, scale];
}

/** One frame per message, plus a typing frame before each of their replies when asked. */
export function stepFrames(data: ChatData, typingBeforeReplies: boolean): Frame[] {
  const frames: Frame[] = [];
  data.messages.forEach((m, i) => {
    if (typingBeforeReplies && m.from === "them") frames.push({ upTo: i, typing: true });
    frames.push({ upTo: i + 1, typing: false });
  });
  if (data.typing && data.messages.length) frames.push({ upTo: data.messages.length, typing: true });
  return frames;
}

export function FakeTextGenerator(): React.ReactElement {
  const [chat, setChat] = useState<ChatData>(DEFAULT_CHAT);
  const [mode, setMode] = useState<Mode>("screen");
  const [stage, setStage] = useState<Stage>("plain");
  const [scale, setScale] = useState<Scale>(3);
  const [upTo, setUpTo] = useState<number | null>(null); // null = all
  const [typingFrames, setTypingFrames] = useState(true);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [canCopy, setCanCopy] = useState(false);
  const [exportFrame, setExportFrame] = useState<Frame | null>(null);
  const exampleIndex = useRef(-1);
  const exportRef = useRef<HTMLDivElement>(null);
  const [fitRef, fitScale] = useFitScale(SCREEN_WIDTH);
  const [shortRef, shortScale] = useFitScale(SCREEN_WIDTH);

  useEffect(() => {
    setCanCopy(typeof ClipboardItem !== "undefined" && Boolean(navigator.clipboard?.write));
  }, []);

  useEffect(() => {
    if (status.kind !== "done") return;
    const t = window.setTimeout(() => setStatus({ kind: "idle" }), 2400);
    return () => window.clearTimeout(t);
  }, [status]);

  const total = chat.messages.length;
  const shown = upTo === null ? total : Math.min(upTo, total);

  const update = (patch: Partial<ChatData>): void => {
    setChat((c) => ({ ...c, ...patch }));
    if (patch.messages) setUpTo(null);
  };

  function nextExample(): void {
    exampleIndex.current = (exampleIndex.current + 1) % EXAMPLE_CHATS.length;
    update({ ...EXAMPLE_CHATS[exampleIndex.current], avatar: null });
  }

  async function capture(): Promise<Blob> {
    const node = exportRef.current;
    if (!node) throw new Error("Preview not ready");
    // Loaded on first export only - keeps the page's initial JS small.
    const { domToBlob } = await import("modern-screenshot");
    const blob = await domToBlob(node, { scale, type: "image/png", backgroundColor: null });
    if (!blob) throw new Error("Empty image");
    return blob;
  }

  function save(blob: Blob, name: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function download(): Promise<void> {
    setStatus({ kind: "busy" });
    try {
      save(await capture(), `text-${slug(chat)}.png`);
      setStatus({ kind: "done", what: "download" });
      trackGoal("tool_export", { tool: "fake_text_generator", mode, scale: String(scale), theme: chat.theme });
    } catch {
      setStatus({ kind: "error", message: "Couldn't create the image. Try again, or remove the contact photo." });
    }
  }

  async function copy(): Promise<void> {
    setStatus({ kind: "busy" });
    try {
      // Safari needs the ClipboardItem created synchronously with a promise.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": capture() })]);
      setStatus({ kind: "done", what: "copy" });
      trackGoal("tool_copy", { tool: "fake_text_generator" });
    } catch {
      setStatus({ kind: "error", message: "Your browser blocked copying. Use Download instead." });
    }
  }

  async function downloadSteps(): Promise<void> {
    const frames = stepFrames(chat, typingFrames);
    if (!frames.length) return;
    setStatus({ kind: "busy", progress: `0 / ${frames.length}` });
    try {
      const files: { name: string; blob: Blob }[] = [];
      for (let i = 0; i < frames.length; i++) {
        flushSync(() => setExportFrame(frames[i]));
        files.push({ name: `${String(i + 1).padStart(2, "0")}.png`, blob: await capture() });
        setStatus({ kind: "busy", progress: `${i + 1} / ${frames.length}` });
      }
      save(await makeZip(files), `text-story-${slug(chat)}.zip`);
      setStatus({ kind: "done", what: "zip" });
      trackGoal("tool_export", { tool: "fake_text_generator", mode, scale: String(scale), format: "zip", frames: String(frames.length) });
    } catch {
      setStatus({ kind: "error", message: "Couldn't create the frames. Try again, or remove the contact photo." });
    } finally {
      setExportFrame(null);
    }
  }

  const busy = status.kind === "busy";
  const outW = SCREEN_WIDTH * scale;
  const frameCount = stepFrames(chat, typingFrames).length;
  const preview = <ChatScreen data={chat} mode={mode} upTo={shown} typing={shown < total ? false : undefined} />;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-8">
      {/* Editor */}
      <section aria-labelledby="editor-heading" className="rounded-lg border border-cv-border bg-cv-bg-surface p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 id="editor-heading" className="text-section font-semibold text-cv-text-primary">
            Write the chat
          </h2>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" icon={<Shuffle />} onClick={nextExample}>
              Example
            </Button>
            <Button variant="ghost" size="sm" icon={<RotateCcw />} onClick={() => update(DEFAULT_CHAT)} aria-label="Reset to default">
              Reset
            </Button>
          </div>
        </div>
        <FakeTextEditor chat={chat} onChange={update} />
      </section>

      {/* Preview + export */}
      <section aria-labelledby="preview-heading" className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="preview-heading" className="text-section font-semibold text-cv-text-primary">
            Preview
          </h2>
          <div className="flex flex-wrap gap-2">
            <SegmentedControl<Mode>
              aria-label="Image type"
              size="sm"
              value={mode}
              onChange={setMode}
              options={[
                { value: "screen", label: "Full screen" },
                { value: "bubbles", label: "Bubbles only" },
              ]}
            />
            <SegmentedControl<Stage>
              aria-label="Preview background"
              size="sm"
              value={stage}
              onChange={setStage}
              options={[
                { value: "plain", label: "Image" },
                { value: "short", label: "In a Short" },
              ]}
            />
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-cv-border">
          {stage === "plain" ? (
            <div className={mode === "bubbles" ? "cv-checker flex justify-center p-4 sm:p-6" : "flex justify-center bg-cv-bg-deep p-4 sm:p-6"}>
              <div ref={fitRef} className="w-full max-w-[360px]">
                <div style={{ width: SCREEN_WIDTH * fitScale, height: mode === "screen" ? SCREEN_HEIGHT * fitScale : undefined }} className="mx-auto overflow-hidden rounded-md">
                  <div style={{ width: SCREEN_WIDTH, transform: `scale(${fitScale})`, transformOrigin: "top left" }}>{preview}</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex justify-center bg-cv-bg-deep p-4 sm:p-6">
              <div className="relative aspect-[9/16] w-full max-w-[300px] overflow-hidden rounded-lg border border-white/12 bg-cv-bg-card">
                {/* eslint-disable-next-line @next/next/no-img-element -- R2 poster, decorative */}
                <img src={SAMPLES.gameplay.poster} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-80" />
                {mode === "screen" ? (
                  // The screenshot sits over the top of the gameplay, the usual text-story layout.
                  <div ref={shortRef} className="absolute inset-x-[11%] top-[5%] overflow-hidden rounded-md shadow-lg">
                    <div style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT * shortScale }}>
                      <div style={{ width: SCREEN_WIDTH, transform: `scale(${shortScale})`, transformOrigin: "top left" }}>{preview}</div>
                    </div>
                  </div>
                ) : (
                  <div ref={shortRef} className="absolute inset-x-2 top-[12%]">
                    <div style={{ width: SCREEN_WIDTH, transform: `scale(${shortScale})`, transformOrigin: "top left" }}>{preview}</div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {total > 1 ? (
          <div className="flex items-center gap-3">
            <label htmlFor="ft-step" className="shrink-0 text-label font-medium text-cv-text-primary">
              Show
            </label>
            <input
              id="ft-step"
              type="range"
              min={1}
              max={total}
              value={shown}
              onChange={(e) => {
                const v = Number(e.target.value);
                setUpTo(v >= total ? null : v);
              }}
              className="min-w-0 flex-1 accent-cv-accent"
            />
            <span className="w-24 shrink-0 text-right font-mono text-caption tabular-nums text-cv-text-secondary">
              {shown} of {total}
            </span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button icon={<Download />} loading={busy && !status.progress} disabled={busy || !total} onClick={() => void download()} className="flex-1 sm:flex-none">
            Download PNG
          </Button>
          {canCopy ? (
            <Button variant="secondary" icon={<Copy />} disabled={busy || !total} onClick={() => void copy()}>
              Copy
            </Button>
          ) : null}
          <SegmentedControl<Scale>
            aria-label="Export size"
            size="sm"
            value={scale}
            onChange={setScale}
            className="ml-auto"
            options={[
              { value: 2, label: "2x" },
              { value: 3, label: "3x" },
            ]}
          />
        </div>

        <div className="flex flex-col gap-3 rounded-lg border border-cv-border bg-cv-bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-label font-semibold text-cv-text-primary">Every step, for video</p>
              <p className="mt-0.5 text-caption text-cv-text-tertiary">
                {frameCount} PNGs in a ZIP, one more message in each. Line them up in your editor.
              </p>
            </div>
            <Button variant="secondary" size="sm" icon={<FileArchive />} disabled={busy || !total} loading={busy && Boolean(status.progress)} onClick={() => void downloadSteps()}>
              {busy && status.progress ? status.progress : "Download ZIP"}
            </Button>
          </div>
          <label className="flex items-center gap-2 text-caption text-cv-text-secondary">
            <input type="checkbox" checked={typingFrames} onChange={(e) => setTypingFrames(e.target.checked)} className="size-4 accent-cv-accent" />
            Add a typing frame before each of their replies
          </label>
        </div>

        <p className="min-h-4 text-caption text-cv-text-tertiary" role="status" aria-live="polite">
          {status.kind === "done" ? (
            <span className="inline-flex items-center gap-1.5 text-cv-success">
              <Check className="size-3.5" aria-hidden />
              {status.what === "download" ? "Downloaded." : status.what === "zip" ? "ZIP downloaded." : "Copied to clipboard."}
            </span>
          ) : status.kind === "error" ? (
            <span className="text-cv-danger">{status.message}</span>
          ) : mode === "screen" ? (
            `PNG, ${outW} × ${SCREEN_HEIGHT * scale}px${scale === 3 ? " (a full 1080p vertical frame)" : ""}. Made in your browser, nothing is uploaded.`
          ) : (
            `Transparent PNG, ${outW}px wide. Made in your browser, nothing is uploaded.`
          )}
        </p>

        <div
          className="flex flex-col gap-4 rounded-lg border border-cv-gold-muted bg-cv-accent-wash p-5 sm:flex-row sm:items-center"
          onClickCapture={() => trackGoal("tool_cta_click", { tool: "fake_text_generator" })}
        >
          <div className="min-w-0 flex-1">
            <p className="text-title font-semibold text-cv-text-primary">Turn this chat into a narrated Short</p>
            <p className="mt-1 text-body text-cv-text-secondary">CreatVid tells the story with a voiceover, word-by-word captions and gameplay underneath. The chat screen isn&apos;t part of the render, so add your PNGs on top in your editor.</p>
          </div>
          <ModeGenerateButton href={`/dashboard/create/gameplay?brief=${encodeURIComponent(chatToBrief(chat))}`} size="md">
            Make the video
          </ModeGenerateButton>
        </div>
      </section>

      {/* Off-screen copy at full size, used for exports so they never depend on viewport size. */}
      <div aria-hidden className="pointer-events-none fixed left-[-10000px] top-0">
        <div ref={exportRef} style={{ width: SCREEN_WIDTH }}>
          {exportFrame ? (
            <ChatScreen data={chat} mode={mode} upTo={exportFrame.upTo} typing={exportFrame.typing} />
          ) : (
            <ChatScreen data={chat} mode={mode} upTo={shown} typing={shown < total ? false : undefined} />
          )}
        </div>
      </div>
    </div>
  );
}
