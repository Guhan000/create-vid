"use client";

import { AI_REFERENCE_NAME_MAX, AI_REFERENCE_ROLES, type AiReferenceRole } from "@/lib/ai-media/images";
import { cn } from "@/lib/utils";
import { AlertCircle, ImagePlus, Loader2, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

/**
 * Image inputs for AI Film (references with a role and a name) and AI Clip
 * (start / end frame, references). Uploads go to /api/references, which
 * checks the real file type and size; the create action re-verifies every key
 * before charging. Controlled: the form owns the uploaded values, this
 * component owns in-flight uploads and reports `busy` so Generate can wait.
 */

export type UploadedImage = {
  objectKey: string;
  url: string;
  width: number;
  height: number;
};

export type ReferenceImage = UploadedImage & { role: AiReferenceRole; name: string };

const ACCEPT = "image/png,image/jpeg,image/webp";
const MAX_BYTES = 10 * 1024 * 1024;

const ROLE_LABEL: Record<AiReferenceRole, string> = { character: "Character", object: "Object", place: "Place" };
const ROLE_PLACEHOLDER: Record<AiReferenceRole, string> = {
  character: "Name, e.g. Bones the skeleton",
  object: "Name, e.g. the golden key",
  place: "Name, e.g. the old library",
};

const FIELD_CLASS =
  "w-full rounded-md border border-cv-border bg-cv-bg-deep px-3 py-2 text-label text-cv-text-primary transition-[border-color,box-shadow] duration-fast ease-cv placeholder:text-cv-text-tertiary hover:border-cv-border-strong focus:border-cv-border-strong focus:shadow-glow focus:outline-none";

const ICON_BUTTON_CLASS =
  "inline-flex size-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors duration-fast ease-cv hover:bg-black/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent";

type PendingUpload = {
  key: string;
  file: File;
  previewUrl: string;
  progress: number;
  error: string | null;
};

/** Quick checks before spending an upload; the server repeats them on the bytes. */
function precheck(file: File): string | null {
  if (!ACCEPT.split(",").includes(file.type)) return "Use a JPG, PNG or WebP image.";
  if (file.size > MAX_BYTES) return "Images must be 10 MB or smaller.";
  return null;
}

/** XHR (not fetch) so the user sees real upload progress; `signal` cancels it. */
function uploadImage(file: File, onProgress: (fraction: number) => void, signal: AbortSignal, path = "/api/references"): Promise<UploadedImage> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.onabort = () => reject(new DOMException("Upload cancelled.", "AbortError"));
    xhr.open("POST", path);
    xhr.responseType = "json";
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      const body = (xhr.response ?? {}) as Partial<UploadedImage> & { error?: string };
      if (xhr.status >= 200 && xhr.status < 300 && body.objectKey && body.url) {
        resolve({ objectKey: body.objectKey, url: body.url, width: Number(body.width) || 0, height: Number(body.height) || 0 });
      } else {
        reject(new Error(body.error || "Upload failed. Try again."));
      }
    };
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection and try again."));
    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });
}

/** Shared upload state: in-flight items with progress, errors and retry. */
function useUploads(onUploaded: (image: UploadedImage, key: string) => void, onBusyChange?: (busy: boolean) => void, path?: string) {
  const [pending, setPending] = useState<PendingUpload[]>([]);
  const onUploadedRef = useRef(onUploaded);
  useEffect(() => {
    onUploadedRef.current = onUploaded;
  });

  useEffect(() => {
    onBusyChange?.(pending.some((item) => !item.error));
  }, [pending, onBusyChange]);

  // Free local previews when the component goes away.
  const pendingRef = useRef(pending);
  useEffect(() => {
    pendingRef.current = pending;
  });
  useEffect(() => () => pendingRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl)), []);

  const controllers = useRef(new Map<string, AbortController>());
  useEffect(() => {
    const active = controllers.current;
    return () => active.forEach((controller) => controller.abort());
  }, []);

  const run = useCallback((item: PendingUpload) => {
    const patch = (next: Partial<PendingUpload>) =>
      setPending((list) => list.map((entry) => (entry.key === item.key ? { ...entry, ...next } : entry)));
    const controller = new AbortController();
    controllers.current.set(item.key, controller);
    patch({ progress: 0, error: null });
    uploadImage(item.file, (fraction) => patch({ progress: fraction }), controller.signal, path)
      .then((image) => {
        // Cancelled while the last bytes were in flight: drop the late result.
        if (controller.signal.aborted) return;
        URL.revokeObjectURL(item.previewUrl);
        setPending((list) => list.filter((entry) => entry.key !== item.key));
        onUploadedRef.current(image, item.key);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        patch({ error: error instanceof Error ? error.message : "Upload failed. Try again." });
      })
      .finally(() => {
        if (controllers.current.get(item.key) === controller) controllers.current.delete(item.key);
      });
  }, [path]);

  const start = useCallback((file: File, key: string): string | null => {
    const problem = precheck(file);
    if (problem) return problem;
    const item: PendingUpload = { key, file, previewUrl: URL.createObjectURL(file), progress: 0, error: null };
    setPending((list) => [...list, item]);
    run(item);
    return null;
  }, [run]);

  const retry = useCallback((key: string) => {
    const item = pendingRef.current.find((entry) => entry.key === key);
    if (item) run(item);
  }, [run]);

  const discard = useCallback((key: string) => {
    controllers.current.get(key)?.abort();
    controllers.current.delete(key);
    setPending((list) => {
      const item = list.find((entry) => entry.key === key);
      if (item) URL.revokeObjectURL(item.previewUrl);
      return list.filter((entry) => entry.key !== key);
    });
  }, []);

  return { pending, start, retry, discard };
}

