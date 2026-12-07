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
import { fixtureEdl, reshapedEdl, stillsEdl, templateEdl } from "./studio/fixture";
import { TEMPLATE_IDS } from "../lib/engine/templates";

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
      {/* Template library (R2a · A1): each template with sample props, then all ten in the light and bold themes. */}
      {TEMPLATE_IDS.map((id) => (
        <Composition
          key={id}
          id={`StudioTemplate-${id.replace(/_/g, "-")}`}
          component={StudioEpisode}
          fps={EDL_FPS}
          width={1080}
          height={1920}
          durationInFrames={30}
          defaultProps={{ edl: templateEdl([id]) }}
          calculateMetadata={studioMetadata}
        />
      ))}
      {(["dark", "light", "bold"] as const).map((theme) => (
        <Composition
          key={theme}
          id={`StudioTemplates-all-${theme}`}
          component={StudioEpisode}
          fps={EDL_FPS}
          width={1080}
          height={1920}
          durationInFrames={30}
          defaultProps={{ edl: templateEdl("all", "9:16", theme, "purple") }}
          calculateMetadata={studioMetadata}
        />
      ))}
      {/* Animated stills (R2a · A2): push in, pull out, pans and parallax on a drawn scene. */}
      <Composition
        id="StudioStills-9x16"
        component={StudioEpisode}
        fps={EDL_FPS}
        width={1080}
        height={1920}
        durationInFrames={30}
        defaultProps={{ edl: stillsEdl("9:16") }}
        calculateMetadata={studioMetadata}
      />
      {/* Shape change (R4 · E-D11): 9:16 stills made 16:9, cropped to fill or fitted over a blurred copy. */}
      {(["crop", "blur"] as const).map((fit) => (
        <Composition
          key={fit}
          id={`StudioReshape-16x9-${fit}`}
          component={StudioEpisode}
          fps={EDL_FPS}
          width={1920}
          height={1080}
          durationInFrames={30}
          defaultProps={{ edl: reshapedEdl("16:9", fit) }}
          calculateMetadata={studioMetadata}
        />
      ))}
      <Composition
        id="StudioTemplates-all-16x9"
        component={StudioEpisode}
        fps={EDL_FPS}
        width={1920}
        height={1080}
        durationInFrames={30}
        defaultProps={{ edl: templateEdl("all", "16:9") }}
        calculateMetadata={studioMetadata}
      />
    </>
  );
};
