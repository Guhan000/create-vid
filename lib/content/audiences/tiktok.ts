import type { AudienceEntry } from "../audiences";
import { contentAssetUrl } from "../assets";
import { CREATVID, andList } from "../competitors";
import { lengthById } from "../shorts-script";
import { PROGRAM_COUNTRIES, RULES, SOURCES as PAY_SOURCES } from "../tiktok-pay";
import { TIKTOK_ALGORITHM_SOURCES } from "../tiktok-algorithm";
import { SAFE_ZONES } from "../video-specs";
import { AI_FILM_COST, COST_30, COST_60, n } from "../video-costs";

// /for/tiktok: the "AI TikTok video generator" platform page. Product facts
// come from the code:
//  - lengths, aspect ratios, voices: app/dashboard/components/faceless/constants.ts
//  - caption heights: lib/captions/styles.ts (Bottom = 76% down on v1, 83% on v2)
//  - posting: workers/social-scheduler.ts publishToTikTok (Direct Post with
//    PULL_FROM_URL, is_aigc: true on every post, privacy from the creator's own
//    options, comments/duet/stitch, brand_content_toggle / brand_organic_toggle)
//    and app/dashboard/schedule-post/SchedulePostDashboard.tsx (consent, the
//    commercial-content choice, interactions off until switched on).
// TikTok's numbers come from lib/content/tiktok-pay.ts (Creator Rewards) and
// lib/content/video-specs.ts (safe zone, length). Platform rules are one line
// each and link to the page that owns them (T7 pay, B28 algorithm, B29 sizes,
// T16 safe zones).

const tiktokZone = SAFE_ZONES.tiktok;
/** TikTok's caption, username and sound band, in the 720 x 1280 px of its own spec file. */
const BOTTOM_PX = 440;
const BOTTOM_PCT = Math.round((BOTTOM_PX / 1280) * 100);
const words90 = lengthById(90).words.target;
const otherPlatforms = CREATVID.publishTo.filter((p) => p !== "TikTok");

