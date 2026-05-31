import type { MainVideoInputProps } from "../lib/remotion/types";
import { AbsoluteFill, Audio, Sequence } from "remotion";
import { CaptionTrack } from "./CaptionTrack";
import { Scene } from "./Scene";

/**
 * The video. Layered top-to-bottom:
 *   1. Background fill (so empty frames are never transparent on export).
 *   2. Scene sequences (one image per scene with its entrance animation).
 *   3. Caption overlay (drawn last so it stays on top of everything).
 *   4. Voiceover audio (full duration).
 */
export const MainVideo: React.FC<MainVideoInputProps> = (props) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {props.scenes.map((scene) => {
        const duration = Math.max(1, scene.endFrame - scene.startFrame);
        return (
          <Sequence
            key={scene.index}
            from={scene.startFrame}
            durationInFrames={duration}
            layout="none"
          >
            <Scene
              imageUrl={scene.imageUrl}
              animation={scene.animation}
              durationInFrames={duration}
            />
          </Sequence>
        );
      })}

      <CaptionTrack
        chunks={props.captions.chunks}
        render={props.captions.render}
      />

      {props.voiceAudioUrl ? <Audio src={props.voiceAudioUrl} /> : null}
    </AbsoluteFill>
  );
};
