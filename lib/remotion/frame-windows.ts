/** Quantize shared boundaries once; every scene owns at least one frame. */
export function contiguousFrameWindows(endSeconds: number[], durationInFrames: number, fps: number) {
  if (!Number.isInteger(durationInFrames) || durationInFrames < endSeconds.length
    || !Number.isFinite(fps) || fps <= 0) throw new Error("Invalid frame timeline budget.");
  let cursor = 0;
  return endSeconds.map((end, i) => {
    const startFrame = cursor;
    const remaining = endSeconds.length - i - 1;
    const desired = Number.isFinite(end) ? Math.round(end * fps) : cursor + 1;
    const endFrame = remaining === 0 ? durationInFrames
      : Math.max(cursor + 1, Math.min(durationInFrames - remaining, desired));
    cursor = endFrame;
    return { startFrame, endFrame };
  });
}
