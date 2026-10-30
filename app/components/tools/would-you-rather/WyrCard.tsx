import { COMBINED_NOTCH } from "@/lib/content/video-specs";
import { WYR_CARD, WYR_COLORS, WYR_FONT, wyrFontSize, wyrOption, type WyrQuestion } from "@/lib/content/would-you-rather";
import { cn } from "@/lib/utils";

// The 9:16 "would you rather" card as HTML, laid out from the same numbers as
// the downloadable PNG (lib/tools/would-you-rather-card.ts), so what you see
// is what you download. Text sizes use container units, so the card scales to
// any width. Colors are card content, not UI, and come from WYR_COLORS.

const { frame, safe, a, b, cx, seam, label, orRadius } = WYR_CARD;
const pct = (v: number, of: number) => `${(v / of) * 100}%`;

/** The PNG's fit-to-box size (estimated), as % of card width. */
function size(text: string, box: typeof a): string {
  return `${(wyrFontSize(wyrOption(text), box) / frame.w) * 100}cqw`;
}

function Option({ text, box }: { text: string; box: typeof a }): React.ReactElement {
  return (
    <div
      className="absolute flex items-center justify-center text-center font-display font-bold"
      style={{
        left: pct(box.x, frame.w),
        top: pct(box.y, frame.h),
        width: pct(box.w, frame.w),
        height: pct(box.h, frame.h),
        fontSize: size(text, box),
        lineHeight: WYR_FONT.lineHeight,
        color: "white",
        textShadow: "0 0.4cqw 1.2cqw rgba(0,0,0,0.28)",
      }}
    >
      <span className="line-clamp-6">{wyrOption(text)}</span>
    </div>
  );
}

function rectStyle(r: { x: number; y: number; w: number; h: number }): React.CSSProperties {
  return { left: pct(r.x, frame.w), top: pct(r.y, frame.h), width: pct(r.w, frame.w), height: pct(r.h, frame.h) };
}

/** Overlay for the card-anatomy figure: what the apps cover, and the clear box the text stays in. */
function Guides(): React.ReactElement {
  const shade = "rgba(6,6,10,0.55)";
  return (
    <div className="absolute inset-0" aria-hidden>
      <div className="absolute inset-x-0 top-0" style={{ height: pct(safe.y, frame.h), background: shade }} />
      <div className="absolute inset-x-0 bottom-0" style={{ height: pct(frame.h - safe.y - safe.h, frame.h), background: shade }} />
      <div className="absolute left-0" style={{ top: pct(safe.y, frame.h), height: pct(safe.h, frame.h), width: pct(safe.x, frame.w), background: shade }} />
      <div className="absolute right-0" style={{ top: pct(safe.y, frame.h), height: pct(safe.h, frame.h), width: pct(frame.w - safe.x - safe.w, frame.w), background: shade }} />
      {COMBINED_NOTCH ? <div className="absolute" style={{ ...rectStyle(COMBINED_NOTCH), background: shade }} /> : null}
      <div className="absolute border-2 border-dashed border-cv-accent" style={rectStyle(safe)} />
    </div>
  );
}

export function WyrCard({
  question,
  className,
  label: ariaLabel,
  guides = false,
}: {
  question: WyrQuestion;
  className?: string;
  label?: string;
  /** Shade what TikTok, Reels and Shorts cover and outline the clear box. */
  guides?: boolean;
}): React.ReactElement {
  return (
    <div
      role="img"
      aria-label={ariaLabel ?? `Would you rather ${question.a}, or ${question.b}?`}
      className={cn("relative aspect-[9/16] w-full select-none overflow-hidden", className)}
      style={{ containerType: "inline-size" }}
    >
      <div className="absolute inset-x-0 top-0" style={{ height: pct(seam, frame.h), background: WYR_COLORS.a }} />
      <div className="absolute inset-x-0 bottom-0" style={{ height: pct(frame.h - seam, frame.h), background: WYR_COLORS.b }} />
      <div className="absolute left-0 flex justify-center" style={{ top: pct(label.y, frame.h), height: pct(label.h, frame.h), width: pct(cx * 2, frame.w) }}>
        <span
          className="flex h-full items-center rounded-full px-[3.3cqw] font-display font-bold"
          style={{ fontSize: `${(38 / frame.w) * 100}cqw`, color: "white", background: "rgba(0,0,0,0.22)" }}
        >
          WOULD YOU RATHER
        </span>
      </div>
      <Option text={question.a} box={a} />
      <Option text={question.b} box={b} />
      <span
        className="absolute flex items-center justify-center rounded-full font-display font-bold"
        style={{
          width: pct(orRadius * 2, frame.w),
          aspectRatio: "1",
          left: pct(cx - orRadius, frame.w),
          top: pct(seam, frame.h),
          transform: "translateY(-50%)",
          fontSize: "4.4cqw",
          background: WYR_COLORS.or,
          color: WYR_COLORS.orInk,
          boxShadow: "0 1cqw 3cqw rgba(0,0,0,0.3)",
        }}
        aria-hidden
      >
        OR
      </span>
      {guides ? <Guides /> : null}
    </div>
  );
}
