// Separate Remotion entry for blog / SEO-page motion graphics, so the
// production video composition bundle (remotion/index.tsx) stays untouched.
import { Composition, Still, registerRoot } from "remotion";
import { FACELESS_FPS, FACELESS_FRAMES, FacelessCover } from "./FacelessCover";
import { HOOKS_FPS, HOOKS_FRAMES, HooksCover, HooksOg, type HooksOgProps } from "./HooksCover";
import { HISTORY_IDEAS_FRAMES, HistoryIdeasCover, IDEAS_FPS, SCORECARD_FRAMES, ScorecardCover } from "./IdeasCovers";
import { HORROR_FPS, HORROR_FRAMES, HorrorIdeasCover, HorrorOg, type HorrorOgProps } from "./HorrorCover";
import {
  ChannelIdeasOg,
  MOTIVATION_FPS,
  MOTIVATION_FRAMES,
  MotivationCover,
  MotivationOg,
  ScriptOg,
  type ChannelIdeasOgProps,
  type MotivationOgProps,
  type ScriptOgProps,
} from "./MotivationCover";
import { AiPolicyCover, FakeTextOg, POLICY_COVER_FRAMES, POLICY_FPS, TitlesOg, type ToolOgProps } from "./PolicyCovers";
import { COVER_FPS, COVER_FRAMES, RedditStoryCover } from "./RedditStoryCover";
import { PLATFORM_PAY_FPS, PLATFORM_PAY_FRAMES, PlatformPayCover, TikTokCalcOg, type TikTokCalcOgProps } from "./PlatformPayCover";
import { TRUE_CRIME_FPS, TRUE_CRIME_FRAMES, TrueCrimeCover } from "./TrueCrimeCover";
import { CHRISTIAN_FPS, CHRISTIAN_FRAMES, ChristianIdeasCover } from "./ChristianIdeasCover";
import { WordsTimerOg, type WordsTimerOgProps } from "./WordsTimerOg";
import { FACTS_IDEAS_FPS, FACTS_IDEAS_FRAMES, FactsIdeasCover } from "./FactsIdeasCover";
import { PARKOUR_FPS, PARKOUR_FRAMES, ParkourCover } from "./ParkourCover";
import { SHORTS_ALGO_FPS, SHORTS_ALGO_FRAMES, ShortsAlgorithmCover } from "./ShortsAlgorithmCover";
import { TEXT_STORY_FPS, TEXT_STORY_FRAMES, TextStoryCover } from "./TextStoryCover";
import { BedtimeStoryOg, KIDS_STORY_FPS, KIDS_STORY_FRAMES, KidsStoryCover, type BedtimeOgProps } from "./KidsStoryCover";
import { SHORTS_PAY_FPS, SHORTS_PAY_FRAMES, ShortsPayCover, ShortsPayOg, type ShortsPayOgProps } from "./ShortsPayCover";
import { HashtagOg, SHORTS_IDEAS_FPS, SHORTS_IDEAS_FRAMES, ShortsIdeasCover, VideoIdeasOg, type IdeasToolOgProps } from "./ShortsIdeasCover";
import { CaptionOg, POSTING_TIME_FPS, POSTING_TIME_FRAMES, PostingTimeCover, type CaptionOgProps } from "./PostingTimeCover";
import { ENGAGEMENT_FPS, ENGAGEMENT_FRAMES, EngagementCover, EngagementOg, type EngagementOgProps } from "./EngagementCover";
import { DescriptionOg, YOUTUBE_SEO_FPS, YOUTUBE_SEO_FRAMES, YouTubeSeoCover, type DescriptionOgProps } from "./YouTubeSeoCover";
import { BIO_FPS, BIO_FRAMES, BioOg, InstagramBioCover, type BioOgProps } from "./BioCover";
import { TIKTOK_ALGO_FPS, TIKTOK_ALGO_FRAMES, TikTokAlgorithmCover } from "./TikTokAlgorithmCover";
import { SafeZoneOg, VIDEO_SIZE_FPS, VIDEO_SIZE_FRAMES, VideoSizeCover, type SafeZoneOgProps } from "./VideoSizeCover";
import { THUMB_FPS, THUMB_FRAMES, ThumbnailSizeCover, ThumbnailToolOg, type ThumbnailOgProps } from "./ThumbnailCover";
import { AlternativesOg, STATS_FPS, STATS_FRAMES, ShortsPlatformOg, StatsCover, VsOg, type AlternativesOgProps, type OgProps, type ShortsOgProps, type VsOgProps } from "./Oct29Covers";
import { REDDIT_IDEAS_FPS, REDDIT_IDEAS_FRAMES, RedditIdeasCover } from "./Nov10Covers";
import { StoryToolOg, YouTubeMoneyOg, type ToolOgProps as Nov11OgProps } from "./Nov11Covers";
import { AI_VIDEOS_FPS, AI_VIDEOS_FRAMES, AiStoryOg, AiVideosCover, VideoPromptOg, type Nov12OgProps } from "./Nov12Covers";
import { AiAnimalOg, AiCartoonOg, ProductVideoOg, TikTokPlatformOg, type Nov14OgProps } from "./Nov14Covers";
import { AiFunnyOg, AiTravelOg } from "./Nov15Covers";
import { AiPromoVideoOg, AiVideoAdsOg } from "./Nov16Covers";
import { AiDocumentaryOg, AiEducationalVideoOg } from "./Nov17Covers";
import { AiFinanceOg, ReelsPlatformOg } from "./Nov17cCovers";
import { BrainrotOg, EARNINGS_FPS, EARNINGS_FRAMES, FacelessEarningsCover, FilmScriptOg } from "./Nov23Covers";
import { BEST_SHORTS_FRAMES, BEST_TIKTOK_FRAMES, BestShortsCover, BestTiktokCover } from "./Nov24Covers";
import { AI_INCOME_FPS, AI_INCOME_FRAMES, AiIncomeCover } from "./Nov25Covers";
import { AUTOMATION_FPS, AUTOMATION_FRAMES, AiFantasyOg, AutomationCover, FANTASY_FPS, FANTASY_FRAMES, FantasyIdeasCover } from "./Nov27Covers";
import { RETENTION_FPS, RETENTION_FRAMES, RetentionCover, RetentionOg } from "./Nov29Covers";
import { INVIDEO_ALTERNATIVES } from "../../lib/content/compare/invideo-alternatives";
import { AspectRatioOg, REFRAME_FPS, REFRAME_FRAMES, ReframeCover, YPP_FPS, YPP_FRAMES, YppCover } from "./Nov17bCovers";
import { BEST_FACELESS_FRAMES, BEST_LIST_FPS, BEST_REDDIT_FRAMES, BEST_UGC_FRAMES, BestFacelessCover, BestRedditCover, BestUgcCover, BEST_MODELS_FPS, BEST_MODELS_FRAMES, BestModelsCover, FRUIT_FPS, FRUIT_FRAMES, FruitDramaCover, SHORT_FILM_FPS, SHORT_FILM_FRAMES, ShortFilmCover } from "./Nov21Covers";
import { ARCADS_ALTERNATIVES } from "../../lib/content/compare/arcads-alternatives";
import { CRAYO, CREATVID, INVIDEO } from "../../lib/content/competitors";
import { CRAYO_ALTERNATIVES } from "../../lib/content/compare/crayo-alternatives";
import { WYR_FPS, WYR_FRAMES, WouldYouRatherCover, WyrNicheOg, WyrToolOg, type WyrOgProps } from "./WouldYouRatherCover";
import { TALKING_OBJECTS_FPS, TALKING_OBJECTS_FRAMES, TalkingObjectsCover } from "./TalkingObjectsCover";

