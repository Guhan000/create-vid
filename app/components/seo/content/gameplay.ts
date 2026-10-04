import { SAMPLES } from "../../landing/landing-samples";
import type { ModePageContent } from "../mode-pages";

export const GAMEPLAY_PAGE: ModePageContent = {
  path: "/gameplay-videos",
  dashboardHref: "/dashboard/create/gameplay",
  breadcrumb: "Gameplay videos",
  gradientClass: "bg-cv-mode-gameplay",
  ogImage: "gameplay.jpg",
  meta: {
    title: "Gameplay Video Generator - Reddit Story Videos with Minecraft & Subway Surfers | CreatVid",
    description:
      "Make gameplay story videos with AI. Narrated Reddit-style stories over Minecraft parkour, Subway Surfers, GTA 5 and more, with bold captions - ready for TikTok, YouTube Shorts and Reels.",
    keywords: [
      "gameplay video generator",
      "Reddit story video generator",
      "Minecraft parkour story videos",
      "Subway Surfers story videos",
      "split screen gameplay videos",
      "AI story videos",
      "brainrot video generator",
      "TikTok gameplay videos",
    ],
  },
  hero: {
    title: "AI gameplay video generator",
    accent: "gameplay",
    lead:
      "Turn any story into the retention format TikTok can't stop watching: AI narration and bold captions over Minecraft parkour, Subway Surfers, GTA 5 and more. Type the story, pick the game, post the video.",
    points: ["Story, voice and captions written for you", "5 games, 25 ready-cut gameplay clips", "Native 9:16 for TikTok, Shorts and Reels"],
    facts: [
      { value: "5", label: "games" },
      { value: "25", label: "gameplay clips" },
      { value: "8", label: "caption looks" },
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
  looks: {
    title: "Pick the gameplay, keep them watching",
    lead: "The game keeps eyes on screen while the story does the work. Every clip is pre-cut for 9:16.",
    items: [
      {
        id: "minecraft",
        label: "Minecraft",
        body: "Parkour runs, mining and build moments - the classic backdrop for Reddit stories and facts.",
        media: { kind: "sample", sample: SAMPLES.gameplay },
        specs: [
          { label: "Clips", value: "5" },
          { label: "Pace", value: "Steady" },
        ],
        bestFor: "Reddit stories, facts, explainers",
      },
      {
        id: "subway",
        label: "Subway Surfer",
        body: "Lane switches, coins and chase energy that keep the eye moving through long stories.",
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
        body: "Open-world driving and cinematic action loops for bigger, wilder storylines.",
        media: { kind: "r2clip", key: "gameplay/gta/gta_1_9-16.mp4" },
        specs: [
          { label: "Clips", value: "5" },
          { label: "Pace", value: "Cinematic" },
        ],
        bestFor: "Crime stories, twists, true events",
      },
    ],
  },
  features: {
    title: "Everything a gameplay story channel needs",
    lead: "Story, narration, captions and gameplay stitched together automatically - no screen recording, no editing timeline.",
    scriptLines: [
      { tag: "HOOK", text: "My roommate had a secret business in our kitchen." },
      { tag: "BEAT 2", text: "Every night at 3am, the blender would start." },
      { tag: "TWIST", text: "Then the health inspector knocked on MY door." },
    ],
    voices: ["Riley", "Avery", "Jordan", "Casey", "Morgan"],
    items: [
      { icon: "games", title: "5 games, 25 clips", body: "Minecraft, Subway Surfer, Temple Run, GTA 5 and Steep Surfing, pre-cut for vertical video." },
      { icon: "script", title: "Story scripts that hook", body: "Reddit-style stories, confessions and facts written with a hook, build-up and twist." },
      { icon: "voice", title: "Narration that carries", body: "Natural ElevenLabs voices paced for long, binge-able stories." },
      { icon: "captions", title: "Bold, synced captions", body: "Big word-by-word captions on top of the gameplay - the signature look of the format." },
      { icon: "music", title: "Background music", body: "Energetic tracks mixed under the narration at the right level." },
      { icon: "format", title: "Native 9:16", body: "Built vertical for TikTok, YouTube Shorts and Instagram Reels." },
      { icon: "quality", title: "Crisp exports", body: "Clean renders without watermarks, ready to upload." },
      { icon: "schedule", title: "Schedule & auto-post", body: "Batch a week of stories and let CreatVid publish them on time." },
    ],
  },
  steps: {
    title: "How to make a gameplay story video",
    lead: "From a story idea to a captioned gameplay short in three steps.",
    mock: { brief: "AITA for skipping my sister's wedding?", picks: ["Minecraft", "Riley", "TikTok bold", "60s"] },
    items: [
      { title: "Type or paste the story", body: "A one-line idea, a Reddit post or your own script." },
      { title: "Pick the game and voice", body: "Choose the gameplay clip, a narrator, captions and length." },
      { title: "Generate and post", body: "Get a captioned 9:16 video in minutes, then download or schedule it." },
    ],
  },
  niches: {
    title: "Gameplay video ideas that rack up watch time",
    lead: "Long-form stories plus fast gameplay is the combination that keeps viewers to the last second.",
    items: [
      { title: "Reddit stories", body: "AITA, relationship drama and confessions, narrated start to finish.", hook: "AITA for telling my boss the truth at his own party?" },
      { title: "Scary stories", body: "Creepypasta and late-night encounters that build to a twist.", hook: "The new neighbor never blinks. I counted." },
      { title: "Did-you-know facts", body: "Fast facts and myths busted over parkour runs.", hook: "Your brain deletes memories while you sleep." },
      { title: "Life lessons", body: "Money, career and relationship lessons told as stories.", hook: "I quit a six-figure job with $400 saved." },
      { title: "Workplace drama", body: "Office villains, petty revenge and wild coworkers.", hook: "My manager took credit, so I took the meeting." },
      { title: "True crime shorts", body: "Heists, scams and mysteries condensed into a minute.", hook: "He stole a $3M violin and played it for years." },
    ],
  },
  faqLead: "What to know before you post your first gameplay story. Still stuck? Email support@creatvid.com.",
  faqs: [
    {
      q: "What is a gameplay story video?",
      a: "It's a vertical short where a narrated story - often a Reddit post, confession or set of facts - plays over gameplay such as Minecraft parkour or Subway Surfers, with large captions on top. The moving gameplay keeps viewers watching while the story plays out.",
    },
    {
      q: "How do I make a Reddit story video with gameplay?",
      a: "Type or paste the story into CreatVid, pick a game and clip, choose a narrator, captions and length, then press Generate. CreatVid writes or tightens the script, records the narration, syncs captions and renders it over the gameplay.",
    },
    {
      q: "Which games can I use?",
      a: "Minecraft, Subway Surfer, Temple Run, GTA 5 and Steep Surfing, with five pre-cut 9:16 clips each.",
    },
    {
      q: "Can I monetize gameplay videos?",
      a: "Videos you generate on a paid plan can be used commercially. As with any channel, original scripts and storytelling help your videos meet platform monetization policies.",
    },
    {
      q: "How long can a gameplay video be?",
      a: "Pick 30, 60 or 90 seconds. Longer stories work well for watch time; 30 seconds suits fast facts.",
    },
    {
      q: "Is there a free way to try it?",
      a: "Yes. New accounts get free credits on sign-up - enough to generate your first gameplay videos before choosing a plan.",
    },
  ],
  cta: {
    title: "Start your story channel today",
    lead: "Type a story, pick a game, and post a captioned gameplay short in minutes. Your first videos are on us.",
    media: [
      { kind: "sample", sample: SAMPLES.gameplay },
      { kind: "r2clip", key: "gameplay/subway/subway_1_9-16.mp4" },
    ],
  },
};
