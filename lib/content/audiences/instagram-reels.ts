import type { AudienceEntry } from "../audiences";
import { contentAssetUrl } from "../assets";
import { CREATVID, andList } from "../competitors";
import { INSTAGRAM_HASHTAG_CAP } from "../hashtags";
import { lengthById } from "../shorts-script";
import { FRAME, GRID_CROP, SAFE_ZONES } from "../video-specs";
import { AI_FILM_COST, COST_30, COST_60, n } from "../video-costs";

// /for/instagram-reels: the "AI Reels generator" platform page (P3). Product
// facts come from the code:
//  - lengths, aspect ratios, voices: app/dashboard/components/faceless/constants.ts
//  - caption heights: lib/captions/styles.ts (Bottom = 76% down on v1, 83% on v2)
//  - posting: workers/social-scheduler.ts publishToInstagram (media_type REELS,
//    video_url, caption cut to 2,200 characters, share_to_feed, and
//    is_ai_generated=true on every container, falling back to no label only if
//    Meta rejects that parameter; no trial_params), lib/social/instagram.ts (Instagram
//    Login with the instagram_business_* scopes, so professional accounts only)
//    and app/dashboard/schedule-post/SchedulePostDashboard.tsx ("Reel caption",
//    "Also share this Reel to Feed", on by default).
// Instagram's numbers come from lib/content/video-specs.ts (Meta's 14/35/6%
// Reels zone, the 3:4 grid crop) and lib/content/hashtags.ts (5 per reel).
// Outside facts checked 2026-11-17: Meta's Feb 6, 2024 labeling post (label
// required on photorealistic video / realistic audio), "AI info" since Jul 1,
// 2024 (TechCrunch), Instagram Platform changelog (is_ai_generated, Jun 22,
// 2026; trial_params, Dec 3, 2025), trial reels (TechCrunch, Dec 10, 2024),
// original-content ranking (Tubefilter, Apr 30, 2024; PetaPixel, Apr 30, 2026).
// P1 (TikTok) owns Creator Rewards, Direct Post and TikTok's label; this page
// must not reuse its rule cards or FAQ answers (keyword note, CONTENT_QUEUE).
//
// The AI-label copy (setting, rule, takeaway, FAQ, OG card) assumes the
// scheduler Worker with is_ai_generated is deployed: deploy it before this page.

const reelsZone = SAFE_ZONES.instagram;
const BOTTOM_PCT = Math.round((reelsZone.margins.bottom / FRAME.h) * 100);
const TOP_PCT = Math.round((reelsZone.margins.top / FRAME.h) * 100);
const GRID_TOP = GRID_CROP.y;
const GRID_BOTTOM = GRID_CROP.y + GRID_CROP.h;
const words30 = lengthById(30).words.target;
const otherPlatforms = CREATVID.publishTo.filter((p) => p !== "Instagram");

