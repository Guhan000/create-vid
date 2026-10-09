// Separate Remotion entry for blog / SEO-page motion graphics, so the
// production video composition bundle (remotion/index.tsx) stays untouched.
import { Composition, Still, registerRoot } from "remotion";
import { FACELESS_FPS, FACELESS_FRAMES, FacelessCover } from "./FacelessCover";
import { HOOKS_FPS, HOOKS_FRAMES, HooksCover, HooksOg, type HooksOgProps } from "./HooksCover";
import { HORROR_FPS, HORROR_FRAMES, HorrorIdeasCover, HorrorOg, type HorrorOgProps } from "./HorrorCover";
import { MOTIVATION_FPS, MOTIVATION_FRAMES, MotivationCover, MotivationOg, ScriptOg, type MotivationOgProps, type ScriptOgProps } from "./MotivationCover";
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

const HOOK_TOOL_OG: HooksOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "Viral hook generator",
  accent: "hook",
  subtitle: "Eight opening lines for any topic, one per proven hook pattern.",
};

const MOTIVATION_OG: MotivationOgProps = {
  eyebrow: "Video generator · Motivation",
  title: "Motivational video generator",
  accent: "Motivational",
  subtitle: "An original script, footage for every line, a steady narrator and punch captions.",
  hook: "Stop waiting for the mood. It shows up five minutes after you do.",
  badge: "60s · 9:16",
};

const SCRIPT_TOOL_OG: ScriptOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "YouTube Shorts script generator",
  accent: "script",
  subtitle: "Five timed beats for 30, 60 or 90 seconds, with a visual for every line.",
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
    <Composition id="HooksCover" component={HooksCover} fps={HOOKS_FPS} width={1280} height={720} durationInFrames={HOOKS_FRAMES} />
    <Still id="HooksOg" component={HooksOg} width={1200} height={630} defaultProps={HOOK_TOOL_OG} />
    <Composition id="FacelessCover" component={FacelessCover} fps={FACELESS_FPS} width={1280} height={720} durationInFrames={FACELESS_FRAMES} />
    <Composition id="MotivationCover" component={MotivationCover} fps={MOTIVATION_FPS} width={1280} height={720} durationInFrames={MOTIVATION_FRAMES} />
    <Still id="MotivationOg" component={MotivationOg} width={1200} height={630} defaultProps={MOTIVATION_OG} />
    <Still id="ScriptOg" component={ScriptOg} width={1200} height={630} defaultProps={SCRIPT_TOOL_OG} />
  </>
);

registerRoot(BlogRoot);
