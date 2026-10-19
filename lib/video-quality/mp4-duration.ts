import { retriableStepError } from "@/lib/video-workflow/errors";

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
        if (cursor + 16 > end) throw retriableStepError("Truncated MP4 box.");
        size = Number(view.getBigUint64(cursor + 8)); header = 16;
      } else if (size === 0) size = end - cursor;
      if (!Number.isSafeInteger(size) || size < header || cursor + size > end) throw retriableStepError("Invalid MP4 box length.");
      result.push({ type: text(cursor + 4), start: cursor + header, end: cursor + size });
      if (result.length > 10000) throw retriableStepError("MP4 box limit exceeded.");
      cursor += size;
    }
    return result;
  }
  const moov = boxes(0, bytes.length).find((b) => b.type === "moov");
  if (!moov) throw retriableStepError("Video has no MP4 metadata; replace the clip.");
  for (const track of boxes(moov.start, moov.end).filter((b) => b.type === "trak")) {
    const media = boxes(track.start, track.end).find((b) => b.type === "mdia");
    if (!media) continue;
    const children = boxes(media.start, media.end), handler = children.find((b) => b.type === "hdlr");
    if (!handler || handler.end - handler.start < 12 || text(handler.start + 8) !== "vide") continue;
    const header = children.find((b) => b.type === "mdhd");
    if (!header) continue;
    const version = view.getUint8(header.start), offset = version === 1 ? 20 : 12;
    if (version > 1 || header.end < header.start + offset + (version === 1 ? 12 : 8)) throw retriableStepError("Invalid MP4 video clock.");
    const scale = view.getUint32(header.start + offset);
    const ticks = version === 1 ? Number(view.getBigUint64(header.start + offset + 4)) : view.getUint32(header.start + offset + 4);
    const seconds = ticks / scale;
    if (Number.isFinite(seconds) && seconds > 0 && seconds <= 600) return seconds;
  }
  throw retriableStepError("Cannot measure video duration; replace the clip instead of assuming its requested length.");
}

/** Find the video clock while an MP4 is streamed, retaining only its moov box. */
export class StreamingMp4Duration {
  private static readonly MAX_METADATA_BYTES = 8 * 1024 * 1024;
  private readonly header = new Uint8Array(16);
  private headerLength = 0;
  private headerSize = 8;
  private boxRemaining = 0;
  private collectingMoov = false;
  private moovBytes = 0;
  private moovChunks: Uint8Array[] = [];
  private duration: number | null = null;

  push(bytes: Uint8Array): void {
    if (this.duration !== null) return;
    let offset = 0;
    while (offset < bytes.length) {
      if (this.boxRemaining === 0) {
        const take = Math.min(this.headerSize - this.headerLength, bytes.length - offset);
        this.header.set(bytes.subarray(offset, offset + take), this.headerLength);
        this.headerLength += take;
        offset += take;
        if (this.headerLength < this.headerSize) return;

        const view = new DataView(this.header.buffer);
        const shortSize = view.getUint32(0);
        if (shortSize === 1 && this.headerSize === 8) {
          this.headerSize = 16;
          continue;
        }
        const size = shortSize === 1 ? Number(view.getBigUint64(8)) : shortSize;
        const type = String.fromCharCode(...this.header.subarray(4, 8));
        if (size === 0 && type !== "moov") {
          // A zero size means "until end of file" (legal for a trailing mdat).
          this.boxRemaining = Number.POSITIVE_INFINITY;
          this.headerLength = 0;
          this.headerSize = 8;
          continue;
        }
        if (!Number.isSafeInteger(size) || size < this.headerSize) {
          throw retriableStepError("Invalid streaming MP4 box length.");
        }
        this.collectingMoov = type === "moov";
        this.boxRemaining = size - this.headerSize;
        if (this.collectingMoov) {
          if (size > StreamingMp4Duration.MAX_METADATA_BYTES) {
            throw retriableStepError("MP4 metadata exceeds the streaming inspection limit.");
          }
          this.moovChunks = [this.header.slice(0, this.headerSize)];
          this.moovBytes = this.headerSize;
        }
        this.headerLength = 0;
        this.headerSize = 8;
        if (this.boxRemaining === 0) this.finishBox();
        if (this.duration !== null) return;
        continue;
      }

      const take = Math.min(this.boxRemaining, bytes.length - offset);
      if (this.collectingMoov) {
        this.moovChunks.push(bytes.slice(offset, offset + take));
        this.moovBytes += take;
      }
      offset += take;
      this.boxRemaining -= take;
      if (this.boxRemaining === 0) this.finishBox();
      if (this.duration !== null) return;
    }
  }

  private finishBox(): void {
    if (!this.collectingMoov) return;
    this.duration = mp4VideoDuration(Buffer.concat(this.moovChunks, this.moovBytes));
    this.moovChunks = [];
    this.collectingMoov = false;
  }

  finish(): number {
    if (this.duration === null) {
      throw retriableStepError("Cannot measure streamed MP4 video duration; metadata is missing or truncated.");
    }
    return this.duration;
  }
}

/** True for a clip the provider made but we rejected; a fresh prediction may pass. */
export function isPresenterClipRejection(error: unknown): boolean {
  return error instanceof Error && /^Presenter (clip needs|MP4 truncates)/.test(error.message);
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
