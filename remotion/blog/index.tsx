// Separate Remotion entry for blog / SEO-page motion graphics, so the
// production video composition bundle (remotion/index.tsx) stays untouched.
import { Composition, Still, registerRoot } from "remotion";
import { HORROR_FPS, HORROR_FRAMES, HorrorIdeasCover, HorrorOg, type HorrorOgProps } from "./HorrorCover";
import { COVER_FPS, COVER_FRAMES, RedditStoryCover } from "./RedditStoryCover";

const HORROR_OG_DEFAULTS: HorrorOgProps = {
  eyebrow: "Video generator · Horror",
  title: "AI horror story video generator",
  accent: "horror story",
  subtitle: "Dark AI scenes, a calm storyteller voice and captions that land on the scare.",
  hook: "Last night the elevator stopped at floor thirteen.",
  badge: "60s · 9:16",
};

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
    <Composition id="HorrorIdeasCover" component={HorrorIdeasCover} fps={HORROR_FPS} width={1280} height={720} durationInFrames={HORROR_FRAMES} />
    <Still id="HorrorOg" component={HorrorOg} width={1200} height={630} defaultProps={HORROR_OG_DEFAULTS} />
  </>
);

registerRoot(BlogRoot);