function firstImageFile(list: FileList | null | undefined): File | null {
  if (!list) return null;
  for (const file of Array.from(list)) if (file.type.startsWith("image/")) return file;
  return list.length ? list[0] : null;
}

/**
 * Empty slot: click, drop or paste an image.
 * - "block": tall centred box
 * - "row": one short horizontal strip (AI Film reference list)
 * - "tile": a small square (AI Clip frames and references); `srLabel` names
 *   the slot for screen readers when the visible label is just "Add".
 */
function DropZone({
  label,
  hint,
  disabled,
  onFile,
  className,
  variant = "block",
  srLabel,
}: {
  label: string;
  hint: string;
  disabled?: boolean;
  onFile: (file: File) => void;
  className?: string;
  variant?: "block" | "row" | "tile";
  srLabel?: string;
}): React.ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  return (
    <div
      onDragOver={(event) => {
        if (disabled) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const file = firstImageFile(event.dataTransfer?.files);
        if (file && !disabled) onFile(file);
      }}
      onPaste={(event) => {
        const file = firstImageFile(event.clipboardData?.files);
        if (file && !disabled) {
          event.preventDefault();
          onFile(file);
        }
      }}
      className={cn("relative", className)}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "cv-hit flex size-full rounded-lg border border-dashed transition-colors duration-fast ease-cv",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
          variant === "row"
            ? "min-h-14 flex-row items-center gap-3 px-3.5 py-3 text-left"
            : variant === "tile"
              ? "flex-col items-center justify-center gap-1 p-2 text-center"
              : "min-h-32 flex-col items-center justify-center gap-1.5 px-3 py-4 text-center",
          dragging
            ? "border-cv-accent bg-cv-accent-wash text-cv-text-primary"
            : "border-cv-border-strong bg-cv-bg-card text-cv-text-secondary hover:border-cv-text-tertiary hover:text-cv-text-primary",
          disabled && "cursor-default opacity-45 hover:border-cv-border-strong hover:text-cv-text-secondary",
        )}
      >
        <ImagePlus className={cn("shrink-0", variant === "tile" ? "size-4" : "size-5")} aria-hidden />
        <span className={cn("flex min-w-0 flex-col", variant === "row" ? "gap-0.5" : "items-center gap-0.5")}>
          <span className="text-label font-medium">
            {label}
            {srLabel ? <span className="sr-only"> {srLabel}</span> : null}
          </span>
          <span className={cn("text-caption text-cv-text-tertiary", variant === "tile" && "line-clamp-3 leading-4")}>{hint}</span>
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => {
          const file = firstImageFile(event.target.files);
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </div>
  );
}

