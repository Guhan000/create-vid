import { captionLayout, type CaptionRender, type CaptionSize } from "../lib/captions/styles";
import type { RenderCaptionChunk } from "../lib/remotion/types";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  delayRender,
  continueRender,
} from "remotion";
import { useEffect, useState } from "react";
import { captionIsRtl, captionLanguage } from "../lib/captions/locale";
import { loadCaptionFont, loadLatinCaptionFont } from "./caption-font";
import { CaptionChunkView } from "./Caption";

/**
 * Finds the chunk containing the current frame and renders it. Drawing one
 * chunk at a time (rather than mounting/unmounting per chunk) keeps the
 * rendered DOM tiny across the full timeline.
 */
export const CaptionTrack: React.FC<{
  chunks: RenderCaptionChunk[];
  render: CaptionRender;
  locale?: string;
  size?: CaptionSize;
}> = ({ chunks, render, locale, size = "standard" }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const aspect = width > height ? "16:9" : width === height ? "1:1" : "9:16";
  const layout = captionLayout(aspect, size);
  const [fontFamily, setFontFamily] = useState<string | null>(null);
  const [fontHandle] = useState(() =>
    chunks.length ? delayRender("Load caption fonts") : null,
  );
  useEffect(() => {
    if (fontHandle === null) return;
    let active = true;
    const text = chunks.map((chunk) => chunk.text).join(" ");
    // Font problems must never cancel a paid render: fall back to the
    // style's system font stack and keep going.
    Promise.all([
      locale ? loadCaptionFont(locale, text).catch(() => null) : Promise.resolve(null),
      loadLatinCaptionFont(render.fontFamily, render.fontWeight, text).catch(() => undefined),
    ]).then(([scriptFont]) => {
      if (active) setFontFamily(scriptFont);
      continueRender(fontHandle);
    });
    return () => {
      active = false;
    };
  }, [fontHandle, locale, chunks, render.fontFamily, render.fontWeight]);

  if (chunks.length === 0) {
    return null;
  }

  // Binary search would be nicer but typical N is small (~40 chunks for 60s).
  const active = chunks.find(
    (c) => frame >= c.startFrame && frame < c.endFrame,
  );
  if (!active) {
    return null;
  }

  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        justifyContent: "flex-start",
        alignItems: "center",
        zIndex: 1000,
      }}
    >
      <div
        lang={locale ? captionLanguage(locale) : undefined}
        dir={locale ? (captionIsRtl(locale) ? "rtl" : "ltr") : undefined}
        style={{
          position: "absolute",
          left: "50%",
          top: `${render.positionY * 100}%`,
          transform: "translate(-50%, -50%)",
          width: layout.laneWidthPx,
          maxWidth: "80%",
          textAlign: "center",
          boxSizing: "border-box",
        }}
      >
        <CaptionChunkView
          chunk={active}
          frame={frame}
          baseFontSize={layout.fontSizePx}
          laneWidthPx={layout.laneWidthPx}
          render={
            fontFamily
              ? {
                  ...render,
                  fontFamily,
                  fontWeight: 700,
                  letterSpacing: 0,
                  textTransform: "none",
                }
              : render
          }
          locale={locale}
        />
      </div>
    </AbsoluteFill>
  );
};