const WYR_TOOL_OG: WyrOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "Would you rather generator",
  accent: "Would you rather",
  subtitle: "Shuffle 120 hand-written questions or have AI write ten on any topic, then download each as a 1080 × 1920 card.",
};

const WYR_NICHE_OG: WyrOgProps = {
  eyebrow: "AI video generator",
  title: "Would you rather video maker",
  accent: "Would you rather",
  subtitle: "A round of questions in, a narrated Short out: a scene for every option, a spoken countdown and big captions.",
};

const VS_REVID_OG: OgProps = {
  eyebrow: "Compared Nov 2026",
  title: "CreatVid vs Revid",
  accent: "vs",
  subtitle: "Prices, Shorts per plan, formats and posting, checked on each tool's own site.",
};

const REVID_ALTERNATIVES_OG: OgProps = {
  eyebrow: "6 tools · Checked Nov 2026",
  title: "Revid alternatives",
  accent: "alternatives",
  subtitle: "From autopilot channels to Reddit story makers, with prices and what each does best.",
};

const VS_CRAYO_OG: VsOgProps = {
  eyebrow: "Compared Nov 2026",
  title: "CreatVid vs Crayo",
  accent: "vs",
  subtitle: "Who writes the story, gameplay, posting and price per video, checked on each tool's own site.",
  competitor: CRAYO.name,
  rows: [
    { label: "Writes the story", us: "From one line", them: "You paste it" },
    { label: "Posting", us: "Auto-scheduled", them: "Export only" },
    { label: "Gameplay", us: `${CREATVID.games.length} named games`, them: "Not named" },
    { label: "Voice languages", us: CREATVID.voiceLanguages, them: "\"Most\"" },
  ],
};

const CRAYO_ALTERNATIVES_OG: AlternativesOgProps = {
  eyebrow: `${CRAYO_ALTERNATIVES.picks.length} tools · Checked Nov 2026`,
  title: "Crayo alternatives",
  accent: "alternatives",
  subtitle: "Reddit story and gameplay video makers, with prices, posting and what each does best.",
  picks: CRAYO_ALTERNATIVES.picks.filter((slug) => slug !== "creatvid"),
};

