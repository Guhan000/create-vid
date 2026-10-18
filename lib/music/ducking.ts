export type SpeechWindow = { startFrame: number; endFrame: number };
export type MusicEnvelope = {
  speech: SpeechWindow[];
  attackFrames: number;
  releaseFrames: number;
  fadeInFrames: number;
  fadeOutFrames: number;
  speechGain: number;
};

/** Timestamp-sidechain envelope, not measured LUFS normalization or a peak limiter. */
export function musicGainAtFrame(
  frame: number,
  duration: number,
  envelope: MusicEnvelope,
): number {
  if (
    !Number.isFinite(frame) ||
    duration <= 0 ||
    frame < 0 ||
    frame >= duration
  )
    return 0;
  let speech = 0;
  for (const window of envelope.speech) {
    if (frame < window.startFrame - envelope.attackFrames) break;
    if (frame > window.endFrame + envelope.releaseFrames) continue;
    const attack = Math.min(
      1,
      Math.max(
        0,
        (frame - window.startFrame + envelope.attackFrames) /
          Math.max(1, envelope.attackFrames),
      ),
    );
    const release = Math.min(
      1,
      Math.max(
        0,
        (window.endFrame + envelope.releaseFrames - frame) /
          Math.max(1, envelope.releaseFrames),
      ),
    );
    speech = Math.max(speech, Math.min(attack, release));
  }
  const fade = Math.min(
    1,
    frame / Math.max(1, envelope.fadeInFrames),
    (duration - 1 - frame) / Math.max(1, envelope.fadeOutFrames),
  );
  return Math.max(0, fade) * (1 - speech * (1 - envelope.speechGain));
}

export function buildMusicEnvelope(
  words: { start: number; end: number; type: string }[],
  fps: number,
  timingScale: number,
  bassHeavy: boolean,
): MusicEnvelope {
  const windows = words
    .filter(
      (w) =>
        w.type === "word" &&
        Number.isFinite(w.start) &&
        Number.isFinite(w.end) &&
        w.start >= 0 &&
        w.end > w.start,
    )
    .map((w) => ({
      startFrame: Math.floor(w.start * timingScale * fps),
      endFrame: Math.ceil(w.end * timingScale * fps),
    }))
    .sort((a, b) => a.startFrame - b.startFrame);
  const speech: SpeechWindow[] = [];
  for (const window of windows) {
    const previous = speech[speech.length - 1];
    if (previous && window.startFrame - previous.endFrame <= fps * 0.2)
      previous.endFrame = Math.max(previous.endFrame, window.endFrame);
    else speech.push({ ...window });
  }
  return {
    speech,
    attackFrames: Math.ceil(fps * 0.12),
    releaseFrames: Math.ceil(fps * 0.35),
    fadeInFrames: Math.ceil(fps * 0.5),
    fadeOutFrames: Math.ceil(fps * 0.8),
    speechGain: bassHeavy ? 0.35 : 0.5,
  };
}
