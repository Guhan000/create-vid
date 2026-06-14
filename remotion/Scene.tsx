import type { SceneAnimation } from "../lib/remotion/types";
import {
  AbsoluteFill,
  Img,
  Loop,
  OffthreadVideo,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

/**
 * Renders one scene image with an entrance animation. We deliberately keep the
 * full image visible during the scene; the animation is just on the way in
 * (first ~12 frames) so the scene then settles for readability.
 */
export const Scene: React.FC<{
  sourceType: "image" | "video";
  imageUrl: string;
  videoUrl?: string | null;
  videoDurationSeconds?: number | null;
  videoPlaybackRate?: number;
  videoMuted?: boolean;
  videoShouldLoop?: boolean;
  animation: SceneAnimation;
  durationInFrames: number;
}> = ({
  sourceType,
  imageUrl,
  videoUrl,
  videoDurationSeconds,
  videoPlaybackRate = 1,
  videoMuted = true,
  videoShouldLoop = false,
  animation,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const intro = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 90, mass: 0.8 },
    durationInFrames: Math.min(18, Math.max(8, Math.round(durationInFrames * 0.25))),
  });

  // Subtle Ken Burns drift across the entire scene so stills feel alive.
  const driftProgress = interpolate(frame, [0, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const drift = 1.04 + driftProgress * 0.04;

  const transform = buildTransform(animation, intro, drift);
  const opacity = animation === "fadeIn" ? Math.max(0, Math.min(1, intro)) : 1;
  const videoLoopFrames = Math.max(
    1,
    videoPlaybackRate !== 1
      ? durationInFrames
      : Math.min(
          durationInFrames,
          Math.round((videoDurationSeconds ?? durationInFrames / fps) * fps),
        ),
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000", overflow: "hidden" }}>
      {sourceType === "video" && videoUrl ? (
        videoShouldLoop ? (
          <LoopedSceneVideo
            src={videoUrl}
            muted={videoMuted}
            playbackRate={videoPlaybackRate}
            durationInFrames={videoLoopFrames}
          />
        ) : (
          <SceneVideo
            src={videoUrl}
            muted={videoMuted}
            playbackRate={videoPlaybackRate}
          />
        )
      ) : (
        <Img
          src={imageUrl}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform,
            opacity,
            willChange: "transform, opacity",
          }}
        />
      )}
    </AbsoluteFill>
  );
};

function SceneVideo({
  src,
  muted,
  playbackRate,
}: {
  src: string;
  muted: boolean;
  playbackRate: number;
}): React.ReactElement {
  return (
    <OffthreadVideo
      src={src}
      muted={muted}
      playbackRate={playbackRate}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        objectFit: "cover",
        transform: "scale(1.01)",
      }}
    />
  );
}

function LoopedSceneVideo({
  src,
  muted,
  playbackRate,
  durationInFrames,
}: {
  src: string;
  muted: boolean;
  playbackRate: number;
  durationInFrames: number;
}): React.ReactElement {
  return (
    <Loop durationInFrames={durationInFrames}>
      <SceneVideo src={src} muted={muted} playbackRate={playbackRate} />
    </Loop>
  );
}

function buildTransform(
  animation: SceneAnimation,
  intro: number,
  drift: number,
): string {
  const clamped = Math.max(0, Math.min(1, intro));
  switch (animation) {
    case "fadeIn":
      // No translate; just a tiny scale settle for life.
      return `scale(${1.02 + (drift - 1)})`;
    case "zoomIn": {
      const scale = 1.18 - 0.14 * clamped + (drift - 1) * 0.5;
      return `scale(${scale})`;
    }
    case "slideUp": {
      const yPct = (1 - clamped) * 12;
      return `translate3d(0, ${yPct}%, 0) scale(${drift})`;
    }
    case "slideDown": {
      const yPct = -(1 - clamped) * 12;
      return `translate3d(0, ${yPct}%, 0) scale(${drift})`;
    }
  }
}