const ARCADS_ALTERNATIVES_OG: AlternativesOgProps = {
  eyebrow: `${ARCADS_ALTERNATIVES.picks.length} tools · Checked Nov 2026`,
  title: "Arcads alternatives",
  accent: "alternatives",
  subtitle: "AI UGC ad makers with public prices, product-in-hand ads and what each does best.",
  picks: ARCADS_ALTERNATIVES.picks.filter((slug) => slug !== "creatvid"),
};

const VS_INVIDEO_OG: VsOgProps = {
  eyebrow: "Compared Nov 2026",
  title: "CreatVid vs InVideo AI",
  accent: "vs",
  subtitle: "Formats, credits, posting and price, checked on each tool's own site.",
  competitor: INVIDEO.name,
  rows: [
    { label: "Built for", us: "Short-form", them: "Any video" },
    { label: "Posting", us: "Auto-scheduled", them: "Export only" },
    { label: "Credit cost", us: "Shown before render", them: "Can change" },
    { label: "Voice languages", us: CREATVID.voiceLanguages, them: INVIDEO.voiceLanguages },
  ],
};

const INVIDEO_ALTERNATIVES_OG: AlternativesOgProps = {
  eyebrow: `${INVIDEO_ALTERNATIVES.picks.length} tools · Checked Nov 2026`,
  title: "InVideo AI alternatives",
  accent: "alternatives",
  subtitle: "Short-form video makers, clippers and avatar tools, with prices and what each does best.",
  picks: INVIDEO_ALTERNATIVES.picks.filter((slug) => slug !== "creatvid"),
};

const SHORTS_PLATFORM_OG: ShortsOgProps = {
  eyebrow: "For YouTube Shorts",
  title: "AI Shorts generator",
  accent: "Shorts",
  subtitle: "Script, voice, visuals and captions in 9:16 1080p, scheduled straight to your channel.",
  posterA: "https://media.creatvid.com/assets/tools-assets/niche/fun-facts/sample-1.webp",
  posterB: "https://media.creatvid.com/assets/tools-assets/niche/history/sample-1.webp",
};

const THUMBNAIL_TOOL_OG: ThumbnailOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "YouTube thumbnail preview",
  accent: "thumbnail",
  subtitle: "See it on Home, Search, Up next and the phone feed, compare up to three, and check it against YouTube's rules.",
};

const SAFE_ZONE_TOOL_OG: SafeZoneOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "Safe zone checker",
  accent: "Safe zone",
  subtitle: "See what TikTok, Reels and Shorts cover on your video, and check captions on all three at once.",
};

const BIO_TOOL_OG: BioOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "Bio generator for Instagram and TikTok",
  accent: "Bio",
  subtitle: "Six bios in one run, each counted against the app's limit: 150 characters on Instagram, 80 on TikTok.",
};

const DESCRIPTION_TOOL_OG: DescriptionOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "YouTube description generator",
  accent: "description",
  subtitle: "Three opening lines with your search phrase first, chapters checked against YouTube's rules and a 5,000 limit counter.",
};

const ENGAGEMENT_TOOL_OG: EngagementOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "Engagement rate calculator",
  accent: "Engagement rate",
  subtitle: "By views, reach and followers, compared like for like with 2026 TikTok, Reels and Shorts studies.",
};

const CAPTION_TOOL_OG: CaptionOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "Caption generator",
  accent: "Caption",
  subtitle: "Six captions for TikTok and Instagram Reels, with a preview of what shows before \"more\".",
};

const VIDEO_IDEAS_TOOL_OG: IdeasToolOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "Video ideas generator",
  accent: "ideas",
  subtitle: "Ten ideas for your niche, one per proven Shorts format, each with a title, a hook and what to show.",
};

const HASHTAG_TOOL_OG: IdeasToolOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "Hashtag generator",
  accent: "Hashtag",
  subtitle: "Five tags sized to 2026 rules for YouTube Shorts, TikTok and Instagram Reels.",
};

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

const HISTORY_OG: MotivationOgProps = {
  eyebrow: "Video generator · History",
  title: "AI history video generator",
  accent: "history",
  subtitle: "A script that opens at the turning point, period-style AI scenes and a storyteller voice.",
  hook: "In 1858, London smelled so bad its own Parliament talked about leaving.",
  badge: "60s · 9:16",
};

const FACTS_OG: MotivationOgProps = {
  eyebrow: "Video generator · Facts",
  title: "Facts video generator",
  accent: "Facts",
  subtitle: "One true fact, a hook that states it, a script that proves it and bold captions.",
  hook: "Sharks are older than trees. About sixty million years older.",
  badge: "60s · 9:16",
};

const TRUE_CRIME_OG: MotivationOgProps = {
  eyebrow: "Video generator · True crime",
  title: "True crime video generator",
  accent: "True crime",
  subtitle: "A script built from the record, places and evidence instead of faces, and a steady narrator.",
  hook: "In 1963, a gang stopped a mail train with a glove and a few batteries.",
  badge: "60s · 9:16",
};

const CHANNEL_IDEAS_OG: ChannelIdeasOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "Faceless channel idea generator",
  accent: "channel idea",
  subtitle: "Three concepts from your interests, each with a video setup, monthly cost and six first videos.",
};