export const TIKTOK: AudienceEntry = {
  slug: "tiktok",
  kind: "platform",
  // Live: the samples are real CreatVid output (the landing showcase clips).
  status: "live",
  name: "TikTok videos",
  shortTitle: "AI TikTok generator",
  summary: "Make faceless, gameplay, UGC, 3D character and AI Film TikToks in 9:16 1080p, then post them to your account at the time you pick, labeled as AI.",
  meta: {
    title: "AI TikTok Video Generator: Idea to Posted TikTok | CreatVid",
    description:
      "Turn an idea into a finished TikTok: script, voice, visuals and captions in 9:16 1080p, then posted to your account on schedule with the AI label set.",
    keywords: [
      "ai tiktok video generator",
      "ai video generator for tiktok",
      "tiktok video generator",
      "ai tiktok generator",
      "tiktok video maker",
      "faceless tiktok generator",
      "auto post to tiktok",
    ],
  },
  ogImage: "for-tiktok.jpg",
  publishedAt: "2026-11-14",
  updatedAt: "2026-11-14",
  checkedAt: "2026-11-14",
  hero: {
    title: "AI TikTok Video Generator",
    accent: "TikTok",
    lead: "Type an idea and get a finished TikTok: a script that opens on the hook, a voiceover, visuals, word-by-word captions and music, rendered at 1080 × 1920. Then pick a time, and CreatVid posts it to your TikTok account with the AI-generated label already switched on.",
    points: [
      "Five formats: faceless, gameplay, UGC, 3D character and AI Film",
      "A 90-second length that clears Creator Rewards' one-minute bar",
      `Posts to TikTok, plus ${andList(otherPlatforms)}`,
    ],
  },
  heroCta: "Make a TikTok",
  takeaways: [
    `CreatVid makes TikTok videos at 1080 × 1920 in ${CREATVID.lengths}; a 60-second faceless TikTok with voice, music and captions costs ${n(COST_60.stock)} credits.`,
    "CreatVid posts finished videos directly to a connected TikTok account at the time you pick, with TikTok's AI-generated content disclosure switched on for every post.",
    `TikTok's Creator Rewards Program only pays for videos of at least one minute, from creators aged ${RULES.minAge}+ with ${n(RULES.followers)} followers and ${n(RULES.views30d)} views in the last 30 days.`,
    `TikTok's in-feed safe zone keeps the bottom ${BOTTOM_PX} of 1,280 pixels (about ${BOTTOM_PCT}% of the screen) for the caption, username and sound, so on-screen captions belong in the middle.`,
    "Since November 2025, TikTok viewers can choose to see less AI-generated content, so AI TikToks need an original script and point of view to keep their reach.",
  ],
  samples: [
    // 540px muted web copies of the landing showcase clips (uc-stores,
    // modes-gameplay, uc-coaches), cut by remotion/blog/render.sh nov-14.
    { video: contentAssetUrl("for/tiktok/ugc-product-ad-web.mp4"), poster: contentAssetUrl("for/tiktok/ugc-product-ad.webp"), label: "Product ad · UGC" },
    { video: contentAssetUrl("for/tiktok/gameplay-reddit-story-web.mp4"), poster: contentAssetUrl("for/tiktok/gameplay-reddit-story.webp"), label: "Reddit story · Gameplay" },
    { video: contentAssetUrl("for/tiktok/3d-piggy-bank-web.mp4"), poster: contentAssetUrl("for/tiktok/3d-piggy-bank.webp"), label: "Talking piggy bank · 3D character" },
  ],
  settings: {
    title: "The settings that suit TikTok",
    lead: "TikTok rewards a video that holds people, and it covers a third of the screen with its own buttons and text. Three settings follow from that: length, caption position and a voice with energy.",
    items: [
      { label: "Aspect ratio", value: "Portrait 9:16, 1080 × 1920", why: "TikTok fills the phone screen at 9:16. A 16:9 or square video plays with bars above and below and looks like a repost." },
      {
        label: "Length",
        value: "90 seconds for Creator Rewards, 30 for ads",
        why: `Creator Rewards only pays videos of a minute or more. CreatVid times videos to the narration, so a 60-second setting can finish a second or two short; 90 seconds (about ${words90} words) clears the bar every time. Product videos and hooks for TikTok Shop work better at 30 seconds.`,
      },
      {
        label: "Caption position",
        value: "Center",
        why: `TikTok keeps the bottom ${BOTTOM_PCT}% of the screen for your caption, username and sound, plus a column of buttons on the right. CreatVid's Bottom option sits in the lowest quarter of the frame, under all of that, so pick Center.`,
      },
      {
        label: "Voice",
        value: "Riley - Upbeat US, or Will - Casual US",
        why: "Riley's young, quick American read keeps a fast TikTok moving. Will sounds like a friend talking, which suits reactions, reviews and storytime. For a serious story, George - Storyteller US holds a 90-second video better than either.",
      },
      {
        label: "Captions",
        value: "TikTok bold, or Karaoke highlight",
        why: "TikTok bold puts a few heavy words on screen at a time, readable at a glance in a fast feed. Karaoke highlight lights up the spoken word, which keeps people reading along through a longer story. Either way, the hook has to make sense with the sound off.",
      },
      {
        label: "AI label",
        value: "On, set for you",
        why: "TikTok asks creators to label realistic AI content. Every video CreatVid posts goes out with TikTok's AI-generated disclosure on, so viewers see \"Creator labeled as AI-generated\" and you never forget the switch.",
      },
    ],
  },
  rules: {
    title: "TikTok rules that change how you make AI videos",
    lead: "Six rules from TikTok that affect what you render and how you post. Each links to the CreatVid guide or tool that covers it in full.",
    items: [
      {
        date: "2024-03-18",
        title: "Only videos of a minute or more earn",
        body: `Creator Rewards pays on qualified views of videos at least ${RULES.minSeconds} seconds long, and weighs originality, watch time, search value and engagement. Under a minute, a video can still grow your account, but it isn't paid.`,
        link: { href: "/tools/tiktok-money-calculator", label: "TikTok money calculator" },
      },
      {
        title: `${n(RULES.followers)} followers to join`,
        body: `In the US you need to be ${RULES.minAge} or older, with ${n(RULES.followers)} followers and ${n(RULES.views30d)} video views in the last 30 days. The program runs in ${PROGRAM_COUNTRIES.length} countries, the US among them.`,
        link: { href: "/blog/tiktok-vs-youtube-shorts-vs-reels-pay", label: "TikTok vs Shorts vs Reels pay" },
      },
      {
        title: "Realistic AI content needs a label",
        body: "TikTok asks creators to label AI-generated content that shows realistic scenes or people, and its ad rules bar fake endorsements from real public figures. Keep real people out of AI videos unless they agreed to it. CreatVid labels every post either way.",
      },
      {
        date: "2024-05-09",
        title: "TikTok can label AI videos itself",
        body: "TikTok reads Content Credentials, the metadata many AI tools attach to files, and adds the AI-generated label automatically when it finds them, even on uploads made elsewhere. Leaving the label off doesn't hide AI.",
      },
      {
        date: "2025-11-18",
        title: "Viewers can turn AI content down",
        body: "TikTok added a control that lets people see less AI-generated content in their For You feed. A labeled AI video still reaches everyone else, so the script and the angle decide how far it goes.",
        link: { href: "/blog/tiktok-algorithm", label: "How the TikTok algorithm works" },
      },
      {
        title: "A third of the screen is covered",
        body: `${tiktokZone.note} Faces, product shots and captions belong in the upper two thirds, away from the button column on the right.`,
        link: { href: "/tools/safe-zone-checker", label: "Safe zone checker" },
      },
    ],
  },
  formats: {
    title: "Which CreatVid format fits your TikToks",
    lead: "Credits are for one 60-second video with captions, at the entry quality of each format. AI Film has no separate voiceover or music: the shots carry their own dialogue and sound.",
    items: [
      { mode: "Faceless", href: "/faceless-videos", bestFor: "Storytime, facts, explainers, motivation and \"did you know\" series", credits60: COST_60.stock },
      { mode: "Gameplay", href: "/gameplay-videos", bestFor: "Reddit-style stories over Minecraft, Subway Surfer or GTA 5 footage, the split-screen look TikTok made famous", credits60: COST_60.gameplay },
      { mode: "UGC", href: "/ugc-videos", bestFor: "A presenter talking to camera: TikTok Shop products, honest reviews, tips", credits60: COST_60.avatarHigh },
      { mode: "3D character", href: "/3d-character-videos", bestFor: "A talking animal, food or object with lip-sync: comedy, kids' learning, brand mascots", credits60: COST_60.characterHigh },
      { mode: "AI Film", href: "/ai-film", bestFor: "Short scenes with characters, dialogue and sound: skits, mini-dramas, cliffhanger series", credits60: AI_FILM_COST.high60 },
    ],
  },
  workflow: {
    title: "From idea to a posted TikTok",
    lead: "Five steps, all in the browser. You watch every video and confirm every post; nothing goes to TikTok without you.",
    steps: [
      { title: "Pick a format and type the idea", body: "Or paste your own script. Each format has its own form; choose 9:16 and the length that matches your goal." },
      { title: "Check the script and the cost", body: "Read the script, choose the voice, look and captions. The credit cost shows before you render." },
      { title: "Render", body: "CreatVid writes the scenes, makes the visuals, records the voice and times the captions. Most videos take 2 to 10 minutes." },
      {
        title: "Connect TikTok once",
        body: "Log in with TikTok and allow CreatVid to post. You can disconnect it from CreatVid or from TikTok's own settings at any time.",
      },
      {
        title: "Schedule the post",
        body: `Write the caption, choose who can watch from the options TikTok gives your account, decide on comments, Duet and Stitch, and mark paid or own-brand promotions. CreatVid posts it at that time, and can send the same video to ${andList(otherPlatforms)}.`,
      },
    ],
  },
  faqs: [
    {
      q: "Can AI make TikTok videos for me?",
      a: "Yes. CreatVid writes the script, makes the visuals, records the voiceover, adds captions and music, and renders a 9:16 video ready for TikTok. You pick the idea and the format, read the script, and approve the finished video before it's posted.",
    },
    {
      q: "Can CreatVid post to TikTok automatically?",
      a: "Yes, at the time you choose. Connect your TikTok account once, then schedule each video with its caption, visibility, and comment, Duet and Stitch settings. CreatVid posts it directly to your profile through TikTok's official posting API, with the AI-generated label on.",
    },
    {
      q: "Does TikTok allow AI-generated videos?",
      a: "Yes, with a label. TikTok asks you to label AI content that looks realistic, and it can add the label itself when a file carries AI metadata. Don't use AI to put words in a real person's mouth or fake a news event; that's where AI videos get removed. CreatVid labels every post it makes.",
    },
    {
      q: "Can AI TikToks earn money from Creator Rewards?",
      a: `They can qualify: videos need to be a minute or longer, and the account needs ${n(RULES.followers)} followers and ${n(RULES.views30d)} views in 30 days. TikTok scores each video on originality, watch time, search value and engagement, so a recycled template earns little. Original scripts and a recognizable voice are what get paid.`,
    },
    {
      q: "How long should an AI TikTok be?",
      a: `Pick the length for the job. 90 seconds when you want Creator Rewards, since only videos of a minute or more are paid. 30 seconds for product videos and hooks, where people decide fast. A 30-second faceless TikTok costs ${n(COST_30.stock)} credits and a 60-second one ${n(COST_60.stock)}.`,
    },
    {
      q: "Can I post the same video to YouTube Shorts and Instagram Reels?",
      a: `Yes. The 9:16 file works on all three, and one schedule in CreatVid can post it to TikTok, ${andList(otherPlatforms)} at once. Write a separate caption for each app: TikTok captions are searched like titles, so put the topic in the first line.`,
    },
  ],
  sources: [
    PAY_SOURCES.terms,
    PAY_SOURCES.newsroom,
    { label: "TikTok for Developers: Content Sharing Guidelines", href: "https://developers.tiktok.com/doc/content-sharing-guidelines" },
    { label: "TechNode: TikTok launches a feature to label AI-created content (Sep 22, 2023)", href: "https://technode.com/2023/09/22/tiktok-launches-a-new-feature-to-label-ai-created-content/" },
    { label: "Fortune: TikTok will automatically label AI-generated content (May 9, 2024)", href: "https://fortune.com/2024/05/09/tiktok-ai-generated-content-label-misinformation/" },
    { label: "TikTok Ads policy: Misleading and false content (public figures, false endorsements)", href: "https://ads.tiktok.com/help/article/tiktok-ads-policy-misleading-and-false-content" },
    TIKTOK_ALGORITHM_SOURCES[2],
    { label: tiktokZone.source.label, href: tiktokZone.source.url },
  ],
  related: [
    { href: "/tools/tiktok-money-calculator", kicker: "Free tool", title: "TikTok money calculator", body: "What your views pay from Creator Rewards, by country, niche and video length." },
    { href: "/blog/best-ai-tools-for-tiktok", kicker: "Ranked", title: "Best AI tools for TikTok creators", body: "Five tools for making, editing, clipping and scheduling TikToks, ranked." },
    { href: "/for/youtube-shorts", kicker: "Platform", title: "AI Shorts generator", body: "The same videos tuned for YouTube Shorts, scheduled to your channel." },
    { href: "/for/instagram-reels", kicker: "Platform", title: "AI Reels generator", body: "The same videos tuned for Instagram: captions above the 35% bottom band and covers framed for the 3:4 grid." },
  ],
  cta: {
    title: "Make your first TikTok",
    lead: "Type an idea, keep the suggested settings or change them, and schedule the finished video to your TikTok account.",
    href: "/dashboard/create/faceless",
  },
};
