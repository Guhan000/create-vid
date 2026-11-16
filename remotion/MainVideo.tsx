import type { MainVideoInputProps } from "../lib/remotion/types";
import { musicGainAtFrame } from "../lib/music/ducking";
import type { VisualTransitionPresetId } from "../lib/remotion/transitions";
import { getVisualTransitionPreset } from "../lib/remotion/transitions";
import {
  AbsoluteFill,
  Html5Audio,
  Sequence,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { transitionPairAt, type TransitionLayerStyle } from "../lib/remotion/presentations";
import type { RenderGrade, RenderScene } from "../lib/remotion/types";
import { CaptionTrack } from "./CaptionTrack";
import { HookOverlay } from "./HookOverlay";
import { TextCards } from "./TextCards";
import { ProductEndCard } from "./ProductCard";
import { Scene } from "./Scene";

/**
 * The video. Layered top-to-bottom:
 *   1. Background fill (so empty frames are never transparent on export).
 *   2. Scene sequences (one image per scene with its entrance animation).
 *   3. Caption overlay (drawn last so it stays on top of everything).
 *   4. Background music, looped under the narration when selected.
 *   5. Voiceover audio (full duration).
 */
export const MainVideo: React.FC<MainVideoInputProps> = (props) => {
  if (props.pipelineVersion === 2) return <MainVideoV2 {...props} />;
  const music = props.backgroundMusic;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {props.scenes.map((scene) => {
        if (scene.editTransition) {
          const overlap = scene.editTransition.frames;
          const duration = scene.endFrame - scene.startFrame + overlap;
          return <Sequence key={scene.index} from={scene.startFrame - overlap} durationInFrames={duration} layout="none">
            <EditedShotFrame transition={scene.editTransition} index={scene.index}>
              <Scene {...scene} durationInFrames={duration} />
            </EditedShotFrame>
          </Sequence>;
        }
        const preset = getVisualTransitionPreset(props.transitionPreset);
        const transitionFrames = preset.durationFrames;
        const carriesAudio = scene.sourceType === "video" && scene.videoMuted === false;
        const hasIntroTransition =
          !carriesAudio &&
          transitionFrames > 0 &&
          scene.index !== props.scenes[0]?.index;
        const hasOutroTransition =
          !carriesAudio &&
          transitionFrames > 0 &&
          scene.index !== props.scenes[props.scenes.length - 1]?.index;
        const visualStartFrame = Math.max(
          0,
          scene.startFrame - (hasIntroTransition ? transitionFrames : 0),
        );
        const visualEndFrame = scene.endFrame;
        const duration = Math.max(1, visualEndFrame - visualStartFrame);
        return (
          <Sequence
            key={scene.index}
            from={visualStartFrame}
            durationInFrames={duration}
            layout="none"
          >
            <TransitionSceneFrame
              preset={props.transitionPreset}
              sequenceFromFrame={visualStartFrame}
              sceneStartFrame={scene.startFrame}
              sceneEndFrame={scene.endFrame}
              transitionFrames={transitionFrames}
              hasOutroTransition={hasOutroTransition}
              zIndex={scene.index}
            >
              <Scene
                directedMotion={scene.directedMotion}
                sourceType={scene.sourceType}
                imageUrl={scene.imageUrl}
                videoUrl={scene.videoUrl}
                videoDurationSeconds={scene.videoDurationSeconds}
                videoPlaybackRate={scene.videoPlaybackRate}
                videoMuted={scene.videoMuted}
                videoShouldLoop={scene.videoShouldLoop}
                transformPreset={scene.transformPreset}
                animation={scene.animation}
                durationInFrames={duration}
              />
            </TransitionSceneFrame>
          </Sequence>
        );
      })}

      <CaptionTrack
        chunks={props.captions.chunks}
        render={props.captions.render}
        locale={props.captions.locale}
        size={props.captions.size}
      />

      {music ? (
        <Html5Audio src={music.url}
          volume={music.envelope ? (frame) => music.volume * musicGainAtFrame(frame, props.durationInFrames, music.envelope!) : music.volume}
          loopVolumeCurveBehavior="extend" loop />
      ) : null}

      {props.voiceAudioUrl ? (
        <Html5Audio
          src={props.voiceAudioUrl}
          volume={1}
          playbackRate={props.voicePlaybackRate}
        />
      ) : null}
    </AbsoluteFill>
  );
};

