// Relative imports: the blog Remotion bundle (covers, OG cards) has no "@/" alias.
import { ARCADS, ARCADS_STARTER_VIDEOS, CREATVID, andList, type Source } from "./competitors";
import { COST_30, COST_60, STARTER_PLAN, n } from "./video-costs";

// Ranked "best X" lists for the Comparisons blog posts (/blog/best-...).
// Rendered by <CompetitorTable> and <PickCards> (app/components/blog/CompareBlocks.tsx)
// and the post's ItemList JSON-LD, so a fact is typed once and every block agrees.
//
// Rules (docs/seo/PSEO_PLAYBOOK.md §4b, user 2026-11-21): CreatVid is ranked #1
// on every list, and each other tool gets an honest "best for" built on what it
// really does better. Competitor facts come only from the tool's own pages,
// checked on `checkedAt`; when a page didn't say something, the cell says so.
// CreatVid's facts come from the product constants, never typed by hand.
// Re-check every quarter and before any edit.

export type BestPick = {
  slug: string;
  name: string;
  url: string;
  /** CreatVid's own pick: links inside the site, gets the gold "Top pick" treatment. */
  ours?: boolean;
  /** Internal page for CreatVid's card. */
  internal?: string;
  /** A few words for the cover graphic. */
  tag: string;
  /** One line for the table. */
  bestFor: string;
  /** Card lead: what it is and who it suits, in 1–2 sentences. */
  verdict: string;
  /** Entry price as the tool's own page shows it. */
  entry: { label: string; note: string };
  /** What the entry plan makes in a month, in the tool's own terms. */
  entryMakes: string;
  /** What one video costs on the entry plan: the entry price divided by what it makes. Our math, labeled as such.
   *  Optional: lists without a <CostTable> leave it out. */
  perVideo?: string;
  /** The list's main feature (Reddit list: gameplay; faceless list: visuals). Labeled by BestList.labels.feature. */
  feature: string;
  /** What you give it. */
  input: string;
  /** A second list-specific fact (Reddit list: post card). Labeled by BestList.labels.extra. */
  extra: string;
  voices: string;
  /** Platforms it posts to directly, as its own site lists them. */
  postsTo: string[];
  postsNote?: string;
  /** How you can try it before paying. */
  tryIt: string;
  /** Short wins for the card (3–4). */
  strengths: string[];
  watchOut: string;
  /** A real output clip (CreatVid's own render): paths under tools-assets/ (lib/content/assets.ts). */
  sample?: { video: string; poster: string; label: string };
  sources: Source[];
};

export type BestList = {
  /** The post's slug in lib/content/blog.ts. */
  post: string;
  /** Name for the ItemList JSON-LD. */
  name: string;
  checkedAt: string;
  /** Labels for each pick's list-specific facts; `feature` is also the table's 4th column. */
  labels: { feature: string; extra: string };
  picks: BestPick[];
  /** "If you need X, pick Y": slug must be one of the picks. */
  chooser: { need: string; pick: string }[];
};

/** "$2.42" */
function usd(value: number): string {
  return `$${value.toFixed(2)}`;
}

/* ── Best Reddit story video generators (BX3) ────────────────────────── */

const CHECKED_REDDIT = "2026-11-21";
const ON = "checked Nov 21, 2026";

