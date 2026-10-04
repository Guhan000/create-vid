import { SAMPLES, STYLE_IMAGES } from "../../landing/landing-samples";
import type { ModePageContent } from "../mode-pages";

export const FACELESS_PAGE: ModePageContent = {
  path: "/faceless-videos",
  dashboardHref: "/dashboard/create/faceless",
  gradientClass: "bg-cv-mode-faceless",
  ogImage: "faceless.jpg",
  breadcrumb: "Faceless videos",
  meta: {
    title: "AI Faceless Video Generator for YouTube Shorts, TikTok & Reels | CreatVid",
    description:
      "Make faceless videos with AI in minutes. Turn any topic into a scripted, narrated and captioned video for YouTube Shorts, TikTok and Instagram Reels - no camera, no voice recording, no editing.",
    keywords: [
      "AI faceless video generator",
      "faceless video maker",
      "faceless YouTube videos",
      "faceless TikTok videos",
      "faceless YouTube Shorts",
      "faceless Instagram Reels",
      "text to video AI",
      "AI video generator",
      "faceless channel",
    ],
  },
  hero: {
    title: "AI faceless video generator",
    accent: "faceless",
    lead:
      "Type a topic and get a finished faceless video: script, AI voiceover, scene visuals, word-by-word captions and music, cut for YouTube Shorts, TikTok and Reels. No camera, no mic, no timeline.",
    points: ["No filming or voice recording", "Captions synced word by word", "9:16, 16:9 or 1:1 export"],
    facts: [
      { value: "3", label: "visual engines" },
      { value: "10", label: "visual styles" },
      { value: "8", label: "caption looks" },
      { value: "2-10m", label: "per render" },
    ],
  },
  form: {
    heading: "New faceless video",
    briefLabel: "What's the video about?",
    briefPlaceholder: "e.g. 5 Roman emperors who lost their minds - fast, dramatic, end on a cliffhanger",
    ideas: [
      "Why compound interest beats saving harder",
      "The unsolved mystery of the Dyatlov Pass",
      "3 habits that rewired my mornings",
      "How the deep sea makes its own light",
    ],
    choices: [
      {
        id: "videoType",
        label: "Video type",
        display: "cards",
        defaultId: "moving",
        options: [
          { id: "stock", label: "Stock", hint: "Licensed clips" },
          { id: "moving", label: "Moving image", hint: "Animated AI stills" },
          { id: "full_ai", label: "Full AI", hint: "AI-generated scenes" },
        ],
      },
    ],
    aspects: ["9:16", "16:9", "1:1"],
    durations: ["30s", "60s", "90s"],
    styles: { hideWhen: { choice: "videoType", value: "stock" } },
    summary: { voice: "Avery", captions: "TikTok bold", music: "Cinematic Rise" },
  },
  looks: {
    title: "Three ways to make a faceless video",
    lead: "Same brief, three visual engines. Pick the look and budget that fits the channel.",
    items: [
      {
        id: "stock",
        label: "Stock footage",
        body: "Real, licensed clips matched to every line of your script. The fastest, lowest-cost way to run a daily faceless channel.",
        media: { kind: "sample", sample: SAMPLES.stock },
        specs: [
          { label: "Cost", value: "Lowest" },
          { label: "Speed", value: "Fastest" },
        ],
        bestFor: "Daily posting, news, finance, listicles",
      },
      {
        id: "moving",
        label: "Moving image",
        body: "AI images per scene, brought to life with camera drifts, push-ins and parallax. Rich visuals at a lighter credit cost.",
        media: { kind: "image", src: STYLE_IMAGES.find((st) => st.id === "cinematic")?.src ?? "" },
        specs: [
          { label: "Cost", value: "Balanced" },
          { label: "Speed", value: "Fast" },
        ],
        bestFor: "Explainers, motivation, history, science",
      },
      {
        id: "full_ai",
        label: "Full AI video",
        body: "Every scene generated as moving AI video in your chosen style. The most cinematic option for stories, history and lore.",
        media: { kind: "sample", sample: SAMPLES.facelessAi },
        specs: [
          { label: "Cost", value: "Premium" },
          { label: "Speed", value: "Slower" },
        ],
        bestFor: "Stories, lore, mysteries, cinematic hooks",
      },
    ],
  },
  features: {
    title: "Everything a faceless channel needs, in one pass",
    lead: "Each step a video editor would do by hand runs automatically, and every file is saved to your projects.",
    scriptLines: [
      { tag: "HOOK", text: "In 1518, an entire town danced until they dropped." },
      { tag: "SCENE 2", text: "It started with one woman, alone in the street." },
      { tag: "SCENE 3", text: "Within a week, thirty more had joined her." },
    ],
    voices: ["Avery", "Jordan", "Riley", "Morgan", "Casey"],
    items: [
      { icon: "script", title: "AI script writer", body: "A scene-by-scene script with a hook in the first two seconds, paced for short-form retention." },
      { icon: "voice", title: "Lifelike AI voiceover", body: "Natural narration from ElevenLabs voices - warm, deep, upbeat or calm - with previews before you render." },
      { icon: "captions", title: "Word-level captions", body: "Captions timed to every spoken word, styled to stay readable on the busiest frame." },
      { icon: "styles", title: "10 visual styles", body: "Cinematic, anime, claymotion, cyberpunk, vintage film and more, held consistent across every scene." },
      { icon: "motion", title: "Motion & transitions", body: "Camera moves and scene transitions applied for you, so stills never feel static." },
      { icon: "music", title: "Background music", body: "Mood-matched tracks mixed under the voice at the right level." },
      { icon: "format", title: "Every format", body: "Export 9:16 for Shorts, TikTok and Reels, 16:9 for YouTube, or 1:1 for feeds and ads." },
      { icon: "schedule", title: "Schedule & auto-post", body: "Drop finished videos on the calendar and CreatVid publishes them for you." },
    ],
  },
  steps: {
    title: "How to make a faceless video with AI",
    lead: "From blank page to a ready-to-post video in three steps - most renders finish in a few minutes.",
    mock: { brief: "Why compound interest beats saving harder", picks: ["Full AI", "Cinematic", "Avery", "60s"] },
    items: [
      { title: "Write a one-line brief", body: "A topic, an angle, or a full script. Add tone and audience if you like." },
      { title: "Pick the look and voice", body: "Choose stock, moving image or full AI, a visual style, a voice and a length." },
      { title: "Generate and post", body: "Get a captioned, ready-to-post video in minutes, then download or schedule it." },
    ],
  },
  niches: {
    title: "Faceless video ideas that work",
    lead: "Faceless content wins where the story matters more than the person telling it.",
    items: [
      { title: "History & mysteries", body: "Lost empires, unsolved cases and strange events, told like a trailer.", hook: "In 1518, an entire town danced until they dropped." },
      { title: "Personal finance", body: "Money habits, investing basics and side-hustle breakdowns.", hook: "Why $5 a day turns into $100,000." },
      { title: "Science & space", body: "Big ideas explained in 60 seconds with striking visuals.", hook: "There is a planet where it rains glass sideways." },
      { title: "Motivation & self-improvement", body: "Habits, mindset and quotes over cinematic scenes.", hook: "The 2-minute rule that ended my procrastination." },
      { title: "Tech & AI explainers", body: "New tools and how things work, simplified for a scrolling audience.", hook: "Your phone knows where you are - even offline." },
      { title: "Stories & scary tales", body: "Short fiction, creepypasta and Reddit-style stories with a voice that carries.", hook: "The night shift log had one entry that wasn't mine." },
    ],
  },
  faqLead: "Everything you need to know before your first faceless video. Still stuck? Email support@creatvid.com.",
  faqs: [
    {
      q: "What is a faceless video?",
      a: "A faceless video is content where no one appears on camera. The story is carried by narration, captions and visuals - stock footage, AI images or AI video. It's the format behind most fast-growing YouTube Shorts, TikTok and Reels channels.",
    },
    {
      q: "How do I make a faceless video with AI?",
      a: "Type your topic into CreatVid, pick a visual type, style, voice and length, then press Generate. CreatVid writes the script, records the voiceover, creates every scene, syncs captions and adds music, then hands you a finished video.",
    },
    {
      q: "Can I monetize faceless videos on YouTube?",
      a: "Yes. Everything you generate on a paid plan can be used commercially, including monetized channels. As with any channel, original scripts and a consistent niche help your videos meet platform monetization policies.",
    },
    {
      q: "Do I need to record my voice?",
      a: "No. Narration is generated with natural ElevenLabs voices, and you can preview each voice before rendering.",
    },
    {
      q: "How long does it take to make one video?",
      a: "Usually 2-10 minutes, depending on the visual type, quality and length you choose. Stock videos are quickest; full AI video takes longest.",
    },
    {
      q: "Is there a free way to try it?",
      a: "Yes. New accounts get free credits on sign-up, enough to generate your first faceless videos and see the quality before choosing a plan.",
    },
  ],
  cta: {
    title: "Start your faceless channel today",
    lead: "Your first videos are on us. Type a topic and have a ready-to-post video in minutes.",
    media: [
      { kind: "sample", sample: SAMPLES.facelessAi2 },
      { kind: "sample", sample: SAMPLES.stock },
    ],
  },
};
