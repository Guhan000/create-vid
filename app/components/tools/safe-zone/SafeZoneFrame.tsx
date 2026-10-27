import { FRAME, GRID_CROP, safeRectForView, zonesForView, type Rect, type SafeViewId } from "@/lib/content/video-specs";
import { cn } from "@/lib/utils";

// A 9:16 frame with one app's covered bands (or all three apps' combined)
// drawn over whatever is passed as children. Positions are percentages of
// the 1080x1920 frame, so it scales to any width. No hooks: the checker,
// its preview card and the blog figures all share it.

const pct = (n: number, of: number): string => `${(n / of) * 100}%`;

export function rectStyle(r: Rect): React.CSSProperties {
  return { left: pct(r.x, FRAME.w), top: pct(r.y, FRAME.h), width: pct(r.w, FRAME.w), height: pct(r.h, FRAME.h) };
}

export function SafeZoneFrame({
  view,
  labels = true,
  gridCrop = false,
  dim = true,
  className,
  children,
}: {
  view: SafeViewId;
  /** Name each band (hidden on small frames). */
  labels?: boolean;
  /** Outline the 3:4 crop Instagram's profile grid shows. */
  gridCrop?: boolean;
  /** Shade the covered bands. */
  dim?: boolean;
  className?: string;
  children?: React.ReactNode;
}): React.ReactElement {
  const zones = zonesForView(view);
  const safe = safeRectForView(view);
  return (
    <div className={cn("relative aspect-[9/16] w-full overflow-hidden rounded-lg border border-cv-border-strong bg-cv-bg-deep [container-type:inline-size]", className)}>
      {children}
      {dim
        ? zones.map((z, i) => (
            <div
              key={`${z.kind}-${i}`}
              className="pointer-events-none absolute bg-cv-danger/25 ring-1 ring-inset ring-cv-danger/40"
              style={rectStyle(z)}
              aria-hidden
            >
              {labels && (z.kind === "top" || z.kind === "bottom") ? (
                <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 truncate px-2 text-center font-mono text-[max(12px,3.2cqw)] font-semibold uppercase tracking-[0.06em] text-cv-text-primary [text-shadow:0_1px_2px_rgb(0_0_0/0.8)]">
                  {z.label} · {Math.round(z.h)}
                </span>
              ) : null}
            </div>
          ))
        : null}
      <div className="pointer-events-none absolute border-2 border-dashed border-cv-accent" style={rectStyle(safe)} aria-hidden />
      {gridCrop ? (
        <div className="pointer-events-none absolute border-2 border-cv-text-primary/80" style={rectStyle(GRID_CROP)} aria-hidden>
          <span className="absolute left-1 top-1 rounded-xs bg-cv-bg-deep/80 px-1.5 py-0.5 font-mono text-[max(12px,3cqw)] text-cv-text-primary">3:4 grid crop</span>
        </div>
      ) : null}
    </div>
  );
}