/** Image area of a filled or uploading slot. */
function SlotMedia({
  src,
  alt,
  progress,
  error,
  onRetry,
  onRemove,
  removeLabel,
  compact = false,
}: {
  src: string;
  alt: string;
  progress: number | null;
  error: string | null;
  onRetry?: () => void;
  onRemove: () => void;
  removeLabel: string;
  /** Small thumbs (72–112px): smaller remove button, progress as a percentage only. */
  compact?: boolean;
}): React.ReactElement {
  const uploading = progress !== null && !error;
  return (
    <div className="relative aspect-square overflow-hidden rounded-md bg-cv-bg-deep">
      {/* eslint-disable-next-line @next/next/no-img-element -- local preview or R2 upload, already sized */}
      <img src={src} alt={alt} className={cn("size-full object-cover", (uploading || error) && "opacity-50")} />
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        className={cn(ICON_BUTTON_CLASS, compact ? "absolute right-1 top-1 size-6 pointer-coarse:size-8" : "absolute right-1.5 top-1.5")}
      >
        <X className={compact ? "size-3.5" : "size-4"} aria-hidden />
      </button>
      {uploading ? (
        compact ? (
          <div className="absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 rounded-sm bg-black/60 px-1 py-0.5 text-caption text-white">
            <Loader2 className="size-3 shrink-0 animate-spin" aria-hidden />
            <span className="font-mono tabular-nums">{Math.round(progress * 100)}%</span>
          </div>
        ) : (
          <div className="absolute inset-x-2 bottom-2 flex items-center gap-2 rounded-sm bg-black/60 px-2 py-1 text-caption text-white">
            <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden />
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
              <span className="block h-full rounded-full bg-cv-accent transition-[width] duration-fast" style={{ width: `${Math.round(progress * 100)}%` }} />
            </span>
            <span className="font-mono tabular-nums">{Math.round(progress * 100)}%</span>
          </div>
        )
      ) : null}
      {error && onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className={cn(
            "absolute inline-flex items-center justify-center gap-1.5 rounded-sm bg-black/70 text-caption font-medium text-white hover:bg-black/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
            compact ? "inset-x-1 bottom-1 px-1 py-1" : "inset-x-2 bottom-2 px-2 py-1.5",
          )}
        >
          <RotateCcw className="size-3.5" aria-hidden />
          Retry
        </button>
      ) : null}
    </div>
  );
}

function ErrorText({ id, children }: { id?: string; children: React.ReactNode }): React.ReactElement {
  return (
    <p id={id} className="flex items-start gap-1.5 text-caption text-cv-danger">
      <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export const RIGHTS_NOTE = "Only upload images you own or have permission to use. No real people without their consent.";

/**
 * Up to `max` reference images, in one of two compact layouts:
 * - "list" (AI Film, with `withDetails`): one row per image (thumb, role,
 *   optional name) and an "Add" strip, so three references fit a half-width
 *   column at any screen size.
 * - "tiles" (AI Clip): small squares that wrap, next to the frame slots.
 * The rights note can be moved out (`rightsNote={false}`) when the caller
 * shows it once under several slot groups.
 */
export function ReferenceSlots({
  value,
  onChange,
  max = 3,
  withDetails = true,
  disabled = false,
  onBusyChange,
  label = "Reference",
  layout = "list",
  rightsNote = true,
  className,
}: {
  value: ReferenceImage[];
  onChange: (next: ReferenceImage[]) => void;
  max?: number;
  withDetails?: boolean;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
  label?: string;
  layout?: "list" | "tiles";
  rightsNote?: boolean;
  className?: string;
}): React.ReactElement {
  const statusId = useId();
  const [notice, setNotice] = useState<string | null>(null);
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  });
  const { pending, start, retry, discard } = useUploads(
    (image) => onChange([...valueRef.current, { ...image, role: "character" as const, name: "" }].slice(0, max)),
    onBusyChange,
  );
  const used = value.length + pending.length;
  const update = (index: number, patch: Partial<ReferenceImage>) =>
    onChange(value.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const onFile = (file: File) => setNotice(start(file, crypto.randomUUID()));
  const tiles = layout === "tiles";

  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <div className={tiles ? "flex flex-wrap gap-3" : "flex flex-col gap-2"}>
        {value.map((image, index) => {
          const media = (
            <SlotMedia
              src={image.url}
              alt={image.name || `${label} ${index + 1}`}
              progress={null}
              error={null}
              onRemove={() => onChange(value.filter((_, i) => i !== index))}
              removeLabel={`Remove ${label.toLowerCase()} ${index + 1}`}
              compact
            />
          );
          if (tiles) {
            return <div key={image.objectKey} className={TILE_CLASS}>{media}</div>;
          }
          return (
            <div key={image.objectKey} className="flex min-w-0 items-center gap-3 rounded-lg border border-cv-border bg-cv-bg-card p-2">
              <div className="w-18 shrink-0">{media}</div>
              {withDetails ? (
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div role="group" aria-label={`${label} ${index + 1} type`} className="flex gap-1">
                    {AI_REFERENCE_ROLES.map((role) => (
                      <button
                        key={role}
                        type="button"
                        aria-pressed={image.role === role}
                        onClick={() => update(index, { role })}
                        className={cn(
                          "cv-hit relative min-w-0 flex-1 truncate rounded-sm px-1.5 py-1 text-caption font-medium transition-colors duration-fast ease-cv",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                          image.role === role
                            ? "bg-cv-accent font-semibold text-cv-accent-ink"
                            : "bg-cv-bg-deep text-cv-text-secondary hover:text-cv-text-primary",
                        )}
                      >
                        {ROLE_LABEL[role]}
                      </button>
                    ))}
                  </div>
                  <input
                    value={image.name}
                    onChange={(event) => update(index, { name: event.target.value })}
                    maxLength={AI_REFERENCE_NAME_MAX}
                    placeholder={ROLE_PLACEHOLDER[image.role]}
                    aria-label={`${label} ${index + 1} name (optional)`}
                    className={cn(FIELD_CLASS, "py-1.5")}
                  />
                </div>
              ) : null}
            </div>
          );
        })}
        {pending.map((item) => {
          const media = (
            <SlotMedia
              src={item.previewUrl}
              alt="Uploading image"
              progress={item.progress}
              error={item.error}
              onRetry={() => retry(item.key)}
              onRemove={() => discard(item.key)}
              removeLabel={item.error ? "Discard failed upload" : "Cancel upload"}
              compact
            />
          );
          if (tiles) {
            return (
              <div key={item.key} className={cn(TILE_CLASS, "flex flex-col gap-1.5")}>
                {media}
                {item.error ? <ErrorText>{item.error}</ErrorText> : null}
              </div>
            );
          }
          return (
            <div key={item.key} className="flex min-w-0 items-center gap-3 rounded-lg border border-cv-border bg-cv-bg-card p-2">
              <div className="w-18 shrink-0">{media}</div>
              <div className="min-w-0 flex-1">
                {item.error ? <ErrorText>{item.error}</ErrorText> : <p className="text-caption text-cv-text-tertiary">Uploading…</p>}
              </div>
            </div>
          );
        })}
        {used < max ? (
          tiles ? (
            <DropZone
              variant="tile"
              label="Add"
              srLabel={`${label.toLowerCase()} image`}
              hint={`${used} / ${max}`}
              disabled={disabled}
              onFile={onFile}
              className={cn(TILE_CLASS, "aspect-square")}
            />
          ) : (
            <DropZone
              variant="row"
              label={value.length || pending.length ? `Add another (${used}/${max})` : `Add up to ${max} images`}
              hint="Drop, paste or browse · JPG, PNG, WebP"
              disabled={disabled}
              onFile={onFile}
            />
          )
        ) : null}
      </div>
      <div id={statusId} aria-live="polite" className="flex flex-col gap-1">
        {notice ? <ErrorText>{notice}</ErrorText> : null}
        {rightsNote ? <p className="text-caption text-cv-text-tertiary">{RIGHTS_NOTE}</p> : null}
      </div>
    </div>
  );
}

