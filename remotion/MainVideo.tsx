import type { MainVideoInputProps } from "../lib/remotion/types";
import { AbsoluteFill, Html5Audio, Sequence } from "remotion";
import { CaptionTrack } from "./CaptionTrack";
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
  const music = props.backgroundMusic;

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
              sourceType={scene.sourceType}
              imageUrl={scene.imageUrl}
              videoUrl={scene.videoUrl}
              videoDurationSeconds={scene.videoDurationSeconds}
              videoPlaybackRate={scene.videoPlaybackRate}
              videoMuted={scene.videoMuted}
              videoShouldLoop={scene.videoShouldLoop}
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

      {music ? (
        <Html5Audio src={music.url} volume={music.volume} loop />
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