const TITLES_TOOL_OG: ToolOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "YouTube Shorts title generator",
  accent: "title",
  subtitle: "Eight titles for your Short, one per style, marked for search or the feed.",
};

const FAKE_TEXT_TOOL_OG: ToolOgProps = {
  eyebrow: "Free tool · No watermark",
  title: "Fake text message generator",
  accent: "text message",
  subtitle: "A 1080×1920 chat screen, transparent bubbles, or a ZIP with one frame per message.",
};

const TIKTOK_CALC_OG: TikTokCalcOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "TikTok money calculator",
  accent: "money",
  subtitle: "Only the views Creator Rewards actually pays on: 1-minute videos, qualified, in program countries.",
};

const BIBLE_STORIES_OG: MotivationOgProps = {
  eyebrow: "Video generator · Bible stories",
  title: "AI Bible story video generator",
  accent: "Bible story",
  subtitle: "A script that stays with the chapter, reverent AI scenes, a storyteller voice and the reference on screen.",
  hook: "The king ordered the furnace heated seven times hotter than usual.",
  badge: "60s · 9:16",
};

const YOUTUBE_MONEY_OG: Nov11OgProps = {
  eyebrow: "Free tool · 2026 RPM by niche",
  title: "YouTube money calculator",
  accent: "money",
  subtitle: "Long-video ad earnings from your views, niche, viewers' countries and the time of year.",
};

const STORY_TOOL_OG: Nov11OgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "AI story generator",
  accent: "story",
  subtitle: "Original short stories in 10 genres, from a 1-minute narration to a 1,500-word read.",
};

const AI_STORY_OG: Nov12OgProps = {
  eyebrow: "Video generator · Any genre",
  title: "AI story video generator",
  accent: "story",
  subtitle: "One line of idea becomes a narrated Short: a script with a turn, a scene for every line and captions.",
};

const VIDEO_PROMPT_OG: Nov12OgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "AI video prompt generator",
  accent: "prompt",
  subtitle: "Three shot-ready prompts with camera, light and sound for Seedance, Kling, Wan and more.",
};

const TIKTOK_PLATFORM_OG: Nov14OgProps = {
  eyebrow: "Video generator · Posts to TikTok",
  title: "AI TikTok video generator",
  accent: "TikTok",
  subtitle: "Idea to a finished 9:16 TikTok with voice, visuals and captions, posted on schedule with the AI label set.",
};

const AI_CARTOON_OG: Nov14OgProps = {
  eyebrow: "Video generator · 8 cartoon styles",
  title: "AI cartoon video generator",
  accent: "cartoon",
  subtitle: "A one-line idea becomes a narrated cartoon: 3D animated, anime, claymation, comic book or pixel art.",
};

const PRODUCT_VIDEO_OG: Nov14OgProps = {
  eyebrow: "Video generator · For sellers",
  title: "AI product video generator",
  accent: "product",
  subtitle: "Your product photo becomes a commercial-style clip with sound, a 30-second ad or a talking mascot.",
};

const AI_ANIMAL_OG: Nov14OgProps = {
  eyebrow: "Video generator · Pets and wildlife",
  title: "AI animal video generator",
  accent: "animal",
  subtitle: "Funny pet clips and wildlife shots with real sound, talking animals and narrated animal facts.",
};

const AI_TRAVEL_OG: Nov14OgProps = {
  eyebrow: "Video generator · Real places",
  title: "AI travel video generator",
  accent: "travel",
  subtitle: "Name a place and get a narrated travel video on real stock footage, with captions and acoustic music.",
};

const AI_FUNNY_OG: Nov14OgProps = {
  eyebrow: "Video generator · Comedy",
  title: "AI funny video generator",
  accent: "funny",
  subtitle: "Skits where characters speak their own lines, deadpan mock documentaries and talking-object rants.",
};

const AI_VIDEO_ADS_OG: Nov14OgProps = {
  eyebrow: "Video generator · Ads",
  title: "AI video ad generator",
  accent: "ad",
  subtitle: "An AI creator holds your real product and pitches it, with 3D product shots cut in. Test hooks without a reshoot.",
};

const AI_PROMO_VIDEO_OG: Nov14OgProps = {
  eyebrow: "Video generator · Business",
  title: "AI promo video generator",
  accent: "promo",
  subtitle: "Sales, launches and events: a narrated promo or a scene in your own shop, scheduled to five platforms.",
};

const AI_EDUCATIONAL_VIDEO_OG: Nov14OgProps = {
  eyebrow: "Video generator · Education",
  title: "AI educational video generator",
  accent: "educational",
  subtitle: "A topic and a grade level in, a narrated lesson out: a scene for every idea and captions on every word.",
};

const ASPECT_RATIO_OG: Nov14OgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "Aspect ratio calculator",
  accent: "Aspect ratio",
  subtitle: "Any size's exact ratio, resizing without stretching, and what a 16:9 to 9:16 crop or fit keeps, with the ffmpeg command.",
};