function EditedShotFrame({ transition, index, children }: {
  transition: NonNullable<MainVideoInputProps["scenes"][number]["editTransition"]>;
  index: number; children: React.ReactNode;
}) {
  const frame = useCurrentFrame();
  const progress = transition.frames ? Math.min(1, frame / transition.frames) : 1;
  // The outgoing shot stays opaque underneath; avoid double-fade black dips.
  return <AbsoluteFill style={{ zIndex: index, opacity: transition.kind === "cut" || transition.kind === "match_cut" ? 1 : progress,
    filter: transition.kind === "accent" ? `brightness(${1 + (1 - progress) * 0.2})` : undefined }}>{children}</AbsoluteFill>;
}

function TransitionSceneFrame({
  preset,
  sequenceFromFrame,
  sceneStartFrame,
  sceneEndFrame,
  transitionFrames,
  hasOutroTransition,
  zIndex,
  children,
}: {
  preset: VisualTransitionPresetId;
  sequenceFromFrame: number;
  sceneStartFrame: number;
  sceneEndFrame: number;
  transitionFrames: number;
  hasOutroTransition: boolean;
  zIndex: number;
  children: React.ReactNode;
}): React.ReactElement {
  const frame = useCurrentFrame();
  const absoluteFrame = sequenceFromFrame + frame;
  const style = buildTransitionStyle({
    preset,
    absoluteFrame,
    sceneStartFrame,
    sceneEndFrame,
    transitionFrames,
    hasOutroTransition,
    zIndex,
  });

  return <AbsoluteFill style={style}>{children}</AbsoluteFill>;
}