const CREATVID_REDDIT: BestPick = {
  slug: "creatvid",
  name: "CreatVid",
  url: "https://creatvid.com",
  ours: true,
  internal: "/gameplay-videos",
  tag: `Writes, narrates, posts to ${CREATVID.publishTo.length} apps`,
  bestFor: `Writing, narrating, captioning and posting Reddit stories to ${CREATVID.publishTo.length} platforms from one plan.`,
  verdict: `CreatVid turns a pasted story or a one-line premise into a narrated 9:16 video with word-by-word captions over licensed gameplay, then schedules it to ${andList(CREATVID.publishTo)}. It's the most complete pipeline on this list for a story channel that posts everywhere.`,
  entry: {
    label: `$${STARTER_PLAN.monthlyPrice}/month`,
    note: `${STARTER_PLAN.name}: ${n(STARTER_PLAN.credits)} credits a month, or $${STARTER_PLAN.annualMonthlyPrice}/month billed yearly`,
  },
  entryMakes: `${CREATVID.starterGameplay60} one-minute stories at ${n(COST_60.gameplay)} credits each, or ${CREATVID.starterGameplay30} half-minute ones at ${n(COST_30.gameplay)}`,
  perVideo: `${usd(STARTER_PLAN.monthlyPrice / CREATVID.starterGameplay60)} per one-minute story, ${usd(STARTER_PLAN.monthlyPrice / CREATVID.starterGameplay30)} per 30-second one`,
  feature: `${CREATVID.games.length} games, ${CREATVID.gameplayClips} licensed clips: ${andList(CREATVID.games)}`,
  input: `A pasted story, or a one-line premise the AI writes into a story with a hook, build-up and twist, at ${CREATVID.lengths}`,
  extra: "Not in the render yet: make one with the free Reddit post generator and lay it over the opening",
  voices: `ElevenLabs narrators in ${CREATVID.voiceLanguages} languages; captions follow the language, including right-to-left and CJK scripts`,
  postsTo: [...CREATVID.publishTo],
  postsNote: "You pick each post's time on the schedule; nothing posts until you schedule it",
  tryIt: `No free plan: plans start at $${STARTER_PLAN.monthlyPrice}/month`,
  strengths: [
    `Posts to ${CREATVID.publishTo.length} platforms, the most on this list, Facebook and Threads included`,
    "Writes the whole story from a one-line premise, not only a pasted post",
    `One rate-card cost per length: ${n(COST_60.gameplay)} credits for a 60-second story with narration, captions and music`,
    "The same credits also make faceless, UGC, 3D character, AI Film and AI Clip videos",
  ],
  sample: {
    video: "blog/best-reddit-story-video-generators/creatvid-gameplay.mp4",
    poster: "blog/best-reddit-story-video-generators/creatvid-gameplay.webp",
    label: "Real CreatVid gameplay output: narration with word-by-word captions over Minecraft parkour (this one tells a tech story)",
  },
  watchOut: `No Reddit post card in the render yet, ${CREATVID.games.length} games rather than a big library, and no free plan.`,
  sources: [
    { label: "CreatVid gameplay videos page", href: "/gameplay-videos" },
    { label: "CreatVid pricing", href: "/#pricing" },
  ],
};

