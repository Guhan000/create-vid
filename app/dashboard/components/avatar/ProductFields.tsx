"use client";

import { analyzeProductPhoto, listRecentProducts } from "@/app/dashboard/create/ugc/product-actions";
import { FrameSlot, RIGHTS_NOTE, type UploadedImage } from "@/app/dashboard/components/create/ReferenceSlots";
import { ToggleRow } from "@/app/dashboard/components/create/TransitionPicker";
import { captureEvent } from "@/lib/analytics/track";
import type { ProductInteraction, ProductReferenceView } from "@/lib/ugc-product/types";
import { cn } from "@/lib/utils";
import { AlertCircle, Info, Loader2 } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

/**
 * UGC "Product" section (pipeline v2): one product photo + up to 2 extra
 * angles. Each change runs the server photo check (before any charge); the
 * result shows what we detected, any issues, and the pose the creator uses.
 * Controlled: the form owns the selection; this component owns uploads,
 * the check in flight and the recent-products list, and reports `busy` so
 * Generate waits.
 */

export type ProductPose = "auto" | ProductInteraction;

export type ProductSelection = {
  product: ProductReferenceView;
  pose: ProductPose;
  name: string;
  endCard: boolean;
  /** 3D product shots cut in while the creator talks (default on). */
  shots: boolean;
};

const UPLOAD_PATH = "/api/references?purpose=product";
const NAME_MAX = 60;

export const POSE_LABEL: Record<ProductInteraction, string> = {
  hold: "Hold it",
  hold_two_hands: "Both hands",
  table: "On a table",
  beside: "Next to it",
};
const POSES: ProductInteraction[] = ["hold", "hold_two_hands", "table", "beside"];

const FIELD_CLASS =
  "w-full rounded-md border border-cv-border bg-cv-bg-deep px-3 py-2 text-label text-cv-text-primary transition-[border-color,box-shadow] duration-fast ease-cv placeholder:text-cv-text-tertiary hover:border-cv-border-strong focus:border-cv-border-strong focus:shadow-glow focus:outline-none";

const CHIP_CLASS =
  "cv-hit relative rounded-full px-3 py-1.5 text-caption font-medium transition-colors duration-fast ease-cv focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent";

function sizeLabel(cm: number | null): string | null {
  if (!cm) return null;
  return cm >= 150 ? `~${(Math.round(cm / 10) / 10).toFixed(1).replace(/\.0$/, "")} m` : `~${Math.round(cm)} cm`;
}

/** Pose actually used: the user's pick, or the detected one for Auto. */
export function resolvedPose(selection: ProductSelection): ProductInteraction {
  return selection.pose === "auto" ? selection.product.suggestedInteraction : selection.pose;
}

