/** Read the video media clock from an ISO-BMFF MP4, not the requested provider
 * duration. Bounded box traversal; no native executable needed in serverless. */
export function mp4VideoDuration(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const text = (start: number) => String.fromCharCode(...bytes.subarray(start, start + 4));
  function boxes(start: number, end: number) {
    const result: { type: string; start: number; end: number }[] = [];
    for (let cursor = start; cursor + 8 <= end;) {
      let size = view.getUint32(cursor), header = 8;
      if (size === 1) {
        if (cursor + 16 > end) throw new Error("Truncated MP4 box.");
        size = Number(view.getBigUint64(cursor + 8)); header = 16;
      } else if (size === 0) size = end - cursor;
      if (!Number.isSafeInteger(size) || size < header || cursor + size > end) throw new Error("Invalid MP4 box length.");
      result.push({ type: text(cursor + 4), start: cursor + header, end: cursor + size });
      if (result.length > 10000) throw new Error("MP4 box limit exceeded.");
      cursor += size;
    }
    return result;
  }
  const moov = boxes(0, bytes.length).find((b) => b.type === "moov");
  if (!moov) throw new Error("Video has no MP4 metadata; replace the clip.");
  for (const track of boxes(moov.start, moov.end).filter((b) => b.type === "trak")) {
    const media = boxes(track.start, track.end).find((b) => b.type === "mdia");
    if (!media) continue;
    const children = boxes(media.start, media.end), handler = children.find((b) => b.type === "hdlr");
    if (!handler || handler.end - handler.start < 12 || text(handler.start + 8) !== "vide") continue;
    const header = children.find((b) => b.type === "mdhd");
    if (!header) continue;
    const version = view.getUint8(header.start), offset = version === 1 ? 20 : 12;
    if (version > 1 || header.end < header.start + offset + (version === 1 ? 12 : 8)) throw new Error("Invalid MP4 video clock.");
    const scale = view.getUint32(header.start + offset);
    const ticks = version === 1 ? Number(view.getBigUint64(header.start + offset + 4)) : view.getUint32(header.start + offset + 4);
    const seconds = ticks / scale;
    if (Number.isFinite(seconds) && seconds > 0 && seconds <= 600) return seconds;
  }
  throw new Error("Cannot measure video duration; replace the clip instead of assuming its requested length.");
}

/** Prevent a presenter render from silently cropping supplied narration. */
export function assertPresenterClipCoversSpeech(
  clipSeconds: number,
  speechSeconds: number | null | undefined,
): void {
  if (speechSeconds && clipSeconds + 0.8 < speechSeconds) {
    throw new Error(`Presenter MP4 truncates narration (${clipSeconds.toFixed(1)}s clip, ${speechSeconds.toFixed(1)}s audio).`);
  }
}

/** Large speed changes distort both voice and facial movement in presenter clips. */
export function assertPresenterClipPlaybackPace(
  clipSeconds: number,
  targetSeconds: number,
): void {
  const rate = clipSeconds / targetSeconds;
  if (!Number.isFinite(rate) || rate < 0.8 || rate > 1.2) {
    throw new Error(`Presenter clip needs excessive playback retiming (${rate.toFixed(2)}x).`);
  }
}
