import type { NicheEntry } from "../niches";
import { contentAssetUrl } from "../assets";
import { CREATVID, andList } from "../competitors";
import { REGIONS as SHORTS_REGIONS } from "../shorts-pay";
import { COST_30, COST_60, n, perMonth } from "../video-costs";
import { NICHE_BY_ID as RPM_NICHES } from "../youtube-pay";

// /videos/ai-finance: the broad "AI finance video generator" page (N9) for
// personal-finance and money-tip videos aimed at US viewers: budgeting,
// 401(k)s and IRAs, credit cards, saving, money news. It owns the finance
// *video* intent (money-math script shape, the six finance formats, YMYL
// content rules). T18 keeps "youtube rpm by niche" (this page quotes its
// finance row and links); B5 keeps Shorts pay. Every claim is product fact:
//  - Faceless reads ?brief= (the CTA); 30/60/90 s; the Genre row shows for
//    Moving Image and Animated AI Scenes only (FacelessVideoForm); the Finance
//    genre (lib/video-genres/catalog.ts) opens on a money outcome or a costly
//    mistake, works one example with simple numbers, closes on one step and
//    "a short disclaimer that this isn't financial advice", bans guarantees
//    and get-rich claims, defines jargon; suggests Minimalist, 3D Animated and
//    Realistic looks and corporate/clean music (Corporate Pulse).
//  - Lily - Warm Story US is described in the product as the voice "for
//    wellness, finance explainers, and reassurance"; Jordan - Warm US for
//    authority; Jessica - Newsroom US for headlines. Bold box captions: "every
//    word in its own solid box; the spoken one lights up".
//  - UGC presenters are a fixed library of AI creators, not the user.
// Outside facts checked 2026-11-17: IRS IR-2026-136 / Notice 2026-66 (Nov 12,
// 2026): 2027 401(k) limit $25,500 (2026: $24,500), catch-up 50+ $8,500, IRA
// $7,500 unchanged. CARD Act statements show the minimum-payment payoff time
// (12 CFR 1026.7(b)(12)). FDIC: $250,000 per depositor, per insured bank, per
// ownership category. 50/30/20: Elizabeth Warren & Amelia Tyagi, All Your
// Worth (2005). FTC Endorsement Guides (16 CFR Part 255) and "Disclosures 101
// for Social Media Influencers" (disclose in the video itself). YouTube's
// spam, deceptive practices and scams policy lists "get rich quick" schemes
// (support.google.com/youtube/answer/2801973). Script math: 6% of $60,000 =
// $3,600; a 50% match on it = $1,800 = $150 a month.
// Sample (render.sh nov-17c): the uc-coaches showcase clip, the 3D piggy bank
// saying "Pay yourself first…", cut with its voice. The talking-objects post
// has its own piggy bank bit ("I'm your piggy bank. We need to talk."): this
// page's hooks and formats must not reuse it.

const financeRpm = RPM_NICHES.finance.us;
const shortsTop = SHORTS_REGIONS.find((r) => r.id === "top")!.rpm;
const usd = (v: number): string => `$${v.toFixed(2)}`;