function transitionProgress(
  value: number,
  start: number,
  end: number,
): number {
  if (end <= start) return 1;
  return interpolate(value, [start, end], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

function buildTransitionStyle(params: {
  preset: VisualTransitionPresetId;
  absoluteFrame: number;
  sceneStartFrame: number;
  sceneEndFrame: number;
  transitionFrames: number;
  hasOutroTransition: boolean;
  zIndex: number;
}): React.CSSProperties {
  const base: React.CSSProperties = {
    overflow: "hidden",
    zIndex: params.zIndex,
    willChange: "opacity, transform, filter, clip-path",
  };
  if (params.preset === "off" || params.transitionFrames <= 0) {
    return base;
  }

  const inProgress =
    params.absoluteFrame < params.sceneStartFrame
      ? transitionProgress(
          params.absoluteFrame,
          params.sceneStartFrame - params.transitionFrames,
          params.sceneStartFrame,
        )
      : 1;
  const outProgress =
    params.hasOutroTransition &&
    params.absoluteFrame > params.sceneEndFrame - params.transitionFrames
      ? transitionProgress(
          params.absoluteFrame,
          params.sceneEndFrame - params.transitionFrames,
          params.sceneEndFrame,
        )
      : 0;

  switch (params.preset) {
    case "whip_slide": {
      const inX = (1 - inProgress) * 10;
      const outX = -outProgress * 10;
      return {
        ...base,
        opacity: Math.max(0.08, Math.min(inProgress, 1 - outProgress * 0.25)),
        transform: `translate3d(${inX + outX}%, 0, 0) scale(1.025)`,
        filter: `blur(${Math.max(0, (1 - inProgress + outProgress) * 6)}px)`,
      };
    }
    case "flash_zoom": {
      const flash = Math.max(1 - inProgress, outProgress);
      return {
        ...base,
        opacity: Math.max(0.12, Math.min(inProgress, 1 - outProgress * 0.35)),
        transform: `scale(${1.08 - inProgress * 0.05 + outProgress * 0.06})`,
        filter: `brightness(${1 + flash * 0.55}) saturate(${1 + flash * 0.18})`,
      };
    }
    case "cinematic_wipe": {
      const reveal = Math.round((1 - inProgress) * 100);
      return {
        ...base,
        opacity: Math.max(0.1, 1 - outProgress * 0.2),
        transform: `translate3d(${(1 - inProgress) * 2 - outProgress * 2}%, 0, 0) scale(1.012)`,
        clipPath:
          inProgress < 1
            ? `inset(0 0 0 ${reveal}% round 0px)`
            : undefined,
      };
    }
    case "dreamy_zoom": {
      const bloom = Math.max(1 - inProgress, outProgress);
      return {
        ...base,
        opacity: Math.max(0.08, Math.min(inProgress, 1 - outProgress * 0.25)),
        transform: `scale(${1.16 - inProgress * 0.1 + outProgress * 0.08}) rotate(${(1 - inProgress - outProgress) * 0.35}deg)`,
        filter: `blur(${bloom * 3.5}px) brightness(${1 + bloom * 0.18}) saturate(${1 + bloom * 0.2})`,
      };
    }
    case "film_burn": {
      const burn = Math.max(1 - inProgress, outProgress);
      return {
        ...base,
        opacity: Math.max(0.14, Math.min(inProgress, 1 - outProgress * 0.3)),
        transform: `scale(${1.035 + burn * 0.035})`,
        filter: `sepia(${burn * 0.35}) brightness(${1 + burn * 0.7}) saturate(${1 + burn * 0.35})`,
      };
    }
    case "cross_zoom": {
      const zoom = Math.max(1 - inProgress, outProgress);
      return {
        ...base,
        opacity: Math.max(0.1, Math.min(inProgress, 1 - outProgress * 0.4)),
        transform: `translate3d(${(1 - inProgress) * 3 - outProgress * 3}%, 0, 0) scale(${1.02 + zoom * 0.18})`,
        filter: `blur(${zoom * 4.5}px) contrast(${1 + zoom * 0.08})`,
      };
    }
    case "ripple_warp": {
      const warp = Math.max(1 - inProgress, outProgress);
      return {
        ...base,
        opacity: Math.max(0.12, Math.min(inProgress, 1 - outProgress * 0.25)),
        transform: `translate3d(${(1 - inProgress) * 4 - outProgress * 4}%, ${Math.sin(params.absoluteFrame * 0.45) * warp * 1.2}%, 0) scale(${1.025 + warp * 0.04}) rotate(${Math.sin(params.absoluteFrame * 0.25) * warp * 0.45}deg)`,
        filter: `blur(${warp * 2.75}px) saturate(${1 + warp * 0.25})`,
      };
    }
    default:
      return base;
  }
}

/**
 * Pipeline v2 composition. Scenes keep their contiguous [startFrame, endFrame)
 * windows; a transition into scene i is centred on its startFrame, so the
 * outgoing scene renders half an overlap past its end and the incoming scene
 * pre-rolls half an overlap before its start. Both layers are styled from the
 * same progress value (lib/remotion/presentations.ts).
 */
function MainVideoV2(props: MainVideoInputProps) {
  const music = props.backgroundMusic;
  const scenes = [...props.scenes].sort((a, b) => a.startFrame - b.startFrame);
  const grade = gradeFilter(props.grade ?? null);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      <AbsoluteFill style={grade ? { filter: grade } : undefined}>
        {scenes.map((scene, i) => {
          const into = scene.transitionIn ?? null;
          const out = scenes[i + 1]?.transitionIn ?? null;
          const from = Math.max(0, scene.startFrame - (into ? into.frames / 2 : 0));
          const to = Math.min(props.durationInFrames, scene.endFrame + (out ? out.frames / 2 : 0));
          const duration = Math.max(1, to - from);
          return (
            <Sequence key={`${scene.index}-${scene.startFrame}`} from={from} durationInFrames={duration} layout="none">
              <PairedTransitionFrame scene={scene} next={scenes[i + 1] ?? null} sequenceFrom={from} zIndex={i + 1}>
                <Scene
                  directedMotion={scene.directedMotion}
                  sourceType={scene.sourceType}
                  imageUrl={scene.imageUrl}
                  videoUrl={scene.videoUrl}
                  videoDurationSeconds={scene.videoDurationSeconds}
                  videoPlaybackRate={scene.videoPlaybackRate}
                  videoMuted={scene.videoMuted}
                  videoShouldLoop={scene.videoShouldLoop}
                  videoPlayFrames={scene.videoPlayFrames}
                  videoHoldFrames={scene.videoHoldFrames}
                  transformPreset={scene.transformPreset}
                  animation={scene.animation}
                  durationInFrames={duration}
                  refined
                  emphasisFrames={scene.emphasisFrames?.map((frame) => frame - from)}
                  ambientVolume={scene.ambientVolume}
                  videoStartFrom={scene.continuousTake ? from : scene.videoTrimStartFrames}
                  reframe={scene.reframe}
                  videoLeadFrames={scene.videoLeadFrames}
                  audioFadeFrames={scene.audioFadeFrames}
                  productCard={scene.productCard}
                />
              </PairedTransitionFrame>
            </Sequence>
          );
        })}
      </AbsoluteFill>

      {props.grade?.grain ? <GrainOverlay amount={props.grade.grain} /> : null}

      {props.hook ? (
        <HookOverlay hook={props.hook} fontFamily={props.captions.render.fontFamily} />
      ) : null}

      {props.textCards?.length ? <TextCards cards={props.textCards} locale={props.textCardLocale} /> : null}

      {props.productEndCard ? <ProductEndCard card={props.productEndCard} fontFamily={props.captions.render.fontFamily} /> : null}

      <CaptionTrack
        chunks={props.captions.chunks}
        render={props.captions.render}
        locale={props.captions.locale}
        size={props.captions.size}
      />

      {(props.soundEffects ?? []).map((effect, i) => (
        <Sequence key={`sfx-${i}`} from={effect.startFrame} durationInFrames={effect.durationInFrames} layout="none">
          <Html5Audio src={effect.url} volume={effect.volume} />
        </Sequence>
      ))}

      {music ? (
        <Html5Audio src={music.url}
          volume={(frame) => music.volume * (music.envelope
            ? musicGainAtFrame(frame, props.durationInFrames, music.envelope)
            : fadeGain(frame, props.durationInFrames, props.musicFade ?? null))}
          loopVolumeCurveBehavior="extend" loop />
      ) : null}

      {props.voiceAudioUrl ? (
        <Html5Audio
          src={props.voiceAudioUrl}
          volume={1}
          playbackRate={props.voicePlaybackRate}
          {...(props.voiceTrimBeforeFrames ? { trimBefore: props.voiceTrimBeforeFrames } : {})}
        />
      ) : null}
    </AbsoluteFill>
  );
}

function PairedTransitionFrame({ scene, next, sequenceFrom, zIndex, children }: {
  scene: RenderScene;
  next: RenderScene | null;
  sequenceFrom: number;
  zIndex: number;
  children: React.ReactNode;
}) {
  const frame = useCurrentFrame();
  const absolute = sequenceFrom + frame;
  let style: TransitionLayerStyle = {};
  const into = scene.transitionIn;
  if (into && absolute < scene.startFrame + into.frames / 2) {
    const progress = (absolute - (scene.startFrame - into.frames / 2) + 0.5) / into.frames;
    style = transitionPairAt(into.preset, progress).enter;
  }
  const out = next?.transitionIn;
  if (out && next && absolute >= next.startFrame - out.frames / 2) {
    const progress = (absolute - (next.startFrame - out.frames / 2) + 0.5) / out.frames;
    style = { ...style, ...transitionPairAt(out.preset, progress).exit };
  }
  return (
    <AbsoluteFill style={{ overflow: "hidden", zIndex, willChange: "opacity, transform, filter, clip-path", ...style }}>
      {children}
    </AbsoluteFill>
  );
}

function gradeFilter(grade: RenderGrade | null): string | undefined {
  if (!grade) return undefined;
  const parts: string[] = [];
  if (Math.abs(grade.contrast - 1) > 0.001) parts.push(`contrast(${grade.contrast})`);
  if (Math.abs(grade.saturation - 1) > 0.001) parts.push(`saturate(${grade.saturation})`);
  if (Math.abs(grade.brightness - 1) > 0.001) parts.push(`brightness(${grade.brightness})`);
  if (grade.warmth > 0.001) parts.push(`sepia(${Math.min(1, grade.warmth) * 0.18})`);
  return parts.length ? parts.join(" ") : undefined;
}

/** Linear music fade in/out when no speech-ducking envelope is present. */
export function fadeGain(
  frame: number,
  durationInFrames: number,
  fade: { inFrames: number; outFrames: number } | null,
): number {
  if (!fade) return 1;
  const fadeIn = fade.inFrames > 0 ? Math.min(1, Math.max(0, frame / fade.inFrames)) : 1;
  const remaining = durationInFrames - frame;
  const fadeOut = fade.outFrames > 0 ? Math.min(1, Math.max(0, remaining / fade.outFrames)) : 1;
  return Math.min(fadeIn, fadeOut);
}

/** A 256px fractal-noise tile, drawn by the browser (no asset to host). */
const GRAIN_TILE = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="3" intercept="-1"/><feFuncG type="linear" slope="3" intercept="-1"/><feFuncB type="linear" slope="3" intercept="-1"/></feComponentTransfer></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>',
)}")`;

/**
 * Genre film grain over the picture (below hook card and captions). The tile
 * jumps to a new deterministic offset every frame so the grain moves like film.
 */
function GrainOverlay({ amount }: { amount: number }) {
  const frame = useCurrentFrame();
  const x = (frame * 73) % 256;
  const y = (frame * 151) % 256;
  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        zIndex: 800,
        backgroundImage: GRAIN_TILE,
        backgroundSize: "256px 256px",
        backgroundPosition: `${x}px ${y}px`,
        mixBlendMode: "overlay",
        opacity: Math.min(1, Math.max(0, amount)) * 0.5,
      }}
    />
  );
}
