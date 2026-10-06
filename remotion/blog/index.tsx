// Separate Remotion entry for blog motion graphics, so the production
// video composition bundle (remotion/index.tsx) stays untouched.
import { Composition, registerRoot } from "remotion";
import { COVER_FPS, COVER_FRAMES, RedditStoryCover } from "./RedditStoryCover";

const BlogRoot: React.FC = () => (
  <>
    <Composition
      id="RedditStoryCover"
      component={RedditStoryCover}
      fps={COVER_FPS}
      width={1280}
      height={720}
      durationInFrames={COVER_FRAMES}
      defaultProps={{ gameplaySrc: "https://media.creatvid.com/gameplay/minecraft/minecraft_1_9-16.mp4" }}
    />
  </>
);

registerRoot(BlogRoot);