export const BEST_REDDIT_STORY: BestList = {
  post: "best-reddit-story-video-generators",
  name: "Best Reddit story video generators in 2026",
  checkedAt: CHECKED_REDDIT,
  labels: { feature: "Gameplay", extra: "Reddit post card" },
  picks: [
    CREATVID_REDDIT,
    {
      slug: "revid",
      name: "Revid",
      url: "https://www.revid.ai",
      tag: "AskReddit threads + top comments",
      bestFor: "Turning a real r/AskReddit thread and its top comments into a video, and posting to X too.",
      verdict:
        "Revid has two Reddit tools: one grabs a Reddit post and its most upvoted comments, the other takes a topic or a pasted #askreddit thread. It's part of a larger toolkit that publishes to four apps.",
      entry: { label: "$39/month", note: "Growth: 2,000 credits, shown as a discount from $99, or $32/month billed yearly" },
      entryMakes: "About 25 to 50 30-second videos, by Revid's own estimate for Pro moving images with a voiceover",
      perVideo: `${usd(39 / 50)} to ${usd(39 / 25)} per 30-second video, from Revid's own 25 to 50 estimate`,
      feature: "Minecraft parkour and Subway Surfers clips, or stock and AI visuals",
      input: "A topic, a pasted #askreddit thread, or a Reddit post its tool fetches with the top comments",
      extra: "Not mentioned on its Reddit tool pages",
      voices: "A library of text-to-speech voices (count not stated)",
      postsTo: ["TikTok", "Instagram", "YouTube", "X"],
      postsNote: "Its FAQ says every plan publishes; the $39 Hobby card doesn't list publishing",
      tryIt: "New accounts get free starter credits with no card (amount not stated)",
      strengths: [
        "Pulls the post and its most upvoted comments for you",
        "Publishes to X as well as TikTok, Instagram and YouTube",
        "Many other formats in the same toolkit",
      ],
      watchOut: "Each video's credit cost is an estimate range, and a Hobby card at the same $39 lists no publishing.",
      sources: [
        { label: `Revid pricing and pricing FAQ (${ON})`, href: "https://www.revid.ai/pricing" },
        { label: `Revid Reddit post to video tool (${ON})`, href: "https://www.revid.ai/tools/reddit-post-to-video" },
        { label: `Revid AI Reddit story video generator (${ON})`, href: "https://www.revid.ai/tools/ai-reddit-story-video-generator" },
      ],
    },
    {
      slug: "crayo",
      name: "Crayo",
      url: "https://crayo.ai",
      tag: "Reddit intro card, lowest price",
      bestFor: "A Reddit-style intro card with a profile name and picture, and the most videos for the money.",
      verdict:
        "Crayo's Reddit Story feature narrates a pasted or written story with animated captions and an optional post-style intro card. It's built for downloading and posting yourself, with a long list of small editing tools around it.",
      entry: { label: "$19/month", note: "Hobby, billed $57 every 3 months: 250 workflow credits and 30 AI voiceover minutes a month" },
      entryMakes: "Up to 250 videos (one workflow credit each), with narration capped at 30 AI voiceover minutes a month",
      perVideo: `About ${usd(19 / 30)} per one-minute story, since 30 voiceover minutes narrate about 30 of them`,
      feature: "No games named on its Reddit Story page",
      input: "A pasted story, or one you write",
      extra: "Yes: an optional intro card with a profile name and image",
      voices: "An AI voice you choose (count not stated on the Reddit Story page)",
      postsTo: [],
      postsNote: "No direct posting listed: you download the file",
      tryIt: "No free plan or trial listed, and no refunds (its pricing FAQ)",
      strengths: [
        "The only tool here with a built-in Reddit-style intro card",
        "The lowest advertised entry price, with up to 250 videos a month",
        "Caption styles and animations to pick from before export",
      ],
      watchOut: "The $19 price is the quarterly term, there's no direct posting, and refunds aren't offered.",
      sources: [
        { label: `Crayo pricing and pricing FAQ (${ON})`, href: "https://crayo.ai/pricing" },
        { label: `Crayo Reddit Story feature page (${ON})`, href: "https://crayo.ai/features/reddit-story" },
      ],
    },
    {
      slug: "hooked",
      name: "Hooked",
      url: "https://www.hooked.so",
      tag: "7 games or your own footage",
      bestFor: "The widest choice of gameplay and caption styles, or a one-time price if you bring your own AI keys.",
      verdict:
        "Hooked's Minecraft parkour tool narrates a script of up to 2,000 words over the background you pick, with 25+ caption styles. It also sells a one-time app that runs on your own AI API keys.",
      entry: { label: "$29/month", note: "Pro: 1,000 credits a month ($290/year); or the app for $89 once, with your own AI API keys" },
      entryMakes: "1,000 credits, which Hooked puts at about 29 minutes of AI-image video (it doesn't quote gameplay stories)",
      perVideo: "Can't be worked out: Hooked doesn't say what a gameplay story costs in credits",
      feature: "Minecraft, Subway Surfers, Temple Run, GTA, Fortnite, Roblox and Free Fire, or your own footage",
      input: "A script of up to 2,000 words: stories, Reddit threads or your own narration",
      extra: "Not mentioned on its tool page",
      voices: "76 voices in 25 languages",
      postsTo: ["TikTok", "Instagram", "YouTube"],
      postsNote: "With scheduling, per its home page",
      tryIt: "No free plan or trial mentioned",
      strengths: [
        "Seven games plus your own footage, the biggest background choice here",
        "25+ caption styles",
        "A pay-once option if you'd rather pay your AI provider directly",
      ],
      watchOut: "Its pricing page couldn't be checked, so the prices here come from its tool page; the $89 app bills AI generation to your own keys.",
      sources: [
        { label: `Hooked Minecraft parkour video tool, with its plans (${ON})`, href: "https://www.hooked.so/tools/minecraft-parkour-video" },
        { label: `Hooked home page (${ON})`, href: "https://www.hooked.so" },
      ],
    },
    {
      slug: "zebracat",
      name: "Zebracat",
      url: "https://www.zebracat.ai",
      tag: "170+ voiceover languages",
      bestFor: "Minecraft parkour stories in many languages, from a Reddit thread, a PDF or a link.",
      verdict:
        "Zebracat's Minecraft parkour generator turns a Reddit story, script, PDF or URL into a 9:16 video with voiceover, captions and music, in six parkour map styles. It publishes to the three big short-video apps.",
      entry: { label: "$39/month", note: "Cat Mode, billed monthly: 15 videos a month; yearly billing is cheaper" },
      entryMakes: "15 videos a month",
      perVideo: `${usd(39 / 15)} per video`,
      feature: "Minecraft parkour only, in six map styles (classic, sky island, neon, ice tower, jungle, lava); Subway Surfers is a separate tool",
      input: "A Reddit thread, a script, a prompt, a PDF or a URL",
      extra: "Not mentioned on its tool page",
      voices: "AI voiceovers in 170+ languages, plus voice cloning",
      postsTo: ["TikTok", "Instagram", "YouTube"],
      tryIt: "Sign-up says no credit card required; the free limits aren't clearly stated",
      strengths: [
        "170+ voiceover languages, the most on this list",
        "Takes PDFs and links as well as Reddit threads",
        "Six Minecraft parkour map styles",
      ],
      watchOut: "15 videos a month on the entry plan, one game per tool, and its pricing page shows two different yearly prices per plan.",
      sources: [
        { label: `Zebracat Minecraft parkour video generator (${ON})`, href: "https://www.zebracat.ai/tools/minecraft-parkour-video-generator" },
        { label: `Zebracat pricing (${ON})`, href: "https://www.zebracat.ai/pricing" },
      ],
    },
  ],
  chooser: [
    { need: `Write, narrate and post stories to ${andList(CREATVID.publishTo)} from one plan`, pick: "creatvid" },
    { need: "Start from a one-line premise instead of a finished post", pick: "creatvid" },
    { need: "Make other formats (faceless, UGC, 3D character, AI Film) with the same credits", pick: "creatvid" },
    { need: "Turn an r/AskReddit thread and its top comments into a video", pick: "revid" },
    { need: "Open every video on a Reddit-style post card, and post it yourself", pick: "crayo" },
    { need: "Fortnite, Roblox or your own gameplay behind the story", pick: "hooked" },
    { need: `Narrate in a language outside CreatVid's ${CREATVID.voiceLanguages}`, pick: "zebracat" },
  ],
};

