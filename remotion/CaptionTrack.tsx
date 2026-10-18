import type { CaptionRender } from "../lib/captions/styles";
import type { RenderCaptionChunk } from "../lib/remotion/types";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  delayRender,
  continueRender,
  cancelRender,
} from "remotion";
import { useEffect, useState } from "react";
import { captionIsRtl, captionLanguage } from "../lib/captions/locale";
import { loadCaptionFont } from "./caption-font";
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
}> = ({ chunks, render, locale }) => {
  const frame = useCurrentFrame();
  const { height } = useVideoConfig();
  const [fontFamily, setFontFamily] = useState<string | null>(null);
  const [fontHandle] = useState(() =>
    locale && chunks.length ? delayRender("Load narration-script font") : null,
  );
  useEffect(() => {
    if (fontHandle === null || !locale) return;
    let active = true;
    loadCaptionFont(locale)
      .then((font) => {
        if (active) setFontFamily(font);
        continueRender(fontHandle);
      })
      .catch(cancelRender);
    return () => {
      active = false;
    };
  }, [fontHandle, locale]);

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

  const baseFontSize = height / 18;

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
          top: `${render.positionY * 100}%`,
          transform: "translateY(-50%)",
          maxWidth: "82%",
          textAlign: "center",
        }}
      >
        <CaptionChunkView
          chunk={active}
          frame={frame}
          baseFontSize={baseFontSize}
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
