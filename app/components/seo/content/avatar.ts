import { SAMPLES } from "../../landing/landing-samples";
import type { ModePageContent } from "../mode-pages";

export const AVATAR_PAGE: ModePageContent = {
  path: "/avatar-videos",
  dashboardHref: "/dashboard/create/avatar",
  breadcrumb: "Avatar videos",
  gradientClass: "bg-cv-mode-avatar",
  ogImage: "avatar.jpg",
  meta: {
    title: "AI Avatar Video Generator - Talking-Head UGC Videos & Ads | CreatVid",
    description:
      "Create AI avatar videos from a script. Pick a realistic presenter, choose a voice and get a lip-synced, captioned talking-head video for UGC ads, explainers and social - no camera, no actors.",
    keywords: [
      "AI avatar video generator",
      "AI UGC video generator",
      "AI talking head video",
      "AI spokesperson video",
      "AI presenter video",
      "UGC ads AI",
      "lip sync video AI",
      "text to avatar video",
    ],
  },
  hero: {
    title: "AI avatar video generator",
    accent: "avatar",
    lead:
      "Write a script, pick a presenter and get a lip-synced talking-head video in minutes. UGC-style ads, product explainers and social updates - without booking a creator or setting up a camera.",
    points: ["Realistic presenters with natural lip-sync", "UGC voices tuned for ads and reviews", "Up to 1080p in 9:16, 16:9 or 1:1"],
    facts: [
      { value: "19", label: "presenters" },
      { value: "9", label: "UGC voices" },
      { value: "8", label: "caption looks" },
      { value: "1080p", label: "max quality" },
    ],
  },
  form: {
    heading: "New avatar video",
    briefLabel: "What should your avatar say?",
    briefPlaceholder: "e.g. Hook: 'I stopped paying for 4 apps.' Show how our planner replaces them, friendly tone, CTA to try it free",
    ideas: [
      "UGC ad for a sleep supplement",
      "Explain our pricing in 30 seconds",
      "3 reasons to switch to our app",
      "Weekly product update for customers",
    ],
    choices: [
      {
        id: "quality",
        label: "Video quality",
        display: "cards",
        defaultId: "high",
        options: [
          { id: "high", label: "High", hint: "720p · fast" },
          { id: "ultra_high", label: "Ultra High", hint: "1080p · sharpest" },
        ],
      },
    ],
    aspects: ["9:16", "16:9", "1:1"],
    durations: ["30s", "60s", "90s"],
    presenters: true,
    summary: { voice: "Jessica", captions: "Neon glow", music: "Quiet Impact" },
  },
  looks: {
    title: "What you can make with AI avatars",
    lead: "One presenter, endless takes. Swap the script, keep the face your audience recognises.",
    items: [
      {
        id: "ugc",
        label: "UGC-style ads",
        body: "Creator-style testimonials and reviews that feel native to TikTok and Reels - test ten hooks for the price of one shoot.",
        media: { kind: "sample", sample: SAMPLES.avatar },
        specs: [
          { label: "Format", value: "9:16" },
          { label: "Length", value: "30-60s" },
        ],
        bestFor: "Paid social, product launches, DTC brands",
      },
      {
        id: "explainer",
        label: "Explainers",
        body: "A friendly face walking viewers through a feature, a process or a lesson, with captions that keep it skimmable.",
        media: { kind: "r2image", key: "avatars/James.webp" },
        specs: [
          { label: "Format", value: "16:9 / 9:16" },
          { label: "Length", value: "60-90s" },
        ],
        bestFor: "SaaS onboarding, courses, help centers",
      },
      {
        id: "updates",
        label: "Updates & announcements",
        body: "Weekly updates, offers and news delivered by a consistent presenter - no recording sessions, no retakes.",
        media: { kind: "r2image", key: "avatars/Chloe.webp" },
        specs: [
          { label: "Format", value: "1:1 / 9:16" },
          { label: "Length", value: "30s" },
        ],
        bestFor: "Newsletters, communities, internal comms",
      },
    ],
  },
  features: {
    title: "Everything you need for presenter-led video",
    lead: "Script, presenter, voice, lip-sync and captions in one flow - the parts that usually take a studio day.",
    scriptLines: [
      { tag: "HOOK", text: "I stopped paying for four different apps." },
      { tag: "PROOF", text: "This one planner replaced all of them." },
      { tag: "CTA", text: "Try it free - link in bio." },
    ],
    voices: ["Jessica", "Will", "Lily", "Jordan", "Matilda"],
    items: [
      { icon: "presenters", title: "Realistic presenters", body: "A library of diverse, camera-ready presenters for every brand and audience." },
      { icon: "voice", title: "UGC voices", body: "ElevenLabs voices tuned for creator delivery - bright, casual, warm or authoritative." },
      { icon: "script", title: "Script or prompt", body: "Paste an exact script for word-perfect delivery, or describe the video and let AI write it." },
      { icon: "captions", title: "Word-level captions", body: "Captions synced to every word the avatar speaks, in eight scroll-stopping looks." },
      { icon: "lipsync", title: "Natural lip-sync", body: "Mouth movement, blinks and small head motions matched to the voiceover." },
      { icon: "quality", title: "Up to 1080p", body: "High for fast social clips, Ultra High for sharper talking-head detail." },
      { icon: "format", title: "Every format", body: "9:16 for Reels and TikTok, 16:9 for YouTube and sites, 1:1 for feeds." },
      { icon: "schedule", title: "Schedule & auto-post", body: "Queue finished videos on the calendar and CreatVid posts them for you." },
    ],
  },
  steps: {
    title: "How to make an AI avatar video",
    lead: "From script to a lip-synced presenter video in three steps - no camera, studio or actor.",
    mock: { brief: "UGC ad for a sleep supplement", picks: ["Bea", "Jessica", "Ultra High", "30s"] },
    items: [
      { title: "Write or paste a script", body: "Use your exact words, or describe the video and let AI draft it." },
      { title: "Pick a presenter and voice", body: "Choose an avatar, a UGC voice, captions, music and quality." },
      { title: "Generate and publish", body: "Get a lip-synced, captioned video, then download or schedule it." },
    ],
  },
  niches: {
    title: "AI avatar video ideas that convert",
    lead: "Avatars shine wherever a human face builds trust faster than b-roll can.",
    items: [
      { title: "UGC product ads", body: "Testimonials, unboxings and reviews without shipping product to creators.", hook: "I didn't believe the reviews until I tried it." },
      { title: "SaaS explainers", body: "Feature walkthroughs and onboarding videos that answer questions before they're asked.", hook: "Here's how to set up your first project in 30 seconds." },
      { title: "Course lessons", body: "Bite-size lessons from a consistent instructor, in any language-ready script.", hook: "Lesson 3: the one formula every spreadsheet needs." },
      { title: "Real estate & local business", body: "Listing tours, offers and FAQs with a friendly presenter.", hook: "This 3-bed sold in four days - here's why." },
      { title: "Recruiting & HR", body: "Job posts, culture videos and onboarding messages that feel personal.", hook: "We're hiring - and here's what a day here looks like." },
      { title: "News & updates", body: "Weekly roundups, release notes and announcements on a schedule.", hook: "Three things that changed this week." },
    ],
  },
  faqLead: "What to know before you make your first avatar video. Still stuck? Email support@creatvid.com.",
  faqs: [
    {
      q: "What is an AI avatar video?",
      a: "An AI avatar video is a talking-head video where a realistic digital presenter speaks your script. The voice, lip movement and expressions are generated, so you get presenter-led video without filming anyone.",
    },
    {
      q: "How do I make an AI avatar video?",
      a: "Write or paste your script in CreatVid, pick a presenter, a voice and the quality, then press Generate. CreatVid creates the voiceover, animates the presenter with lip-sync, adds captions and music, and hands you the finished video.",
    },
    {
      q: "Can I use AI avatar videos for ads?",
      a: "Yes. Videos you generate on a paid plan can be used commercially, including paid social ads and client work. UGC-style avatar ads are a fast way to test many hooks without new shoots.",
    },
    {
      q: "Can I paste my own script?",
      a: "Yes. Paste an exact script for word-for-word delivery, or describe the video and let CreatVid write it. Keep the script close to the chosen duration for the most natural lip-sync.",
    },
    {
      q: "What quality do avatar videos render in?",
      a: "Choose High (720p) for quick, cost-efficient social clips or Ultra High (1080p) for sharper talking-head detail.",
    },
    {
      q: "Is there a free way to try it?",
      a: "Yes. New accounts get free credits on sign-up - enough to generate your first avatar videos before choosing a plan.",
    },
  ],
  cta: {
    title: "Put a face on your message today",
    lead: "Write a script, pick a presenter, and have a lip-synced video ready in minutes. Your first videos are on us.",
    media: [
      { kind: "sample", sample: SAMPLES.avatar },
      { kind: "r2image", key: "avatars/Bea.webp" },
    ],
  },
};
