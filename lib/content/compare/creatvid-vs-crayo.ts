import { CRAYO, CREATVID, andList, usdPerMonth } from "../competitors";
import type { VsPage } from "../compare";
import { LIVE_TOOLS } from "../tools";
import { n } from "../video-costs";

// /compare/creatvid-vs-crayo. Crayo facts come from CRAYO (its pricing,
// features, Reddit Story and iPhone pages, checked CRAYO.checkedAt); CreatVid
// facts come from the billing rate card and the product code via CREATVID.
// The page argues for CreatVid, but every claim must be true: Crayo is
// cheaper per video, makes fake text videos, clips long uploads and has an
// iPhone app, and those rows stay in the table marked as Crayo's.
// Crayo's per-month prices are billed quarterly; never call them monthly.

const hobby = CRAYO.plans[0];
const starter = CREATVID.starter;
const games = CREATVID.games.join(", ");
const platforms = andList(CREATVID.publishTo);
const checkedDay = "November 10, 2026";

export const CREATVID_VS_CRAYO: VsPage = {
  kind: "vs",
  slug: "creatvid-vs-crayo",
  status: "live",
  competitor: CRAYO.name,
  competitorUrl: CRAYO.url,
  shortTitle: "CreatVid vs Crayo",
  summary: `Why Reddit story creators choose CreatVid over Crayo: AI writes the story from one line, licensed gameplay from five named games, and posting to ${CREATVID.publishTo.length} platforms.`,
  meta: {
    title: "Crayo vs CreatVid: Reddit Story Video Makers (2026) | CreatVid",
    description: "Crayo vs CreatVid, checked November 2026: who writes the story, gameplay, posting, languages and price per video. Why story channels pick CreatVid.",
    keywords: ["crayo vs creatvid", "creatvid vs crayo", "crayo ai review", "crayo pricing", "crayo vs", "crayo ai reddit story"],
  },
  ogImage: "compare-creatvid-vs-crayo.jpg",
  publishedAt: "2026-11-10",
  updatedAt: "2026-11-13",
  checkedAt: CRAYO.checkedAt,
  ctaHref: "/dashboard/create/gameplay",
  hero: {
    title: "CreatVid vs Crayo",
    lead: `Both turn a story into a narrated, captioned gameplay video. The difference is how much is left to you. In CreatVid you type a one-line idea: it writes the story, narrates it, captions it over licensed ${games} footage and schedules it to ${platforms}. Crayo's Reddit Story tool narrates a story you paste or write, and you upload the export yourself.`,
  },
  verdict: {
    creatvid: `Choose CreatVid if you want Reddit story videos done for you, start to finish: AI writes the story from one line, narrates it in ${CREATVID.voiceLanguages} languages, captions it over ${CREATVID.gameplayClips} licensed gameplay clips and schedules it to ${platforms} after you approve it. The same plan also makes faceless, UGC and 3D character videos.`,
    them: `Choose Crayo if you write every story yourself and want the most videos for the money, or you need fake text videos, clips cut from long uploads or an iPhone app.`,
  },
  takeaways: [
    `CreatVid writes a Reddit-style story from a one-line idea, then narrates and captions it over one of ${CREATVID.gameplayClips} licensed gameplay clips from ${CREATVID.games.length} games (${games}). Crayo's Reddit Story tool turns a story you paste or write into a narrated video (checked ${checkedDay}).`,
    `CreatVid schedules finished videos to ${platforms} after you approve them, and sets YouTube's altered or synthetic content label. Crayo's pages describe exports sized for each app, not direct posting.`,
    `CreatVid starts at ${usdPerMonth(starter.monthlyPrice)} (${usdPerMonth(starter.annualMonthlyPrice)} billed yearly); a 60-second gameplay story is ${n(CREATVID.gameplay60)} credits, so the ${starter.name} plan makes ${CREATVID.starterGameplay60} a month. Crayo's ${hobby.name} plan is ${usdPerMonth(hobby.perMonth)} billed quarterly, with ${n(hobby.workflowCredits)} videos and ${hobby.voiceoverMinutes} voiceover minutes.`,
    "One CreatVid plan also makes faceless videos with AI scenes, UGC presenter videos and lip-synced 3D characters. Crayo adds clipping tools, fake text videos and AI images.",
    `CreatVid writes, narrates and captions stories in ${CREATVID.voiceLanguages} languages. Crayo narrates text you supply in what it calls "most languages".`,
  ],
  rows: [
    {
      label: "Who writes the story",
      creatvid: "AI writes it from a one-line idea, with a hook, build-up and twist, or tightens a story you paste to your length",
      them: "Reddit Story narrates a story you paste or write",
      edge: "creatvid",
      note: "Crayo's fake text tool has AI help for writing chats; its Reddit Story page describes bringing the story.",
    },
    {
      label: "Posting",
      creatvid: `Scheduled to ${platforms} from one calendar, after you approve each video, with YouTube's AI label set`,
      them: "Export and upload it yourself; its pages describe export sizing, not direct posting",
      edge: "creatvid",
    },
    {
      label: "Gameplay footage",
      creatvid: `${CREATVID.games.length} named games (${games}), ${CREATVID.gameplayClips} clips pre-cut for 9:16 and licensed for the videos you make`,
      them: "Gameplay or stock backgrounds; its pages don't name the games",
      edge: "creatvid",
    },
    {
      label: "AI video beyond gameplay",
      creatvid: "Faceless videos with stock, moving AI images or Animated AI Scenes, UGC presenters and lip-synced 3D characters, on the same plan",
      them: `AI images (${hobby.aiImages} a month on ${hobby.name}); no AI video scenes listed`,
      edge: "creatvid",
    },
    {
      label: "Other languages",
      creatvid: `Writes, narrates and captions the story in ${CREATVID.voiceLanguages} languages`,
      them: "Narrates text you supply in \"most languages\"; no count given",
      edge: "creatvid",
    },
    {
      label: "How usage is counted",
      creatvid: `One credit balance and a fixed rate card: a 60-second gameplay story is ${n(CREATVID.gameplay60)} credits, a 30-second one ${n(CREATVID.gameplay30)}`,
      them: "Four separate allowances: videos, voiceover minutes, AI images and export hours",
      edge: "creatvid",
      note: "With one balance, a voiceover cap can't stop you while credits are left.",
    },
    {
      label: "Free creator tools",
      creatvid: `${LIVE_TOOLS.length} free tools, no sign-up, including a Reddit post generator, a fake text generator and a Shorts money calculator`,
      them: "12 free browser tools, such as a video compressor and an aspect ratio converter",
      edge: "creatvid",
    },
    {
      label: "Watermark",
      creatvid: "None",
      them: "None on any plan",
      edge: "tie",
    },
    {
      label: "Entry price",
      creatvid: `${usdPerMonth(starter.monthlyPrice)}, or ${usdPerMonth(starter.annualMonthlyPrice)} billed yearly`,
      them: `${usdPerMonth(hobby.perMonth)} billed quarterly ($${hobby.billedQuarterly} every 3 months)`,
      edge: "them",
    },
    {
      label: "Story videos on the entry plan",
      creatvid: `${CREATVID.starterGameplay60} at 60 seconds, or ${CREATVID.starterGameplay30} at 30 seconds, a month`,
      them: `Up to ${n(hobby.workflowCredits)} videos, within ${hobby.voiceoverMinutes} voiceover minutes a month`,
      edge: "them",
      note: "Crayo charges one credit per finished video; CreatVid's price includes writing the story.",
    },
    {
      label: "Fake text videos",
      creatvid: "A free fake text image generator; no fake text video mode",
      them: "Fake Text Chat video generator",
      edge: "them",
    },
    {
      label: "Clipping long videos",
      creatvid: "Not offered: CreatVid generates new videos",
      them: "AutoClip finds the moments, frames them and adds captions",
      edge: "them",
    },
    {
      label: "Phone app",
      creatvid: "Works in the phone browser",
      them: "iPhone and iPad app; Android in the browser",
      edge: "them",
    },
  ],
  pickCreatvid: [
    "You want to type a one-line idea and get a finished story, not write every script yourself.",
    `You want videos scheduled to ${platforms} after you approve them, with YouTube's AI label set for you.`,
    `You want licensed footage from games you can name: ${games}.`,
    `You run channels in more than one language: CreatVid writes and narrates in ${CREATVID.voiceLanguages}.`,
    "You want faceless, UGC and 3D character videos from the same plan, not only gameplay stories.",
    "You'd rather have one credit balance than separate caps for videos, voice minutes and exports.",
  ],
  pickThem: [
    "You write every story yourself and want the lowest price per video.",
    "You make fake text chat videos or clip highlights from long videos and streams.",
    "You edit on an iPhone or iPad.",
  ],
  sections: [
    {
      title: "Which is better for Reddit story videos?",
      body: [
        `CreatVid, if you want the whole video done for you. Type a premise like "AITA for skipping my sister's wedding?" and CreatVid writes an original story with a hook and a twist, narrates it, adds word-by-word captions and lays it over ${games} gameplay. Or paste a story you've written and it tightens it to 30, 60 or 90 seconds.`,
        "Crayo's Reddit Story tool starts from a story you paste or write, then adds the AI voiceover and captions. If you already write your own scripts, that's quick. If you don't, the writing is the part that takes the time, and it's the part CreatVid does for you. Original or rewritten stories also matter for monetization: our Reddit story ideas list has 48 original premises you can use.",
      ],
    },
    {
      title: "Is Crayo cheaper than CreatVid?",
      body: [
        `Per video, yes. Crayo's ${hobby.name} plan is ${usdPerMonth(hobby.perMonth)} billed quarterly ($${hobby.billedQuarterly} every 3 months) for ${n(hobby.workflowCredits)} videos, ${hobby.voiceoverMinutes} voiceover minutes and ${hobby.exportHours} hours of export a month. CreatVid's ${starter.name} plan is ${usdPerMonth(starter.monthlyPrice)}, or ${usdPerMonth(starter.annualMonthlyPrice)} billed yearly, and makes ${CREATVID.starterGameplay60} sixty-second or ${CREATVID.starterGameplay30} thirty-second gameplay stories.`,
        "The prices buy different amounts of work. Crayo charges one credit for each finished video you bring the story for. CreatVid's credits cover writing the story, the narration, captions, music and the scheduled upload, and the same balance makes faceless, UGC and 3D character videos. Thirty voiceover minutes a month is also a ceiling: at a minute a story, that's about one narrated video a day.",
      ],
    },
    {
      title: "Can Crayo post to TikTok, YouTube and Instagram for you?",
      body: [
        "Crayo's pricing, feature and app pages don't list direct posting. They describe exports sized for TikTok, Reels and Shorts, a downloader and a view tracker for public accounts. You save the video and upload it in each app.",
        `CreatVid connects to your ${platforms} accounts. Pick a date and time on the calendar, and CreatVid publishes the video to each one then, after you've watched it, and marks YouTube uploads as altered or synthetic content.`,
      ],
    },
  ],
  faqs: [
    {
      q: "Is CreatVid better than Crayo?",
      a: `For creators who want Reddit story videos made for them, yes. CreatVid writes the story from a one-line idea, narrates it in ${CREATVID.voiceLanguages} languages, captions it over licensed gameplay from ${CREATVID.games.length} named games and schedules it to ${platforms}. Crayo is the better fit if you write your own stories and want the most videos per dollar, or need fake text videos, clipping or an iPhone app.`,
    },
    {
      q: "How much does Crayo cost in 2026?",
      a: `On ${checkedDay}, Crayo's pricing page showed ${CRAYO.plans.map((p) => `${p.name} at ${usdPerMonth(p.perMonth)}`).join(", ")}, each billed quarterly ($${hobby.billedQuarterly}, $${CRAYO.plans[1].billedQuarterly} and $${CRAYO.plans[2].billedQuarterly} every 3 months). Yearly billing saves up to 48%. ${hobby.name} includes ${n(hobby.workflowCredits)} workflow credits (one per video) and ${hobby.voiceoverMinutes} voiceover minutes. CreatVid starts at ${usdPerMonth(starter.monthlyPrice)}.`,
    },
    {
      q: "Does Crayo have a free plan?",
      a: `No free plan is listed on Crayo's pricing page, and its FAQ says it doesn't offer refunds. It has 12 free browser tools that need no account. CreatVid has no free plan either; its plans start at ${usdPerMonth(starter.monthlyPrice)}, and its ${LIVE_TOOLS.length} free tools need no sign-up.`,
    },
    {
      q: "Does Crayo have Minecraft parkour and Subway Surfers backgrounds?",
      a: `Crayo's pages mention gameplay or stock backgrounds but don't name the games. CreatVid lists them: ${games}, with five licensed 9:16 clips each.`,
    },
    {
      q: "Can I make Reddit story videos in Spanish or other languages?",
      a: `In CreatVid, pick one of ${CREATVID.voiceLanguages} narration languages and the story is written, narrated and captioned in it. Crayo says it supports "most languages" when you provide the text in that language.`,
    },
  ],
  sources: [...CRAYO.sources],
  related: [
    { href: "/alternatives/crayo", kicker: "Compare", title: "Crayo alternatives", body: "Five tools to use instead of Crayo, with CreatVid as our top pick." },
    { href: "/gameplay-videos", kicker: "Video mode", title: "Reddit story video generator", body: "Narrated stories over licensed gameplay, captioned and ready to post." },
    { href: "/blog/reddit-story-ideas", kicker: "Ideas", title: "48 Reddit story ideas", body: "Original AITA, revenge and confession premises with opening lines." },
    { href: "/blog/best-reddit-story-video-generators", kicker: "Ranked", title: "Best Reddit story video generators", body: "Five tools ranked on price per video, gameplay, voices and where they post." },
  ],
};
