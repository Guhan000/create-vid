import { AI_CLIP_MODELS } from "../../ai-clip/models";
import { CREATVID, INVIDEO, andList, usdPerMonth } from "../competitors";
import type { VsPage } from "../compare";

// /compare/creatvid-vs-invideo. InVideo facts come from INVIDEO (its pricing
// page, compare table, FAQ and home page, checked INVIDEO.checkedAt, during its
// Black Friday sale); CreatVid facts come from the billing plans, the AI Clip
// model registry and the scheduler Worker via CREATVID. The page argues for
// CreatVid, but every row stays true: InVideo is cheaper per seat on yearly
// billing, offers more video models (Veo 3.1 among them), a timeline editor,
// team seats and phone apps, and those rows stay marked as InVideo's.
// InVideo's page text shows yearly prices only: never quote a monthly one.

const basic = INVIDEO.plans[0];
const pro = INVIDEO.plans[1];
const starter = CREATVID.starter;
const platforms = andList(CREATVID.publishTo);
const clipModels = AI_CLIP_MODELS.map((m) => m.label);
const checkedDay = "November 24, 2026";

export const CREATVID_VS_INVIDEO: VsPage = {
  kind: "vs",
  slug: "creatvid-vs-invideo",
  status: "live",
  competitor: INVIDEO.name,
  competitorUrl: INVIDEO.url,
  shortTitle: "CreatVid vs InVideo AI",
  summary: `Why short-form creators choose CreatVid over InVideo AI: ready-made Short formats, the credit cost shown before every render, and posting to ${CREATVID.publishTo.length} platforms.`,
  meta: {
    title: "InVideo AI vs CreatVid: Which Is Better for Shorts? | CreatVid",
    description: "InVideo AI vs CreatVid, checked November 2026: formats, AI models, credits, posting, team seats and price. Why short-form creators pick CreatVid.",
    keywords: ["invideo ai vs creatvid", "creatvid vs invideo", "invideo vs creatvid", "invideo ai review", "invideo ai pricing", "is invideo ai worth it"],
  },
  ogImage: "compare-creatvid-vs-invideo-v2.jpg",
  publishedAt: "2026-11-24",
  updatedAt: "2026-11-24",
  checkedAt: INVIDEO.checkedAt,
  hero: {
    title: "CreatVid vs InVideo AI",
    lead: `InVideo AI calls itself "${INVIDEO.what.toLowerCase()}": an AI agent and a timeline editor for any kind of video, sold per seat. CreatVid is built for one job, short-form. Pick a format (faceless, UGC, 3D character, Reddit story, AI Film or AI Clip), give it a line, and it writes, voices, captions and schedules the vertical video to ${platforms}.`,
  },
  verdict: {
    creatvid: `Choose CreatVid if you post Shorts, TikToks and Reels: six ready-made short-form formats, each video's credit cost shown before you render, narration in ${CREATVID.voiceLanguages} languages, and scheduled posting to ${platforms} with YouTube's and TikTok's AI labels set for you.`,
    them: "Choose InVideo AI if you edit longer videos on a timeline, work as a team in one workspace, or want the widest choice of video models, Google Veo 3.1 included, at the lowest yearly price per seat.",
  },
  takeaways: [
    `CreatVid schedules finished videos to ${platforms} after you approve them. InVideo AI's pricing and home pages don't list direct posting to any platform (checked ${checkedDay}).`,
    `Every CreatVid create form shows a video's credit cost before you render. InVideo AI's FAQ reserves the right to change credit costs at any time without notice, and says unused credits don't roll over (checked ${checkedDay}).`,
    `InVideo AI's ${basic.name} plan was $${basic.perSeat} a month per seat billed yearly (${basic.billed}) in its Black Friday sale on ${checkedDay}, for ${basic.credits} credits a seat, which its page puts at about ${INVIDEO.basicSeedanceFastVideos} Seedance 2 Fast videos. CreatVid starts at ${usdPerMonth(starter.monthlyPrice)}, or ${usdPerMonth(starter.annualMonthlyPrice)} billed yearly.`,
    `CreatVid has six short-form formats in one plan: faceless videos, UGC presenters holding your product, lip-synced 3D characters, Reddit stories over licensed gameplay, AI Film scenes with dialogue, and AI Clip with ${clipModels.length} models.`,
    "InVideo AI is ahead on team work and editing: multiplayer editing with up to 5 seats on Basic, a full timeline editor, iPhone and Android apps, and more video models.",
  ],
  rows: [
    {
      label: "Posting",
      creatvid: `Scheduled to ${platforms} from one calendar, after you approve each video`,
      them: "Export and upload it yourself; its pricing and home pages list no direct posting",
      edge: "creatvid",
    },
    {
      label: "AI labels when posting",
      creatvid: "Sets YouTube's altered or synthetic content flag and TikTok's AI-generated content label on the posts it publishes, and requests Instagram's AI label",
      them: "Not applicable: you upload, so you set each platform's label yourself",
      edge: "creatvid",
    },
    {
      label: "Short-form formats",
      creatvid: "Six ready-made formats: faceless, UGC with your product in hand, lip-synced 3D characters, Reddit stories over licensed gameplay, AI Film and AI Clip",
      them: "A general agent and editor for any video; AI avatar and UGC ad tools are listed, gameplay stories and 3D characters aren't",
      edge: "creatvid",
    },
    {
      label: "How usage is counted",
      creatvid: "One credit balance; every create form shows the video's credit cost before you render, and AI Clip prices each model by the second",
      them: "Credits spent per model at the model's API price; its FAQ says credit costs can change without notice",
      edge: "depends",
      note: `Unused InVideo credits don't roll over to the next month (its FAQ).`,
    },
    {
      label: "Narration languages",
      creatvid: `Writes, narrates and captions in ${CREATVID.voiceLanguages} languages`,
      them: `${INVIDEO.voiceLanguages} languages and accents, per its AI voice page`,
      edge: "creatvid",
    },
    {
      label: "Review before posting",
      creatvid: "Every video waits for your approval before it's scheduled",
      them: "Not applicable: nothing posts from InVideo",
      edge: "tie",
    },
    {
      label: "Entry price",
      creatvid: `${usdPerMonth(starter.monthlyPrice)}, or ${usdPerMonth(starter.annualMonthlyPrice)} billed yearly`,
      them: `$${basic.perSeat}/month per seat, billed yearly (${basic.billed}); shown as a sale from $${basic.struck}`,
      edge: "them",
      note: "InVideo's page text shows yearly prices only during its sale.",
    },
    {
      label: "Video models",
      creatvid: `${clipModels.length} models in AI Clip: ${andList(clipModels)}`,
      them: `${andList(INVIDEO.models)}; ${basic.name} gets ${basic.models.replace(/, and the Agent Two Lite agent$/, "")}`,
      edge: "them",
    },
    {
      label: "Editing",
      creatvid: "No timeline: you set the brief and settings, then review the finished video",
      them: "A full timeline editor with color, audio and 3D tools, plus storyboarding",
      edge: "them",
    },
    {
      label: "Teams",
      creatvid: "One account per plan",
      them: `Multiplayer editing with live cursors: up to ${basic.seats} seats on ${basic.name}, ${pro.seats} on ${pro.name}`,
      edge: "them",
    },
    {
      label: "Phone app",
      creatvid: "Works in the phone browser",
      them: "iPhone and Android apps",
      edge: "them",
    },
  ],
  pickCreatvid: [
    "You post Shorts, TikToks or Reels several times a week and want each one finished, not assembled on a timeline.",
    `You want videos scheduled to ${platforms} after you approve them, with each platform's AI label set for you.`,
    "You want to see a video's credit cost in the form before you render.",
    "You make more than one kind of Short: faceless, UGC ads with your product, 3D characters, Reddit stories or AI Film scenes.",
    `You run channels in more than one language: CreatVid writes and narrates in ${CREATVID.voiceLanguages}.`,
  ],
  pickThem: [
    "You edit longer videos and want a timeline editor with color, audio and 3D tools.",
    "Several people work on the same videos in one workspace.",
    "You want the most video models in one place, Google Veo 3.1 included, and you'll pay yearly per seat.",
  ],
  sections: [
    {
      title: "Is InVideo AI good for YouTube Shorts and TikTok?",
      body: [
        "It can make them: its home page pitches spinning \"one idea into dozens of vertical cuts, ready for every channel\". But InVideo AI is built as a general editor, so a Short is a project you shape on a timeline, then download and upload to each app yourself.",
        `CreatVid starts from the format instead. A faceless Short, a Reddit story over Minecraft parkour or a 3D character explainer each has its own form with settings that already work for 9:16, and the finished video goes onto a posting calendar for ${platforms}. If you post every day, that's the difference between making a video and making a project.`,
      ],
    },
    {
      title: "Is InVideo AI cheaper than CreatVid?",
      body: [
        `Per seat on yearly billing, yes. On ${checkedDay}, during its Black Friday sale, InVideo AI's ${basic.name} plan was $${basic.perSeat} a month per seat billed yearly (${basic.billed}) for ${basic.credits} credits a seat, which its own page puts at about ${INVIDEO.basicSeedanceFastVideos} Seedance 2 Fast videos. ${pro.name} was $${pro.perSeat} a month per seat billed yearly for ${pro.credits.toLocaleString("en-US")} credits, about ${INVIDEO.proSeedanceVideos} Seedance 2 videos. CreatVid's ${starter.name} plan is ${usdPerMonth(starter.monthlyPrice)}, or ${usdPerMonth(starter.annualMonthlyPrice)} billed yearly.`,
        "Both spend credits by what a video uses. On InVideo AI, credits go at each model's API price, its FAQ reserves the right to change credit costs without notice, and unused credits expire each month. CreatVid shows every video's credit cost in the form before you render, so you decide with the number in front of you.",
      ],
    },
    {
      title: "Can InVideo AI post videos for you?",
      body: [
        "Its pricing and home pages don't list direct posting or scheduling to YouTube, TikTok or Instagram. You export the video and upload it in each app, and set each platform's AI disclosure yourself.",
        `CreatVid connects to your ${platforms} accounts. Pick a date and time for each approved video and it posts then, marking YouTube uploads as altered or synthetic content, setting TikTok's AI-generated content label and requesting Instagram's AI label.`,
      ],
    },
  ],
  faqs: [
    {
      q: "Is CreatVid better than InVideo AI?",
      a: `For short-form creators, yes. CreatVid has six ready-made formats for Shorts, TikToks and Reels, shows each video's credit cost before you render, narrates in ${CREATVID.voiceLanguages} languages and schedules to ${platforms}. InVideo AI is the better fit for longer videos edited on a timeline, for teams, and for the widest choice of video models.`,
    },
    {
      q: "How much does InVideo AI cost in 2026?",
      a: `On ${checkedDay}, during its Black Friday sale, InVideo AI's pricing page showed ${INVIDEO.plans.map((p) => `${p.name} at $${p.perSeat} a month per seat`).join(", ")}, each billed up front (${basic.billed} for ${basic.name}, ${pro.billed} for ${pro.name}, ${INVIDEO.plans[2].billed} for ${INVIDEO.plans[2].name}). ${basic.name} includes ${basic.credits} credits a seat a month. CreatVid starts at ${usdPerMonth(starter.monthlyPrice)}.`,
    },
    {
      q: "Do InVideo AI credits roll over?",
      a: "No. InVideo AI's pricing FAQ says unused credits don't roll over to the next month, and that credit costs can change at any time without notice.",
    },
    {
      q: "Which AI video models does InVideo AI use?",
      a: `Its home page lists ${andList(INVIDEO.models)}. The ${basic.name} plan is limited to Seedance 2.0 Fast and 2.0 Mini; ${pro.name} and up get every model. CreatVid's AI Clip offers ${andList(clipModels)}.`,
    },
    {
      q: "Does InVideo AI have a free plan?",
      a: `No free plan was shown on its pricing page on ${checkedDay}; Pro and Ultra add free guest seats with 190 credits each. CreatVid has no free plan either: plans start at ${usdPerMonth(starter.monthlyPrice)}.`,
    },
  ],
  sources: [...INVIDEO.sources],
  related: [
    { href: "/alternatives/invideo", kicker: "Compare", title: "InVideo AI alternatives", body: "Six tools to use instead of InVideo AI, with CreatVid as our top pick." },
    { href: "/faceless-videos", kicker: "Video mode", title: "Faceless video generator", body: "Narrated Shorts in stock footage, moving AI images or animated AI scenes." },
    { href: "/blog/best-ai-video-generators-for-shorts", kicker: "Ranked", title: "Best AI video generators for YouTube Shorts", body: "Five tools ranked on formats, posting, labels and price." },
    { href: "/blog/best-faceless-video-generators", kicker: "Ranked", title: "Best faceless video generators", body: "Six tools ranked on visuals, autopilot and where they post." },
  ],
};
