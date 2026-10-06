"use client";

import { SAMPLES } from "../../landing/landing-samples";
import { ModeGenerateButton } from "../../seo/ModeGenerateButton";
import { Button } from "../../ui/Button";
import { SegmentedControl } from "../../ui/SegmentedControl";
import { DEFAULT_POST, EXAMPLE_POSTS, postToBrief } from "./presets";
import { RedditPostCard, type RedditPostData } from "./RedditPostCard";
import { RedditPostEditor } from "./RedditPostEditor";
import { trackGoal } from "@/lib/analytics/track";
import { Check, Copy, Download, RotateCcw, Shuffle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** Export width in CSS px; the PNG is this times the chosen scale. */
const CARD_WIDTH = 560;

type Stage = "canvas" | "short";
type Scale = 1 | 2 | 3;
type Status = { kind: "idle" } | { kind: "busy" } | { kind: "done"; what: "download" | "copy" } | { kind: "error"; message: string };

function fileName(post: RedditPostData): string {
  const slug = post.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `reddit-post-${slug || "card"}.png`;
}

/** Scales a fixed-width child to fit its container (used by the 9:16 stage). */
function useFitScale(width: number): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setScale(Math.min(1, entry.contentRect.width / width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  return [ref, scale];
}

export function RedditPostGenerator(): React.ReactElement {
  const [post, setPost] = useState<RedditPostData>(DEFAULT_POST);
  const [stage, setStage] = useState<Stage>("canvas");
  const [scale, setScale] = useState<Scale>(2);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [canCopy, setCanCopy] = useState(false);
  const exampleIndex = useRef(0);
  const exportRef = useRef<HTMLDivElement>(null);
  const [fitRef, fitScale] = useFitScale(CARD_WIDTH);

  useEffect(() => {
    setCanCopy(typeof ClipboardItem !== "undefined" && Boolean(navigator.clipboard?.write));
  }, []);

  useEffect(() => {
    if (status.kind !== "done") return;
    const t = window.setTimeout(() => setStatus({ kind: "idle" }), 2200);
    return () => window.clearTimeout(t);
  }, [status]);

  const update = (patch: Partial<RedditPostData>): void => setPost((p) => ({ ...p, ...patch }));

  function nextExample(): void {
    exampleIndex.current = (exampleIndex.current + 1) % EXAMPLE_POSTS.length;
    setPost((p) => ({ ...p, ...EXAMPLE_POSTS[exampleIndex.current] }));
  }

  async function renderPng(): Promise<Blob> {
    const node = exportRef.current;
    if (!node) throw new Error("Preview not ready");
    // Loaded on first export only - keeps the page's initial JS small.
    const { domToBlob } = await import("modern-screenshot");
    const blob = await domToBlob(node, { scale, type: "image/png", backgroundColor: null });
    if (!blob) throw new Error("Empty image");
    return blob;
  }

  async function download(): Promise<void> {
    setStatus({ kind: "busy" });
    try {
      const blob = await renderPng();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName(post);
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus({ kind: "done", what: "download" });
      trackGoal("tool_export", { tool: "reddit_post_generator", scale: String(scale), theme: post.theme });
    } catch {
      setStatus({ kind: "error", message: "Couldn't create the image. Try again, or remove the avatar." });
    }
  }

  async function copy(): Promise<void> {
    setStatus({ kind: "busy" });
    try {
      // Safari needs the ClipboardItem created synchronously with a promise.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": renderPng() })]);
      setStatus({ kind: "done", what: "copy" });
      trackGoal("tool_copy", { tool: "reddit_post_generator" });
    } catch {
      setStatus({ kind: "error", message: "Your browser blocked copying. Use Download instead." });
    }
  }

  const busy = status.kind === "busy";
  const brief = postToBrief(post);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-8">
      {/* Editor */}
      <section aria-labelledby="editor-heading" className="rounded-lg border border-cv-border bg-cv-bg-surface p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 id="editor-heading" className="text-section font-semibold text-cv-text-primary">
            Edit post
          </h2>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" icon={<Shuffle />} onClick={nextExample}>
              Example
            </Button>
            <Button variant="ghost" size="sm" icon={<RotateCcw />} onClick={() => setPost(DEFAULT_POST)} aria-label="Reset to default">
              Reset
            </Button>
          </div>
        </div>
        <RedditPostEditor post={post} onChange={update} />
      </section>

      {/* Preview + export */}
      <section aria-labelledby="preview-heading" className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="preview-heading" className="text-section font-semibold text-cv-text-primary">
            Preview
          </h2>
          <SegmentedControl<Stage>
            aria-label="Preview background"
            size="sm"
            value={stage}
            onChange={setStage}
            options={[
              { value: "canvas", label: "Transparent" },
              { value: "short", label: "In a Short" },
            ]}
          />
        </div>

        <div className="overflow-hidden rounded-lg border border-cv-border">
          {stage === "canvas" ? (
            <div className="cv-checker flex min-h-[340px] items-center justify-center p-4 sm:p-8">
              <RedditPostCard post={post} width={CARD_WIDTH} />
            </div>
          ) : (
            <div className="flex justify-center bg-cv-bg-deep p-4 sm:p-6">
              <div className="relative aspect-[9/16] w-full max-w-[300px] overflow-hidden rounded-lg border border-white/12 bg-cv-bg-card">
                {/* eslint-disable-next-line @next/next/no-img-element -- R2 poster, decorative */}
                <img src={SAMPLES.gameplay.poster} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-80" />
                <div ref={fitRef} className="absolute inset-x-3 top-[22%]">
                  <div style={{ width: CARD_WIDTH, transform: `scale(${fitScale})`, transformOrigin: "top left" }}>
                    <RedditPostCard post={post} width={CARD_WIDTH} />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button icon={<Download />} loading={busy} onClick={() => void download()} className="flex-1 sm:flex-none">
            Download PNG
          </Button>
          {canCopy ? (
            <Button variant="secondary" icon={<Copy />} disabled={busy} onClick={() => void copy()}>
              Copy image
            </Button>
          ) : null}
          <SegmentedControl<Scale>
            aria-label="Export size"
            size="sm"
            value={scale}
            onChange={setScale}
            className="ml-auto"
            options={[
              { value: 1, label: "1x" },
              { value: 2, label: "2x" },
              { value: 3, label: "3x" },
            ]}
          />
        </div>
        <p className="min-h-4 text-caption text-cv-text-tertiary" role="status" aria-live="polite">
          {status.kind === "done" ? (
            <span className="inline-flex items-center gap-1.5 text-cv-success">
              <Check className="size-3.5" aria-hidden />
              {status.what === "download" ? "Downloaded." : "Copied to clipboard."}
            </span>
          ) : status.kind === "error" ? (
            <span className="text-cv-danger">{status.message}</span>
          ) : (
            `Transparent PNG, ${CARD_WIDTH * scale}px wide. Made in your browser, nothing is uploaded.`
          )}
        </p>

        <div
          className="flex flex-col gap-4 rounded-lg border border-cv-gold-muted bg-cv-accent-wash p-5 sm:flex-row sm:items-center"
          onClickCapture={() => trackGoal("tool_cta_click", { tool: "reddit_post_generator" })}
        >
          <div className="min-w-0 flex-1">
            <p className="text-title font-semibold text-cv-text-primary">Turn this post into a video</p>
            <p className="mt-1 text-body text-cv-text-secondary">
              CreatVid writes the story, adds the voice, captions and gameplay. Ready to post in a couple of minutes.
            </p>
          </div>
          <ModeGenerateButton href={`/dashboard/create/gameplay?brief=${encodeURIComponent(brief)}`} size="md">
            Make the video
          </ModeGenerateButton>
        </div>
      </section>

      {/* Off-screen copy at full width, used for the PNG so the export never depends on viewport size. */}
      <div aria-hidden className="pointer-events-none fixed left-[-10000px] top-0">
        <div ref={exportRef} style={{ width: CARD_WIDTH, padding: 0, background: "transparent" }}>
          <RedditPostCard post={post} width={CARD_WIDTH} />
        </div>
      </div>
    </div>
  );
}
