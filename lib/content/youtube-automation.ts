import { AI_SETUPS, POLICY_CHECKED, POLICY_SOURCES } from "./ai-monetization";
import { T as INCOME_T } from "./ai-video-income";
import { CREATVID, andList } from "./competitors";
import { YPP } from "./youtube-pay";
import { REVIEW, YPP_2027, YPP_CHECKED, YPP_SOURCES } from "./ypp";
import { n } from "./video-costs";

// Data behind /blog/youtube-automation (B48). YPP thresholds come from the
// files the YPP post and the money calculators use (ypp.ts, youtube-pay.ts,
// shorts-pay.ts via ai-video-income.ts), so this post can't disagree with
// them. The FTC case facts were read on the FTC's own press release on
// AUTOMATION_CHECKED. No CreatVid per-video prices (owner, 2026-11-21).
// B6 owns the policy explainer, B32 the YPP rules, B55 earnings per view,
// B56 the money routes; this post owns "what automation is, which model,
// what to automate, how to spot the scams" and links to the rest.

export const AUTOMATION_CHECKED = "2026-11-27";

/** Sentence text for the MDX prose and FAQs (imported there, never retyped). */
export const A = {
  subs: n(YPP.subs),
  watchHours: n(YPP.watchHours),
  watchHours2027: n(YPP.watchHours2027),
  shortsViews: INCOME_T.adsViews,
  shortsViews2027: INCOME_T.ads2027Views,
  platforms: andList(CREATVID.publishTo),
  review: REVIEW.typical,
  aiSetups: n(AI_SETUPS.length),
  poolViews: `${n(YPP_2027.shortsPoolViews / 1_000_000)} million`,
  termsBy: new Date(`${YPP_2027.termsBy}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }),
};

export type AutomationModel = {
  name: string;
  how: string;
  payFor: string;
  control: string;
  risk: string;
};

export const MODELS: AutomationModel[] = [
  {
    name: "Outsourced team",
    how: "You hire freelancers for each job: a scriptwriter, a voice actor, an editor, a thumbnail designer. You pick topics and approve each video.",
    payFor: "People's time, per video or per month",
    control: "Full, as long as every contract hands you the rights",
    risk: "Costs arrive months before any YouTube income can",
  },
  {
    name: "AI pipeline",
    how: "AI tools write, voice, illustrate and edit from your topic. You choose topics, check facts and watch every video before it posts.",
    payFor: "Software subscriptions",
    control: "Full, if the tool's license allows commercial use",
    risk: "Sameness: one template every day reads as mass-produced",
  },
  {
    name: "Hybrid",
    how: "AI makes the first cut; a person writes or rewrites the script, records the voice or does the final edit.",
    payFor: "Software plus the hours of one or two people",
    control: "Full",
    risk: "More steps to manage, slower to start",
  },
  {
    name: "Done-for-you channel",
    how: "A company sells you a channel, a niche or a whole content system, often with an income promise and a course attached.",
    payFor: "An upfront package, often thousands of dollars",
    control: "Often unclear: who owns the account, the videos and the voice?",
    risk: "The business model most likely to be a scam",
  },
];

export type AutomationStep = {
  step: string;
  verdict: "automate" | "assist" | "you";
  note: string;
};

/** One video, start to finish: which steps tools can take over and which stay yours. */
export const STEPS: AutomationStep[] = [
  { step: "Pick the topic", verdict: "you", note: "The decision YouTube pays for. Tools can suggest; you choose." },
  { step: "Research and check facts", verdict: "you", note: "AI scripts can state things confidently and wrongly. Check every claim." },
  { step: "Write the script", verdict: "assist", note: "AI drafts fast. The angle, the hook and the payoff are yours." },
  { step: "Voiceover", verdict: "automate", note: "AI narration in one consistent voice per channel." },
  { step: "Visuals", verdict: "automate", note: "Generated scenes, stock clips or gameplay matched to each line." },
  { step: "Captions and edit", verdict: "automate", note: "Word-timed captions, music and pacing." },
  { step: "Title and thumbnail", verdict: "assist", note: "Tools suggest options; you pick the one that's true to the video." },
  { step: "Watch before it posts", verdict: "you", note: "The last check against wrong facts and repetitive videos." },
  { step: "Upload and schedule", verdict: "automate", note: "YouTube Studio schedules uploads; tools can post for you." },
  { step: "Read analytics, reply to comments", verdict: "assist", note: "Numbers come in automatically. Deciding what to change doesn't." },
];

export const VERDICT_LABEL: Record<AutomationStep["verdict"], string> = {
  automate: "Automate",
  assist: "AI assists",
  you: "Keep it yours",
};

/** What income pitches say, and what to check, from the FTC's Operation AI Comply cases. */
export const RED_FLAGS: { pitch: string; check: string }[] = [
  {
    pitch: "\"Make $10,000 a month on autopilot\"",
    check: "Ask for proof that typical buyers earn it. The FTC sued sellers of \"AI-powered\" online businesses whose income claims had nothing behind them.",
  },
  {
    pitch: "\"Passive income\" from day one",
    check: "YouTube pays nothing until a channel joins the Partner Program, and nobody can promise when that happens.",
  },
  {
    pitch: "\"We build the channel for you\"",
    check: "Ask who owns the account, the videos and the voice, and what happens to all three if you stop paying.",
  },
  {
    pitch: "\"Guaranteed results or your money back\"",
    check: "Read the refund terms before paying. In the FTC's cases, guarantees and buybacks often weren't honored.",
  },
  {
    pitch: "Only glowing reviews",
    check: "Search the company name plus \"refund\" or \"complaint\". One FTC case alleged a seller pushed buyers to change or delete bad reviews.",
  },
];

export const FTC_AI_COMPLY = {
  label: "FTC: FTC Announces Crackdown on Deceptive AI Claims and Schemes (Sep 25, 2024)",
  href: "https://www.ftc.gov/news-events/news/press-releases/2024/09/ftc-announces-crackdown-deceptive-ai-claims-schemes",
};

export const YT_SCHEDULE = {
  label: "YouTube Help: Schedule video publish time",
  href: "https://support.google.com/youtube/answer/1270709?hl=en",
};

export const AUTOMATION_SOURCES: { label: string; href: string }[] = [
  POLICY_SOURCES.monetization,
  POLICY_SOURCES.disclosure,
  ...YPP_SOURCES.slice(0, 3),
  FTC_AI_COMPLY,
  YT_SCHEDULE,
];

export { POLICY_CHECKED, YPP_CHECKED };
