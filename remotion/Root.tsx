// Relative imports (not "@/...") on purpose: Remotion's webpack already
// claims the "@" alias for its own internals, so any path starting with @/
// won't resolve here. Next.js still uses "@/..." in app/lib code.
import {
  aspectToDimensions,
  MAIN_COMPOSITION_ID,
  VIDEO_FPS,
} from "../lib/remotion/composition-config";
import { DEFAULT_INPUT_PROPS, type MainVideoInputProps } from "../lib/remotion/types";
import { Composition } from "remotion";
import { MainVideo } from "./MainVideo";
import { EDL_FPS, STUDIO_COMPOSITION_ID, type EdlAspect } from "../lib/engine/edl-types";
import { StudioEpisode, type StudioEpisodeProps } from "./studio/StudioEpisode";
import { fixtureEdl } from "./studio/fixture";

const studioMetadata = ({ props }: { props: StudioEpisodeProps }) => ({
  width: props.edl.width,
  height: props.edl.height,
  fps: props.edl.fps || EDL_FPS,
  durationInFrames: Math.max(1, Math.round(props.edl.seconds * (props.edl.fps || EDL_FPS)) || 1),
});
const PREVIEW_ASPECTS: [string, EdlAspect][] = [["9x16", "9:16"], ["16x9", "16:9"], ["1x1", "1:1"], ["4x5", "4:5"]];

/**
 * Remotion compositions registry. One single composition handles every aspect
 * — width/height/duration are computed from inputProps via calculateMetadata.
 *
 * Note: `defaultProps` is what Remotion Studio shows in the preview; the
 * Lambda render receives real props from our Inngest function.
 */
export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id={MAIN_COMPOSITION_ID}
        component={MainVideo}
        fps={VIDEO_FPS}
        // These are placeholders — overridden by calculateMetadata().
        width={1080}
        height={1920}
        durationInFrames={30}
        defaultProps={DEFAULT_INPUT_PROPS}
        calculateMetadata={({ props }) => {
          const p = props as MainVideoInputProps;
          const { width, height } = aspectToDimensions(p.aspect);
          return {
            width,
            height,
            fps: p.fps || VIDEO_FPS,
            // Never hand Remotion NaN: fail loudly upstream, render a frame here.
            durationInFrames: Math.max(1, Math.round(p.durationInFrames) || 1),
          };
        }}
      />
      {/* Studio (R1a · A5): the engine renders this one with a real EDL. */}
      <Composition
        id={STUDIO_COMPOSITION_ID}
        component={StudioEpisode}
        fps={EDL_FPS}
        width={1080}
        height={1920}
        durationInFrames={30}
        defaultProps={{ edl: fixtureEdl("9:16") }}
        calculateMetadata={studioMetadata}
      />
      {/* Previews of the sample EDL in every Studio shape (placeholder clips, captions, overlays). */}
      {PREVIEW_ASPECTS.map(([name, aspect]) => (
        <Composition
          key={name}
          id={`StudioPreview-${name}`}
          component={StudioEpisode}
          fps={EDL_FPS}
          width={1080}
          height={1920}
          durationInFrames={30}
          defaultProps={{ edl: fixtureEdl(aspect) }}
          calculateMetadata={studioMetadata}
        />
      ))}
    </>
  );
};
