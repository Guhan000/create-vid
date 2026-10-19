"use client";

import { VOICE_DELIVERY_STYLES, type VoiceDeliveryStyle } from "@/lib/elevenlabs/delivery-style";
import { cn } from "@/lib/utils";
import { BadgeCheck, Clapperboard, Smile, Sparkles, Sun, Waves, Zap } from "lucide-react";
import { useId } from "react";

const DELIVERY_COPY: Record<VoiceDeliveryStyle, {
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  description: string;
}> = {
  auto: { icon: Sparkles, description: "Lets the voice follow the script's natural tone." },
  calm: { icon: Waves, description: "Slow, even, and soothing. Good for explainers and wellness." },
  warm: { icon: Sun, description: "Friendly and close, like talking to one person." },
  energetic: { icon: Zap, description: "Upbeat pace with lifted energy for hooks and lists." },
  dramatic: { icon: Clapperboard, description: "Big pauses and tension for stories and mysteries." },
  authoritative: { icon: BadgeCheck, description: "Confident and expert, for facts and breakdowns." },
  playful: { icon: Smile, description: "Light and cheeky, for humor and casual takes." },
};

export function VoiceDeliveryField({ value, onChange }: {
  value: VoiceDeliveryStyle;
  onChange: (style: VoiceDeliveryStyle) => void;
}): React.ReactElement {
  const labelId = useId();
  const descriptionId = useId();
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span id={labelId} className="text-label font-medium text-cv-text-primary">Voice delivery</span>
        <span className="text-caption text-cv-text-tertiary">Best-effort · depends on the voice</span>
      </div>
      <div role="group" aria-labelledby={labelId} aria-describedby={descriptionId} className="flex flex-wrap gap-2">
        {VOICE_DELIVERY_STYLES.map((option) => {
          const selected = option.id === value;
          const Icon = DELIVERY_COPY[option.id].icon;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                if (!selected) onChange(option.id);
              }}
              className={cn(
                "group inline-flex h-9 items-center gap-2 rounded-full border px-3 text-label font-medium transition-[border-color,background-color,color,box-shadow] duration-fast ease-cv",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent",
                selected
                  ? "border-cv-accent/70 bg-cv-accent/6 text-cv-text-primary shadow-[0_0_0_1px_var(--cv-gold-muted)]"
                  : "border-cv-border bg-cv-bg-card text-cv-text-secondary hover:border-cv-border-strong hover:text-cv-text-primary",
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0 transition-colors duration-fast",
                  selected ? "text-cv-accent" : "text-cv-text-tertiary group-hover:text-cv-text-secondary",
                )}
                aria-hidden
              />
              {option.label}
            </button>
          );
        })}
      </div>
      <p id={descriptionId} aria-live="polite" className="mt-2 text-caption text-cv-text-secondary">
        {DELIVERY_COPY[value].description}
      </p>
    </div>
  );
}