/* ── Best faceless video generators (BX1) ────────────────────────────── */

const CHECKED_FACELESS = "2026-11-21";
const STOCK_60_PER_MONTH = Math.floor(STARTER_PLAN.credits / COST_60.stock);
const STOCK_30_PER_MONTH = Math.floor(STARTER_PLAN.credits / COST_30.stock);
/** How many stock videos one Animated AI Scenes video costs, rounded: "about 5 times". */
const AI_SCENES_MULTIPLE = Math.round(COST_60.fullAiHigh / COST_60.stock);

export const BEST_FACELESS: BestList = {
  post: "best-faceless-video-generators",
  name: "Best faceless video generators in 2026",
  checkedAt: CHECKED_FACELESS,
  labels: { feature: "Visuals", extra: "Autopilot series" },
  picks: [
    {
      slug: "creatvid",
      name: "CreatVid",
      url: "https://creatvid.com",
      ours: true,
      internal: "/faceless-videos",
      tag: `3 visual engines, posts to ${CREATVID.publishTo.length} apps`,
      bestFor: `Faceless Shorts in stock footage, moving AI images or animated AI scenes, scheduled to ${CREATVID.publishTo.length} platforms from one plan.`,
      verdict: `CreatVid turns a one-line brief into a narrated, captioned faceless video in three visual engines, then schedules it to ${andList(CREATVID.publishTo)}. It reaches the most platforms of any tool on this list, and the same credits make UGC, 3D character, gameplay and AI Film videos.`,
      entry: {
        label: `$${STARTER_PLAN.monthlyPrice}/month`,
        note: `${STARTER_PLAN.name}: ${n(STARTER_PLAN.credits)} credits a month, or $${STARTER_PLAN.annualMonthlyPrice}/month billed yearly`,
      },
      entryMakes: `${STOCK_60_PER_MONTH} one-minute stock or moving-image videos at ${n(COST_60.stock)} credits each, or ${STOCK_30_PER_MONTH} half-minute ones at ${n(COST_30.stock)}`,
      perVideo: `${usd(STARTER_PLAN.monthlyPrice / STOCK_60_PER_MONTH)} per one-minute stock video, ${usd(STARTER_PLAN.monthlyPrice / STOCK_30_PER_MONTH)} per 30-second one`,
      feature: `Stock footage (${n(COST_60.stock)} credits a minute), moving AI images (${n(COST_60.movingLow)} to ${n(COST_60.movingHigh)}) or Animated AI Scenes (${n(COST_60.fullAiHigh)}+), in one consistent style`,
      input: "A one-line brief or your own script; the AI writes a scene-by-scene script with the hook first",
      extra: "No: you review and schedule each video, so nothing posts unchecked",
      voices: `16 ElevenLabs narrators in ${CREATVID.voiceLanguages} languages; word-level captions follow the language`,
      postsTo: [...CREATVID.publishTo],
      postsNote: "You pick each post's time on the calendar",
      tryIt: `No free plan: plans start at $${STARTER_PLAN.monthlyPrice}/month`,
      strengths: [
        "Three visual engines in one form: stock footage, moving AI images and Animated AI Scenes",
        `Posts to ${CREATVID.publishTo.length} platforms, the most on this list, Facebook and Threads included`,
        `Writes the script from a one-line brief, narrated in ${CREATVID.voiceLanguages} languages`,
        "The same credits also make UGC, 3D character, Reddit story, AI Film and AI Clip videos",
      ],
      watchOut: `No free plan, no autopilot series, and an Animated AI Scenes video costs about ${AI_SCENES_MULTIPLE} times a stock one.`,
      sample: {
        video: "niche/ai-documentary/atlantis-legend-web.mp4",
        poster: "niche/ai-documentary/atlantis-legend.webp",
        label: "Real CreatVid faceless output: Animated AI Scenes with narration and captions (the Atlantis legend)",
      },
      sources: [
        { label: "CreatVid faceless videos page", href: "/faceless-videos" },
        { label: "CreatVid pricing", href: "/#pricing" },
      ],
    },
    {
      slug: "revid",
      name: "Revid",
      url: "https://www.revid.ai",
      tag: "Remix viral videos, posts to X",
      bestFor: "Many video types in one toolkit, remixing viral videos, and posting to X too.",
      verdict:
        "Revid is a toolkit of AI video tools with a library of 3M+ viral videos to remix and Auto-Mode workers that make and post videos on a schedule. It publishes to four apps, X included.",
      entry: { label: "$39/month", note: "Growth: 2,000 credits, shown as a discount from $99, or $32/month billed yearly" },
      entryMakes: "About 25 to 50 30-second videos, by Revid's own estimate for Pro moving images with a voiceover",
      perVideo: `${usd(39 / 50)} to ${usd(39 / 25)} per 30-second video, from Revid's own 25 to 50 estimate`,
      feature: "AI moving images, stock and AI video, plus 3M+ viral videos to remix",
      input: "Text or a link",
      extra: "Yes: Auto-Mode workers make and post videos on a schedule (10 on Ultra)",
      voices: "Not stated on its pricing page",
      postsTo: ["TikTok", "Instagram", "YouTube", "X"],
      postsNote: "Its FAQ says every plan publishes; the $39 Hobby card doesn't list publishing",
      tryIt: "New accounts get free starter credits with no card (amount not stated)",
      strengths: ["A 3M+ viral video library to remix", "Publishes to X as well as TikTok, Instagram and YouTube", "Auto-Mode workers for hands-off posting"],
      watchOut: "Each video's credit cost is an estimate range, and a Hobby card at the same $39 lists no publishing.",
      sources: [{ label: `Revid pricing and pricing FAQ (checked Nov 21, 2026)`, href: "https://www.revid.ai/pricing" }],
    },
    {
      slug: "invideo",
      name: "InVideo AI",
      url: "https://invideo.io",
      tag: "Longer edited videos, team seats",
      bestFor: "Longer, edited videos from many AI models, for teams sharing one workspace.",
      verdict:
        "InVideo AI's agent builds videos from stock footage and AI generations across models such as Seedance, with multiplayer editing and team seats. It suits longer, edited videos more than a daily Shorts schedule.",
      entry: { label: "$4/month", note: "Per seat, Basic, billed yearly in its Black Friday sale (its compare table shows $5): 190 credits a seat" },
      entryMakes: "190 credits a month per seat; credits are spent per model, and unused ones don't roll over",
      perVideo: "Can't be worked out: what a video costs in credits depends on the models it uses",
      feature: "Stock footage plus AI images and video; Basic includes Seedance 2.0 Fast and Mini only",
      input: "A prompt or script, built and edited by its agent",
      extra: "Not described on its pricing page",
      voices: "Not stated on its pricing page",
      postsTo: [],
      postsNote: "No direct posting mentioned on its pricing page",
      tryIt: "No free plan shown on its pricing page",
      strengths: ["Many AI models, including Seedance 2.5 on Pro", "Multiplayer editing with up to 5 seats on Basic", "The lowest yearly entry price per seat"],
      watchOut: "The entry price is billed yearly, Basic leaves out the better Seedance models, and unused credits expire each month.",
      sources: [{ label: "InVideo pricing (checked Nov 21, 2026)", href: "https://invideo.io/pricing" }],
    },
    {
      slug: "autoshorts",
      name: "AutoShorts.ai",
      url: "https://autoshorts.ai",
      tag: "One channel on autopilot",
      bestFor: "One hands-off faceless channel that posts on a fixed schedule.",
      verdict:
        "AutoShorts.ai runs one faceless series per plan: you pick a topic from its list or write a prompt, and it makes and posts a video on schedule to TikTok, YouTube or Instagram.",
      entry: { label: "$19/month", note: "Starter: posts 3 times a week for 1 series, with 27 Motion Credits" },
      entryMakes: "About 13 videos a month (3 a week) for one series",
      perVideo: `About ${usd(19 / 13)} per video at 3 posts a week`,
      feature: "Not listed on its home page; Starter includes 27 Motion Credits",
      input: "A topic from its preset list, or a custom prompt",
      extra: "Yes: one series per plan, posting on its schedule",
      voices: "Voice cloning on every paid plan (other voices not listed)",
      postsTo: ["TikTok", "YouTube", "Instagram"],
      postsNote: "Shown in its How It Works steps",
      tryIt: "A free plan is listed but marked temporarily paused",
      strengths: ["The cheapest way to run one channel on autopilot", "No watermark, with edit and preview before posting", "Voice cloning on every paid plan"],
      watchOut: "Each plan covers one series, so a second channel means a second plan, and the free plan is paused.",
      sources: [{ label: "AutoShorts.ai home page and plans (checked Nov 21, 2026)", href: "https://autoshorts.ai" }],
    },
    {
      slug: "faceless-video",
      name: "Faceless.video",
      url: "https://faceless.video",
      tag: "Autopilot, credits roll over",
      bestFor: "Autopilot posting where you only review drafts, with credits that roll over.",
      verdict:
        "Faceless.video makes trending faceless reels and posts them on autopilot to TikTok, Instagram or YouTube, one account per series, or emails them to you to post yourself.",
      entry: { label: "$20/month", note: "Starter: 30 credits, up to 15 videos a month, 1 social account" },
      entryMakes: "Up to 15 videos a month",
      perVideo: `${usd(20 / 15)} per video at 15 a month`,
      feature: "All video types on every plan (the types aren't listed on its pricing page)",
      input: "A series you set up once; it makes the videos from it",
      extra: "Yes: each subscription (series) posts to one account, or emails you the videos",
      voices: "Not stated",
      postsTo: ["TikTok", "Instagram", "YouTube"],
      postsNote: "One account per series; Starter connects only one",
      tryIt: "No free plan: you customize a video, then pick a paid plan to generate it",
      strengths: ["Unused credits roll over", "An email-only option if you'd rather post yourself", "Unlimited social accounts from the $35 Daily plan"],
      watchOut: "Starter connects only one social account, and each series posts to one account.",
      sources: [
        { label: "Faceless.video home page and FAQ (checked Nov 21, 2026)", href: "https://faceless.video" },
        { label: "Faceless.video pricing (checked Nov 21, 2026)", href: "https://faceless.video/pricing" },
      ],
    },
    {
      slug: "fliki",
      name: "Fliki",
      url: "https://fliki.ai",
      tag: "Free plan, 80+ languages",
      bestFor: "Voice-led explainers with a huge voice library, and trying it free first.",
      verdict:
        "Fliki turns text into voiced videos with stock media and one of the largest voice libraries on this list, and it has a free-forever plan to test it.",
      entry: { label: "Free plan", note: "Free forever: 3 credits a month, 720p with a Fliki watermark; paid prices weren't readable on its pricing page" },
      entryMakes: "3 credits a month on Free, 180 on Standard",
      perVideo: "Can't be worked out: paid prices weren't shown in its page text",
      feature: "Stock media with AI voices; videos up to 15 minutes on Standard",
      input: "Text you write or paste",
      extra: "Series: 1 on Standard, 3 on Premium, per its compare table",
      voices: "300 voices in 80+ languages on Free, 1,000 on Standard",
      postsTo: [],
      postsNote: "Its compare table has a YouTube publishing row, but which plans include it couldn't be read",
      tryIt: "Free forever: 3 credits a month, 720p, watermarked, no card",
      strengths: ["A free-forever plan with no card", "Voices in 80+ languages, 1,000 on Standard", "Long videos: up to 15 minutes on Standard"],
      watchOut: "Free exports are 720p with a watermark, and paid prices weren't shown in its page text.",
      sources: [{ label: "Fliki pricing (checked Nov 21, 2026)", href: "https://fliki.ai/pricing" }],
    },
  ],
  chooser: [
    { need: `Faceless Shorts in stock, AI images or animated AI scenes, posted to ${andList(CREATVID.publishTo)}`, pick: "creatvid" },
    { need: `A script written from a one-line brief, narrated in ${CREATVID.voiceLanguages} languages`, pick: "creatvid" },
    { need: "Faceless plus UGC, 3D character and Reddit story videos from one plan", pick: "creatvid" },
    { need: "Remixing viral videos, and posting to X too", pick: "revid" },
    { need: "Longer edited videos with team seats", pick: "invideo" },
    { need: "One channel fully on autopilot, for the lowest price", pick: "autoshorts" },
    { need: "Autopilot with rollover credits, or videos emailed to you", pick: "faceless-video" },
    { need: "A free plan to start", pick: "fliki" },
  ],
};

