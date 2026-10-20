export function presenterSpeechTargetDurationSeconds(sceneDurationSeconds: number): number {
  if (!Number.isFinite(sceneDurationSeconds) || sceneDurationSeconds <= 0) {
    return 1;
  }
  const tailBufferSeconds = Math.min(0.8, Math.max(0.35, sceneDurationSeconds * 0.08));
  return Math.max(1, sceneDurationSeconds - tailBufferSeconds);
}