/** Width of a square slot in the AI Clip images row: three fit a 360px phone. */
const TILE_CLASS = "w-27 shrink-0 sm:w-28";

/** One start or end frame (AI Clip): a labelled square tile. */
export function FrameSlot({
  label,
  hint,
  value,
  onChange,
  disabled = false,
  disabledReason,
  onBusyChange,
  uploadPath,
}: {
  label: string;
  hint: string;
  value: UploadedImage | null;
  onChange: (next: UploadedImage | null) => void;
  disabled?: boolean;
  /** Shown instead of the hint when the slot can't be used with the current choices. */
  disabledReason?: string;
  onBusyChange?: (busy: boolean) => void;
  /** Upload endpoint; default /api/references (UGC product photos add ?purpose=product). */
  uploadPath?: string;
}): React.ReactElement {
  const [notice, setNotice] = useState<string | null>(null);
  const { pending, start, retry, discard } = useUploads((image) => onChange(image), onBusyChange, uploadPath);
  const item = pending[0];
  return (
    <div className={cn(TILE_CLASS, "flex flex-col gap-1.5")}>
      <span className="truncate text-caption font-medium text-cv-text-secondary">{label}</span>
      {value ? (
        <SlotMedia src={value.url} alt={label} progress={null} error={null} onRemove={() => onChange(null)} removeLabel={`Remove ${label.toLowerCase()}`} compact />
      ) : item ? (
        <>
          <SlotMedia
            src={item.previewUrl}
            alt={`Uploading ${label.toLowerCase()}`}
            progress={item.progress}
            error={item.error}
            onRetry={() => retry(item.key)}
            onRemove={() => discard(item.key)}
            removeLabel={item.error ? "Discard failed upload" : "Cancel upload"}
            compact
          />
          {item.error ? <ErrorText>{item.error}</ErrorText> : null}
        </>
      ) : (
        <DropZone
          variant="tile"
          label="Add"
          srLabel={label.toLowerCase()}
          hint={disabled && disabledReason ? disabledReason : hint}
          disabled={disabled}
          onFile={(file) => setNotice(start(file, crypto.randomUUID()))}
          className="aspect-square"
        />
      )}
      <div aria-live="polite">{notice ? <ErrorText>{notice}</ErrorText> : null}</div>
    </div>
  );
}
