import { SAMPLES } from "../../landing/landing-samples";
import { SHOWCASE } from "../../landing/showcase-samples";
import type { ModePageContent } from "../mode-pages";
import { COST_60, STARTER_PLAN, n, perMonth } from "@/lib/content/video-costs";
import { NARRATION_LANGUAGE_COUNT_LABEL as LANGUAGES } from "@/lib/video-script/language-display";
import { CAPTION_LOOK_COUNT } from "@/lib/captions/styles";
import { CREATVID, andList } from "@/lib/content/competitors";

export const GAMEPLAY_PAGE: ModePageContent = {
  path: "/gameplay-videos",
  updatedAt: "2026-11-21",
  takeaways: [
    `CreatVid's gameplay mode turns a pasted story or a one-line premise into a narrated 9:16 Reddit story video with word-by-word captions over licensed gameplay, at ${CREATVID.lengths}.`,
    `CreatVid includes ${CREATVID.gameplayClips} licensed gameplay clips from ${CREATVID.games.length} games: ${andList(CREATVID.games)}.`,
    `CreatVid narrates and captions gameplay stories in ${LANGUAGES} languages, including right-to-left and CJK scripts.`,
    `Finished CreatVid story videos can be scheduled to ${andList(CREATVID.publishTo)} from the same calendar.`,
    "CreatVid's render doesn't include a Reddit post card yet; its free Reddit post generator makes one to place over the opening seconds.",
  ],
  dashboardHref: "/dashboard/create/gameplay",
  breadcrumb: "Gameplay videos",
  gradientClass: "bg-cv-mode-gameplay",
  ogImage: "gameplay.jpg",
  meta: {
    title: "Reddit Story Video Generator with Gameplay | CreatVid",
    description:
      "Paste a story and get a narrated 9:16 video with word-by-word captions over licensed Minecraft, Subway Surfers, GTA 5 and more gameplay clips.",
    keywords: [
      "Reddit story video generator",
      "gameplay video generator",
      "Minecraft parkour story videos",
      "Subway Surfers story videos",
      "split screen gameplay videos",
      "AI story videos",
      "brainrot video generator",
      "TikTok gameplay videos",
    ],
  },
  hero: {
    title: "Gameplay Videos in all formats, made by AI",
    accent: "Reddit story",
    lead:
      "Paste a story or a one-line idea. CreatVid writes or tightens the script, narrates it and lays word-by-word captions over a licensed clip from Minecraft, Subway Surfer, Temple Run, GTA 5 or Steep Surfing. 9:16, at 30, 60 or 90 seconds.",
    points: ["Paste a story, or let AI write one", "5 games, 25 licensed gameplay clips", "Native 9:16 for TikTok, Shorts and Reels"],
    facts: [
      { value: "5", label: "games" },
      { value: "25", label: "gameplay clips" },
      { value: String(CAPTION_LOOK_COUNT), label: "caption looks" },
      { value: "9:16", label: "native format" },
    ],
  },
  form: {
    heading: "New gameplay video",
    briefLabel: "What's the story?",
    briefPlaceholder: "e.g. My roommate secretly ran a business from our apartment - fast storytelling with a twist ending",
    ideas: [
      "AITA for skipping my sister's wedding?",
      "The coworker who faked an entire degree",
      "My neighbor's weird 3am routine",
      "5 facts that sound fake but aren't",
    ],
    choices: [
      {
        id: "game",
        label: "Gameplay",
        display: "chips",
        defaultId: "minecraft",
        options: [
          { id: "subway-surfer", label: "Subway Surfer" },
          { id: "minecraft", label: "Minecraft" },
          { id: "temple-run", label: "Temple Run" },
          { id: "gta-5", label: "GTA 5" },
          { id: "steep-surfing", label: "Steep Surfing" },
        ],
      },
    ],
    aspects: ["9:16"],
    durations: ["30s", "60s", "90s"],
    summary: { voice: "Riley", captions: "TikTok bold", music: "Hype Drop" },
  },
  showcase: {
    title: "Reddit story video examples",
    lead: "Narrated stories over gameplay footage with word-by-word captions. Hover or tap to play.",
    items: [
      { sample: SHOWCASE.modes.gameplay, shape: "9:16", caption: "Reddit story · Minecraft" },
      { sample: SHOWCASE.home.gameplay, shape: "9:14", caption: "Reddit story · Funny" },
      { sample: SHOWCASE.results.gameplay, shape: "4:5", caption: "Reddit story · 4:5 crop" },
      { sample: SAMPLES.gameplay, shape: "9:16", caption: "Reddit story · Parkour" },
    ],
  },
  looks: {
    title: "Match the gameplay to the story",
    lead: "The game keeps eyes busy while the narration tells the story. Every clip is pre-cut for 9:16.",
    items: [
      {
        id: "minecraft",
        label: "Minecraft",
        body: "Parkour runs, mining and building. Steady, constant motion that never competes with the narrator.",
        media: { kind: "sample", sample: SHOWCASE.modes.gameplay },
        specs: [
          { label: "Clips", value: "5" },
          { label: "Pace", value: "Steady" },
        ],
        bestFor: "Reddit stories, facts, explainers",
      },
      {
        id: "subway",
        label: "Subway Surfer",
        body: "Lane switches, coins and chase energy. The fastest background, for long stories that need help holding attention.",
        media: { kind: "r2clip", key: "gameplay/subway/subway_1_9-16.mp4" },
        specs: [
          { label: "Clips", value: "5" },
          { label: "Pace", value: "Fast" },
        ],
        bestFor: "AITA, drama, confessions",
      },
      {
        id: "gta",
        label: "GTA 5",
        body: "Open-world driving and action. Suits stories with a crime, a chase or a revenge plot.",
        media: { kind: "r2clip", key: "gameplay/gta/gta_1_9-16.mp4" },
        specs: [
          { label: "Clips", value: "5" },
          { label: "Pace", value: "Cinematic" },
        ],
        bestFor: "Crime stories, twists, revenge",
      },
    ],
  },
  features: {
    title: "Everything a story channel needs",
    lead: "Story, narration, captions and gameplay stitched together automatically. No screen recording, no editing timeline.",
    scriptLines: [
      { tag: "HOOK", text: "My roommate had a secret business in our kitchen." },
      { tag: "BEAT 2", text: "Every night at 3am, the blender would start." },
      { tag: "TWIST", text: "Then the health inspector knocked on MY door." },
    ],
    voices: ["Riley", "Avery", "Jordan", "Casey", "Morgan"],
    items: [
      { icon: "games", title: "5 games, 25 clips", body: "Minecraft, Subway Surfer, Temple Run, GTA 5 and Steep Surfing, licensed and pre-cut for vertical video." },
      { icon: "script", title: "Story scripts with a turn", body: "Paste a post and CreatVid tightens it to your length, or give it a premise and it writes a story with a hook, build-up and twist." },
      { icon: "voice", title: "Narrators for long stories", body: `ElevenLabs voices that stay clear at a fast pace, in ${LANGUAGES} languages. Keep one per channel so viewers recognize the storyteller.` },
      { icon: "captions", title: "Bold, synced captions", body: "Big word-by-word captions over the gameplay, the signature look of the format." },
      { icon: "music", title: "Background music", body: "Energetic tracks mixed low under the narration." },
      { icon: "format", title: "Native 9:16", body: "Built vertical for TikTok, YouTube Shorts and Instagram Reels." },
      { icon: "quality", title: "Clean exports", body: "No watermark, ready to upload." },
      { icon: "schedule", title: "Auto-post to 5 platforms", body: "Batch a week of stories and CreatVid posts them to YouTube, TikTok, Instagram, Facebook and Threads on time." },
    ],
  },
  steps: {
    title: "How to make a Reddit story video",
    lead: "Three steps in CreatVid. The full guide below covers finding, rewriting and pacing stories.",
    mock: { brief: "AITA for skipping my sister's wedding?", picks: ["Minecraft", "Riley", "TikTok bold", "60s"] },
    items: [
      { title: "Type or paste the story", body: "A one-line idea, a post you've rewritten, or your own script." },
      { title: "Pick the game and voice", body: "Choose the gameplay clip, a narrator, captions and length." },
      { title: "Generate and post", body: "Get a captioned 9:16 video, then download it or schedule it to YouTube, TikTok, Instagram, Facebook or Threads." },
    ],
  },
  niches: {
    title: "Story formats that work over gameplay",
    lead: "In all of these the narration carries the video, so the background only has to keep moving.",
    items: [
      { title: "Reddit stories", body: "AITA, relationship drama and confessions, rewritten and narrated start to finish.", hook: "AITA for telling my boss the truth at his own party?" },
      {
        title: "Scary stories",
        body: "Creepypasta and late-night encounters that build to a twist.",
        hook: "The new neighbor never blinks. I counted.",
        niche: "horror-story",
      },
      {
        title: "Did-you-know facts",
        body: "Fast facts and myths busted over parkour runs.",
        hook: "Your brain flushes out waste while you sleep.",
        niche: "fun-facts",
      },
      { title: "Life lessons", body: "Money, career and relationship lessons told as stories.", hook: "I quit a six-figure job with $400 saved." },
      { title: "Workplace drama", body: "Office villains, petty revenge and wild coworkers.", hook: "My manager took credit, so I took the meeting." },
      { title: "True crime shorts", body: "Heists, scams and mysteries condensed into a minute.", hook: "He stole a $3M violin and played it for years." },
    ],
  },
  guides: {
    title: "Guides and free tools for story channels",
    lead: "The generator handles narration, captions and gameplay. The story is still yours to pick and shape.",
    links: [
      {
        href: "/blog/how-to-make-reddit-story-videos",
        label: "How to make Reddit story videos",
        note: "Finding stories, rewriting them in your own words, the script shape, captions and export, step by step.",
      },
      {
        href: "/blog/how-to-make-minecraft-parkour-videos",
        label: "How to make Minecraft parkour videos",
        note: "What to put over the parkour, recording footage you're allowed to use, 9:16 crop math and the three layouts.",
      },
      {
        href: "/blog/best-reddit-story-video-generators",
        label: "Best Reddit story video generators",
        note: "CreatVid, Revid, Crayo, Hooked and Zebracat ranked on price per video, gameplay, voices and auto-posting.",
      },
      {
        href: "/videos/brainrot",
        label: "AI brainrot video generator",
        note: "Split-screen stories are the original brainrot. Pair them with original creature clips, lore videos and skits for a whole brainrot channel.",
      },
      {
        href: "/blog/reddit-story-ideas",
        label: "48 Reddit story ideas",
        note: "Original AITA, revenge, TIFU and confession premises with opening lines, each one click from a video.",
      },
      {
        href: "/tools/reddit-post-generator",
        label: "Reddit post generator",
        note: "Make the post card for the opening seconds of your video. Free, transparent PNG, nothing uploaded.",
      },
      {
        href: "/blog/horror-story-ideas",
        label: "50 horror story ideas",
        note: "Original premises with opening lines, if your channel runs scary stories.",
      },
    ],
  },
  faqLead: "What to know before you post your first story video. Still stuck? Email support@creatvid.com.",
  faqs: [
    {
      q: "What is a Reddit story video?",
      a: "A vertical short where a narrator reads a story, often a Reddit-style post or confession, over gameplay such as Minecraft parkour or Subway Surfers, with big captions on top. The gameplay keeps the eyes busy while the story plays out.",
    },
    {
      q: "Can I paste a real Reddit post?",
      a: "Use it as a starting point, not the script. Posts belong to the people who wrote them, and channels that read other people's posts word for word are what YouTube's reused and inauthentic content rules target. Paste the post, let CreatVid tighten it, then change names and details, or write an original story in the same style.",
    },
    {
      q: "Does the video include the Reddit post card?",
      a: "Not yet. The render is narration, captions and gameplay. For a post card in the opening seconds, make one with the free Reddit post generator and place it over the start of the video in your editor.",
    },
    {
      q: "Which games can I use?",
      a: "Minecraft, Subway Surfer, Temple Run, GTA 5 and Steep Surfing, with five pre-cut 9:16 clips each. The clips are licensed for use in the videos you make.",
    },
    {
      q: "Can I monetize story videos?",
      a: "Videos made on a paid plan, gameplay included, can be used commercially under our terms. Whether a platform pays for them depends on the story being your own work: rewritten or original stories, a consistent narrator and caption style, and variety from video to video.",
    },
    {
      q: "How much does it cost?",
      a: `Plans start at $${STARTER_PLAN.monthlyPrice}/month with ${n(STARTER_PLAN.credits)} credits. A 60-second story video uses about ${n(COST_60.gameplay)} credits, so that's roughly ${perMonth(COST_60.gameplay)} a month. Longer stories work best split into parts, with Part 1 ending just before the twist.`,
    },
    {
      q: "Can I make gameplay stories in other languages?",
      a: `Yes. Choose from ${LANGUAGES} narration languages: the story is written in that language, narrated in it, and the big word-by-word captions follow it, including right-to-left and CJK scripts. It is an easy way to run the same format for a Spanish or Hindi audience.`,
    },
  ],
  cta: {
    title: "Turn your next story into a video",
    lead: "Type a story, pick a game, and get a captioned gameplay short in minutes.",
    media: [
      { kind: "sample", sample: SHOWCASE.home.gameplay },
      { kind: "r2clip", key: "gameplay/subway/subway_1_9-16.mp4" },
    ],
  },
};
