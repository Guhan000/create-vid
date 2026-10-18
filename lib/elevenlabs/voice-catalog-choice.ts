/** Never preselect a static voice ID that the current account catalog did not return. */
export function availableVoiceChoice(
  voices: readonly { voiceId: string }[],
  currentId: string | null,
): string | null {
  if (currentId && voices.some((voice) => voice.voiceId === currentId)) {
    return currentId;
  }
  return voices.find((voice) => voice.voiceId.trim())?.voiceId ?? null;
}
