import { CREATVID, INVIDEO, andList, orList, otherTool, usdPerMonth } from "../competitors";
import type { AlternativesPage } from "../compare";

// /alternatives/invideo. Each reason to look elsewhere is tied to something on
// InVideo's own pricing page, FAQ or home page (checked INVIDEO.checkedAt,
// during its Black Friday sale), not to anonymous reviews. Picks come from
// OTHER_TOOLS in ../competitors.ts; each card carries its own check date.

const basic = INVIDEO.plans[0];
const starter = CREATVID.starter;
const platforms = andList(CREATVID.publishTo);
const platformsOr = orList(CREATVID.publishTo);
const revid = otherTool("revid");
const opus = otherTool("opusclip");
const autoshorts = otherTool("autoshorts");
const fliki = otherTool("fliki");

export const INVIDEO_ALTERNATIVES: AlternativesPage = {
  kind: "alternatives",
  slug: "invideo",
  status: "live",
  competitor: INVIDEO.name,
  shortTitle: "InVideo AI alternatives",
  summary: "Six tools to use instead of InVideo AI, led by CreatVid for short-form creators, with prices, posting and what each one is best at.",
  meta: {
    title: "6 InVideo AI Alternatives for Short-Form Video (2026) | CreatVid",
    description: "The best InVideo AI alternatives in 2026, led by CreatVid, plus Revid, Fliki, OpusClip, HeyGen and AutoShorts.ai, with prices, posting and free plans.",
    keywords: ["invideo alternative", "invideo alternatives", "invideo ai alternative", "apps like invideo", "sites like invideo ai", "cheaper alternative to invideo"],
  },
  ogImage: "alternatives-invideo.jpg",
  publishedAt: "2026-11-24",
  updatedAt: "2026-11-24",
  checkedAt: INVIDEO.checkedAt,
  hero: {
    title: "InVideo AI alternatives",
    lead: `InVideo AI is an agent and timeline editor for every kind of video, sold per seat, with its lowest prices billed yearly. If you mostly make Shorts, TikToks and Reels, CreatVid is our top pick: six ready-made short-form formats, the credit cost shown before every render, and scheduled posting to ${platforms}. Five more alternatives follow; InVideo's facts were checked on its own site on November 24, 2026, and each card shows its own check date.`,
  },
  takeaways: [
    `CreatVid is the top InVideo AI alternative for short-form creators: faceless, UGC, 3D character, Reddit story, AI Film and AI Clip videos from one plan, with each video's credit cost shown before you render, scheduled to ${platforms}. Plans start at ${usdPerMonth(starter.monthlyPrice)}.`,
    `InVideo AI's ${basic.name} plan was $${basic.perSeat} a month per seat billed yearly (${basic.billed}) in its Black Friday sale on November 24, 2026; its FAQ says unused credits don't roll over and credit costs can change without notice.`,
    `Revid (${revid.startingPrice?.label}) and AutoShorts.ai (${autoshorts.startingPrice?.label}) publish videos for you; InVideo AI's pages list no direct posting.`,
    `OpusClip (free plan, paid from ${opus.startingPrice?.label}) turns long videos you already have into Shorts and posts them.`,
    `Fliki suits voiced explainers and is ${fliki.freePlan.replace("Free forever: ", "free forever, with ")}; HeyGen suits avatar videos of yourself.`,
  ],
  verdict: `CreatVid is the InVideo AI alternative to pick if you make Shorts, TikToks or Reels: a format for each kind of Short instead of a timeline project, the credit cost shown before every render, narration in ${CREATVID.voiceLanguages} languages, and scheduled posting to ${platforms} after you approve each video.`,
  vsSlug: "creatvid-vs-invideo",
  edgeLead: "Checked against InVideo AI's own pricing page, FAQ and home page. InVideo AI is ahead on yearly price per seat, video model choice, timeline editing, team seats and phone apps.",
  reasons: [
    {
      title: "You only make short-form videos",
      body: `InVideo AI is a general editor: a Short is a project you assemble on a timeline, then download. CreatVid starts from the format (a faceless Short, a Reddit story over gameplay, a UGC ad with your product, a 3D character explainer) with settings that already work in 9:16.`,
    },
    {
      title: "You want videos posted for you",
      body: `InVideo AI's pricing and home pages list no direct posting, so every video is a download and an upload per app. CreatVid schedules each approved video to ${platformsOr}, and sets YouTube's and TikTok's AI labels on the posts it publishes.`,
    },
    {
      title: "You want to know what a video costs",
      body: `InVideo AI's FAQ reserves the right to change credit costs at any time, without notice, and its credits are spent at each model's API price. Every CreatVid create form shows the video's credit cost before you render, so the number is in front of you each time.`,
    },
    {
      title: "You want a price you can see month to month",
      body: `InVideo AI's pricing page leads with yearly per-seat prices (${basic.name} was ${basic.billed} on November 24, 2026); it has a monthly option, but no monthly price was shown in the page text, and unused credits expire each month. CreatVid lists both: ${usdPerMonth(starter.monthlyPrice)} monthly or ${usdPerMonth(starter.annualMonthlyPrice)} billed yearly.`,
    },
  ],
  picks: ["creatvid", "revid", "opusclip", "fliki", "heygen", "autoshorts"],
  creatvidHighlights: [
    "Six ready-made short-form formats, from faceless Shorts to UGC ads with your product in hand",
    "The credit cost shows in the form before you render, for every format and model",
    `Scheduled posting to ${platforms}, with YouTube's and TikTok's AI labels set for you`,
    `Narration and captions in ${CREATVID.voiceLanguages} languages`,
  ],
  howToChoose: [
    { need: `Shorts in six formats, scheduled to ${platforms}`, pick: "creatvid" },
    { need: "Remixing viral videos, and posting to X as well", pick: "revid" },
    { need: "Shorts cut from long videos you already have", pick: "opusclip" },
    { need: "Voiced explainers, with a free plan to start", pick: "fliki" },
    { need: "An avatar of yourself presenting", pick: "heygen" },
    { need: "One channel that posts on a schedule with no review", pick: "autoshorts" },
  ],
  faqs: [
    {
      q: "What is the best alternative to InVideo AI?",
      a: `For short-form creators, CreatVid: six ready-made formats, the credit cost before every render and scheduled posting to ${platforms}. For Shorts cut from long videos, OpusClip. For voiced explainers with a free plan, Fliki. InVideo AI itself stays the better pick for long videos edited on a timeline by a team.`,
    },
    {
      q: "Is there a free alternative to InVideo AI?",
      a: `Fliki is ${fliki.freePlan.replace("Free forever: ", "free forever, with ")}. OpusClip's free plan clips long videos with watermarked caption templates. HeyGen has a free plan for short watermarked avatar videos. CreatVid has no free plan.`,
    },
    {
      q: "Which InVideo AI alternative posts to TikTok and YouTube automatically?",
      a: `Four of the six. CreatVid schedules approved videos to ${platforms}; Revid publishes to ${andList(revid.autoPost)}; AutoShorts.ai runs one series to ${orList(autoshorts.autoPost)}; and OpusClip posts clips from its paid plans. Fliki and HeyGen leave posting to you, as InVideo AI does.`,
    },
    {
      q: "Is CreatVid cheaper than InVideo AI?",
      a: `Not per seat on yearly billing: InVideo AI's ${basic.name} plan was $${basic.perSeat} a month per seat, billed as ${basic.billed}, in its November 2026 sale, against CreatVid's ${usdPerMonth(starter.annualMonthlyPrice)} billed yearly. CreatVid's price covers writing, narration, captions, music and posting at a fixed rate per video, and it has a monthly option. The full side-by-side is on our CreatVid vs InVideo AI page.`,
    },
  ],
  sources: [...INVIDEO.sources],
  related: [
    { href: "/compare/creatvid-vs-invideo", kicker: "Compare", title: "CreatVid vs InVideo AI", body: "Formats, models, credits, posting and price, row by row." },
    { href: "/faceless-videos", kicker: "Video mode", title: "Faceless video generator", body: "Narrated Shorts in stock footage, moving AI images or animated AI scenes." },
    { href: "/blog/best-ai-video-generators-for-shorts", kicker: "Ranked", title: "Best AI video generators for YouTube Shorts", body: "Five tools ranked on formats, posting, labels and price." },
  ],
};
