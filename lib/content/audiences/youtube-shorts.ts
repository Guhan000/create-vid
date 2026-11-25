import { AI_CLIP_MODELS } from "../../ai-clip/models";
import { contentAssetUrl } from "../assets";
import type { AudienceEntry } from "../audiences";
import { CREATVID } from "../competitors";
import { lengthById } from "../shorts-script";
import { SOURCES as PAY_SOURCES, THRESHOLDS } from "../shorts-pay";
import { AI_FILM_COST, COST_30, COST_60, n } from "../video-costs";

// /for/youtube-shorts. Product facts come from the code: lengths and aspect
// ratios (app/dashboard/components/faceless/constants.ts), caption
// placements (lib/captions/styles.ts: Bottom sits 76% down, inside the Shorts
// player's bottom band), YouTube upload settings (lib/social/youtube.ts:
// native scheduling, containsSyntheticMedia, selfDeclaredMadeForKids false).
// Platform rules are one line each and link to the page that owns them
// (playbook keyword notes: B29 specs, B22 algorithm, B5 pay, B6 AI policy).

const ypp = THRESHOLDS.find((t) => t.id === "ads")!;
const ypp2027 = THRESHOLDS.find((t) => t.id === "ads2027")!;
const words30 = lengthById(30).words.target;
const words60 = lengthById(60).words.target;
/** Longest single take any AI Clip model makes (lib/ai-clip/models.ts). */
const clipMax = Math.max(...AI_CLIP_MODELS.map((m) => m.maxSeconds));