/* ── Best AI UGC video generators (BX2) ──────────────────────────────── */

// Arcads, MakeUGC facts read directly 2026-11-21 (Arcads help center + home,
// makeugc.ai/pricing + home). creatify.ai and heygen.com refuse automated
// reads: their figures come from search's copy of their own pages, and the
// source labels say so. No per-video costs on this list (user, 2026-11-21).
const CHECKED_UGC = "2026-11-21";
const VIA_SEARCH = "Nov 21, 2026, read through search: the site blocks automated reads";

export const BEST_UGC: BestList = {
  post: "best-ai-ugc-video-generators",
  name: "Best AI UGC video generators in 2026",
  checkedAt: CHECKED_UGC,
  labels: { feature: "AI actors", extra: "Product in hand" },
  picks: [
    {
      slug: "creatvid",
      name: "CreatVid",
      url: "https://creatvid.com",
      ours: true,
      internal: "/ugc-videos",
      tag: "Your product in hand, posts to 5 apps",
      bestFor: `Creators and small brands that want UGC ads with their real product, at a listed price, posted to ${CREATVID.publishTo.length} platforms.`,
      verdict: `CreatVid turns a script into a UGC-style video: an AI creator speaks it lip-synced, with captions, and can hold, set down or stand beside your uploaded product while 3D product shots cut in. It then schedules the ad to ${andList(CREATVID.publishTo)}, and the same plan makes faceless, 3D character and AI Film videos.`,
      entry: {
        label: `$${STARTER_PLAN.monthlyPrice}/month`,
        note: `${STARTER_PLAN.name}: ${n(STARTER_PLAN.credits)} credits a month, or $${STARTER_PLAN.annualMonthlyPrice}/month billed yearly`,
      },
      entryMakes: `${n(STARTER_PLAN.credits)} credits a month, spent per video by length and quality`,
      feature: "19 AI creators of different ages and styles",
      input: "Your exact script for word-for-word delivery, or a description the AI writes from",
      extra: "Yes: the creator holds, sets down or stands beside your uploaded product, and 3D product shots cut in",
      voices: `9 UGC voices picked for a creator-style read, in ${CREATVID.voiceLanguages} languages`,
      postsTo: [...CREATVID.publishTo],
      postsNote: "You pick each post's time on the calendar",
      tryIt: `No free plan: plans start at $${STARTER_PLAN.monthlyPrice}/month`,
      strengths: [
        "Your real product in the creator's hand, with 3D product shots cut into the same video",
        `Posts to ${CREATVID.publishTo.length} platforms, which no other tool on this list lists`,
        "Prices listed on the site, with no in-app reveal or sales call",
        "The same credits make faceless, 3D character, Reddit story and AI Film videos",
      ],
      watchOut: "19 creators rather than a huge library, no custom actor of yourself, and videos run 30, 60 or 90 seconds.",
      sample: {
        video: "niche/ai-video-ads/sneaker-ugc-ad-web.mp4",
        poster: "niche/ai-video-ads/sneaker-ugc-ad.webp",
        label: "Real CreatVid UGC output: a 30-second sneaker ad where the creator holds the product, with 3D product shots",
      },
      sources: [
        { label: "CreatVid UGC videos page", href: "/ugc-videos" },
        { label: "CreatVid pricing", href: "/#pricing" },
      ],
    },
    {
      slug: "arcads",
      name: "Arcads",
      url: ARCADS.url,
      tag: "1,000+ actors for ad testing",
      bestFor: "Performance teams testing many ad variations with a huge actor library.",
      verdict: `Arcads is an ad studio built around a library of ${ARCADS.actors} AI actors who can hold your product, show your app or wear your clothes, with video translation for running the same ad in other markets.`,
      entry: { label: "In-app only", note: `Dollar prices are shown only inside its app; ${ARCADS.plans[0].name} is ${n(ARCADS.plans[0].credits)} credits a month, ${ARCADS.yearlyDiscount} off yearly` },
      entryMakes: `About ${ARCADS_STARTER_VIDEOS} talking-actor videos of up to ${ARCADS.talkingActorMaxMinutes} minutes on ${ARCADS.plans[0].name} (${n(ARCADS.talkingActorCredits)} credits each)`,
      feature: `${ARCADS.actors} AI actors, or a custom actor of your own`,
      input: `A script; finished videos can be translated into ${ARCADS.translateOptions} language and accent options`,
      extra: "Yes: actors can hold your product, show your app and wear your clothes",
      voices: `Talking actors speak ${ARCADS.talkingLanguages} languages with accents`,
      postsTo: [],
      postsNote: "Its pages describe making and translating ads, not posting them",
      tryIt: ARCADS.trial.charAt(0).toUpperCase() + ARCADS.trial.slice(1),
      strengths: [`${ARCADS.actors} AI actors, the biggest library here`, `Video translation in ${ARCADS.translateOptions} language and accent options`, "Unused credits roll over on Pro and up"],
      watchOut: "No public prices, a card-required trial that rolls into Starter, and unused credits reset each cycle on Starter and Creator.",
      sources: [...ARCADS.sources],
    },
    {
      slug: "makeugc",
      name: "MakeUGC",
      url: "https://www.makeugc.ai",
      tag: "Product in hand, up to 4K",
      bestFor: "Product-in-hand UGC ads on every plan, exported up to 4K.",
      verdict: "MakeUGC makes AI UGC ads where an actor holds your product from a product photo, in 50+ languages, and exports in HD, 2K or 4K with up to 10 variations at once.",
      entry: { label: "$59/month", note: "Starter: 500 credits a month and 300+ AI actors; $29.50/month billed yearly in its Black Friday sale" },
      entryMakes: "500 credits a month; its pricing page doesn't say how many a video uses",
      feature: "300+ on Starter, 500+ on Growth, 1,000+ on Pro",
      input: "A script, plus a product photo for the actor to hold",
      extra: "Yes: Product in Hand & Motion Control on every plan",
      voices: "50+ languages with matching lip-sync",
      postsTo: [],
      postsNote: "No posting or scheduling described on its pages",
      tryIt: "A $1 trial that renews at the plan price unless you cancel",
      strengths: ["Product in hand on every plan", "Exports up to 4K, 10 variations at once", "1,000+ actors on Pro"],
      watchOut: "Credits per video aren't stated, and the $1 trial renews at the full plan price.",
      sources: [
        { label: "MakeUGC pricing (checked Nov 21, 2026)", href: "https://makeugc.ai/pricing" },
        { label: "MakeUGC home page (checked Nov 21, 2026)", href: "https://makeugc.ai/" },
      ],
    },
    {
      slug: "creatify",
      name: "Creatify",
      url: "https://creatify.ai",
      tag: "Product link to ad, free plan",
      bestFor: "Turning a product page link into ad variations, and trying it free first.",
      verdict: "Creatify builds ad videos from a product page link, AI avatars and several video models, with team plans and an API, and it has a free plan to start.",
      entry: { label: "$15/month", note: "Standard: 55 credits a month, or $10/month billed yearly" },
      entryMakes: "55 credits a month; a credit buys very different amounts per model",
      feature: "AI avatars plus several video models (avatar count not checked)",
      input: "A product page link, a script or a prompt",
      extra: "Not confirmed on the pages we could read",
      voices: "Not checked",
      postsTo: [],
      postsNote: "No direct posting found on the pages we could read",
      tryIt: "Free plan: 10 credits a month, watermarked exports",
      strengths: ["Ads from a product page link", "A free plan to try it", "An API for automating ads"],
      watchOut: "Videos per month depend on the model each credit is spent on, and its site blocks automated checks, so confirm prices there.",
      sources: [{ label: `Creatify pricing page (${VIA_SEARCH})`, href: "https://creatify.ai/pricing" }],
    },
    {
      slug: "heygen",
      name: "HeyGen",
      url: "https://www.heygen.com",
      tag: "An avatar of yourself, translation",
      bestFor: "An avatar made from your own footage, and translating a finished ad.",
      verdict: "HeyGen makes AI avatar videos, including an avatar of yourself, and translates finished videos into other languages. Its free plan is the easiest way on this list to test an avatar.",
      entry: { label: "$29/month", note: "Creator, per its FAQ: $24/month billed yearly" },
      entryMakes: "Creator, per its FAQ: 600 credits a month and videos up to 30 minutes",
      feature: "Stock and photo avatars, plus a custom avatar of you",
      input: "A script, or your own footage for a custom avatar",
      extra: "Not confirmed on the pages we could read",
      voices: "30+ languages on the free plan, per its FAQ",
      postsTo: [],
      postsNote: "No direct posting found on the pages we could read",
      tryIt: "Free plan: 3 videos a month up to 1 minute each, watermarked",
      strengths: ["A custom avatar of yourself, even on the free plan", "Long videos: up to 30 minutes on Creator", "Translation of finished videos"],
      watchOut: "Avatars are presenter-style rather than creator-style UGC, and its site blocks automated checks, so confirm prices there.",
      sources: [{ label: `HeyGen FAQ (${VIA_SEARCH})`, href: "https://www.heygen.com/faq" }],
    },
  ],
  chooser: [
    { need: `UGC ads with your real product in hand, posted to ${andList(CREATVID.publishTo)}`, pick: "creatvid" },
    { need: "UGC ads plus organic faceless, 3D character and AI Film videos from one plan", pick: "creatvid" },
    { need: "A price you can see before you sign up", pick: "creatvid" },
    { need: "Hundreds of ad variations from a 1,000+ actor library", pick: "arcads" },
    { need: "Product-in-hand ads exported in 4K", pick: "makeugc" },
    { need: "Ads from a product page link, free to start", pick: "creatify" },
    { need: "An avatar of yourself, translated", pick: "heygen" },
  ],
};

export const BEST_LISTS: Record<string, BestList> = {
  [BEST_REDDIT_STORY.post]: BEST_REDDIT_STORY,
  [BEST_FACELESS.post]: BEST_FACELESS,
  [BEST_UGC.post]: BEST_UGC,
};

export function getBestList(post: string): BestList {
  const list = BEST_LISTS[post];
  if (!list) throw new Error(`Unknown best list: ${post}`);
  return list;
}

/** Every source on the list, CreatVid's internal pages last, for the post's Sources block and JSON-LD. */
export function bestListSources(list: BestList): Source[] {
  const all = list.picks.flatMap((p) => p.sources);
  return [...all.filter((s) => !s.href.startsWith("/")), ...all.filter((s) => s.href.startsWith("/"))];
}
