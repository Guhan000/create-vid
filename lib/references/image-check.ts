/**
 * Uploaded image checks for AI Film / AI Clip images. Pure (no I/O): the type
 * comes from the file's own bytes, never from its name or the browser's MIME
 * claim, and the size is read from the image header.
 *
 * Limits are the strictest the target models accept:
 * - ≤ 10 MB (Wan 3), 300–4096 px per side (Kling's 300 px minimum, Pruna's
 *   4096 px maximum),
 * - aspect between 2:5 and 5:2 (Kling start/end frames),
 * - still images only (animated WebP is rejected).
 */

export type ReferenceImageType = "image/png" | "image/jpeg" | "image/webp";

export type ReferenceImageInfo = {
  contentType: ReferenceImageType;
  extension: "png" | "jpg" | "webp";
  width: number;
  height: number;
};

export const REFERENCE_MAX_BYTES = 10 * 1024 * 1024;
export const REFERENCE_MIN_SIDE = 300;
export const REFERENCE_MAX_SIDE = 4096;
/** Widest allowed: 5:2; tallest allowed: 2:5. */
export const REFERENCE_MAX_ASPECT = 5 / 2;

export type ReferenceImageCheck =
  | { ok: true; info: ReferenceImageInfo }
  | { ok: false; error: string };

const u16be = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1];
const u32be = (b: Uint8Array, i: number) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
const u24le = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
const ascii = (b: Uint8Array, i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));

function pngInfo(b: Uint8Array): { width: number; height: number } | null {
  if (b.length < 24 || ascii(b, 12, 4) !== "IHDR") return null;
  // An "acTL" chunk before the image data marks an animated PNG.
  const scan = ascii(b, 0, Math.min(b.length, 4096));
  const idat = scan.indexOf("IDAT");
  const actl = scan.indexOf("acTL");
  if (actl >= 0 && (idat < 0 || actl < idat)) return { width: -1, height: -1 };
  return { width: u32be(b, 16), height: u32be(b, 20) };
}

function jpegInfo(b: Uint8Array): { width: number; height: number } | null {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    // Fill bytes and standalone markers carry no length.
    if (marker === 0xff) { i += 1; continue; }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
    const length = u16be(b, i + 2);
    if (length < 2) return null;
    // SOF0-SOF15 except DHT (C4), JPG (C8) and DAC (CC) hold the frame size.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: u16be(b, i + 5), width: u16be(b, i + 7) };
    }
    if (marker === 0xda || marker === 0xd9) return null;
    i += 2 + length;
  }
  return null;
}

function webpInfo(b: Uint8Array): { width: number; height: number } | null {
  if (b.length < 30) return null;
  const chunk = ascii(b, 12, 4);
  if (chunk === "VP8 ") {
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null;
    return { width: (b[26] | (b[27] << 8)) & 0x3fff, height: (b[28] | (b[29] << 8)) & 0x3fff };
  }
  if (chunk === "VP8L") {
    if (b[20] !== 0x2f) return null;
    const b0 = b[21], b1 = b[22], b2 = b[23], b3 = b[24];
    return { width: 1 + (((b1 & 0x3f) << 8) | b0), height: 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6)) };
  }
  if (chunk === "VP8X") {
    // Flag bit 1 = animation.
    if (b[20] & 0x02) return { width: -1, height: -1 };
    return { width: 1 + u24le(b, 24), height: 1 + u24le(b, 27) };
  }
  return null;
}

/**
 * Type and pixel size from the first bytes of an image (header only), or null
 * when they can't be read. Used to re-measure a stored upload from a short
 * range read; `width: -1` marks an animated image.
 */
export function readImageHeader(bytes: Uint8Array): ReferenceImageInfo | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && ascii(bytes, 1, 3) === "PNG") {
    const size = pngInfo(bytes);
    return size ? { contentType: "image/png", extension: "png", ...size } : null;
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    const size = jpegInfo(bytes);
    return size ? { contentType: "image/jpeg", extension: "jpg", ...size } : null;
  }
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") {
    const size = webpInfo(bytes);
    return size ? { contentType: "image/webp", extension: "webp", ...size } : null;
  }
  return null;
}

/** Identify and size-check an uploaded image from its bytes. */
export function checkReferenceImage(bytes: Uint8Array): ReferenceImageCheck {
  if (bytes.byteLength === 0) return { ok: false, error: "That file is empty." };
  if (bytes.byteLength > REFERENCE_MAX_BYTES) return { ok: false, error: "Images must be 10 MB or smaller." };

  let type: Omit<ReferenceImageInfo, "width" | "height"> | null = null;
  let size: { width: number; height: number } | null = null;
  if (bytes.length >= 8 && bytes[0] === 0x89 && ascii(bytes, 1, 3) === "PNG" && bytes[4] === 0x0d && bytes[5] === 0x0a) {
    type = { contentType: "image/png", extension: "png" };
    size = pngInfo(bytes);
  } else if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    type = { contentType: "image/jpeg", extension: "jpg" };
    size = jpegInfo(bytes);
  } else if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") {
    type = { contentType: "image/webp", extension: "webp" };
    size = webpInfo(bytes);
  }
  if (!type) return { ok: false, error: "Use a JPG, PNG or WebP image." };
  if (!size) return { ok: false, error: "That image looks damaged. Try saving it again as JPG or PNG." };
  if (size.width < 0) return { ok: false, error: "Animated images aren't supported. Use a still JPG, PNG or WebP." };
  const { width, height } = size;
  if (Math.min(width, height) < REFERENCE_MIN_SIDE) {
    return { ok: false, error: `Images must be at least ${REFERENCE_MIN_SIDE} px on each side (this one is ${width}×${height}).` };
  }
  if (Math.max(width, height) > REFERENCE_MAX_SIDE) {
    return { ok: false, error: `Images can be at most ${REFERENCE_MAX_SIDE} px on each side (this one is ${width}×${height}).` };
  }
  if (Math.max(width, height) / Math.min(width, height) > REFERENCE_MAX_ASPECT) {
    return { ok: false, error: "That image is too wide or too tall. Crop it to between 2:5 and 5:2." };
  }
  return { ok: true, info: { ...type, width, height } };
}
