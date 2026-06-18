import type { CaptionRender } from "../lib/captions/styles";
import type { RenderCaptionChunk } from "../lib/remotion/types";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { CaptionChunkView } from "./Caption";

/**
 * Finds the chunk containing the current frame and renders it. Drawing one
 * chunk at a time (rather than mounting/unmounting per chunk) keeps the
 * rendered DOM tiny across the full timeline.
 */
export const CaptionTrack: React.FC<{
  chunks: RenderCaptionChunk[];
  render: CaptionRender;
}> = ({ chunks, render }) => {
  const frame = useCurrentFrame();
  const { height } = useVideoConfig();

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
          render={render}
        />
      </div>
    </AbsoluteFill>
  );
};