export const YOUTUBE_SHORTS: AudienceEntry = {
  slug: "youtube-shorts",
  kind: "platform",
  // Live: the samples are real CreatVid renders (the niche pages' samples).
  status: "live",
  name: "YouTube Shorts",
  shortTitle: "AI Shorts generator",
  summary: "Make faceless, gameplay, UGC, 3D character and AI Film Shorts in 9:16 1080p, then schedule them straight to your YouTube channel.",
  meta: {
    title: "AI Shorts Generator: Short-Form Videos for YouTube | CreatVid",
    description:
      "Turn a topic into an AI short-form video for YouTube: script, voice, visuals and captions in 9:16 1080p, scheduled to your channel with the AI label set.",
    keywords: [
      "ai shorts generator",
      "ai youtube shorts generator",
      "youtube shorts maker",
      "ai video generator for youtube shorts",
      "youtube shorts generator",
      "auto post youtube shorts",
      "ai short form videos for youtube",
      "ai short form video generator for youtube",
    ],
  },
  ogImage: "for-youtube-shorts.jpg",
  publishedAt: "2026-10-29",
  updatedAt: "2026-11-25",
  checkedAt: "2026-11-25",
  hero: {
    title: "AI Shorts Generator for YouTube",
    accent: "Shorts",
    lead: "Type a topic and get a finished short-form video for YouTube: a script that opens on the hook, a voiceover, visuals, word-by-word captions and music, rendered in 9:16 at 1080p. Then pick a time and CreatVid uploads it to your channel.",
    points: [
      "Faceless, gameplay, UGC, 3D character or AI Film Shorts",
      `${CREATVID.lengths}, 1080 × 1920, no watermark`,
      "Scheduled uploads to YouTube with the AI label set for you",
    ],
  },
  takeaways: [
    `CreatVid makes YouTube Shorts at 1080 × 1920 in ${CREATVID.lengths}; a 30-second faceless Short with voice, music and captions costs ${n(COST_30.stock)} credits.`,
    "CreatVid uploads finished Shorts to YouTube at the time you pick, as a scheduled private video that YouTube publishes on time.",
    "Every CreatVid upload marks the video as altered or synthetic content in YouTube's own disclosure setting.",
    "YouTube Shorts averaged 200 billion daily views in January 2026, according to YouTube's CEO.",
    `Shorts ad revenue needs ${n(ypp.subs)} subscribers and ${n(ypp.views90d / 1_000_000)} million Shorts views in 90 days; new applicants need ${n(ypp2027.views90d / 1_000_000)} million from February 1, 2027.`,
  ],
  samples: [
    { video: contentAssetUrl("niche/fun-facts/sample-1-web.mp4"), poster: contentAssetUrl("niche/fun-facts/sample-1.webp"), label: "Facts Short · Moving image" },
    { video: contentAssetUrl("niche/history/sample-1-web.mp4"), poster: contentAssetUrl("niche/history/sample-1.webp"), label: "History Short · AI Scenes" },
    { video: contentAssetUrl("niche/horror-story/sample-1-web.mp4"), poster: contentAssetUrl("niche/horror-story/sample-1.webp"), label: "Horror Short · AI Scenes" },
  ],
  settings: {
    title: "The settings that suit Shorts",
    lead: "Most of these are already the default. Two are worth changing on purpose: the caption position and, for kids' channels, the audience setting.",
    items: [
      { label: "Aspect ratio", value: "Portrait 9:16", why: "Shorts fill the phone screen at 9:16. Square uploads count as Shorts too, but leave bars above and below." },
      { label: "Length", value: "30 or 60 seconds", why: `About ${words30} words of narration at 30 seconds and ${words60} at 60. Most stories don't need more, and 90 seconds is there when one does.` },
      { label: "Resolution", value: "1080 × 1920", why: "Shorts play at 1080p at most, so rendering bigger only makes the file heavier." },
      {
        label: "Caption position",
        value: "Center",
        why: "The title, channel name and buttons cover the bottom of the Shorts player. CreatVid's Bottom option sits 76% of the way down, inside that band, so pick Center.",
      },
      { label: "AI disclosure", value: "Set on upload", why: "CreatVid ticks YouTube's altered or synthetic content setting on every upload, so you never forget it." },
      {
        label: "Audience",
        value: "Not made for kids",
        why: "Uploads go out as not made for kids. If your Shorts are for children, change it in YouTube Studio after upload, because the setting changes comments and ads.",
      },
    ],
  },
  rules: {
    title: "YouTube Shorts rules that change how you make them",
    lead: "Six rules from YouTube that affect what you render and how you post. Each links to the guide that covers it in full.",
    items: [
      {
        date: "2024-10-15",
        title: "Shorts can run up to three minutes",
        body: "Any square or vertical upload up to three minutes is a Short. Over one minute, a Short with any active copyright claim is blocked worldwide, so keep music you don't own out of longer ones.",
        link: { href: "/blog/vertical-video-size", label: "Vertical video sizes and lengths" },
      },
      {
        date: "2025-03-31",
        title: "Every play counts as a view",
        body: "Shorts views count each time a Short starts or replays, with no minimum watch time. Payouts still use engaged views, so compare those month to month.",
        link: { href: "/blog/youtube-shorts-algorithm", label: "How the Shorts algorithm works" },
      },
      {
        title: "Ad revenue needs 10 million Shorts views",
        body: `To earn from Shorts ads you need ${n(ypp.subs)} subscribers and ${n(ypp.views90d)} valid public Shorts views in the last 90 days. From February 1, 2027 new applicants need ${n(ypp2027.views90d)}.`,
        link: { href: "/blog/how-much-does-youtube-pay-for-shorts", label: "How much YouTube pays for Shorts" },
      },
      {
        title: "Mass-produced videos don't earn",
        body: "YouTube's inauthentic content policy removes monetization from repetitive or mass-produced uploads, whoever made them. AI is allowed; templates with nothing new are not.",
        link: { href: "/blog/can-you-monetize-ai-videos-on-youtube", label: "Does YouTube monetize AI videos?" },
      },
      {
        date: "2026-10-01",
        title: "Re-uploads get less reach",
        body: "YouTube said channels that mainly re-upload other creators' videos will likely see less distribution in the Shorts feed. A Short made from your own script and voice is what the change favors.",
        link: { href: "/blog/youtube-shorts-algorithm", label: "The October 2026 Shorts change" },
      },
      {
        date: "2025-10-29",
        title: "Shorts now earn more per hour watched",
        body: "Alphabet's CEO said that in the US, Shorts now earn more revenue per watch hour than traditional in-stream videos. That's revenue for YouTube, not a creator payout rate.",
        link: { href: "/tools/youtube-shorts-money-calculator", label: "Shorts money calculator" },
      },
    ],
  },
  formats: {
    title: "Which CreatVid format fits your Shorts",
    lead: "What a 60-second Short costs in credits at the entry quality of each format. Faceless and gameplay Shorts come narrated with music; an AI Film Short has neither, because its characters speak inside the shots.",
    items: [
      { mode: "Faceless", href: "/faceless-videos", bestFor: "Facts, history, explainers, motivation, stories", credits60: COST_60.stock },
      { mode: "Gameplay", href: "/gameplay-videos", bestFor: "Reddit-style stories over Minecraft or Subway Surfers footage", credits60: COST_60.gameplay },
      { mode: "UGC", href: "/ugc-videos", bestFor: "A presenter talking to camera from your brief: products, tips, news", credits60: COST_60.avatarHigh },
      { mode: "3D character", href: "/3d-character-videos", bestFor: "A talking animal, object or mascot: comedy and kids' learning", credits60: COST_60.characterHigh },
      { mode: "AI Film", href: "/ai-film", bestFor: "Scenes with characters, dialogue and sound: skits, mini-dramas, a Short that ends on a cliffhanger", credits60: AI_FILM_COST.high60 },
    ],
  },
  workflow: {
    title: "From topic to a scheduled Short",
    lead: "Five steps, all in the browser. You watch every video before anything is posted.",
    steps: [
      { title: "Pick a format and describe the Short", body: "A sentence or two is enough: the topic, the angle, the facts that must be in it. Each format has its own form with settings that suit it." },
      { title: "Pick the look and check the cost", body: "Choose a voice, visual style, caption style and length. The credit cost shows before you render." },
      { title: "Render", body: "CreatVid writes the scenes, makes the visuals, narrates and times the captions. Most videos take 2 to 10 minutes." },
      { title: "Schedule it to YouTube", body: "Connect your channel once, add a title and description and pick a time. CreatVid uploads it as a private video set to go public at that time." },
      { title: "Post the same Short everywhere", body: "Pick TikTok, Instagram, Facebook and Threads in the same schedule and CreatVid posts it there too." },
    ],
  },
  faqs: [
    {
      q: "Can AI make YouTube Shorts for me?",
      a: "Yes. CreatVid writes the script, makes the visuals, records the voiceover, adds captions and music, and renders a 9:16 Short you can schedule to your channel. You choose the topic and approve the video; nothing is posted without you.",
    },
    {
      q: "Can CreatVid upload Shorts to YouTube automatically?",
      a: "It uploads at the time you pick. Connect your YouTube channel, add the title and description, choose a date and time, and CreatVid sends it to YouTube as a scheduled video that goes public then. It also posts to TikTok, Instagram, Facebook and Threads the same way.",
    },
    {
      q: "Can I monetize AI-made Shorts?",
      a: "Yes, if the channel meets the Partner Program thresholds and the videos aren't mass-produced or repetitive. YouTube judges originality, not the tool. Add something of your own to each Short: the story choice, the angle, the facts you checked. Ads are the slowest way to earn, though: affiliate links, sponsors and making Shorts for businesses can pay before the channel qualifies.",
    },
    {
      q: "Do I need to label AI Shorts on YouTube?",
      a: "YouTube requires creators to disclose AI-generated or altered content that seems realistic. CreatVid sets that disclosure on every upload, so a Short scheduled from CreatVid is already labeled. If you upload the file yourself, tick the setting in YouTube Studio.",
    },
    {
      q: "Is an AI clip generator the same as an AI Shorts generator?",
      a: `No. A text-to-video model makes one shot: in CreatVid's AI Clip, ${clipMax} seconds at most, with no narration or captions. A Short needs a hook, several scenes, a voice and captions timed to it. CreatVid's Shorts formats build all of that from one brief, and AI Clip is there for a single hook shot or B-roll.`,
    },
    {
      q: "How long should a YouTube Short be?",
      a: "Long enough for the story and no longer. Shorts can run up to three minutes, but most faceless Shorts land at 30 to 60 seconds. CreatVid renders 30, 60 or 90 seconds; check where viewers drop off in YouTube Analytics and adjust.",
    },
  ],
  sources: [
    { label: "YouTube Blog: From the CEO, what's coming to YouTube in 2026 (Jan 21, 2026)", href: "https://blog.youtube/inside-youtube/the-future-of-youtube-2026/" },
    PAY_SOURCES.ypp,
    PAY_SOURCES.ypp2027,
    PAY_SOURCES.viewCount,
    { label: "Tubefilter: Shorts now make more money for YouTube than long-form (Oct 29, 2025)", href: "https://www.tubefilter.com/2025/10/29/shorts-now-make-more-money-for-youtube-than-long-form/" },
    { label: "YouTube Help: Disclosing use of GenAI content", href: "https://support.google.com/youtube/answer/14328491" },
    { label: "YouTube Community: Shorts recommendations favor original content (Oct 1, 2026)", href: "https://support.google.com/youtube/thread/470890423" },
  ],
  related: [
    { href: "/for/instagram-reels", kicker: "Platform", title: "AI Reels generator", body: "The same videos tuned for Instagram Reels: grid-safe covers, Center captions, posted to your account on schedule." },
    { href: "/blog/how-to-make-money-with-ai-videos", kicker: "Money", title: "How to make money with AI videos", body: "Seven ways AI Shorts pay, from client work to the Shorts ad pool, and what each one needs first." },
    { href: "/tools/youtube-shorts-script-generator", kicker: "Free tool", title: "Shorts script generator", body: "A timed script for a 30, 60 or 90-second Short, free and without sign-up." },
    { href: "/blog/best-ai-video-generators-for-shorts", kicker: "Ranked", title: "Best AI video generators for Shorts", body: "Five tools ranked on formats, posting, AI labels and price, from YouTube's own Veo to OpusClip." },
    { href: "/ai-film", kicker: "Format", title: "AI Film for Shorts", body: "Characters who talk, with lip-sync, sound and cuts between shots: skits and mini-dramas made for the Shorts feed." },
    { href: "/for/tiktok", kicker: "Platform", title: "AI TikTok video generator", body: "The same videos tuned for TikTok: 90-second Creator Rewards length, safe-zone captions, AI label on." },
  ],
  cta: {
    title: "Make your first Short",
    lead: "Type a topic, keep the suggested settings or change them, and schedule the finished video to your channel.",
    href: "/dashboard/create/faceless",
  },
};
