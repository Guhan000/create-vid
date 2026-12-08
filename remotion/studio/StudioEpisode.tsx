// StudioEpisode (R1a · A5): draws one EDL. Clips with trims, held last
// frames and transitions; title and end cards; overlays; captions; and the
// mix (clip sound, narration, converted voices, effects, music that dips
// under speech). The Classic MainVideo composition is separate and untouched.
import { AbsoluteFill, Audio, Freeze, interpolate, Loop, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { EDL_SIZES, trackFade, type Edl, type EdlAspect, type EdlClip } from "../../lib/engine/edl-types";
import { Captions } from "./captions";
import { BODY_FONT, DISPLAY_FONT } from "./fonts";
import { Card, Overlay } from "./overlays";
import { PALETTE } from "./palette";
import { StillLayer } from "./still";
import { TemplateCard } from "./templates";

export type StudioEpisodeProps = { edl: Edl };

/** "static:clip.mp4" = a file in the public folder (previews); anything else is a URL. */
const media = (src: string) => (src.startsWith("static:") ? staticFile(src.slice(7)) : src);
const TRANSITION_FRAMES = 8;

const Placeholder: React.FC<{ label: string; index: number }> = ({ label, index }) => {
  const { width, height } = useVideoConfig();
  const unit = Math.min(width, height) / 1080;
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(${150 + index * 40}deg, ${PALETTE.card} 0%, ${PALETTE.surface} 55%, ${PALETTE.deep} 100%)`,
        justifyContent: "center",
        alignItems: "center",
        padding: "0 12%",
      }}
    >
      <div style={{ fontFamily: DISPLAY_FONT, fontSize: 30 * unit, letterSpacing: 4 * unit, color: PALETTE.gold, textTransform: "uppercase", marginBottom: 18 * unit }}>
        Clip {index + 1}
      </div>
      <div style={{ fontFamily: BODY_FONT, fontSize: 44 * unit, fontWeight: 600, color: PALETTE.textSecondary, textAlign: "center", lineHeight: 1.3, opacity: interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" }) }}>
        {label}
      </div>
    </AbsoluteFill>
  );
};

/**
 * R4 · E-D11: the box a clip of `sourceAspect` takes inside a frame when it
 * is fitted whole (the rest shows a blurred copy). Pixels of the frame.
 */
export function fitBox(frameW: number, frameH: number, sourceAspect: EdlAspect): { left: number; top: number; width: number; height: number } {
  const [sw, sh] = EDL_SIZES[sourceAspect];
  const scale = Math.min(frameW / sw, frameH / sh);
  const width = Math.round(sw * scale);
  const height = Math.round(sh * scale);
  return { left: Math.round((frameW - width) / 2), top: Math.round((frameH - height) / 2), width, height };
}

/** Whether clips are fitted over a blurred copy: only when asked and the shape changed. */
export const blurFit = (edl: Pick<Edl, "fit" | "source" | "aspect">) => edl.fit === "blur" && Boolean(edl.source) && edl.source!.aspect !== edl.aspect;

type Frame = { fadeOut?: boolean; seconds: number; fit?: Edl["fit"]; source?: Edl["source"]; aspect: EdlAspect };

const ClipLayer: React.FC<{ clip: EdlClip; index: number; frames: number; fadeOut: boolean; ends?: Frame }> = ({ clip, index, frames, fadeOut, ends }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  // R4 · E7: the clip's own sound fades with the video's ending.
  const volume = ends?.fadeOut && clip.volume ? (f: number) => clip.volume * endFade(ends, clip.from + f / fps) : clip.volume;
  const fadeIn = clip.transitionIn === "fade" ? interpolate(frame, [0, TRANSITION_FRAMES], [1, 0], { extrapolateRight: "clamp" }) : 0;
  const fadeEnd = fadeOut ? interpolate(frame, [frames - TRANSITION_FRAMES, frames], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const flash = clip.transitionIn === "flash" ? interpolate(frame, [0, 6], [0.85, 0], { extrapolateRight: "clamp" }) : 0;
  const picture = (muted: boolean) =>
    clip.src && clip.kind === "image" ? (
      <StillLayer src={clip.src} layer={clip.layer} motion={clip.motion ?? "push-in"} frames={frames} media={media} />
    ) : clip.src && clip.loop && clip.sourceSeconds ? (
      <Loop durationInFrames={Math.max(1, Math.round(clip.sourceSeconds * fps))}>
        <OffthreadVideo src={media(clip.src)} volume={muted ? 0 : volume} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </Loop>
    ) : clip.src ? (
      <OffthreadVideo src={media(clip.src)} startFrom={Math.round(clip.trimStart * fps)} volume={muted ? 0 : volume} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    ) : (
      <Placeholder label={clip.label ?? clip.id} index={index} />
    );
  // Fit with a blurred background: a blurred, darkened copy fills the frame; the clip sits whole in its own shape.
  const box = clip.src && ends && blurFit(ends) ? fitBox(width, height, ends.source!.aspect) : null;
  return (
    <AbsoluteFill>
      {box ? (
        <>
          <AbsoluteFill style={{ filter: `blur(${Math.round(Math.min(width, height) / 24)}px) brightness(0.55)`, transform: "scale(1.15)" }}>{picture(true)}</AbsoluteFill>
          <div style={{ position: "absolute", overflow: "hidden", ...box }}>{picture(false)}</div>
        </>
      ) : (
        picture(false)
      )}
      {flash > 0 ? <AbsoluteFill style={{ background: "#fff", opacity: flash }} /> : null}
      {fadeIn + fadeEnd > 0 ? <AbsoluteFill style={{ background: "#000", opacity: Math.max(fadeIn, fadeEnd) }} /> : null}
    </AbsoluteFill>
  );
};

/** Music level: `level`, dipping to `ducked` under speech with 0.25 s ramps; fades in and out. */
export function musicVolume(edl: Edl, t: number): number {
  const ramp = 0.25;
  let v = edl.music.level;
  for (const [a, b] of edl.duck) {
    if (t >= a - ramp && t <= b + ramp) {
      const into = t < a ? (t - (a - ramp)) / ramp : t > b ? 1 - (t - b) / ramp : 1;
      v = Math.min(v, edl.music.level - (edl.music.level - edl.music.ducked) * Math.max(0, Math.min(1, into)));
    }
  }
  const edge = Math.min(1, t / 1, (edl.seconds - t) / 1.2);
  return Math.max(0, v * Math.max(0, edge));
}

/** R4 · E7: with `fadeOut`, picture and sound fade over the last second (1 = no fade). */
export function endFade(edl: Pick<Edl, "fadeOut" | "seconds">, t: number): number {
  if (!edl.fadeOut) return 1;
  return Math.max(0, Math.min(1, (edl.seconds - t) / 1));
}

const FadeToBlack: React.FC<{ edl: Edl }> = ({ edl }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const o = 1 - endFade(edl, frame / fps);
  return o > 0 ? <AbsoluteFill style={{ background: "#000", opacity: o }} /> : null;
};

export const StudioEpisode: React.FC<StudioEpisodeProps> = ({ edl }) => {
  const { fps } = useVideoConfig();
  const f = (s: number) => Math.round(s * fps);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {edl.clips.map((clip, i) => {
        const frames = Math.max(1, f(clip.seconds));
        const next = edl.clips[i + 1];
        const fadeOut = Boolean(next && next.transitionIn === "fade" && Math.abs(next.from - (clip.from + clip.seconds)) < 0.01);
        return (
          <Sequence key={clip.id} from={f(clip.from)} durationInFrames={frames} name={`clip ${clip.id}`}>
            <ClipLayer clip={clip} index={i} frames={frames} fadeOut={fadeOut} ends={edl} />
          </Sequence>
        );
      })}
      {edl.clips
        .filter((c) => c.hold && c.hold > 0)
        .map((clip) => {
          const frames = Math.max(1, f(clip.seconds));
          return (
            <Sequence key={`${clip.id}-hold`} from={f(clip.from) + frames} durationInFrames={Math.max(1, f(clip.hold!))} name={`hold ${clip.id}`}>
              <Freeze frame={frames - 1}>
                <ClipLayer clip={{ ...clip, volume: 0, transitionIn: "cut" }} index={edl.clips.indexOf(clip)} frames={frames} fadeOut={false} ends={edl} />
              </Freeze>
            </Sequence>
          );
        })}
      {edl.cards.map((card) => (
        <Sequence key={card.id} from={f(card.from)} durationInFrames={Math.max(1, f(card.seconds))} name={`card ${card.id}`}>
          {card.kind === "template" && card.template ? (
            <TemplateCard template={card.template} durationFrames={Math.max(1, f(card.seconds))} />
          ) : (
            <Card card={card} durationFrames={Math.max(1, f(card.seconds))} />
          )}
        </Sequence>
      ))}
      {edl.overlays.map((o) => (
        <Sequence key={o.id} from={f(o.from)} durationInFrames={Math.max(1, f(o.until - o.from))} name={`${o.kind} ${o.id}`}>
          <Overlay overlay={o} durationFrames={Math.max(1, f(o.until - o.from))} />
        </Sequence>
      ))}
      <Captions style={edl.captions.style} words={edl.captions.words} position={edl.captions.position} size={edl.captions.size} hidden={edl.captions.hidden} />
      {edl.fadeOut ? <FadeToBlack edl={edl} /> : null}
      {edl.audio.map((a) =>
        a.kind === "music" ? (
          <Sequence key={a.id} from={f(a.from)} durationInFrames={Math.max(1, f(a.seconds ?? edl.seconds - a.from))} name="music">
            <Audio src={media(a.src)} loop={a.loop} volume={(frame) => musicVolume(edl, a.from + frame / fps) * endFade(edl, a.from + frame / fps) * trackFade(a, frame / fps)} />
          </Sequence>
        ) : (
          <Sequence key={a.id} from={f(a.from)} {...(a.seconds ? { durationInFrames: Math.max(1, f(a.seconds)) } : {})} name={`${a.kind} ${a.id}`}>
            <Audio
              src={media(a.src)}
              {...(a.trimStart ? { startFrom: Math.round(a.trimStart * fps) } : {})}
              volume={edl.fadeOut ? (frame) => a.volume * endFade(edl, a.from + frame / fps) : a.volume}
            />
          </Sequence>
        ),
      )}
    </AbsoluteFill>
  );
};