export const INSTAGRAM_REELS: AudienceEntry = {
  slug: "instagram-reels",
  kind: "platform",
  // Live: the samples are real CreatVid output (landing and dashboard showcase clips).
  status: "live",
  name: "Instagram Reels",
  shortTitle: "AI Reels generator",
  summary: "Make faceless, UGC, 3D character and AI Film Reels in 9:16 1080p with covers that survive the 3:4 grid, then post them to your Instagram account on schedule.",
  meta: {
    title: "AI Reels Generator for Instagram, Idea to Reel | CreatVid",
    description:
      "Turn an idea into a finished Instagram Reel: script, voice, visuals and captions in 9:16 1080p, framed for the 3:4 grid and posted to your account on time.",
    keywords: [
      "ai reels generator",
      "ai instagram reel generator",
      "instagram reels maker",
      "ai video generator for instagram reels",
      "reels generator",
      "auto post instagram reels",
    ],
  },
  ogImage: "for-instagram-reels.jpg",
  publishedAt: "2026-11-17",
  updatedAt: "2026-11-17",
  checkedAt: "2026-11-17",
  hero: {
    title: "AI Reels Generator for Instagram",
    accent: "Reels",
    lead: "Type an idea and get a finished Reel: a script that lands its point fast, a voiceover, visuals, word-by-word captions and music, rendered at 1080 × 1920. CreatVid keeps the captions clear of Instagram's buttons and the story inside the part of the frame your profile grid shows, then posts the Reel to your account at the time you pick.",
    points: [
      "Faceless, UGC, 3D character, gameplay and AI Film",
      `Captions placed for Instagram's ${BOTTOM_PCT}% bottom band and 3:4 grid`,
      `Posts to Instagram, plus ${andList(otherPlatforms)}`,
    ],
  },
  heroCta: "Make a Reel",
  takeaways: [
    `CreatVid makes Instagram Reels at 1080 × 1920 in ${CREATVID.lengths}; a 30-second faceless Reel with voice, music and captions costs ${n(COST_30.stock)} credits.`,
    "CreatVid posts finished Reels to a connected Instagram professional account (Business or Creator) at the time you pick, with a caption of up to 2,200 characters and an option to share the Reel to Feed.",
    `Instagram's profile grid shows Reels cropped to 3:4, which on a 1080 × 1920 Reel keeps only the band from ${n(GRID_TOP)} to ${n(GRID_BOTTOM)} pixels down, so cover text belongs in the middle of the frame.`,
    `Meta's Reels ad guidance asks for the top ${TOP_PCT}% and bottom ${BOTTOM_PCT}% of the screen to stay free of text, because Instagram's caption, username, audio label and buttons sit there; organic Reels sit under the same overlay.`,
    "Meta requires an AI label on Instagram posts with photorealistic video or realistic-sounding audio made or altered with AI; CreatVid switches on Instagram's \"AI info\" label for every Reel it posts.",
  ],
  samples: [
    // 540px web copies of showcase clips no other page uses, cut by
    // remotion/blog/render.sh nov-17c (the motivation clip keeps its voice).
    { video: contentAssetUrl("for/instagram-reels/motivation-reel-web.mp4"), poster: contentAssetUrl("for/instagram-reels/motivation-reel.webp"), label: "Motivation Reel · Faceless", sound: true },
    { video: contentAssetUrl("for/instagram-reels/knight-dragon-web.mp4"), poster: contentAssetUrl("for/instagram-reels/knight-dragon.webp"), label: "Fantasy scene · AI Film" },
    { video: contentAssetUrl("for/instagram-reels/dragon-egg-web.mp4"), poster: contentAssetUrl("for/instagram-reels/dragon-egg.webp"), label: "Trend hook · AI Clip" },
  ],
  settings: {
    title: "The settings that suit Reels",
    lead: "Instagram shows a Reel in two places that crop it differently: full screen in the Reels tab, and as a 3:4 tile on your profile. These settings make one file work in both.",
    items: [
      { label: "Aspect ratio", value: "Portrait 9:16, 1080 × 1920", why: "Reels play full screen at 9:16. A square or 16:9 video plays with bars and looks like something reposted from another app." },
      {
        label: "Length",
        value: "30 seconds for one point, 60 for a story",
        why: `Instagram doesn't pay per view at any length, so there's no minimum to hit, unlike TikTok's one-minute bar. Thirty seconds holds about ${words30} words of narration, enough for one tip or one fact. Use 60 or 90 when the idea needs a setup and a payoff.`,
      },
      {
        label: "Caption position",
        value: "Center",
        why: `Meta asks advertisers to keep the bottom ${BOTTOM_PCT}% of a Reel free of text, because the caption, username and audio label sit there. CreatVid's Bottom option lands in the lowest quarter of the frame, under all of it. Center keeps every word readable, and inside the 3:4 grid crop too.`,
      },
      {
        label: "Cover",
        value: "Hook in the middle of the first frame",
        why: `Your profile grid crops each Reel to 3:4, keeping ${n(GRID_TOP)} to ${n(GRID_BOTTOM)} px of the 1,920 px height. With captions at Center, the opening line sits in that band, so the tile still shows the hook. Anything in the top or bottom 240 px disappears on the grid.`,
      },
      {
        label: "Voice",
        value: "Avery - Neutral US, or Sky - Young US",
        why: "Avery's warm, conversational read suits tips and explainers, the Reels people save. Sky's bright, expressive voice fits trends and playful hooks. For a premium brand or lifestyle account, Morgan - Calm UK sounds polished without being stiff.",
      },
      {
        label: "Captions",
        value: "Spotlight, or Glow pop",
        why: "Spotlight, the default, sets heavy white caps with a thick outline and pops the spoken word in color, readable with the sound off on any background. Glow pop is cleaner: white words, with the spoken one glowing. Pick one style per account so your Reels look like a series in the grid.",
      },
      {
        label: "AI label",
        value: "On, set for you",
        why: "Every Reel CreatVid posts goes out with Instagram's AI info label switched on, through the same posting API Instagram's own partners use. Viewers see \"AI info\" on the Reel, and you never forget the toggle on a realistic one.",
      },
      {
        label: "Share to Feed",
        value: "On",
        why: "CreatVid's \"Also share this Reel to Feed\" switch is on by default, so the Reel shows on your profile grid and in followers' feeds, not only in the Reels tab. To test an idea on non-followers first, Instagram's trial reels do that, but CreatVid posts regular Reels, so start a trial from the Instagram app.",
      },
    ],
  },
  rules: {
    title: "Instagram rules that change how you make AI Reels",
    lead: "Six rules from Instagram and Meta that affect what you render and how you post. Each links to the CreatVid guide or tool that covers it in full.",
    items: [
      {
        date: "2025-01-18",
        title: "Reels run up to three minutes",
        body: "Instagram raised the Reels limit from 90 seconds to three minutes. CreatVid renders 30, 60 or 90 seconds, all well inside it, so length is a choice about the idea, not a limit.",
        link: { href: "/blog/vertical-video-size", label: "Vertical video sizes and lengths" },
      },
      {
        date: "2025-01-18",
        title: "The profile grid crops to 3:4",
        body: `The grid moved from squares to 3:4 tiles. On a 1080 × 1920 Reel, the tile shows ${n(GRID_TOP)} to ${n(GRID_BOTTOM)} px down and cuts the rest, so a title near the top of the cover is lost on your profile.`,
        link: { href: "/tools/aspect-ratio-calculator", label: "Aspect ratio calculator" },
      },
      {
        date: "2024-02-06",
        title: "Realistic AI video needs a label",
        body: "Meta requires people to add its AI label when they post photorealistic video or realistic-sounding audio made or altered with AI, and may penalize posts that skip it. Since July 1, 2024 the label reads \"AI info\". Meta can also add it on its own when a file carries C2PA or IPTC AI metadata.",
      },
      {
        date: "2026-06-22",
        title: "Scheduling apps can set the label",
        body: "Instagram's posting API added a flag that applies the AI info label when a Reel is uploaded, so apps that post for you can label it. CreatVid sets it on every Reel. If you download a CreatVid video and post it yourself, turn on the AI label in the app.",
      },
      {
        date: "2026-04-30",
        title: "Recommendations go to original accounts",
        body: "Since April 2024, Instagram swaps reposted videos in its recommendations for the original. Since April 2026, accounts that mostly share content they didn't make or meaningfully change aren't recommended to non-followers. AI-made Reels with your own script count as original; reuploaded clips don't.",
        link: { href: "/blog/how-to-make-ai-videos", label: "How to make AI videos" },
      },
      {
        title: `${INSTAGRAM_HASHTAG_CAP} hashtags per Reel`,
        body: `Instagram limits each post and Reel to ${INSTAGRAM_HASHTAG_CAP} hashtags, caption and first comment together, and discourages generic tags like #reels and #explore. Use topic tags that describe the Reel, and put the topic in the first line of the caption, which search reads too.`,
        link: { href: "/tools/hashtag-generator", label: "Hashtag generator" },
      },
    ],
  },
  formats: {
    title: "Which CreatVid format fits your Reels",
    lead: "Credits are for one 60-second Reel with captions, at the entry quality of each format. AI Film has no separate voiceover or music: the shots carry their own dialogue and sound.",
    items: [
      { mode: "Faceless", href: "/faceless-videos", bestFor: "Tips, explainers, motivation and \"save this for later\" lists, the Reels people bookmark", credits60: COST_60.stock },
      { mode: "UGC", href: "/ugc-videos", bestFor: "A presenter talking to camera for a shop, coach or creator brand: products, routines, honest takes", credits60: COST_60.avatarHigh },
      { mode: "3D character", href: "/3d-character-videos", bestFor: "A mascot or talking object that becomes the face of your account, without you on camera", credits60: COST_60.characterHigh },
      { mode: "AI Film", href: "/ai-film", bestFor: "Cinematic scenes with dialogue: skits, short fantasy and drama series, brand stories", credits60: AI_FILM_COST.high60 },
      { mode: "Gameplay", href: "/gameplay-videos", bestFor: "Reddit-style stories over Minecraft or Subway Surfer footage, for accounts that already post them on TikTok", credits60: COST_60.gameplay },
    ],
  },
  workflow: {
    title: "From idea to a posted Reel",
    lead: "Five steps, all in the browser. You watch every Reel and confirm every post; nothing goes to Instagram without you.",
    steps: [
      { title: "Pick a format and type the idea", body: "Or paste your own script. Choose 9:16 and the length that matches the idea: 30 seconds for one point, 60 or 90 for a story." },
      { title: "Set captions to Center", body: "Pick the voice, look and caption style, and keep captions at Center so Instagram's caption and buttons don't cover them. The credit cost shows before you render." },
      { title: "Render and check the first frame", body: "CreatVid writes the scenes, makes the visuals, records the voice and times the captions. Most Reels take 2 to 10 minutes. Check that the first frame works as a cover." },
      {
        title: "Connect Instagram once",
        body: "Log in with Instagram and allow CreatVid to publish. It needs a professional account, Business or Creator, which you can switch to for free in Instagram's settings.",
      },
      {
        title: "Schedule the Reel",
        body: `Write the Reel caption (up to 2,200 characters), choose whether to share it to Feed, and pick a time. CreatVid posts it then, and can send the same video to ${andList(otherPlatforms)} in the same schedule.`,
      },
    ],
  },
  faqs: [
    {
      q: "Can AI make Instagram Reels for me?",
      a: "Yes. CreatVid writes the script, makes the visuals, records the voiceover, adds captions and music, and renders a 9:16 Reel at 1080 × 1920. You choose the idea and the format, read the script, and watch the finished Reel before you schedule it.",
    },
    {
      q: "Can CreatVid post Reels to Instagram automatically?",
      a: "Yes, at the time you choose. Connect an Instagram Business or Creator account once, then schedule each Reel with its caption and the share-to-Feed choice. CreatVid publishes it through Instagram's official API. Personal accounts can't connect: switching to a Creator account is free and takes a minute.",
    },
    {
      q: "Does Instagram allow AI-generated Reels?",
      a: "Yes. Meta asks you to label photorealistic AI video and realistic AI audio, and it can add the \"AI info\" label itself when a file carries AI metadata. CreatVid switches the label on for every Reel it posts, so scheduled Reels are covered; if you post a downloaded file yourself, turn it on in the app.",
    },
    {
      q: "Does Instagram pay for Reels views?",
      a: "Not per view. Unlike TikTok's Creator Rewards or YouTube's Shorts revenue sharing, Instagram has no open per-view payout for Reels, and its bonus programs have been invite-only. Reels earn indirectly: brand deals, affiliate links, subscriptions and customers for your own products, so a clear niche matters more than raw view counts.",
    },
    {
      q: "Why does my Reel look cut off on my profile?",
      a: `Because the grid shows a 3:4 crop of your cover, from ${n(GRID_TOP)} to ${n(GRID_BOTTOM)} px down on a 1080 × 1920 Reel. Text near the top or bottom of the first frame falls outside it. Keep the hook in the middle of the frame, where CreatVid's Center captions sit.`,
    },
    {
      q: "Can I post the same AI video as a Reel, a Short and a TikTok?",
      a: `Yes: the same 9:16 file works on all three, and one schedule can post it to Instagram, ${andList(otherPlatforms)}. Write a caption for each app, and post the original file to each, never a download that carries another app's watermark.`,
    },
  ],
  sources: [
    { label: reelsZone.source.label, href: reelsZone.source.url },
    { label: "Meta: Labeling AI-Generated Images on Facebook, Instagram and Threads (Feb 6, 2024)", href: "https://about.fb.com/news/2024/02/labeling-ai-generated-images-on-facebook-instagram-and-threads/" },
    { label: "TechCrunch: Meta changes its label from \"Made with AI\" to \"AI info\" (Jul 1, 2024)", href: "https://techcrunch.com/2024/07/01/meta-changes-its-label-from-made-with-ai-to-ai-info-to-indicate-use-of-ai-in-photos/" },
    { label: "Meta for Developers: Instagram Platform changelog (AI Info Label, Jun 22, 2026; trial reels, Dec 3, 2025)", href: "https://developers.facebook.com/documentation/instagram-platform/changelog" },
    { label: "TechCrunch: Instagram rolls out trial reels that aren't shown to a creator's followers (Dec 10, 2024)", href: "https://techcrunch.com/2024/12/10/instagram-rolls-out-trial-reels-that-arent-shown-to-a-creators-followers/" },
    { label: "Tubefilter: Instagram changes its algorithm to favor original content (Apr 30, 2024)", href: "https://www.tubefilter.com/2024/04/30/instagram-meta-threads-original-content-algorithm-bonus-program-monetization/" },
    { label: "PetaPixel: New Instagram policies target reposted content (Apr 30, 2026)", href: "https://petapixel.com/2026/04/30/new-instagram-policies-target-reposted-content/" },
  ],
  related: [
    { href: "/videos/ai-finance", kicker: "Video type", title: "AI finance video generator", body: "Money tips with the math on screen: the Reels people save and send. Settings, hooks and the rules finance content follows." },
    { href: "/tools/safe-zone-checker", kicker: "Free tool", title: "Safe zone checker", body: "Drop in a frame and see what Instagram's caption and buttons cover, next to TikTok and Shorts." },
    { href: "/for/tiktok", kicker: "Platform", title: "AI TikTok video generator", body: "The same videos tuned for TikTok: 90-second Creator Rewards length and the AI label set on every post." },
    { href: "/for/youtube-shorts", kicker: "Platform", title: "AI Shorts generator", body: "The same videos tuned for YouTube Shorts, scheduled to your channel." },
  ],
  cta: {
    title: "Make your first Reel",
    lead: "Type an idea, keep captions at Center, and schedule the finished Reel to your Instagram account.",
    href: "/dashboard/create/faceless",
  },
};