export function ProductFields({
  value,
  onChange,
  onBusyChange,
}: {
  value: ProductSelection | null;
  onChange: (next: ProductSelection | null) => void;
  onBusyChange?: (busy: boolean) => void;
}): React.ReactElement {
  const nameId = useId();
  const [main, setMain] = useState<UploadedImage | null>(null);
  const [angles, setAngles] = useState<[UploadedImage | null, UploadedImage | null]>([null, null]);
  const [uploading, setUploading] = useState({ main: false, a0: false, a1: false });
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recent, setRecent] = useState<ProductReferenceView[]>([]);
  const requestRef = useRef(0);
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  });

  useEffect(() => {
    onBusyChange?.(checking || uploading.main || uploading.a0 || uploading.a1);
  }, [checking, uploading, onBusyChange]);

  useEffect(() => {
    let cancelled = false;
    void listRecentProducts().then((result) => {
      if (!cancelled && result.ok) setRecent(result.products);
    }).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const check = useCallback(async (nextMain: UploadedImage, nextAngles: Array<UploadedImage | null>) => {
    const request = ++requestRef.current;
    setChecking(true);
    setError(null);
    try {
      const previous = valueRef.current;
      const result = await analyzeProductPhoto({
        objectKey: nextMain.objectKey,
        angleKeys: nextAngles.filter((a): a is UploadedImage => Boolean(a)).map((a) => a.objectKey),
        name: previous?.name || null,
      });
      if (request !== requestRef.current) return;
      if (!result.ok) {
        setError(result.error);
        onChange(null);
        captureEvent("product_photo_checked", { ok: false, angles: nextAngles.filter(Boolean).length });
        return;
      }
      captureEvent("product_photo_checked", {
        ok: true,
        status: result.product.status,
        blocked: result.product.blocked,
        category: result.product.category ?? "unknown",
        suggested_pose: result.product.suggestedInteraction,
        issues: result.product.issues.map((issue) => issue.code).join(",") || "none",
        angles: nextAngles.filter(Boolean).length,
      });
      onChange({
        product: result.product,
        pose: previous?.pose ?? "auto",
        name: previous?.name || result.product.name,
        endCard: previous?.endCard ?? false,
        shots: previous?.shots ?? true,
      });
    } catch {
      if (request === requestRef.current) setError("Couldn't check that product photo. Try again.");
    } finally {
      if (request === requestRef.current) setChecking(false);
    }
  }, [onChange]);

  const clearAll = () => {
    requestRef.current += 1;
    setChecking(false);
    setMain(null);
    setAngles([null, null]);
    setError(null);
    onChange(null);
  };

  const setMainImage = (image: UploadedImage | null) => {
    if (!image) return clearAll();
    setMain(image);
    setAngles([null, null]);
    void check(image, []);
  };

  const setAngle = (index: 0 | 1, image: UploadedImage | null) => {
    const next: [UploadedImage | null, UploadedImage | null] = index === 0 ? [image, angles[1]] : [angles[0], image];
    setAngles(next);
    if (main) void check(main, next);
  };

  const pickRecent = (product: ProductReferenceView) => {
    requestRef.current += 1;
    setChecking(false);
    setError(null);
    setMain({ objectKey: product.objectKey, url: product.imageUrl, width: 0, height: 0 });
    setAngles([
      product.angleObjectKeys[0] ? { objectKey: product.angleObjectKeys[0], url: product.angleUrls[0], width: 0, height: 0 } : null,
      product.angleObjectKeys[1] ? { objectKey: product.angleObjectKeys[1], url: product.angleUrls[1], width: 0, height: 0 } : null,
    ]);
    onChange({ product, pose: product.interaction === product.suggestedInteraction ? "auto" : product.interaction, name: product.name, endCard: false, shots: true });
  };

  const product = value?.product ?? null;
  const blocking = product?.issues.filter((issue) => issue.severity === "blocking") ?? [];
  const warnings = product?.issues.filter((issue) => issue.severity === "warning") ?? [];
  const recentChoices = recent.filter((item) => !item.blocked).slice(0, 6);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-start gap-3">
        <FrameSlot
          label="Product photo"
          hint="Front, label visible"
          value={main}
          onChange={setMainImage}
          onBusyChange={(busy) => setUploading((s) => (s.main === busy ? s : { ...s, main: busy }))}
          uploadPath={UPLOAD_PATH}
        />
        <FrameSlot
          label="Back or side"
          hint="Optional"
          value={angles[0]}
          onChange={(image) => setAngle(0, image)}
          disabled={!main}
          disabledReason="Add the product first"
          onBusyChange={(busy) => setUploading((s) => (s.a0 === busy ? s : { ...s, a0: busy }))}
          uploadPath={UPLOAD_PATH}
        />
        <FrameSlot
          label="Another angle"
          hint="Optional"
          value={angles[1]}
          onChange={(image) => setAngle(1, image)}
          disabled={!main}
          disabledReason="Add the product first"
          onBusyChange={(busy) => setUploading((s) => (s.a1 === busy ? s : { ...s, a1: busy }))}
          uploadPath={UPLOAD_PATH}
        />
      </div>

      {!main && recentChoices.length > 0 ? (
        <div className="flex min-w-0 flex-col gap-2">
          <span className="text-caption font-medium text-cv-text-secondary">Recent products</span>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {recentChoices.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => pickRecent(item)}
                aria-label={`Use ${item.name}`}
                className="cv-hit w-18 shrink-0 overflow-hidden rounded-md border border-cv-border bg-cv-bg-card text-left transition-colors duration-fast ease-cv hover:border-cv-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- the user's own R2 upload */}
                <img src={item.imageUrl} alt="" className="aspect-square w-full object-cover" />
                <span className="block truncate px-1.5 py-1 text-caption text-cv-text-secondary">{item.name}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div aria-live="polite" className="flex flex-col gap-2">
        {checking ? (
          <p className="flex items-center gap-2 text-caption text-cv-text-tertiary">
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
            Checking your product photo…
          </p>
        ) : null}
        {error ? (
          <p className="flex items-start gap-1.5 text-caption text-cv-danger">
            <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
            <span>{error}</span>
          </p>
        ) : null}
      </div>

      {product && value ? (
        <div className="flex min-w-0 flex-col gap-4 rounded-lg border border-cv-border bg-cv-bg-card/50 p-4">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor={nameId} className="text-caption font-medium text-cv-text-secondary">Product name</label>
            <input
              id={nameId}
              value={value.name}
              maxLength={NAME_MAX}
              onChange={(event) => onChange({ ...value, name: event.target.value })}
              placeholder="e.g. Glow Daily body lotion"
              className={FIELD_CLASS}
            />
            {product.productType ? (
              <p className="text-caption text-cv-text-tertiary">
                Detected: {[product.productType, sizeLabel(product.sizeCm)].filter(Boolean).join(" · ")}
              </p>
            ) : null}
          </div>

          {blocking.length ? (
            <ul className="flex flex-col gap-1.5">
              {blocking.map((issue) => (
                <li key={issue.code} className="flex items-start gap-1.5 text-caption text-cv-danger">
                  <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
                  <span>{issue.message}</span>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <div className="flex min-w-0 flex-col gap-2">
                <span className="text-caption font-medium text-cv-text-secondary">How the creator shows it</span>
                <div role="radiogroup" aria-label="How the creator shows the product" className="flex flex-wrap gap-1.5">
                  {(["auto", ...POSES] as ProductPose[]).map((pose) => {
                    const selected = value.pose === pose;
                    return (
                      <button
                        key={pose}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onChange({ ...value, pose })}
                        className={cn(
                          CHIP_CLASS,
                          selected
                            ? "bg-cv-accent font-semibold text-cv-accent-ink"
                            : "bg-cv-bg-deep text-cv-text-secondary hover:text-cv-text-primary",
                        )}
                      >
                        {pose === "auto" ? `Auto · ${POSE_LABEL[product.suggestedInteraction]}` : POSE_LABEL[pose]}
                      </button>
                    );
                  })}
                </div>
              </div>
              {warnings.length ? (
                <ul className="flex flex-col gap-1.5">
                  {warnings.map((issue) => (
                    <li key={issue.code} className="flex items-start gap-1.5 text-caption text-cv-text-tertiary">
                      <Info className="mt-px size-3.5 shrink-0" aria-hidden />
                      <span>{issue.message}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <ToggleRow
                label="3D product shots"
                description="Short cinematic clips of your product cut in while the creator talks."
                checked={value.shots}
                onChange={(shots) => onChange({ ...value, shots })}
              />
              <ToggleRow
                label="End card"
                description="Close on your product with its name and a call to action."
                checked={value.endCard}
                onChange={(endCard) => onChange({ ...value, endCard })}
              />
            </>
          )}
        </div>
      ) : null}

      <p className="text-caption text-cv-text-tertiary">{RIGHTS_NOTE}</p>
    </div>
  );
}
