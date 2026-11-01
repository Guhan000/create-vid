/**
 * Cut an MP3 at frame boundaries without decoding (Workers have no ffmpeg).
 * Every MPEG audio frame is independently addressable, so a slice is just the
 * frames whose start time falls inside [startSeconds, endSeconds), copied as
 * is. Precision is one frame (~26ms at 44.1kHz), far below what lip sync needs.
 *
 * The ID3 tag and the Xing/Info header frame are skipped: the header frame
 * describes the whole file, so keeping it would make players report the
 * original duration for the slice.
 */

const BITRATES_KBPS: Record<string, readonly number[]> = {
  // [version][layer] → index 1..14 (0 = free, 15 = bad)
  "1-3": [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  "1-2": [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
  "1-1": [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448],
  "2-1": [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256],
  "2-23": [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
const SAMPLE_RATES: Record<number, readonly number[]> = {
  1: [44100, 48000, 32000],
  2: [22050, 24000, 16000],
  25: [11025, 12000, 8000],
};

export type Mp3Frame = { offset: number; length: number; startSeconds: number; seconds: number };

/** Parse one frame header at `offset`; null when the bytes are not a valid header. */
function frameAt(bytes: Uint8Array, offset: number): { length: number; samples: number; sampleRate: number } | null {
  if (offset + 4 > bytes.length) return null;
  const b1 = bytes[offset + 1];
  const b2 = bytes[offset + 2];
  if (bytes[offset] !== 0xff || (b1 & 0xe0) !== 0xe0) return null;
  const versionBits = (b1 >> 3) & 0x03; // 00 = 2.5, 10 = 2, 11 = 1
  const layerBits = (b1 >> 1) & 0x03; // 01 = III, 10 = II, 11 = I
  if (versionBits === 0x01 || layerBits === 0x00) return null;
  const version = versionBits === 0x03 ? 1 : versionBits === 0x02 ? 2 : 25;
  const layer = layerBits === 0x03 ? 1 : layerBits === 0x02 ? 2 : 3;
  const bitrateIndex = (b2 >> 4) & 0x0f;
  const sampleRateIndex = (b2 >> 2) & 0x03;
  if (bitrateIndex === 0 || bitrateIndex === 15 || sampleRateIndex === 3) return null;
  const table = version === 1 ? BITRATES_KBPS[`1-${layer}`] : layer === 1 ? BITRATES_KBPS["2-1"] : BITRATES_KBPS["2-23"];
  const bitrate = table[bitrateIndex] * 1000;
  const sampleRate = SAMPLE_RATES[version][sampleRateIndex];
  const padding = (b2 >> 1) & 0x01;
  const samples = layer === 1 ? 384 : layer === 2 || version === 1 ? 1152 : 576;
  const length = layer === 1
    ? Math.floor((12 * bitrate) / sampleRate + padding) * 4
    : Math.floor(((samples / 8) * bitrate) / sampleRate) + padding;
  return length > 4 ? { length, samples, sampleRate } : null;
}

function id3v2Size(bytes: Uint8Array): number {
  if (bytes.length < 10 || bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return 0;
  const size = ((bytes[6] & 0x7f) << 21) | ((bytes[7] & 0x7f) << 14) | ((bytes[8] & 0x7f) << 7) | (bytes[9] & 0x7f);
  const footer = (bytes[5] & 0x10) ? 10 : 0;
  return 10 + size + footer;
}

function isInfoFrame(bytes: Uint8Array, offset: number, length: number): boolean {
  const end = Math.min(bytes.length, offset + Math.min(length, 64));
  for (let i = offset + 4; i + 4 <= end; i++) {
    const tag = String.fromCharCode(bytes[i], bytes[i + 1], bytes[i + 2], bytes[i + 3]);
    if (tag === "Xing" || tag === "Info") return true;
  }
  return false;
}

/** Every audio frame with its timeline position. Resyncs over junk bytes. */
export function mp3Frames(bytes: Uint8Array): Mp3Frame[] {
  const frames: Mp3Frame[] = [];
  let offset = id3v2Size(bytes);
  let clock = 0;
  let first = true;
  while (offset + 4 <= bytes.length) {
    const header = frameAt(bytes, offset);
    // A real frame is followed by another header (or the end of the file).
    const next = header ? offset + header.length : -1;
    if (!header || (next < bytes.length - 4 && !frameAt(bytes, next) && bytes[next] !== 0x54 /* "TAG" */)) {
      offset += 1;
      continue;
    }
    if (first && isInfoFrame(bytes, offset, header.length)) {
      first = false;
      offset = next;
      continue;
    }
    first = false;
    const seconds = header.samples / header.sampleRate;
    frames.push({ offset, length: Math.min(header.length, bytes.length - offset), startSeconds: clock, seconds });
    clock += seconds;
    offset = next;
  }
  return frames;
}

/** Duration of the decodable audio in seconds. */
export function mp3DurationSeconds(bytes: Uint8Array): number {
  const frames = mp3Frames(bytes);
  const last = frames.at(-1);
  return last ? last.startSeconds + last.seconds : 0;
}

/**
 * The frames that start inside [startSeconds, endSeconds) as a new MP3.
 * Returns the slice and its exact start/duration on the original timeline.
 */
export function sliceMp3(bytes: Uint8Array, startSeconds: number, endSeconds: number): {
  bytes: Uint8Array;
  startSeconds: number;
  durationSeconds: number;
} {
  if (!(endSeconds > startSeconds)) throw new Error("MP3 slice needs an end after its start.");
  const frames = mp3Frames(bytes).filter((frame) =>
    frame.startSeconds >= startSeconds - 1e-6 && frame.startSeconds < endSeconds - 1e-6);
  if (!frames.length) throw new Error(`No MP3 audio between ${startSeconds.toFixed(2)}s and ${endSeconds.toFixed(2)}s.`);
  const total = frames.reduce((sum, frame) => sum + frame.length, 0);
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const frame of frames) {
    out.set(bytes.subarray(frame.offset, frame.offset + frame.length), cursor);
    cursor += frame.length;
  }
  const last = frames[frames.length - 1];
  return {
    bytes: out,
    startSeconds: frames[0].startSeconds,
    durationSeconds: last.startSeconds + last.seconds - frames[0].startSeconds,
  };
}
