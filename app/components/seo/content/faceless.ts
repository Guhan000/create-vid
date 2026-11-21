import { STYLE_IMAGES } from "../../landing/landing-samples";
import { SHOWCASE } from "../../landing/showcase-samples";
import type { ModePageContent } from "../mode-pages";
import { COST_60, STARTER_PLAN, n, perMonth } from "@/lib/content/video-costs";
import { NARRATION_LANGUAGE_COUNT_LABEL as LANGUAGES } from "@/lib/video-script/language-display";
import { CAPTION_LOOK_COUNT } from "@/lib/captions/styles";

export const FACELESS_PAGE: ModePageContent = {
  path: "/faceless-videos",
  updatedAt: "2026-11-13",
  dashboardHref: "/dashboard/create/faceless",
  gradientClass: "bg-cv-mode-faceless",
  ogImage: "faceless.jpg",
  breadcrumb: "Faceless videos",
  meta: {
    title: "AI Faceless Video Generator for Shorts & TikTok | CreatVid",
    description:
      "Type a topic, get a faceless video: script, AI voiceover, visuals, word-by-word captions and music. Stock footage, moving AI images or Animated AI Scenes.",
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
    title: "AI faceless Video for Viral Shorts",
    accent: "faceless",
    lead:
      "Type a topic and get a finished faceless video: script, AI voiceover, scene visuals, word-by-word captions and music, cut for YouTube Shorts, TikTok and Reels. No camera, no mic, no timeline.",
    points: ["No filming or voice recording", "Captions synced word by word", "9:16, 16:9 or 1:1 export"],
    facts: [
      { value: "3", label: "visual engines" },
      { value: String(STYLE_IMAGES.length), label: "visual styles" },
      { value: String(CAPTION_LOOK_COUNT), label: "caption looks" },
      { value: "~2-10m", label: "typical render" },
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
          { id: "full_ai", label: "AI Scenes", hint: "Generated video scenes" },
        ],
      },
    ],
    aspects: ["9:16", "16:9", "1:1"],
    durations: ["30s", "60s", "90s"],
    styles: { hideWhen: { choice: "videoType", value: "stock" } },
    summary: { voice: "Avery", captions: "TikTok bold", music: "Cinematic Rise" },
  },
  showcase: {
    title: "Faceless video examples",
    lead: "Narrated shorts made with CreatVid's faceless modes: animated AI scenes, moving images and stock footage, with voice and captions. Hover or tap to play.",
    items: [
      { sample: SHOWCASE.hero.aiScenes, shape: "9:16", caption: "Animated AI Scenes · History story" },
      { sample: SHOWCASE.modes.stock, shape: "16:9", caption: "Stock footage · Facts, 16:9" },
      { sample: SHOWCASE.useCases.creators, shape: "9:16", caption: "Animated AI Scenes · Motivation" },
      { sample: SHOWCASE.modes.moving, shape: "16:9", caption: "Moving image · Mystery, 16:9" },
      { sample: SHOWCASE.hero.moving, shape: "9:16", caption: "Moving image · Painted history" },
      { sample: SHOWCASE.modes.aiScenes, shape: "9:16", caption: "Animated AI Scenes · Mystery" },
      { sample: SHOWCASE.results.history, shape: "4:5", caption: "Animated AI Scenes · 4:5 crop" },
      { sample: SHOWCASE.hero.stock, shape: "9:16", caption: "Stock footage · Travel" },
      { sample: SHOWCASE.home.faceless, shape: "9:14", caption: "Animated AI Scenes · Science facts" },
    ],
  },
  looks: {
    title: "Three ways to make a faceless video",
    lead: "Same brief, three visual engines. Pick by what the script talks about and how often you post. Costs are for a 60-second video.",
    items: [
      {
        id: "stock",
        label: "Stock footage",
        body: "Licensed stock clips matched to each scene of the script. The cheapest and fastest engine. Works best when the script names things a camera can film; abstract lines get generic footage.",
        media: { kind: "sample", sample: SHOWCASE.hero.stock },
        specs: [
          { label: "Cost", value: `${n(COST_60.stock)} credits` },
          { label: "Speed", value: "Fastest" },
        ],
        bestFor: "Daily posting, news, finance, listicles",
      },
      {
        id: "moving",
        label: "Moving image",
        body: "An AI image for every scene, animated with slow drifts and zooms. Holds one visual style across the whole video, for far less than Animated AI Scenes.",
        media: { kind: "sample", sample: SHOWCASE.hero.moving },
        specs: [
          { label: "Cost", value: `${n(COST_60.movingLow)}-${n(COST_60.movingHigh)} credits` },
          { label: "Speed", value: "Fast" },
        ],
        bestFor: "Explainers, motivation, history, science",
      },
      {
        id: "full_ai",
        label: "Animated AI Scenes",
        body: "Every scene generated as a moving AI clip in your chosen style. Shows what no stock library has, like a 1518 street or a hallway that shouldn't exist. Slowest, and worth a closer check: AI video can get hands, text and small details wrong.",
        media: { kind: "sample", sample: SHOWCASE.hero.aiScenes },
        specs: [
          { label: "Cost", value: `${n(COST_60.fullAiHigh)}-${n(COST_60.fullAiUltra)} credits` },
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
      { icon: "script", title: "AI script writer", body: "A scene-by-scene script sized to your length, with the hook in the first line. Or paste your own script." },
      { icon: "voice", title: `Narrators in ${LANGUAGES} languages`, body: "ElevenLabs voices from calm storyteller to newsroom, in US, UK and Australian English and dozens of other languages. Preview each in your language before you render." },
      { icon: "captions", title: "Word-level captions", body: `Captions timed to every spoken word, in ${CAPTION_LOOK_COUNT} looks from TikTok bold to Typewriter.` },
      { icon: "styles", title: `${STYLE_IMAGES.length} visual styles`, body: "Cinematic, anime, watercolor, film noir, oil painting, retro VHS and more, held consistent across every scene." },
      { icon: "motion", title: "Motion & transitions", body: "Camera moves and scene transitions applied for you, so stills never sit still." },
      { icon: "music", title: "24 music tracks", body: "Sorted by mood, from suspense to upbeat, mixed under the voice at the right level." },
      { icon: "format", title: "Every format", body: "Export 9:16 for Shorts, TikTok and Reels, 16:9 for YouTube, or 1:1 for feeds and ads." },
      { icon: "schedule", title: "Auto-post to 5 platforms", body: "Connect your accounts and CreatVid posts finished videos to YouTube, TikTok, Instagram, Facebook and Threads at the time you pick." },
    ],
  },
  steps: {
    title: "How to make a faceless video with AI",
    lead: "Three steps in CreatVid. For the full process, by hand or with AI, read the faceless Shorts guide below.",
    mock: { brief: "Why compound interest beats saving harder", picks: ["AI Scenes", "Cinematic", "Avery", "60s"] },
    items: [
      { title: "Write a one-line brief", body: "A topic, an angle, or a full script. Add tone and audience if you like." },
      { title: "Pick the look and voice", body: "Choose stock, moving image or Animated AI Scenes, a visual style, a voice and a length." },
      { title: "Generate and post", body: "Get a captioned video, then download it or schedule it to YouTube, TikTok, Instagram, Facebook or Threads." },
    ],
  },
  niches: {
    title: "Faceless niches, with a first line for each",
    lead: "Faceless content works where the story matters more than the person telling it.",
    items: [
      {
        title: "History & mysteries",
        body: "Lost empires, unsolved cases and strange events, told like a trailer.",
        hook: "In 1518, an entire town danced until they dropped.",
        niche: "history",
      },
      { title: "Personal finance", body: "Money habits, investing basics and side-hustle breakdowns. Stock footage fits best.", hook: "Why $5 a day turns into $100,000." },
      {
        title: "Science & space",
        body: "One big idea per video, with visuals no camera could get.",
        hook: "There is a planet where it rains glass sideways.",
        niche: "space",
      },
      {
        title: "Motivation & self-improvement",
        body: "Habits and mindset, told through one specific moment instead of a slogan.",
        hook: "The 2-minute rule that ended my procrastination.",
        niche: "motivation",
      },
      { title: "Tech & AI explainers", body: "New tools and how things work, simplified for a scrolling audience.", hook: "Your phone knows where you are - even offline." },
      {
        title: "Stories & scary tales",
        body: "Short fiction and creepypasta with a calm narrator and dark AI scenes.",
        hook: "The night shift log had one entry that wasn't mine.",
        niche: "horror-story",
      },
    ],
  },
  guides: {
    title: "Guides and free tools for faceless channels",
    lead: "The generator does the production. These cover the parts that decide whether a faceless video works: the niche, the hook and the script.",
    links: [
      {
        href: "/blog/best-faceless-video-generators",
        label: "Best faceless video generators",
        note: "CreatVid, Revid, InVideo AI, AutoShorts.ai, Faceless.video and Fliki ranked on price per video, visuals and posting.",
      },
      {
        href: "/tools/faceless-channel-ideas",
        label: "Faceless channel idea generator",
        note: "Three channel concepts from your interests, each with the CreatVid setup, monthly cost and six first videos. Free.",
      },
      {
        href: "/blog/how-to-make-faceless-youtube-shorts",
        label: "How to make faceless YouTube Shorts",
        note: "All eight steps by hand or with AI, with word counts, export settings and the YouTube rules that decide whether a channel can earn.",
      },
      {
        href: "/tools/youtube-shorts-script-generator",
        label: "Shorts script generator",
        note: "A timed 30, 60 or 90 second script with a visual note for every line. Paste it into CreatVid as your brief. Free.",
      },
      {
        href: "/tools/hook-generator",
        label: "Viral hook generator",
        note: "Eight opening lines for your topic, one per hook pattern, each with on-screen text. Free.",
      },
      {
        href: "/blog/how-to-start-true-crime-channel",
        label: "How to start a true crime channel",
        note: "The lanes to start in, a five-question test for any case, where facts should come from and the wording that keeps a channel safe.",
      },
      {
        href: "/blog/christian-youtube-channel-ideas",
        label: "Christian YouTube channel ideas",
        note: "14 faceless faith formats with a first video for each, which passages fit a Short and which Bible translations you can read on camera.",
      },
      {
        href: "/videos/ai-travel",
        label: "AI travel video generator",
        note: "Destination videos on real stock footage: why Stock suits real places, the Savannah script, and keeping prices and park rules from going stale.",
      },
      {
        href: "/videos/ai-educational-video",
        label: "AI educational video generator",
        note: "Lessons for any grade: the Kids education genre, 16:9 for class, read-along captions, and the made-for-kids and caption rules schools follow.",
      },
      {
        href: "/videos/ai-documentary",
        label: "AI documentary video generator",
        note: "Mini-docs about real events: the cold-open structure, a look for each era, sourcing, and why a recreation must never pass as archive footage.",
      },
      {
        href: "/videos/ai-finance",
        label: "AI finance video generator",
        note: "Money tips for US viewers: the Finance genre, a 401(k)-match script worked out in dollars, six finance formats and the rules that keep a money channel trusted.",
      },
      {
        href: "/blog/fun-facts-video-ideas",
        label: "Fun facts video ideas",
        note: "40 facts in eight lanes, from space to word origins, each with an opening line and its source, plus five viral facts that need rewording.",
      },
      {
        href: "/blog/how-much-does-youtube-pay-for-shorts",
        label: "How much YouTube pays for Shorts",
        note: "What faceless Shorts earn per 1,000 engaged views, and why where your viewers live matters more than your niche.",
      },
    ],
  },
  faqLead: "What to know before your first faceless video. Still stuck? Email support@creatvid.com.",
  faqs: [
    {
      q: "What is a faceless video?",
      a: "A video where nobody appears on camera. A narrator, captions and visuals carry it: stock footage, AI images or AI video. Common formats are explainers, stories, history and list videos.",
    },
    {
      q: "Stock, moving image or Animated AI Scenes: which should I pick?",
      a: `Stock for topics a camera can film (money, news, food, places) and for daily posting on a budget: about ${n(COST_60.stock)} credits for 60 seconds. Moving image when you want one illustrated style across the channel, like history or science, at ${n(COST_60.movingLow)} to ${n(COST_60.movingHigh)} credits. Animated AI Scenes for stories that need scenes no library has, at ${n(COST_60.fullAiHigh)} credits or more.`,
    },
    {
      q: "Can I monetize faceless videos on YouTube?",
      a: "Yes. Faceless channels join the YouTube Partner Program like any other, and videos made on a paid plan can be used commercially under our terms. What YouTube won't pay for is inauthentic content: mass-produced videos that differ only by keyword. CreatVid writes a new script for every brief, but the topic and the angle have to be yours.",
    },
    {
      q: "Do I need to record my voice?",
      a: "No. Pick one of 16 ElevenLabs narrator voices and preview it before rendering. Keep the same voice across a channel so viewers start to recognize it.",
    },
    {
      q: "What can go wrong, and how do I catch it?",
      a: "Stock search can return loosely matched clips for abstract lines, and AI visuals can get hands, text and small details wrong. The script comes from an AI model too, so check names, dates and numbers. Watch every video once before you post it.",
    },
    {
      q: "How much does it cost?",
      a: `Plans start at $${STARTER_PLAN.monthlyPrice}/month with ${n(STARTER_PLAN.credits)} credits, which covers about ${perMonth(COST_60.stock)} one-minute stock videos or ${perMonth(COST_60.fullAiHigh)} one-minute Animated AI Scenes videos. Most renders take a few minutes; Animated AI Scenes take the longest.`,
    },
    {
      q: "Can I make faceless videos in other languages?",
      a: `Yes. Pick from ${LANGUAGES} narration languages, including Spanish, Hindi, Tamil, French, Japanese, Chinese and Arabic. The script is written in that language, the voiceover speaks it, and the captions are timed to it, right-to-left scripts included. Visual prompts stay in English behind the scenes, so the visuals look the same in every language.`,
    },
  ],
  cta: {
    title: "Make your first faceless video",
    lead: "Type a topic, pick the look, and have a captioned video ready in minutes.",
    media: [
      { kind: "sample", sample: SHOWCASE.useCases.creators },
      { kind: "sample", sample: SHOWCASE.modes.aiScenes },
    ],
  },
};
