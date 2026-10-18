"use client";

import { Select } from "@/app/components/ui/Input";
import { VOICE_DELIVERY_STYLES, type VoiceDeliveryStyle } from "@/lib/elevenlabs/delivery-style";
import { useId } from "react";

export function VoiceDeliveryField({ value, onChange }: {
  value: VoiceDeliveryStyle;
  onChange: (style: VoiceDeliveryStyle) => void;
}): React.ReactElement {
  const id = useId();
  return <div className="space-y-2">
    <label htmlFor={id} className="block text-label font-medium text-cv-text-primary">Voice delivery</label>
    <Select id={id} value={value} onChange={(event) => onChange(event.target.value as VoiceDeliveryStyle)}>
      {VOICE_DELIVERY_STYLES.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
    </Select>
    <p className="text-caption text-cv-text-tertiary">Direction is best-effort and depends on the selected voice.</p>
  </div>;
}
