export const VOICE_DELIVERY_STYLES = [
  { id: "auto", label: "Auto" },
  { id: "calm", label: "Calm" },
  { id: "warm", label: "Warm" },
  { id: "energetic", label: "Energetic" },
  { id: "dramatic", label: "Dramatic" },
  { id: "authoritative", label: "Authoritative" },
  { id: "playful", label: "Playful" },
] as const;

export type VoiceDeliveryStyle = (typeof VOICE_DELIVERY_STYLES)[number]["id"];

export function isVoiceDeliveryStyle(value: unknown): value is VoiceDeliveryStyle {
  return VOICE_DELIVERY_STYLES.some((option) => option.id === value);
}

/** Audio tags are supported by expressive models, not the timed v2.5 family. */
export function directedSpeechText(text: string, style: VoiceDeliveryStyle): string {
  const tag: Record<Exclude<VoiceDeliveryStyle, "auto">, string> = {
    calm: "[calm]", warm: "[warmly]", energetic: "[excited]",
    dramatic: "[dramatically]", authoritative: "[confident]", playful: "[mischievously]",
  };
  return style === "auto" ? text : `${tag[style]} ${text}`;
}

export function timedVoiceStyle(style: VoiceDeliveryStyle): number | undefined {
  if (style === "auto") return undefined;
  return { calm: 0.1, warm: 0.25, energetic: 0.65, dramatic: 0.75, authoritative: 0.35, playful: 0.6 }[style];
}