const AI_DOCUMENTARY_OG: Nov14OgProps = {
  eyebrow: "Video generator · Mini-docs",
  title: "AI documentary video generator",
  accent: "documentary",
  subtitle: "Real events told like a documentary: a cold open, the turn and the aftermath, in an archival or painted look.",
};

const BRAINROT_OG: Nov14OgProps = {
  eyebrow: "Video generator · 3D Character, AI Clip, Gameplay",
  title: "AI brainrot video generator",
  accent: "brainrot",
  subtitle: "Invent a creature, give it a name and a theme song, then turn it into reveals, lore, skits and split-screen stories.",
};

const AI_FANTASY_OG: Nov14OgProps = {
  eyebrow: "Video generator · AI Film, AI Clip, Faceless",
  title: "AI fantasy video generator",
  accent: "fantasy",
  subtitle: "Knights, dragons and dark-fantasy worlds as short films where the characters speak, with the same cast in every episode.",
};

const RETENTION_OG: Nov14OgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "Audience retention calculator",
  accent: "retention",
  subtitle: "Average percentage viewed from watch time on YouTube, Shorts, TikTok or Reels, and the part of the video where viewers leave.",
};

const FILM_SCRIPT_OG: Nov14OgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "Short film script generator",
  accent: "film script",
  subtitle: "One sentence in, a shot-by-shot script out: cast, camera, sound, and every line sized to fit its shot.",
};

const REELS_PLATFORM_OG: Nov14OgProps = {
  eyebrow: "Video generator · Posts to Instagram",
  title: "AI Reels generator for Instagram",
  accent: "Reels",
  subtitle: "Idea to a finished 9:16 Reel with voice, visuals and captions, framed for the 3:4 grid and posted on schedule.",
};

const AI_FINANCE_OG: Nov14OgProps = {
  eyebrow: "Video generator · Money tips",
  title: "AI finance video generator",
  accent: "finance",
  subtitle: "Money tips for US viewers with the math worked out in dollars, a calm narrator and no get-rich promises.",
};

const WORDS_TIMER_OG: WordsTimerOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "Words to minutes calculator",
  accent: "minutes",
  subtitle: "Paste a script, see how long it takes to say, line by line, at five real speaking paces.",
};

const SPACE_OG: MotivationOgProps = {
  eyebrow: "Video generator · Space",
  title: "Space facts video generator",
  accent: "Space",
  subtitle: "One checked fact, honest numbers, illustrated worlds and a calm documentary voice.",
  hook: "Mars is the red planet. Its sunsets are blue.",
  badge: "60s · 9:16",
};

const BEDTIME_TOOL_OG: BedtimeOgProps = {
  eyebrow: "Free tool · No sign-up",
  title: "Bedtime story generator",
  accent: "Bedtime",
  subtitle: "An original story to read aloud tonight, pitched to your child's age, with an ending that winds down.",
};

const KIDS_STORIES_OG: MotivationOgProps = {
  eyebrow: "Video generator · Kids' stories",
  title: "Bedtime story video generator",
  accent: "Bedtime story",
  subtitle: "Original stories, soft illustrated scenes, a gentle narrator and read-along captions.",
  hook: "At the bottom of the garden lived a snail who had never seen the stars.",
  badge: "90s · 9:16",
};

