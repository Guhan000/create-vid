import { SAMPLES } from "../../landing/landing-samples";
import type { ModePageContent } from "../mode-pages";
import { COST_60, STARTER_PLAN, n, perMonth } from "@/lib/content/video-costs";
import { NARRATION_LANGUAGE_COUNT_LABEL as LANGUAGES } from "@/lib/video-script/language-display";
import { CAPTION_LOOK_COUNT } from "@/lib/captions/styles";

export const AVATAR_PAGE: ModePageContent = {
  path: "/avatar-videos",
  updatedAt: "2026-10-19",
  dashboardHref: "/dashboard/create/avatar",
  breadcrumb: "Avatar videos",
  gradientClass: "bg-cv-mode-avatar",
  ogImage: "avatar.jpg",
  meta: {
    title: "AI Avatar Video Generator for UGC & Explainers | CreatVid",
    description:
      "Pick a presenter, paste a script and get a lip-synced talking-head video with captions. 720p or 1080p, in 9:16, 16:9 or 1:1. No camera, no actors.",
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
      "Write a script, pick a presenter and get a lip-synced talking-head video in minutes. Product explainers, UGC-style ads and social updates, without booking a creator or setting up a camera.",
    points: ["Presenters animated with natural lip-sync", "9 voices picked for a creator-style read", "Up to 1080p in 9:16, 16:9 or 1:1"],
    facts: [
      { value: "19", label: "presenters" },
      { value: "9", label: "UGC voices" },
      { value: String(CAPTION_LOOK_COUNT), label: "caption looks" },
      { value: "1080p", label: "max quality" },
    ],
  },
  form: {
    heading: "New avatar video",
    briefLabel: "What should your avatar say?",
    briefPlaceholder: "e.g. Hook: 'I stopped paying for 4 apps.' Show how our planner replaces them, friendly tone, CTA to try it free",
    ideas: [
      "Explain our sleep supplement's ingredients",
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
    lead: "The same presenter in every video, so viewers learn the face. Change the script, not the shoot.",
    items: [
      {
        id: "ugc",
        label: "UGC-style ads",
        body: "Creator-style demos and explainers in 9:16. Each take is a new render, so you can try several opening lines on the same presenter and keep the one that holds viewers.",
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
        body: "A presenter walking viewers through a feature, a process or a lesson, with captions that keep it skimmable.",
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
        body: "Weekly updates, offers and news from the same presenter, with no recording session or retakes.",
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
    lead: "Script, presenter, voice, lip-sync and captions in one flow.",
    scriptLines: [
      { tag: "HOOK", text: "I stopped paying for four different apps." },
      { tag: "PROOF", text: "This one planner replaced all of them." },
      { tag: "CTA", text: "Try it free - link in bio." },
    ],
    voices: ["Jessica", "Will", "Lily", "Jordan", "Matilda"],
    items: [
      { icon: "presenters", title: "Photo-based presenters", body: "Presenters of different ages and styles. Each video keeps the photo's framing, outfit, lighting and background." },
      { icon: "voice", title: "UGC voices", body: `ElevenLabs voices picked for a casual, creator-style read, from bright to authoritative, in ${LANGUAGES} languages.` },
      { icon: "script", title: "Script or prompt", body: "Paste an exact script for word-for-word delivery, or describe the video and let AI write it." },
      { icon: "captions", title: "Word-level captions", body: `Captions synced to every word the avatar speaks, in ${CAPTION_LOOK_COUNT} looks.` },
      { icon: "lipsync", title: "Natural lip-sync", body: "Mouth movement, blinks and small head motions matched to the voiceover." },
      { icon: "quality", title: "Up to 1080p", body: "High (720p) for quick social clips, Ultra High (1080p) for sharper talking-head detail." },
      { icon: "format", title: "Every format", body: "9:16 for Reels and TikTok, 16:9 for YouTube and sites, 1:1 for feeds." },
      { icon: "schedule", title: "Schedule to YouTube", body: "Queue finished videos on the calendar and CreatVid uploads them to your YouTube channel. Download for every other platform." },
    ],
  },
  steps: {
    title: "How to make an AI avatar video",
    lead: "From script to a lip-synced presenter video in three steps. No camera, studio or actor.",
    mock: { brief: "Explain our pricing in 30 seconds", picks: ["Bea", "Jessica", "Ultra High", "30s"] },
    items: [
      { title: "Write or paste a script", body: "Use your exact words, or describe the video and let AI draft it." },
      { title: "Pick a presenter and voice", body: "Choose an avatar, a UGC voice, captions, music and quality." },
      { title: "Generate and publish", body: "Get a lip-synced, captioned video, then download it or schedule it to YouTube." },
    ],
  },
  niches: {
    title: "Where an AI presenter works, with a first line for each",
    lead: "Avatars suit videos where one person explaining to camera is the whole format.",
    items: [
      { title: "Product explainers & ads", body: "What the product does and who it's for, told by a presenter instead of b-roll.", hook: "Here's what this does that your current app doesn't." },
      { title: "SaaS onboarding", body: "Feature walkthroughs that answer questions before support tickets do.", hook: "Here's how to set up your first project in 30 seconds." },
      { title: "Course lessons", body: "Bite-size lessons from the same instructor every week.", hook: "Lesson 3: the one formula every spreadsheet needs." },
      { title: "Real estate & local business", body: "Listing highlights, offers and FAQs with a friendly presenter.", hook: "Three things buyers ask about this street." },
      { title: "Recruiting & HR", body: "Job posts, culture videos and onboarding messages.", hook: "We're hiring - and here's what a day here looks like." },
      { title: "News & updates", body: "Weekly roundups, release notes and announcements on a schedule.", hook: "Three things that changed this week." },
    ],
  },
  guides: {
    title: "Write the script before you pick the face",
    lead: "Avatar videos live or die on the first line and the length of the script. These free tools help with both.",
    links: [
      {
        href: "/tools/youtube-shorts-script-generator",
        label: "Shorts script generator",
        note: "A script sized to 30, 60 or 90 seconds, so the presenter never has to rush. Paste it as the avatar's lines. Free.",
      },
      {
        href: "/tools/hook-generator",
        label: "Viral hook generator",
        note: "Eight opening lines for your topic, one per pattern, to try before you render. Free.",
      },
      {
        href: "/blog/viral-hooks-for-shorts",
        label: "Viral hooks for Shorts",
        note: "Eight hook patterns with examples. The stakes and callout patterns suit presenter videos best.",
      },
    ],
  },
  faqLead: "What to know before you make your first avatar video. Still stuck? Email support@creatvid.com.",
  faqs: [
    {
      q: "What is an AI avatar video?",
      a: "A talking-head video where a realistic digital presenter speaks your script. The voice, lip movement and expressions are generated, so you get presenter-led video without filming anyone.",
    },
    {
      q: "How is the presenter animated, and what can't it do?",
      a: "Each presenter starts from a single photo. The video model animates the face, lip-sync, blinks and small head movements to your voiceover and keeps the photo's framing, outfit, lighting and background. So the presenter can't walk around, change clothes, point at a screen or hold your product.",
    },
    {
      q: "Can I use AI avatar videos for ads?",
      a: "Yes. Videos made on a paid plan can be used commercially under our terms. Two limits: an AI presenter isn't a customer, so don't script it to say it used your product, because fake-testimonial rules such as the FTC's in the US apply. And TikTok and YouTube ask you to label realistic AI-generated people.",
    },
    {
      q: "Can I paste my own script?",
      a: "Yes. Paste an exact script for word-for-word delivery, or describe the video and let CreatVid write it. Keep the script close to the chosen length (about 150 words for 60 seconds) for the most natural lip-sync.",
    },
    {
      q: "Which quality should I pick?",
      a: `High (720p) for quick social clips, about ${n(COST_60.avatarHigh)} credits for 60 seconds. Ultra High (1080p) for sharper facial detail, about ${n(COST_60.avatarUltra)} credits. On a phone screen the difference is small; on 16:9 for YouTube or a website it shows.`,
    },
    {
      q: "How much does it cost?",
      a: `Plans start at $${STARTER_PLAN.monthlyPrice}/month with ${n(STARTER_PLAN.credits)} credits, about ${perMonth(COST_60.avatarHigh)} one-minute avatar videos at High quality. 30-second videos cost roughly half.`,
    },
    {
      q: "Can my avatar speak other languages?",
      a: `Yes. Choose from ${LANGUAGES} narration languages and the script, voiceover and captions all follow it. The lip-sync is driven by the voice, so the presenter speaks Spanish, Hindi or Japanese as naturally as English. Preview a voice in your language before you generate.`,
    },
  ],
  cta: {
    title: "Put a presenter on your next script",
    lead: "Write a script, pick a presenter, and have a lip-synced video ready in minutes.",
    media: [
      { kind: "sample", sample: SAMPLES.avatar },
      { kind: "r2image", key: "avatars/Bea.webp" },
    ],
  },
};
