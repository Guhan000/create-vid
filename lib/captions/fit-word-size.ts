import type { CaptionRender } from "./styles";

const wordSizeCache = new Map<string, number>();

/** Keep words unbroken; only a lane-wide word is reduced to fit the safe area. */
export function fitUnbrokenWordSize(
  text: string,
  fontSize: number,
  render: CaptionRender,
  maxWidth: number,
  locale?: string,
): number {
  const displayText = render.textTransform === "uppercase" ? text.toLocaleUpperCase(locale ?? "en") : text;
  const key = `${displayText}\u0000${fontSize}\u0000${render.fontFamily}\u0000${render.fontWeight}\u0000${render.letterSpacing}\u0000${maxWidth}`;
  const cached = wordSizeCache.get(key);
  if (cached !== undefined) return cached;
  let width: number;
  if (typeof document !== "undefined") {
    const context = document.createElement("canvas").getContext("2d");
    if (context) {
      context.font = `${render.fontWeight} ${fontSize}px ${render.fontFamily}`;
      width = context.measureText(displayText).width +
        Math.max(0, Array.from(displayText).length - 1) * render.letterSpacing * fontSize;
    } else width = Array.from(displayText).length * fontSize;
  } else width = Array.from(displayText).length * fontSize;
  const fitted = width > maxWidth ? fontSize * maxWidth / width : fontSize;
  if (wordSizeCache.size > 1000) wordSizeCache.clear();
  wordSizeCache.set(key, fitted);
  return fitted;
}
