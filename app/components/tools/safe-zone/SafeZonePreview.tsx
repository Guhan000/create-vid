import { SafeZoneFrame, rectStyle } from "./SafeZoneFrame";
import { ELEMENT_PRESETS, SAFE_PLATFORMS, hitsFor, zonesFor } from "@/lib/content/video-specs";
import { cn } from "@/lib/utils";

// Static snapshot of the checker for /tools cards and blog embeds: the
// combined zones, the default caption line (covered on all three) and a
// title block (clear on all three). Same zone math as the tool.

const BOXES = [ELEMENT_PRESETS.find((p) => p.id === "title")!, ELEMENT_PRESETS.find((p) => p.id === "caption")!];

export function SafeZonePreview(): React.ReactElement {
  return (
    <div className="flex w-full max-w-[400px] items-center gap-5" aria-hidden>
      <div className="relative w-[136px] shrink-0">
        <SafeZoneFrame view="all" labels={false} className="bg-gradient-to-b from-cv-bg-elevated to-cv-bg-deep">
          {BOXES.map((b) => {
            const clear = SAFE_PLATFORMS.every((p) => hitsFor(b.rect, zonesFor(p)).length === 0);
            return <span key={b.id} className={cn("absolute rounded-xs border-2", clear ? "border-cv-success bg-cv-success/20" : "border-cv-danger bg-cv-danger/25")} style={rectStyle(b.rect)} />;
          })}
        </SafeZoneFrame>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <span className="font-mono text-caption uppercase tracking-[0.08em] text-cv-text-tertiary">1080 × 1920 · 3 apps</span>
        {BOXES.map((b) => {
          const covered = SAFE_PLATFORMS.filter((p) => hitsFor(b.rect, zonesFor(p)).length > 0).length;
          return (
            <div key={b.id} className="flex flex-col gap-0.5 border-t border-cv-border pt-2">
              <span className="text-body font-semibold text-cv-text-primary">{b.label}</span>
              <span className={cn("text-caption", covered ? "text-cv-danger" : "text-cv-success")}>{covered ? `Covered on ${covered} of 3` : "Clear on all three"}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
