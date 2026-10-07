// Separate Remotion entry for blog / SEO-page motion graphics, so the
// production video composition bundle (remotion/index.tsx) stays untouched.
import { Composition, Still, registerRoot } from "remotion";
import { HORROR_FPS, HORROR_FRAMES, HorrorIdeasCover, HorrorOg, type HorrorOgProps } from "./HorrorCover";
import { COVER_FPS, COVER_FRAMES, RedditStoryCover } from "./RedditStoryCover";
import { SHORTS_PAY_FPS, SHORTS_PAY_FRAMES, ShortsPayCover, ShortsPayOg, type ShortsPayOgProps } from "./ShortsPayCover";

const HORROR_OG_DEFAULTS: HorrorOgProps = {
  eyebrow: "Video generator · Horror",
  title: "AI horror story video generator",
  accent: "horror story",
  subtitle: "Dark AI scenes, a calm storyteller voice and captions that land on the scare.",
  hook: "Last night the elevator stopped at floor thirteen.",
  badge: "60s · 9:16",
};

const SHORTS_CALC_OG: ShortsPayOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "YouTube Shorts money calculator",
  accent: "money",
  subtitle: "Your engaged views and audience in, a realistic monthly range out.",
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
    <Composition id="ShortsPayCover" component={ShortsPayCover} fps={SHORTS_PAY_FPS} width={1280} height={720} durationInFrames={SHORTS_PAY_FRAMES} />
    <Still id="ShortsPayOg" component={ShortsPayOg} width={1200} height={630} defaultProps={SHORTS_CALC_OG} />
    <Still id="HorrorOg" component={HorrorOg} width={1200} height={630} defaultProps={HORROR_OG_DEFAULTS} />
  </>
);

registerRoot(BlogRoot);