export const AI_FINANCE: NicheEntry = {
  slug: "ai-finance",
  status: "live",
  name: "AI finance",
  noun: "finance",
  summary: "Money tips, budgeting and retirement explainers for US viewers, with the math worked out on screen and no get-rich promises.",
  meta: {
    title: "AI Finance Video Generator for Money Tips | CreatVid",
    description:
      "Turn a money topic into a 60-second finance video: a worked example in dollars, a clear narrator, captions on every number, and a disclaimer at the end.",
    keywords: [
      "ai finance video generator",
      "finance video maker",
      "personal finance video generator",
      "money tips video maker",
      "faceless finance videos",
      "finance shorts maker",
    ],
  },
  ogImage: "niche-ai-finance.jpg",
  publishedAt: "2026-11-17",
  updatedAt: "2026-11-17",
  hero: {
    title: "AI Finance Video Generator",
    accent: "Finance",
    lead: "Type a money topic, like a 401(k) match, a budget rule or a credit card trap, and get a finished finance video: a hook built on a real dollar figure, one worked example with simple numbers, a clear American narrator and captions that put every number on screen. The Finance genre keeps out guarantees and get-rich claims, and ends each video with a one-line disclaimer.",
    points: [
      `A 60-second money tip from ${n(COST_60.movingLow)} credits`,
      "Worked examples in dollars, jargon explained",
      `Scheduled to ${andList([...CREATVID.publishTo])}`,
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "What's the money tip?",
    value:
      "60-second money tip for US viewers: the 401(k) match. If you earn $60,000 and your employer matches 50% of the first 6% you contribute, putting in $3,600 a year adds $1,800 from your employer, about $150 a month. Explain what a match is, show the math, mention that matches can vest over several years, and end with one step: find your plan's match formula in your benefits portal. Finance genre, Minimalist look, simple numbers, close with \"this isn't financial advice\".",
    ideas: [
      "The 2027 401(k) limit is $25,500: who it matters for",
      "The 50/30/20 budget on a $5,000 paycheck",
      "The minimum-payment box on your credit card statement",
      "Roth vs traditional IRA in 60 seconds",
    ],
  },
  studio: { voice: "Lily - Warm Story US", captions: "Bold box", music: "Corporate Pulse", spec: "9:16 · 60s" },
  faqLead: "What creators ask before starting a personal finance channel with AI.",
  samples: [
    {
      video: contentAssetUrl("niche/ai-finance/piggy-bank-pay-yourself-first-web.mp4"),
      poster: contentAssetUrl("niche/ai-finance/piggy-bank-pay-yourself-first.webp"),
      label: "Pay yourself first · 3D Character",
      sound: true,
    },
  ],
  hooks: {
    title: "Money hooks that open on a real number",
    lead: "Finance viewers scroll past advice and stop for a number they can check against their own life. Each of these opens on a dollar figure, a rule or a form the viewer already has, and every figure in them is current for 2026 and 2027.",
    items: [
      "If your job matches 401(k) contributions and you don't contribute, you're turning down part of your pay.",
      "The IRS just set the 2027 401(k) limit at $25,500. Here's who that actually matters for.",
      "Your credit card statement has a box that says how long paying only the minimum will take. Read it once.",
      "A $15 subscription is $180 a year. Here's how to find the ones you forgot about.",
      "Divide 72 by your interest rate. That's roughly how many years your money takes to double.",
      "The FDIC covers $250,000 per depositor, per bank, per ownership category. That last part is the one to know.",
      "On a $5,000 monthly take-home, the 50/30/20 rule says $2,500 for needs, $1,500 for wants and $1,000 for savings.",
      "A 3% raise on $60,000 is $1,800 a year. Before taxes, that's $150 a month.",
    ],
  },
  script: {
    title: "A 60-second finance script, beat by beat",
    lead: "This is the brief from the box above, written out in the shape the Finance genre uses: the costly mistake, the idea, one worked example, the catch, one step. The math is simple enough to check on a phone calculator, which is the point.",
    name: "The $1,800 you might be leaving at work",
    length: "60s · 9:16 · Moving Image, Minimalist",
    beats: [
      {
        time: "0–6s",
        label: "Hook",
        line: "If your job offers a 401(k) match and you're not contributing, you're turning down part of your pay.",
        visual: "A paycheck stub on a desk, one line item glowing and then fading out.",
      },
      {
        time: "6–16s",
        label: "The idea",
        line: "A match means your employer adds money to your 401(k) when you do. One formula you'll see: 50 cents for every dollar you put in, up to 6% of your salary.",
        visual: "Two coin stacks side by side, the second growing half as tall as the first.",
      },
      {
        time: "16–30s",
        label: "Worked example",
        line: "Say you earn $60,000. Six percent is $3,600 a year. Your employer adds half of that: $1,800. That's about $150 a month you only get by contributing.",
        visual: "Clean on-screen math: $60,000 × 6% = $3,600, then + $1,800 in gold.",
      },
      {
        time: "30–40s",
        label: "Why it matters",
        line: "That match doesn't depend on the stock market. It's a fixed part of your benefits, and it's yours once it vests.",
        visual: "A benefits booklet open to a page titled \"Employer match\".",
      },
      {
        time: "40–50s",
        label: "The catch",
        line: "Two catches. Many plans vest the match over a few years, so leaving early can cost you part of it. And the money is invested, so its value can go down as well as up.",
        visual: "A simple timeline with years 1 to 4, a progress bar filling up.",
      },
      {
        time: "50–60s",
        label: "One step",
        line: "Log in to your benefits portal, find your plan's match formula, and contribute at least enough to get all of it. This isn't financial advice; check your own plan.",
        visual: "A phone showing a benefits login screen, then a contribution slider moving to 6%.",
      },
    ],
  },
  settings: {
    title: "Best settings for finance videos",
    lead: "A finance video has one job: make a number make sense. These settings keep the numbers readable, the voice trustworthy and the script out of trouble.",
    items: [
      {
        label: "Format",
        value: "Moving Image, Low quality",
        why: `${n(COST_60.movingLow)} credits for 60 seconds. Finance visuals are simple on purpose (coins, a paycheck, a chart), so Low looks clean and leaves budget for a daily series. Moving Image is also where the Finance genre is available. Use Stock footage (${n(COST_60.stock)} credits) for real-world scenes like a grocery aisle or a car lot, where AI pictures would look staged.`,
      },
      {
        label: "Genre",
        value: "Finance",
        why: "It opens on a money outcome or a costly mistake, works one example with simple numbers, defines jargon in a few words and closes with one step and a short \"this isn't financial advice\". It's told never to promise returns or make get-rich claims. The Genre row shows for Moving Image and Animated AI Scenes.",
      },
      {
        label: "Look",
        value: "Minimalist, or 3D Animated",
        why: "Minimalist keeps the frame quiet so the numbers carry it, the look of a good explainer. 3D Animated suits a friendlier channel: piggy banks, wallets and coins with personality. Avoid photorealistic people for money stories: viewers assume a real person said it.",
      },
      {
        label: "Voice",
        value: "Lily - Warm Story US",
        why: "A soft, empathetic American read, made for finance explainers and reassurance: money stresses people out, and a calm voice keeps them watching. For investing and retirement topics, Jordan - Warm US adds authority. For money news, Jessica - Newsroom US.",
      },
      {
        label: "Captions",
        value: "Bold box",
        why: "Every word sits in its own solid box and the spoken one lights up, so \"$3,600\" stays readable over any background. Write numbers as digits in the brief; viewers check them against their own paycheck.",
      },
      {
        label: "Music",
        value: "Corporate Pulse",
        why: "A clean pluck pattern with a polished low end, written for explainers, and one of the tracks the Finance genre marks as Suggested. Keep music low: in a finance video the narration is the product.",
      },
    ],
  },
  subgenres: {
    title: "Six finance formats, and the setup for each",
    lead: "\"Finance\" covers a budgeting tip, a tax-limit update and a cosigning horror story. Each format holds viewers differently and needs a different CreatVid setup.",
    items: [
      {
        name: "The money-math explainer",
        what: "One concept and one worked example in dollars: a match, a raise after taxes, the true cost of a subscription. The script above is one. The viewer should be able to redo the math on their phone.",
        look: `Moving Image with Minimalist and the Finance genre, ${n(COST_60.movingLow)} credits for 60 seconds.`,
        hook: "A 3% raise on $60,000 is $1,800 a year. Before taxes, that's $150 a month.",
      },
      {
        name: "The talking money object",
        what: "A piggy bank, a wallet or an emergency-fund jar with a face gives one tip in its own voice, like the sample above. Characters make money advice feel less like a lecture, and become the face of a channel.",
        look: `3D Character, ${n(COST_60.characterHigh)} credits for 60 seconds at High; the character speaks your lines with lip-sync.`,
        hook: "I'm the jar you only remember when the car breaks down.",
      },
      {
        name: "The rule-change update",
        what: "New IRS limits, a new credit card rule, a tax deadline: what changed, who it affects and what to do. Put the date in the first line and only facts from the official announcement in the brief.",
        look: `Faceless with Stock footage and Jessica - Newsroom US, ${n(COST_60.stock)} credits for 60 seconds.`,
        hook: "On November 12, the IRS set the 2027 401(k) limit at $25,500.",
      },
      {
        name: "Myth vs math",
        what: "A money belief people repeat, checked with real numbers: carrying a credit card balance doesn't build your credit, and a bigger tax refund isn't a bonus, it's your own money back.",
        look: `Moving Image with 3D Animated and the Finance genre, ${n(COST_60.movingLow)} credits at Low.`,
        hook: "Your tax refund isn't free money. It's a loan you gave the government, at 0%.",
      },
      {
        name: "The money storytime",
        what: "A first-person money story: cosigning a loan, splitting rent, a friend who never paid back. Use it to teach one lesson at the end. Write it yourself or rewrite a public post fully, with no real names.",
        look: `Gameplay mode over Minecraft or Subway Surfer footage, ${n(COST_60.gameplay)} credits for 60 seconds.`,
        hook: "My roommate asked me to cosign his car loan. Here's why I said no.",
      },
      {
        name: "The presenter checklist",
        what: "An AI presenter reads a short checklist to camera: what to check before signing a car loan or a lease. Keep it to instructions, never a personal success story the presenter didn't live.",
        look: `UGC, ${n(COST_60.avatarHigh)} credits for 60 seconds at High.`,
        hook: "Three numbers to check before you sign any car loan: the APR, the term and the total cost.",
      },
    ],
  },
  craft: {
    title: "The rules that keep a finance channel trusted",
    lead: "Money is a topic where a wrong number costs the viewer real dollars, and platforms treat it that way. These rules are what separate a finance channel people trust from one that gets reported.",
    items: [
      {
        title: "Teach the idea, don't pick the investment",
        body: "Explain how a match, an IRA or APR works. Don't tell viewers to buy a specific stock or coin, or predict prices. Personalized investment advice is regulated work in the US, and \"buy this now\" videos are exactly what platforms' scam rules look for.",
      },
      {
        title: "No guarantees, no get-rich promises",
        body: "YouTube's scams policy names \"get rich quick\" schemes and exaggerated money promises. The Finance genre is told never to write them, but check your brief too: \"how I'd turn $1,000 into $10,000\" is a promise, even as a title.",
      },
      {
        title: "A disclaimer doesn't fix a wrong number",
        body: "The Finance genre ends each video with \"this isn't financial advice\", and that line sets expectations. It doesn't make a wrong figure right. CreatVid writes the script with an AI model, so check every number against the IRS, the CFPB or the plan's own documents before you post.",
      },
      {
        title: "Put the year on every limit",
        body: "Contribution limits, tax brackets and thresholds change every year. On November 12, 2026 the IRS raised the 401(k) limit to $25,500 for 2027 and left the IRA limit at $7,500. Say which year a number is for, so an evergreen video doesn't turn wrong in January.",
      },
      {
        title: "Disclose every affiliate link",
        body: "If a credit card, broker or budgeting app pays you for sign-ups, the FTC's Endorsement Guides require a clear disclosure. For video, the FTC says to put it in the video itself, not only in the description. Say it out loud and on screen.",
      },
      {
        title: "Never fake a real money expert",
        body: "Don't put words in a real investor's, banker's or celebrity's mouth, even as a joke. Deepfaked finance endorsements are a known scam format, and a video that looks like one gets removed. Use a character, a narrator or a presenter that's clearly your own.",
      },
    ],
  },
  faqs: [
    {
      q: "Can AI make personal finance videos?",
      a: "Yes. CreatVid writes the script from your brief with the Finance genre, records a narrator, makes a visual for every beat and adds captions and music, in 30, 60 or 90 seconds. You bring the topic and the numbers you've checked; read the script and watch the video before it's posted.",
    },
    {
      q: "Do finance videos pay more on YouTube?",
      a: `Long videos can: creator-reported US RPMs for personal finance run about $${financeRpm.low} to $${financeRpm.high} per 1,000 views, the top of most niche tables, though a study of channels from all countries found a much lower median. Shorts are paid from a shared pool, so the niche moves pay much less; top-country Shorts RPMs run about ${usd(shortsTop.low)} to ${usd(shortsTop.high)}. Use finance Shorts to build an audience for longer videos, a newsletter or affiliate links.`,
    },
    {
      q: "Do I need a disclaimer on finance videos?",
      a: "It's good practice, and CreatVid's Finance genre adds a short one at the end of each script. A disclaimer isn't a shield, though: it doesn't excuse a wrong number, and it doesn't replace the affiliate disclosure the FTC requires when you're paid for a recommendation.",
    },
    {
      q: "Can I make videos about stocks or crypto?",
      a: "You can explain how they work: what an index fund is, what a crypto wallet does, why fees matter. Stay away from buy and sell calls, price targets and promised returns. Those are what scam policies target, and personalized investment advice is regulated in the US.",
    },
    {
      q: "Will YouTube monetize an AI finance channel?",
      a: "It can, if the videos are original. YouTube demonetizes mass-produced, repetitive uploads, whoever made them. A channel that picks its own topics, checks its numbers and teaches something useful in each video is the opposite of that, but YouTube reviews channel by channel.",
    },
    {
      q: "How much does an AI finance video cost to make?",
      a: `A 60-second Moving Image video at Low costs ${n(COST_60.movingLow)} credits and a 30-second Stock video ${n(COST_30.stock)}. At that setting, the entry plan's monthly credits cover ${perMonth(COST_60.movingLow)} one-minute finance videos. The credit cost shows in the form before you render.`,
    },
  ],
  related: {
    blog: "how-much-does-youtube-pay-for-shorts",
    tool: "youtube-money-calculator",
    mode: "/faceless-videos",
    extra: {
      href: "/for/instagram-reels",
      kicker: "Platform",
      title: "AI Reels generator",
      body: "Money tips are the Reels people save. Settings for Instagram's 3:4 grid and caption band, posted on schedule.",
    },
  },
};
