"use client";

import { VOICE_DELIVERY_STYLES, type VoiceDeliveryStyle } from "@/lib/elevenlabs/delivery-style";
import { ChoiceChip, chipTrackClasses } from "@/app/components/ui/ChoiceChip";
import { useId } from "react";

const DELIVERY_COPY: Record<VoiceDeliveryStyle, string> = {
  auto: "Follows the script's natural tone.",
  calm: "Slow, even and soothing.",
  warm: "Friendly and close, like talking to one person.",
  energetic: "Upbeat pace with lifted energy.",
  dramatic: "Big pauses and tension.",
  authoritative: "Confident and expert.",
  playful: "Light and cheeky.",
};

export function VoiceDeliveryField({ value, onChange }: {
  value: VoiceDeliveryStyle;
  onChange: (style: VoiceDeliveryStyle) => void;
}): React.ReactElement {
  const labelId = useId();
  const descriptionId = useId();
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span id={labelId} className="text-label font-medium text-cv-text-primary">Voice delivery</span>
        <span id={descriptionId} aria-live="polite" className="text-caption text-cv-text-tertiary">
          {DELIVERY_COPY[value]}
        </span>
      </div>
      <div role="group" aria-labelledby={labelId} aria-describedby={descriptionId} className={chipTrackClasses()}>
        {VOICE_DELIVERY_STYLES.map((option) => {
          const selected = option.id === value;
          return (
            <ChoiceChip
              key={option.id}
              size="sm"
              selected={selected}
              onClick={() => {
                if (!selected) onChange(option.id);
              }}
            >
              {option.label}
            </ChoiceChip>
          );
        })}
      </div>
    </div>
  );
}