const MYSTERY_OG: MotivationOgProps = {
  eyebrow: "Video generator · Mysteries",
  title: "Unsolved mysteries video generator",
  accent: "mysteries",
  subtitle: "One real case: what was found, what's missing, the best theory and the open question.",
  hook: "In December 1872, sailors found a ship drifting in the Atlantic. Not a single person aboard.",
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
    <Composition id="ShortsPayCover" component={ShortsPayCover} fps={SHORTS_PAY_FPS} width={1280} height={720} durationInFrames={SHORTS_PAY_FRAMES} />
    <Still id="ShortsPayOg" component={ShortsPayOg} width={1200} height={630} defaultProps={SHORTS_CALC_OG} />
    <Still id="HorrorOg" component={HorrorOg} width={1200} height={630} defaultProps={HORROR_OG_DEFAULTS} />
    <Composition id="HooksCover" component={HooksCover} fps={HOOKS_FPS} width={1280} height={720} durationInFrames={HOOKS_FRAMES} />
    <Still id="HooksOg" component={HooksOg} width={1200} height={630} defaultProps={HOOK_TOOL_OG} />
    <Composition id="FacelessCover" component={FacelessCover} fps={FACELESS_FPS} width={1280} height={720} durationInFrames={FACELESS_FRAMES} />
    <Composition id="MotivationCover" component={MotivationCover} fps={MOTIVATION_FPS} width={1280} height={720} durationInFrames={MOTIVATION_FRAMES} />
    <Still id="MotivationOg" component={MotivationOg} width={1200} height={630} defaultProps={MOTIVATION_OG} />
    <Still id="ScriptOg" component={ScriptOg} width={1200} height={630} defaultProps={SCRIPT_TOOL_OG} />
    <Still id="HistoryOg" component={MotivationOg} width={1200} height={630} defaultProps={HISTORY_OG} />
    <Still id="FactsOg" component={MotivationOg} width={1200} height={630} defaultProps={FACTS_OG} />
    <Still id="ChannelIdeasOg" component={ChannelIdeasOg} width={1200} height={630} defaultProps={CHANNEL_IDEAS_OG} />
    <Composition id="ScorecardCover" component={ScorecardCover} fps={IDEAS_FPS} width={1280} height={720} durationInFrames={SCORECARD_FRAMES} />
    <Composition id="AiPolicyCover" component={AiPolicyCover} fps={POLICY_FPS} width={1280} height={720} durationInFrames={POLICY_COVER_FRAMES} />
    <Still id="TitlesOg" component={TitlesOg} width={1200} height={630} defaultProps={TITLES_TOOL_OG} />
    <Still id="FakeTextOg" component={FakeTextOg} width={1200} height={630} defaultProps={FAKE_TEXT_TOOL_OG} />
    <Composition id="HistoryIdeasCover" component={HistoryIdeasCover} fps={IDEAS_FPS} width={1280} height={720} durationInFrames={HISTORY_IDEAS_FRAMES} />
    <Composition id="TrueCrimeCover" component={TrueCrimeCover} fps={TRUE_CRIME_FPS} width={1280} height={720} durationInFrames={TRUE_CRIME_FRAMES} />
    <Still id="TrueCrimeOg" component={MotivationOg} width={1200} height={630} defaultProps={TRUE_CRIME_OG} />
    <Composition id="PlatformPayCover" component={PlatformPayCover} fps={PLATFORM_PAY_FPS} width={1280} height={720} durationInFrames={PLATFORM_PAY_FRAMES} />
    <Still id="TikTokCalcOg" component={TikTokCalcOg} width={1200} height={630} defaultProps={TIKTOK_CALC_OG} />
    <Composition id="ChristianIdeasCover" component={ChristianIdeasCover} fps={CHRISTIAN_FPS} width={1280} height={720} durationInFrames={CHRISTIAN_FRAMES} />
    <Still id="BibleStoriesOg" component={MotivationOg} width={1200} height={630} defaultProps={BIBLE_STORIES_OG} />
    <Still id="WordsTimerOg" component={WordsTimerOg} width={1200} height={630} defaultProps={WORDS_TIMER_OG} />
    <Composition id="FactsIdeasCover" component={FactsIdeasCover} fps={FACTS_IDEAS_FPS} width={1280} height={720} durationInFrames={FACTS_IDEAS_FRAMES} />
    <Still id="SpaceOg" component={MotivationOg} width={1200} height={630} defaultProps={SPACE_OG} />
    <Composition id="ShortsAlgorithmCover" component={ShortsAlgorithmCover} fps={SHORTS_ALGO_FPS} width={1280} height={720} durationInFrames={SHORTS_ALGO_FRAMES} />
    <Composition
      id="ParkourCover"
      component={ParkourCover}
      fps={PARKOUR_FPS}
      width={1280}
      height={720}
      durationInFrames={PARKOUR_FRAMES}
      defaultProps={{ gameplaySrc: "https://media.creatvid.com/gameplay/minecraft/minecraft_1_9-16.mp4" }}
    />
    <Composition id="TextStoryCover" component={TextStoryCover} fps={TEXT_STORY_FPS} width={1280} height={720} durationInFrames={TEXT_STORY_FRAMES} />
    <Composition id="TalkingObjectsCover" component={TalkingObjectsCover} fps={TALKING_OBJECTS_FPS} width={1280} height={720} durationInFrames={TALKING_OBJECTS_FRAMES} />
    <Composition id="KidsStoryCover" component={KidsStoryCover} fps={KIDS_STORY_FPS} width={1280} height={720} durationInFrames={KIDS_STORY_FRAMES} />
    <Still id="BedtimeStoryOg" component={BedtimeStoryOg} width={1200} height={630} defaultProps={BEDTIME_TOOL_OG} />
    <Still id="KidsStoriesOg" component={MotivationOg} width={1200} height={630} defaultProps={KIDS_STORIES_OG} />
    <Still id="MysteryOg" component={MotivationOg} width={1200} height={630} defaultProps={MYSTERY_OG} />
    <Composition id="ShortsIdeasCover" component={ShortsIdeasCover} fps={SHORTS_IDEAS_FPS} width={1280} height={720} durationInFrames={SHORTS_IDEAS_FRAMES} />
    <Still id="VideoIdeasOg" component={VideoIdeasOg} width={1200} height={630} defaultProps={VIDEO_IDEAS_TOOL_OG} />
    <Still id="HashtagOg" component={HashtagOg} width={1200} height={630} defaultProps={HASHTAG_TOOL_OG} />
    <Composition id="PostingTimeCover" component={PostingTimeCover} fps={POSTING_TIME_FPS} width={1280} height={720} durationInFrames={POSTING_TIME_FRAMES} />
    <Still id="CaptionOg" component={CaptionOg} width={1200} height={630} defaultProps={CAPTION_TOOL_OG} />
    <Composition id="EngagementCover" component={EngagementCover} fps={ENGAGEMENT_FPS} width={1280} height={720} durationInFrames={ENGAGEMENT_FRAMES} />
    <Still id="EngagementOg" component={EngagementOg} width={1200} height={630} defaultProps={ENGAGEMENT_TOOL_OG} />
    <Composition id="YouTubeSeoCover" component={YouTubeSeoCover} fps={YOUTUBE_SEO_FPS} width={1280} height={720} durationInFrames={YOUTUBE_SEO_FRAMES} />
    <Still id="DescriptionOg" component={DescriptionOg} width={1200} height={630} defaultProps={DESCRIPTION_TOOL_OG} />
    <Composition id="InstagramBioCover" component={InstagramBioCover} fps={BIO_FPS} width={1280} height={720} durationInFrames={BIO_FRAMES} />
    <Still id="BioOg" component={BioOg} width={1200} height={630} defaultProps={BIO_TOOL_OG} />
    <Composition id="TikTokAlgorithmCover" component={TikTokAlgorithmCover} fps={TIKTOK_ALGO_FPS} width={1280} height={720} durationInFrames={TIKTOK_ALGO_FRAMES} />
    <Composition id="VideoSizeCover" component={VideoSizeCover} fps={VIDEO_SIZE_FPS} width={1280} height={720} durationInFrames={VIDEO_SIZE_FRAMES} />
    <Still id="SafeZoneOg" component={SafeZoneOg} width={1200} height={630} defaultProps={SAFE_ZONE_TOOL_OG} />
    <Composition id="ThumbnailSizeCover" component={ThumbnailSizeCover} fps={THUMB_FPS} width={1280} height={720} durationInFrames={THUMB_FRAMES} />
    <Still id="ThumbnailToolOg" component={ThumbnailToolOg} width={1200} height={630} defaultProps={THUMBNAIL_TOOL_OG} />
    <Composition id="StatsCover" component={StatsCover} fps={STATS_FPS} width={1280} height={720} durationInFrames={STATS_FRAMES} />
    <Still id="VsRevidOg" component={VsOg} width={1200} height={630} defaultProps={VS_REVID_OG} />
    <Still id="RevidAlternativesOg" component={AlternativesOg} width={1200} height={630} defaultProps={REVID_ALTERNATIVES_OG} />
    <Still id="ShortsPlatformOg" component={ShortsPlatformOg} width={1200} height={630} defaultProps={SHORTS_PLATFORM_OG} />
    <Composition id="RedditIdeasCover" component={RedditIdeasCover} fps={REDDIT_IDEAS_FPS} width={1280} height={720} durationInFrames={REDDIT_IDEAS_FRAMES} />
    <Still id="VsCrayoOg" component={VsOg} width={1200} height={630} defaultProps={VS_CRAYO_OG} />
    <Still id="CrayoAlternativesOg" component={AlternativesOg} width={1200} height={630} defaultProps={CRAYO_ALTERNATIVES_OG} />
    <Composition id="WouldYouRatherCover" component={WouldYouRatherCover} fps={WYR_FPS} width={1280} height={720} durationInFrames={WYR_FRAMES} />
    <Still id="WyrToolOg" component={WyrToolOg} width={1200} height={630} defaultProps={WYR_TOOL_OG} />
    <Still id="WyrNicheOg" component={WyrNicheOg} width={1200} height={630} defaultProps={WYR_NICHE_OG} />
    <Still id="YouTubeMoneyOg" component={YouTubeMoneyOg} width={1200} height={630} defaultProps={YOUTUBE_MONEY_OG} />
    <Still id="StoryToolOg" component={StoryToolOg} width={1200} height={630} defaultProps={STORY_TOOL_OG} />
    <Composition id="AiVideosCover" component={AiVideosCover} fps={AI_VIDEOS_FPS} width={1280} height={720} durationInFrames={AI_VIDEOS_FRAMES} />
    <Still id="AiStoryOg" component={AiStoryOg} width={1200} height={630} defaultProps={AI_STORY_OG} />
    <Still id="VideoPromptOg" component={VideoPromptOg} width={1200} height={630} defaultProps={VIDEO_PROMPT_OG} />
    <Still id="TikTokPlatformOg" component={TikTokPlatformOg} width={1200} height={630} defaultProps={TIKTOK_PLATFORM_OG} />
    <Still id="AiCartoonOg" component={AiCartoonOg} width={1200} height={630} defaultProps={AI_CARTOON_OG} />
    <Still id="ProductVideoOg" component={ProductVideoOg} width={1200} height={630} defaultProps={PRODUCT_VIDEO_OG} />
    <Still id="AiAnimalOg" component={AiAnimalOg} width={1200} height={630} defaultProps={AI_ANIMAL_OG} />
    <Still id="AiTravelOg" component={AiTravelOg} width={1200} height={630} defaultProps={AI_TRAVEL_OG} />
    <Still id="AiFunnyOg" component={AiFunnyOg} width={1200} height={630} defaultProps={AI_FUNNY_OG} />
    <Still id="AiVideoAdsOg" component={AiVideoAdsOg} width={1200} height={630} defaultProps={AI_VIDEO_ADS_OG} />
    <Still id="AiPromoVideoOg" component={AiPromoVideoOg} width={1200} height={630} defaultProps={AI_PROMO_VIDEO_OG} />
    <Still id="AiEducationalVideoOg" component={AiEducationalVideoOg} width={1200} height={630} defaultProps={AI_EDUCATIONAL_VIDEO_OG} />
    <Still id="AiDocumentaryOg" component={AiDocumentaryOg} width={1200} height={630} defaultProps={AI_DOCUMENTARY_OG} />
    <Still id="ReelsPlatformOg" component={ReelsPlatformOg} width={1200} height={630} defaultProps={REELS_PLATFORM_OG} />
    <Still id="AiFinanceOg" component={AiFinanceOg} width={1200} height={630} defaultProps={AI_FINANCE_OG} />
    <Composition id="ReframeCover" component={ReframeCover} fps={REFRAME_FPS} width={1280} height={720} durationInFrames={REFRAME_FRAMES} />
    <Composition id="YppCover" component={YppCover} fps={YPP_FPS} width={1280} height={720} durationInFrames={YPP_FRAMES} />
    <Composition id="BestRedditCover" component={BestRedditCover} fps={BEST_LIST_FPS} width={1280} height={720} durationInFrames={BEST_REDDIT_FRAMES} />
    <Composition id="BestFacelessCover" component={BestFacelessCover} fps={BEST_LIST_FPS} width={1280} height={720} durationInFrames={BEST_FACELESS_FRAMES} />
    <Composition id="BestUgcCover" component={BestUgcCover} fps={BEST_LIST_FPS} width={1280} height={720} durationInFrames={BEST_UGC_FRAMES} />
    <Composition id="BestModelsCover" component={BestModelsCover} fps={BEST_MODELS_FPS} width={1280} height={720} durationInFrames={BEST_MODELS_FRAMES} />
    <Composition id="ShortFilmCover" component={ShortFilmCover} fps={SHORT_FILM_FPS} width={1280} height={720} durationInFrames={SHORT_FILM_FRAMES} />
    <Composition id="FruitDramaCover" component={FruitDramaCover} fps={FRUIT_FPS} width={1280} height={720} durationInFrames={FRUIT_FRAMES} />
    <Still id="ArcadsAlternativesOg" component={AlternativesOg} width={1200} height={630} defaultProps={ARCADS_ALTERNATIVES_OG} />
    <Still id="VsInvideoOg" component={VsOg} width={1200} height={630} defaultProps={VS_INVIDEO_OG} />
    <Still id="InvideoAlternativesOg" component={AlternativesOg} width={1200} height={630} defaultProps={INVIDEO_ALTERNATIVES_OG} />
    <Composition id="BestShortsCover" component={BestShortsCover} fps={BEST_LIST_FPS} width={1280} height={720} durationInFrames={BEST_SHORTS_FRAMES} />
    <Composition id="AiIncomeCover" component={AiIncomeCover} fps={AI_INCOME_FPS} width={1280} height={720} durationInFrames={AI_INCOME_FRAMES} />
    <Composition id="BestTiktokCover" component={BestTiktokCover} fps={BEST_LIST_FPS} width={1280} height={720} durationInFrames={BEST_TIKTOK_FRAMES} />
    <Still id="AspectRatioOg" component={AspectRatioOg} width={1200} height={630} defaultProps={ASPECT_RATIO_OG} />
    <Still id="BrainrotOg" component={BrainrotOg} width={1200} height={630} defaultProps={BRAINROT_OG} />
    <Still id="FilmScriptOg" component={FilmScriptOg} width={1200} height={630} defaultProps={FILM_SCRIPT_OG} />
    <Still id="AiFantasyOg" component={AiFantasyOg} width={1200} height={630} defaultProps={AI_FANTASY_OG} />
    <Composition id="FantasyIdeasCover" component={FantasyIdeasCover} fps={FANTASY_FPS} width={1280} height={720} durationInFrames={FANTASY_FRAMES} />
    <Composition id="AutomationCover" component={AutomationCover} fps={AUTOMATION_FPS} width={1280} height={720} durationInFrames={AUTOMATION_FRAMES} />
    <Still id="RetentionOg" component={RetentionOg} width={1200} height={630} defaultProps={RETENTION_OG} />
    <Composition id="RetentionCover" component={RetentionCover} fps={RETENTION_FPS} width={1280} height={720} durationInFrames={RETENTION_FRAMES} />
    <Composition id="FacelessEarningsCover" component={FacelessEarningsCover} fps={EARNINGS_FPS} width={1280} height={720} durationInFrames={EARNINGS_FRAMES} />
  </>
);

registerRoot(BlogRoot);
