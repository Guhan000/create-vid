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
    </>
  );
};
