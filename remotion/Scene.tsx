import type { SceneAnimation } from "../lib/remotion/types";
import { directedStillStyle, type DirectedStillMotion } from "../lib/remotion/still-motion";
import type { VisualTransformPresetId } from "../lib/remotion/transforms";
import { normalizeVisualTransformPreset } from "../lib/remotion/transforms";
import { useState } from "react";
import { ProductCard } from "./ProductCard";
import {
  AbsoluteFill,
  cancelRender,
  Freeze,
  Img,
  Loop,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const MEDIA_LOAD_TIMEOUT_MS = 90_000;

/**
 * Renders one scene image with an entrance animation. We deliberately keep the
 * full image visible during the scene; the animation is just on the way in
 * (first ~12 frames) so the scene then settles for readability.
 */
export const Scene: React.FC<{
  directedMotion?: DirectedStillMotion;
  sourceType: "image" | "video";
  imageUrl: string;
  videoUrl?: string | null;
  videoDurationSeconds?: number | null;
  videoPlaybackRate?: number;
  videoMuted?: boolean;
  videoShouldLoop?: boolean;
  videoPlayFrames?: number;
  videoHoldFrames?: number;
  transformPreset?: VisualTransformPresetId | null;
  animation: SceneAnimation;
  durationInFrames: number;
  /** Pipeline v2: gentler entrance/drift so 2MP stills stay sharp. */
  refined?: boolean;
  /** Pipeline v2: frames (relative to this scene's sequence) to punch in on. */
  emphasisFrames?: number[];
  /** Pipeline v2: the clip's own ambient sound level (muted when absent). */
  ambientVolume?: number;
  /** Pipeline v2 presenter take: start the clip this many frames in. */
  videoStartFrom?: number;
  /** Pipeline v2 presenter shot crop. */
  reframe?: { scale: number; focalX: number; focalY: number };
  /** v2 3D Story speaking clip: hold frame 0 this long, then play in real time. */
  videoLeadFrames?: number;
  /** AI Film quality v2: fade the clip's own audio in/out over this many frames. */
  audioFadeFrames?: number;
  /** UGC product: draw the 2.5D product card from imageUrl instead of the scene. */
  productCard?: { name: string };
}> = ({
  directedMotion,
  sourceType,
  imageUrl,
  videoUrl,
  videoDurationSeconds,
  videoPlaybackRate = 1,
  videoMuted = true,
  videoShouldLoop = false,
  videoPlayFrames,
  videoHoldFrames,
  transformPreset,
  animation,
  durationInFrames,
  refined = false,
  emphasisFrames,
  ambientVolume,
  videoStartFrom,
  reframe,
  videoLeadFrames,
  audioFadeFrames,
  productCard,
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
  const drift = refined ? 1.03 + driftProgress * 0.03 : 1.04 + driftProgress * 0.04;

  const transform = `${buildTransform(animation, intro, drift, refined)} ${buildMotionTransform({
    preset: transformPreset,
    frame,
    durationInFrames,
  })}`;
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

  const punch = emphasisPunchScale(frame, emphasisFrames);
  // AI Film v2: short audio fades at the cuts. Without them it's the plain level, as before.
  // A held (frozen) tail is silent: the fade ends where playback stops.
  const audibleFrames = videoHoldFrames ? Math.min(durationInFrames, videoPlayFrames ?? durationInFrames) : durationInFrames;
  const clipVolume = audioFadeFrames && audioFadeFrames > 0
    ? (f: number) => (ambientVolume ?? 1) * clipFadeGain(f, audibleFrames, audioFadeFrames)
    : ambientVolume;

  if (productCard && imageUrl) return <ProductCard imageUrl={imageUrl} durationInFrames={durationInFrames} />;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000", overflow: "hidden" }}>
      <AbsoluteFill style={punch > 1 ? { transform: `scale(${punch})` } : undefined}>
      {sourceType === "video" && videoUrl ? (
        videoShouldLoop ? (
          <LoopedSceneVideo
            fallbackImageUrl={imageUrl}
            src={videoUrl}
            muted={videoMuted}
            playbackRate={videoPlaybackRate}
            durationInFrames={videoLoopFrames}
          />
        ) : (
          <Freeze frame={Math.max(0, (videoPlayFrames ?? durationInFrames) - 1)} active={Boolean(videoHoldFrames && frame >= (videoPlayFrames ?? durationInFrames))}>
            {videoLeadFrames && videoLeadFrames > 0 ? (
              // Frozen on the clip's first frame through the lead-in, then real time.
              <Freeze frame={videoLeadFrames} active={frame < videoLeadFrames}>
                <Sequence from={videoLeadFrames} layout="none">
                  <SceneVideo
                    fallbackImageUrl={imageUrl}
                    src={videoUrl}
                    muted={ambientVolume ? false : videoMuted}
                    volume={ambientVolume}
                    playbackRate={videoPlaybackRate}
                    reframe={reframe}
                  />
                </Sequence>
              </Freeze>
            ) : (
              <SceneVideo
                fallbackImageUrl={imageUrl}
                src={videoUrl}
                muted={ambientVolume ? false : videoMuted}
                volume={clipVolume}
                playbackRate={videoPlaybackRate}
                startFrom={videoStartFrom}
                reframe={reframe}
              />
            )}
          </Freeze>
        )
      ) : (
        <Img
          src={imageUrl}
          // Hosted images occasionally stall; retry before failing the render.
          delayRenderRetries={2}
          delayRenderTimeoutInMilliseconds={MEDIA_LOAD_TIMEOUT_MS}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform,
            opacity,
            ...(directedMotion ? directedStillStyle(directedMotion, frame, durationInFrames) : {}),
            willChange: "transform, opacity",
          }}
        />
      )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** Linear fade in over the first `fade` frames and out over the last `fade` (0–1). */
export function clipFadeGain(frame: number, durationInFrames: number, fade: number): number {
  if (!(fade > 0) || !(durationInFrames > 0)) return 1;
  const gain = Math.min((frame + 1) / fade, (durationInFrames - frame) / fade, 1);
  return Math.max(0, gain);
}

const PUNCH_ATTACK_FRAMES = 3;
const PUNCH_RELEASE_FRAMES = 9;
const PUNCH_DEPTH = 0.05;

/** Quick push-in on an emphasised word: fast attack, eased release. */
export function emphasisPunchScale(frame: number, emphasisFrames?: number[]): number {
  if (!emphasisFrames?.length) return 1;
  let amount = 0;
  for (const start of emphasisFrames) {
    const t = frame - start;
    if (t < 0 || t >= PUNCH_ATTACK_FRAMES + PUNCH_RELEASE_FRAMES) continue;
    const value = t < PUNCH_ATTACK_FRAMES
      ? (t + 1) / PUNCH_ATTACK_FRAMES
      : 1 - ((t - PUNCH_ATTACK_FRAMES) / PUNCH_RELEASE_FRAMES) ** 2;
    amount = Math.max(amount, value);
  }
  return 1 + PUNCH_DEPTH * Math.max(0, Math.min(1, amount));
}

function SceneVideo({
  src,
  muted,
  volume,
  playbackRate,
  fallbackImageUrl,
  startFrom,
  reframe,
}: {
  src: string;
  muted: boolean;
  volume?: number | ((frame: number) => number);
  playbackRate: number;
  fallbackImageUrl?: string;
  startFrom?: number;
  reframe?: { scale: number; focalX: number; focalY: number };
}): React.ReactElement {
  const [failed, setFailed] = useState(false);
  const style: React.CSSProperties = {
    position: "absolute",
    top: 0,
    left: 0,
    width: "100%",
    height: "100%",
    objectFit: "cover",
    transform: reframe ? `scale(${Math.max(1.01, reframe.scale)})` : "scale(1.01)",
    ...(reframe ? { transformOrigin: `${reframe.focalX * 100}% ${reframe.focalY * 100}%` } : {}),
  };
  if (failed && fallbackImageUrl) {
    return <Img src={fallbackImageUrl} style={style} />;
  }
  return (
    <OffthreadVideo
      src={src}
      muted={muted}
      {...(volume !== undefined && !muted ? { volume } : {})}
      {...(startFrom ? { startFrom: Math.max(0, Math.round(startFrom)) } : {})}
      playbackRate={playbackRate}
      // Large remote MP4s can take longer than the 30s default to reach their
      // first frame inside a Lambda chunk; retry before giving up.
      delayRenderTimeoutInMilliseconds={MEDIA_LOAD_TIMEOUT_MS}
      delayRenderRetries={2}
      onError={(error) => {
        // Show the scene's still image rather than failing the whole render;
        // with no still to fall back to, surface the error as before.
        if (fallbackImageUrl) {
          console.error("Scene video failed to load; showing its still image", { src, message: error.message });
          setFailed(true);
        } else {
          cancelRender(error);
        }
      }}
      style={style}
    />
  );
}

function LoopedSceneVideo({
  src,
  muted,
  playbackRate,
  durationInFrames,
  fallbackImageUrl,
}: {
  src: string;
  muted: boolean;
  playbackRate: number;
  durationInFrames: number;
  fallbackImageUrl?: string;
}): React.ReactElement {
  return (
    <Loop durationInFrames={durationInFrames}>
      <SceneVideo src={src} muted={muted} playbackRate={playbackRate} fallbackImageUrl={fallbackImageUrl} />
    </Loop>
  );
}

function buildTransform(
  animation: SceneAnimation,
  intro: number,
  drift: number,
  refined = false,
): string {
  const clamped = Math.max(0, Math.min(1, intro));
  // v2 caps the entrance zoom at 1.10 (was 1.18) and the slide at 8%: large
  // up-scales visibly soften still images.
  const zoomStart = refined ? 1.1 : 1.18;
  const zoomTravel = refined ? 0.08 : 0.14;
  const slide = refined ? 8 : 12;
  switch (animation) {
    case "fadeIn":
      // No translate; just a tiny scale settle for life.
      return `scale(${1.02 + (drift - 1)})`;
    case "zoomIn": {
      const scale = zoomStart - zoomTravel * clamped + (drift - 1) * 0.5;
      return `scale(${scale})`;
    }
    case "slideUp": {
      const yPct = (1 - clamped) * slide;
      return `translate3d(0, ${yPct}%, 0) scale(${drift})`;
    }
    case "slideDown": {
      const yPct = -(1 - clamped) * slide;
      return `translate3d(0, ${yPct}%, 0) scale(${drift})`;
    }
  }
}

function buildMotionTransform({
  preset,
  frame,
  durationInFrames,
}: {
  preset: VisualTransformPresetId | null | undefined;
  frame: number;
  durationInFrames: number;
}): string {
  const id = normalizeVisualTransformPreset(preset);
  const progress = interpolate(frame, [0, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const wave = Math.sin(progress * Math.PI * 2);
  const softWave = Math.sin(progress * Math.PI);

  switch (id) {
    case "cinematic_drift":
      return `translate3d(${progress * -2.2}%, ${softWave * -0.8}%, 0) scale(${1 + progress * 0.035})`;
    case "slow_push":
      return `translate3d(0, ${progress * -1.1}%, 0) scale(${1 + progress * 0.075})`;
    case "parallax_float":
      return `translate3d(${wave * 1.8}%, ${Math.cos(progress * Math.PI * 2) * 1.1}%, 0) scale(${1.045 + softWave * 0.025})`;
    case "orbit_tilt":
      return `translate3d(${wave * 1.35}%, ${softWave * -1.2}%, 0) rotate(${wave * 0.7}deg) scale(${1.045 + progress * 0.035})`;
    case "punch_zoom": {
      const pulse = Math.sin(progress * Math.PI * 6) * 0.012;
      return `scale(${1.035 + progress * 0.04 + pulse}) translate3d(0, ${softWave * -0.8}%, 0)`;
    }
    case "handheld_sway":
      return `translate3d(${Math.sin(frame * 0.18) * 0.45}%, ${Math.cos(frame * 0.13) * 0.32}%, 0) rotate(${Math.sin(frame * 0.11) * 0.35}deg) scale(1.055)`;
  }
}
