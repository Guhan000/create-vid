import { SHOWCASE } from "../../landing/showcase-samples";
import type { ModePageContent } from "../mode-pages";
import { COST_60, STARTER_PLAN, n, perMonth } from "@/lib/content/video-costs";
import { NARRATION_LANGUAGE_COUNT_LABEL as LANGUAGES } from "@/lib/video-script/language-display";
import { CAPTION_LOOK_COUNT } from "@/lib/captions/styles";

// Generator family "avatar", shown to users as UGC videos (renamed 2026-10-21).
export const AVATAR_PAGE: ModePageContent = {
  path: "/ugc-videos",
  updatedAt: "2026-11-16",
  dashboardHref: "/dashboard/create/ugc",
  breadcrumb: "UGC videos",
  gradientClass: "bg-cv-mode-avatar",
  ogImage: "ugc.jpg",
  meta: {
    title: "AI UGC Video Generator for Ads & Explainers | CreatVid",
    description:
      "Turn a script into a UGC-style video: an AI creator talks to camera, lip-synced in one continuous take, with captions. 768p HD or 1080p, in 9:16, 16:9 or 1:1. No filming, no creator fees.",
    keywords: [
      "AI UGC video generator",
      "UGC video generator",
      "AI UGC ads",
      "AI avatar video generator",
      "AI talking head video",
      "AI spokesperson video",
      "AI presenter video",
      "lip sync video AI",
      "text to avatar video",
    ],
  },
  hero: {
    title: "AI UGC video ads without hiring creators",
    accent: "UGC",
    lead:
      "Write a script, pick an AI creator and get a UGC-style video that talks straight to camera, lip-synced with captions, in minutes. Ads, product explainers and updates, without booking a creator or setting up a camera.",
    points: ["AI creators animated with natural lip-sync", "9 voices picked for a creator-style read", "Up to 1080p in 9:16, 16:9 or 1:1"],
    facts: [
      { value: "19", label: "AI creators" },
      { value: "9", label: "UGC voices" },
      { value: String(CAPTION_LOOK_COUNT), label: "caption looks" },
      { value: "1080p", label: "max quality" },
    ],
  },
  form: {
    heading: "New UGC video",
    briefLabel: "What should your creator say?",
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
          { id: "high", label: "High", hint: "768p HD · fast" },
          { id: "ultra_high", label: "Ultra High", hint: "1080p · sharpest" },
        ],
      },
    ],
    aspects: ["9:16", "16:9", "1:1"],
    durations: ["30s", "60s", "90s"],
    presenters: true,
    summary: { voice: "Jessica", captions: "Neon glow", music: "Quiet Impact" },
  },
  showcase: {
    title: "UGC video examples",
    lead: "AI creators reading scripts to camera for product ads and reviews, lip-synced, with captions. Hover or tap to play.",
    items: [
      { sample: SHOWCASE.hero.ugc, shape: "9:16", caption: "Product review" },
      { sample: SHOWCASE.useCases.stores, shape: "9:16", caption: "Product ad · Drinks" },
      { sample: SHOWCASE.modes.ugc, shape: "9:16", caption: "Unboxing" },
      { sample: SHOWCASE.results.skincare, shape: "1:1", caption: "Skincare ad · 1:1" },
      { sample: SHOWCASE.home.ugc, shape: "9:14", caption: "Honest review" },
    ],
  },
  looks: {
    title: "What you can make with AI UGC",
    lead: "The same creator in every video, so viewers learn the face. Change the script, not the shoot.",
    items: [
      {
        id: "ugc",
        label: "UGC ads",
        body: "Creator-style demos and pitches in 9:16. Each take is a new render, so you can test several hooks on the same creator and keep the one that holds viewers.",
        media: { kind: "sample", sample: SHOWCASE.hero.ugc },
        specs: [
          { label: "Format", value: "9:16" },
          { label: "Length", value: "30-60s" },
        ],
        bestFor: "Paid social, product launches, DTC brands",
      },
      {
        id: "explainer",
        label: "Explainers",
        body: "A creator walking viewers through a feature, a process or a lesson, with captions that keep it skimmable.",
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
        body: "Weekly updates, offers and news from the same creator, with no recording session or retakes.",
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
    title: "Everything you need for UGC video",
    lead: "Script, creator, voice, lip-sync and captions in one flow.",
    scriptLines: [
      { tag: "HOOK", text: "I stopped paying for four different apps." },
      { tag: "PROOF", text: "This one planner replaced all of them." },
      { tag: "CTA", text: "Try it free - link in bio." },
    ],
    voices: ["Jessica", "Will", "Lily", "Jordan", "Matilda"],
    items: [
      { icon: "presenters", title: "19 AI creators", body: "Creators of different ages and styles. Each video keeps the photo's framing, outfit, lighting and background." },
      { icon: "voice", title: "UGC voices", body: `ElevenLabs voices picked for a casual, creator-style read, from bright to authoritative, in ${LANGUAGES} languages.` },
      { icon: "script", title: "Script or prompt", body: "Paste an exact script for word-for-word delivery, or describe the video and let AI write it." },
      { icon: "captions", title: "Word-level captions", body: `Captions synced to every word the creator speaks, in ${CAPTION_LOOK_COUNT} looks.` },
      { icon: "lipsync", title: "One continuous take", body: "The whole script in one take: lip-sync, blinks, gestures and natural camera changes, with no visible cuts between lines." },
      { icon: "quality", title: "Up to 1080p", body: "High (768p HD) for social clips, Ultra High (1080p) for the sharpest lips, eyes and detail." },
      { icon: "format", title: "Every format", body: "9:16 for Reels and TikTok, 16:9 for YouTube and sites, 1:1 for feeds." },
      { icon: "schedule", title: "Auto-post to 5 platforms", body: "Queue finished videos on the calendar and CreatVid posts them to YouTube, TikTok, Instagram, Facebook and Threads for you." },
    ],
  },
  steps: {
    title: "How to make an AI UGC video",
    lead: "From script to a lip-synced UGC video in three steps. No camera, studio or creator fees.",
    mock: { brief: "Explain our pricing in 30 seconds", picks: ["Bea", "Jessica", "Ultra High", "30s"] },
    items: [
      { title: "Write or paste a script", body: "Use your exact words, or describe the video and let AI draft it." },
      { title: "Pick a creator and voice", body: "Choose an AI creator, a UGC voice, captions, music and quality." },
      { title: "Generate and publish", body: "Get a lip-synced, captioned video, then download it or schedule it to YouTube, TikTok, Instagram, Facebook or Threads." },
    ],
  },
  niches: {
    title: "Where AI UGC works, with a first line for each",
    lead: "UGC suits videos where one person talking to camera is the whole format.",
    items: [
      { title: "Product explainers & ads", body: "What the product does and who it's for, told by a creator instead of b-roll.", hook: "Here's what this does that your current app doesn't." },
      { title: "SaaS onboarding", body: "Feature walkthroughs that answer questions before support tickets do.", hook: "Here's how to set up your first project in 30 seconds." },
      { title: "Course lessons", body: "Bite-size lessons from the same instructor every week.", hook: "Lesson 3: the one formula every spreadsheet needs." },
      { title: "Real estate & local business", body: "Listing highlights, offers and FAQs with a friendly creator.", hook: "Three things buyers ask about this street." },
      { title: "Recruiting & HR", body: "Job posts, culture videos and onboarding messages.", hook: "We're hiring - and here's what a day here looks like." },
      { title: "News & updates", body: "Weekly roundups, release notes and announcements on a schedule.", hook: "Three things that changed this week." },
    ],
  },
  guides: {
    title: "Write the script before you pick the face",
    lead: "UGC videos live or die on the first line and the length of the script. These free tools help with both.",
    links: [
      {
        href: "/blog/best-ai-ugc-video-generators",
        label: "Best AI UGC video generators",
        note: "CreatVid, Arcads, MakeUGC, Creatify and HeyGen ranked on product-in-hand ads, actors, price and posting.",
      },
      {
        href: "/alternatives/arcads",
        label: "Arcads alternatives",
        note: "Five AI UGC ad makers compared on public prices, free plans and product-in-hand ads, with CreatVid as our pick.",
      },
      {
        href: "/tools/youtube-shorts-script-generator",
        label: "Shorts script generator",
        note: "A script sized to 30, 60 or 90 seconds, so the creator never has to rush. Paste it as their lines. Free.",
      },
      {
        href: "/tools/hook-generator",
        label: "Viral hook generator",
        note: "Eight opening lines for your topic, one per pattern, to try before you render. Free.",
      },
      {
        href: "/videos/ai-video-ads",
        label: "AI video ad generator",
        note: "Six ad angles, hooks to test and the settings for UGC ads where the creator holds your real product, with 3D product shots cut in.",
      },
      {
        href: "/videos/ai-product-video",
        label: "AI product video generator",
        note: "Cinematic shots of your product from one photo, 30-second ads with dialogue and 3D brand mascots.",
      },
      {
        href: "/blog/viral-hooks-for-shorts",
        label: "Viral hooks for Shorts",
        note: "Eight hook patterns with examples. The stakes and callout patterns suit UGC videos best.",
      },
    ],
  },
  faqLead: "What to know before you make your first UGC video. Still stuck? Email support@creatvid.com.",
  faqs: [
    {
      q: "What is an AI UGC video?",
      a: "A UGC-style video (user-generated content) where a realistic AI creator talks to camera and speaks your script, the way a creator would in a TikTok or Reels ad. The voice, lip movement and expressions are generated, so you get creator-style video without filming or hiring anyone. Some tools call this an AI avatar video.",
    },
    {
      q: "How is the creator animated, and what can't it do?",
      a: "Each creator starts from a single photo. The video model animates the face, lip-sync, blinks and small head movements to your voiceover and keeps the photo's framing, outfit, lighting and background. So the creator can't walk around, change clothes or point at a screen. To show your product, upload a photo of it: the creator holds it, sets it on a table or stands beside it, and 3D shots of the product cut in.",
    },
    {
      q: "Can I use AI UGC videos for ads?",
      a: "Yes. Videos made on a paid plan can be used commercially under our terms. Two limits: an AI creator isn't a customer, so don't script it to say it used your product, because fake-testimonial rules such as the FTC's in the US apply. And TikTok and YouTube ask you to label realistic AI-generated people.",
    },
    {
      q: "Can I paste my own script?",
      a: "Yes. Paste an exact script for word-for-word delivery, or describe the video and let CreatVid write it. Keep the script close to the chosen length (about 150 words for 60 seconds) for the most natural lip-sync.",
    },
    {
      q: "Which quality should I pick?",
      a: `High (768p HD) for social clips, about ${n(COST_60.avatarHigh)} credits for 60 seconds. Ultra High (1080p) for sharper facial detail, about ${n(COST_60.avatarUltra)} credits. On a phone screen the difference is small; on 16:9 for YouTube or a website it shows.`,
    },
    {
      q: "How much does it cost?",
      a: `Plans start at $${STARTER_PLAN.monthlyPrice}/month with ${n(STARTER_PLAN.credits)} credits, about ${perMonth(COST_60.avatarHigh)} one-minute UGC videos at High quality. 30-second videos cost roughly half.`,
    },
    {
      q: "Can my AI creator speak other languages?",
      a: `Yes. Choose from ${LANGUAGES} narration languages and the script, voiceover and captions all follow it. The lip-sync is driven by the voice, so the creator speaks Spanish, Hindi or Japanese as naturally as English. Preview a voice in your language before you generate.`,
    },
  ],
  cta: {
    title: "Put a creator on your next script",
    lead: "Write a script, pick an AI creator, and have a lip-synced UGC video ready in minutes.",
    media: [
      { kind: "sample", sample: SHOWCASE.useCases.stores },
      { kind: "r2image", key: "avatars/Bea.webp" },
    ],
  },
};
