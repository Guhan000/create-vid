import { CREATVID, REVID, andList, orList, usdPerMonth } from "../competitors";
import type { VsPage } from "../compare";
import { LIVE_TOOLS } from "../tools";
import { n } from "../video-costs";

// /compare/creatvid-vs-revid. Revid facts come from REVID (its pricing page
// and home page, checked COMPETITORS_CHECKED); CreatVid facts come from the
// billing rate card and the product code via CREATVID. The page argues for
// CreatVid, and leads with where CreatVid wins, but every claim must be true:
// rows where Revid is ahead stay in the table and are marked as Revid's.
// Revid's tools page lists Reddit, Minecraft parkour, Subway Surfers and
// talking-avatar tools, so never claim CreatVid is the only one with those formats.

const growth = REVID.plans[0];
const starter = CREATVID.starter;
const ladder = CREATVID.plans.map((p) => `$${p.monthly}`).join(", ");
const platforms = andList(CREATVID.publishTo);
const platformsOr = orList(CREATVID.publishTo);

export const CREATVID_VS_REVID: VsPage = {
  kind: "vs",
  slug: "creatvid-vs-revid",
  status: "live",
  competitor: REVID.name,
  competitorUrl: REVID.url,
  shortTitle: "CreatVid vs Revid",
  summary: `Why short-form creators choose CreatVid over Revid: a lower list price, a fixed credit cost per video and review-first posting to ${CREATVID.publishTo.length} platforms.`,
  meta: {
    title: "Revid vs CreatVid: Pricing & Features (2026) | CreatVid",
    description: `Revid vs CreatVid, checked November 2026: entry prices, Shorts per plan, cost per video, posting and AI labels. Why Shorts creators pick CreatVid.`,
    keywords: ["revid vs creatvid", "creatvid vs revid", "revid ai review", "revid ai pricing", "revid vs", "revid.ai alternative comparison"],
  },
  ogImage: "compare-creatvid-vs-revid-v2.jpg",
  publishedAt: "2026-10-29",
  updatedAt: "2026-11-13",
  hero: {
    title: "CreatVid vs Revid",
    lead: `Both turn a topic into a finished, captioned short video. CreatVid is built only for short-form: four formats, each with its own create flow, a fixed credit price for every video and plans from ${usdPerMonth(starter.monthlyPrice)}. Revid is a broad toolkit of 100+ AI video tools starting at ${usdPerMonth(growth.monthly)}. If Shorts, TikToks and Reels are what you make, CreatVid gets you there for less.`,
  },
  verdict: {
    creatvid: `Choose CreatVid if you make Shorts, TikToks or Reels: it costs less to start (${usdPerMonth(starter.monthlyPrice)} list price), charges a fixed credit price per video, narrates in ${CREATVID.voiceLanguages} languages and schedules to ${platforms} after you approve each video.`,
    them: `Choose Revid only if you need what CreatVid doesn't do: music videos, podcasts, face swaps, videos longer than 90 seconds, posting to X, or an API.`,
  },
  takeaways: [
    `CreatVid starts at ${usdPerMonth(starter.monthlyPrice)} (${usdPerMonth(starter.annualMonthlyPrice)} billed yearly); Revid starts at ${usdPerMonth(growth.monthly)} (${usdPerMonth(growth.yearly)} billed yearly), shown as a discount from $99 (prices checked on November 10, 2026).`,
    `Every CreatVid video has a fixed credit price from its rate card: a 30-second faceless Short with voice, music and captions is ${n(CREATVID.credits30)} credits, so the ${starter.name} plan makes ${CREATVID.starterVideos30} of them a month.`,
    `CreatVid narrates in ${CREATVID.voiceLanguages} languages; Revid lists ${REVID.voiceLanguages}.`,
    `CreatVid schedules videos to ${platforms} after you approve them, ${CREATVID.publishTo.length} platforms to Revid's ${REVID.publishTo.length}, and sets YouTube's altered or synthetic content label on every upload.`,
    `CreatVid has ${CREATVID.plans.length} plans (${ladder} a month), so you can grow in smaller steps than Revid's $39, $89 and $199.`,
  ],
  rows: [
    {
      label: "Entry price",
      creatvid: `${usdPerMonth(starter.monthlyPrice)} list price (${starter.name}, ${n(starter.credits)} credits)`,
      them: `${usdPerMonth(growth.monthly)} (${growth.name}, ${n(growth.credits)} credits)`,
      edge: "creatvid",
      note: "Revid shows $39 as a discount from $99. A newer Hobby card is also $39, with no credit count shown.",
    },
    {
      label: "Billed yearly",
      creatvid: usdPerMonth(starter.annualMonthlyPrice),
      them: usdPerMonth(growth.yearly),
      edge: "creatvid",
    },
    {
      label: "Plan steps",
      creatvid: `${CREATVID.plans.length} plans: ${ladder} a month`,
      them: "$39 (Hobby or Growth), then $89 (Elite, offered to subscribers) or $199",
      edge: "creatvid",
      note: "Smaller steps mean you only pay for the volume you post.",
    },
    {
      label: "Cost per video",
      creatvid: `Fixed by a rate card: a 30-second faceless Short is ${n(CREATVID.credits30)} credits, a 60-second one ${n(CREATVID.credits60)}`,
      them: "An estimate before each render; full AI video models cost more per second",
      edge: "creatvid",
    },
    {
      label: "Voiceover languages",
      creatvid: CREATVID.voiceLanguages,
      them: REVID.voiceLanguages,
      edge: "creatvid",
    },
    {
      label: "Built for",
      creatvid: "Short-form only: faceless, UGC, 3D character and gameplay, each with its own form and starting settings",
      them: "100+ tools across ads, music videos, movies, podcasts and more",
      edge: "creatvid",
      note: "Fewer choices to get through when all you make is Shorts.",
    },
    {
      label: "Review before posting",
      creatvid: "You approve every video, then it's scheduled",
      them: "Auto-Mode workers can make and post without review",
      edge: "creatvid",
      note: "YouTube demonetizes mass-produced, repetitive uploads, so a human check protects the channel.",
    },
    {
      label: "AI label on YouTube",
      creatvid: "Set on every upload (YouTube's altered or synthetic content setting)",
      them: "Not mentioned on its pricing or home page",
      edge: "creatvid",
    },
    {
      label: "Free creator tools",
      creatvid: `${LIVE_TOOLS.length} free tools, no sign-up: Shorts and TikTok money calculators, a safe zone checker, a thumbnail preview, script, hook and title generators`,
      them: "Free script, caption, title and prompt generators",
      edge: "creatvid",
    },
    {
      label: "Posts directly to",
      creatvid: `${platforms}, from one calendar`,
      them: `${REVID.publishTo.join(", ")}, with post stats`,
      edge: "creatvid",
      note: "CreatVid adds Facebook and Threads; Revid adds X and post stats.",
    },
    {
      label: "Output for Shorts",
      creatvid: `1080p in ${CREATVID.aspects}, no watermark`,
      them: "Models up to 4K",
      edge: "tie",
      note: "Shorts play at 1080p at most, so 4K doesn't show in the feed.",
    },
    {
      label: "30-second Shorts on the entry plan",
      creatvid: `${CREATVID.starterVideos30} a month for ${usdPerMonth(starter.monthlyPrice)}`,
      them: `${REVID.growthVideos.low}–${REVID.growthVideos.high} a month for ${usdPerMonth(growth.monthly)} (Revid's estimate)`,
      edge: "depends",
      note: "Revid's range depends on the visuals you pick; CreatVid's number is fixed.",
    },
    {
      label: "Video length",
      creatvid: CREATVID.lengths,
      them: "Multi-minute videos",
      edge: "them",
    },
    {
      label: "API",
      creatvid: "No public API",
      them: "API, MCP server and CLI",
      edge: "them",
    },
    {
      label: "Try before paying",
      creatvid: "Paid plans only",
      them: "Free credits on sign-up",
      edge: "them",
    },
  ],
  pickCreatvid: [
    `You want the lower entry price: ${usdPerMonth(starter.monthlyPrice)}, or ${usdPerMonth(starter.annualMonthlyPrice)} billed yearly, as a list price rather than a promotion.`,
    "You make faceless, UGC, 3D character or gameplay Shorts and want a form built for that format, not a menu of 100 tools.",
    "You want a fixed credit price for every video, so a month of posting costs what you planned.",
    `You want to watch every video before it's scheduled to ${platformsOr}, with YouTube's AI label set for you.`,
    `You narrate in more than one language: CreatVid offers ${CREATVID.voiceLanguages}.`,
    `You want to grow in small steps: ${ladder} a month.`,
  ],
  pickThem: [
    "You need music videos, podcasts or face swaps, or videos longer than 90 seconds.",
    "You need to post to X directly.",
    "You need an API, MCP server or CLI to automate production.",
  ],
  sections: [
    {
      title: "Is CreatVid cheaper than Revid?",
      body: [
        `Yes, to start, and its plans step up in smaller increments. CreatVid's entry plan is ${usdPerMonth(starter.monthlyPrice)} against Revid's ${usdPerMonth(growth.monthly)}, and ${usdPerMonth(starter.annualMonthlyPrice)} against ${usdPerMonth(growth.yearly)} billed yearly. Revid's $39 is shown as a discount from $99 that's "locked in forever" for people who subscribe now; CreatVid's ${usdPerMonth(starter.monthlyPrice)} is the list price.`,
        `What the plan makes is easy to work out on CreatVid, because every video has a fixed credit price. ${n(starter.credits)} credits make ${CREATVID.starterVideos30} 30-second faceless Shorts with voice, music and captions, or ${CREATVID.starterVideos60} at 60 seconds. Revid estimates its ${n(growth.credits)} Growth credits make ${REVID.growthVideos.low} to ${REVID.growthVideos.high} 30-second videos, depending on the visuals.`,
      ],
    },
    {
      title: "Which is better for making Shorts?",
      body: [
        "CreatVid, if Shorts are all you make. It has four formats, each with its own create flow: faceless videos pick from stock footage, moving AI images or Animated AI Scenes; gameplay videos put a narrated story over Minecraft or Subway Surfers footage; UGC and 3D character videos have their own presenters. Each form starts with settings that suit the format, and the credit cost shows before you render.",
        "Revid covers far more kinds of video, from music videos to movie trailers, and makes longer ones. That breadth is useful if you need it, and a longer menu if you don't. Neither tool can promise views: the hook, the story and a steady schedule matter more than the generator.",
      ],
    },
    {
      title: "Does Revid or CreatVid post for you?",
      body: [
        `Both post directly. CreatVid schedules to ${platforms} at the time you choose, from one calendar, after you've watched the video, and marks every YouTube upload as altered or synthetic content. Revid publishes to ${REVID.publishTo.join(", ")} and can run Auto-Mode workers that make and publish videos without a review.`,
        "Posting without review is quicker, but YouTube's monetization rules target mass-produced, repetitive uploads. A human check on every video is the safer way to grow a channel you want to monetize. Our guide to YouTube's AI rules explains what gets channels demonetized.",
      ],
    },
  ],
  faqs: [
    {
      q: "Is CreatVid better than Revid?",
      a: `For short-form creators, yes. CreatVid starts at ${usdPerMonth(starter.monthlyPrice)} against Revid's ${usdPerMonth(growth.monthly)}, prices every video by a fixed rate card, narrates in ${CREATVID.voiceLanguages} languages and schedules to ${platforms} after you approve each video. Revid is the better fit only if you need music videos, multi-minute videos, X posting or an API.`,
    },
    {
      q: "How much does Revid cost in 2026?",
      a: `On November 10, 2026, Revid's Growth plan was ${usdPerMonth(growth.monthly)} (${usdPerMonth(growth.yearly)} billed yearly) for ${n(growth.credits)} credits, shown as a discount from $99, and Ultra was $199 for 12,000 credits. A newer Hobby card is also $39 but shows no credit count, and its FAQ mentions Elite at $89 for 5,000 credits. CreatVid starts at ${usdPerMonth(starter.monthlyPrice)}.`,
    },
    {
      q: "Does Revid have a free plan?",
      a: `Revid has no free paid tier, but a free account, made without a card, gets some free credits to try video generation and can search viral videos. The amount isn't stated on its pricing page. CreatVid has no free plan or trial; its plans start at ${usdPerMonth(starter.monthlyPrice)}, and its ${LIVE_TOOLS.length} free tools need no sign-up.`,
    },
    {
      q: "Can CreatVid post to TikTok, YouTube and Instagram automatically?",
      a: `Yes. Connect your ${platforms} accounts, pick a date and time on the calendar, and CreatVid publishes the finished video to each one then. Instagram needs a Business or Creator account, and Facebook posts go to a Page you manage.`,
    },
    {
      q: "Which one is better for Reddit story videos?",
      a: "Both can make them. CreatVid has a dedicated gameplay mode: paste or write the story, pick the gameplay footage and a voice, and it narrates and captions it at a fixed credit price. Our Revid alternatives list also covers Crayo, which focuses on Reddit and fake text formats.",
    },
  ],
  sources: [...REVID.sources],
  related: [
    { href: "/alternatives/revid", kicker: "Compare", title: "Revid alternatives", body: "Six tools to use instead of Revid, with CreatVid as our top pick." },
    { href: "/for/youtube-shorts", kicker: "Platform", title: "AI Shorts generator", body: "Make Shorts in CreatVid and schedule them straight to your channel." },
    { href: "/compare/creatvid-vs-invideo", kicker: "Compare", title: "CreatVid vs InVideo AI", body: "Formats, models, credits, posting and price, row by row." },
    { href: "/blog/can-you-monetize-ai-videos-on-youtube", kicker: "Guide", title: "Does YouTube monetize AI videos?", body: "What YouTube's inauthentic content policy means for AI Shorts." },
  ],
};
