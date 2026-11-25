import { CREATVID, andList } from "./competitors";
import { RATES_CHECKED as SHORTS_CHECKED, THRESHOLDS, SOURCES as SHORTS_SOURCES } from "./shorts-pay";
import { RATES_CHECKED as TIKTOK_CHECKED, RULES as TIKTOK_RULES, SOURCES as TIKTOK_SOURCES } from "./tiktok-pay";
import { MIDROLL_MIN_MINUTES, SOURCES as LONG_SOURCES } from "./youtube-pay";
import { YPP_CHECKED, YPP_SOURCES } from "./ypp";
import { SITE_URL } from "../seo/site";
import { n } from "./video-costs";

// Data behind /blog/how-to-make-money-with-ai-videos (B56). Platform
// thresholds are imported from the files the money calculators and the YPP
// post use (shorts-pay.ts, tiktok-pay.ts, ypp.ts), so this post can't
// disagree with them; their check dates are THRESHOLDS_CHECKED. The
// disclosure, Meta and tax rules were read on their primary pages on
// INCOME_CHECKED. No CreatVid per-video prices here (owner, 2026-11-21).
// B55 owns earnings per view and profit; this post owns "which routes exist,
// what each needs first, and the rules on each". Link, don't recompute.

export const INCOME_CHECKED = "2026-11-25";

/** When the imported platform thresholds were last checked against their sources. */
export const THRESHOLDS_CHECKED = { youtube: YPP_CHECKED, shorts: SHORTS_CHECKED, tiktok: TIKTOK_CHECKED };

const fan = THRESHOLDS.find((t) => t.id === "expanded")!;
const ads = THRESHOLDS.find((t) => t.id === "ads")!;
const ads2027 = THRESHOLDS.find((t) => t.id === "ads2027")!;

const m = (views: number): string => `${n(views / 1_000_000)} million`;

/** Exported for the post's prose and FAQs, so sentences match the blocks. */
export const BARS = {
  fanSubs: fan.subs,
  fanViews: fan.views90d,
  adsSubs: ads.subs,
  adsViews: ads.views90d,
  ads2027Views: ads2027.views90d,
  tiktokFollowers: TIKTOK_RULES.followers,
  tiktokViews: TIKTOK_RULES.views30d,
  tiktokAge: TIKTOK_RULES.minAge,
  tiktokSeconds: TIKTOK_RULES.minSeconds,
  tiktokPayoutMin: TIKTOK_RULES.payoutMin,
};

/** The same numbers as sentence text, for the MDX prose (imported there, never retyped). */
export const T = {
  fanSubs: n(fan.subs),
  fanViews: m(fan.views90d),
  adsSubs: n(ads.subs),
  adsViews: m(ads.views90d),
  ads2027Views: m(ads2027.views90d),
  tiktokFollowers: n(TIKTOK_RULES.followers),
  tiktokViews: n(TIKTOK_RULES.views30d),
  tiktokAge: String(TIKTOK_RULES.minAge),
  tiktokPayoutMin: `$${TIKTOK_RULES.payoutMin}`,
  /** Average views a day to clear each bar, rounded to the hundred / thousand. */
  tiktokPerDay: n(Math.round(TIKTOK_RULES.views30d / 30 / 100) * 100),
  adsPerDay: n(Math.round(ads.views90d / 90 / 1000) * 1000),
  midrollMinutes: String(MIDROLL_MIN_MINUTES),
  lengths: CREATVID.lengths,
  platforms: andList(CREATVID.publishTo),
};

export type IncomeRoute = {
  id: string;
  name: string;
  /** A few words on what the route needs first, for the cover and OG card. */
  tag: string;
  /** Who sends the money. */
  payer: string;
  /** What you need before the first dollar can arrive. */
  needs: string;
  /** How the money is worked out. */
  paid: string;
  /** The one rule that most often trips AI creators up on this route. */
  watch: string;
  /** Best-fitting CreatVid format, with the page that covers it. */
  fit: { label: string; href: string };
  /** True for routes that need no audience at all. */
  noAudience?: boolean;
};

/** Ordered by how much audience the route needs before it can pay. */
export const ROUTES: IncomeRoute[] = [
  {
    id: "client",
    name: "Make videos for businesses",
    tag: "No audience needed",
    payer: "A local business, an online store or an agency",
    needs: "No audience. Three or four sample videos in the client's industry",
    paid: "Per video or per monthly pack, on your invoice",
    watch: "An AI presenter can't claim to have used the product. The FTC's fake-reviews rule covers testimonials from people who don't exist.",
    fit: { label: "UGC with the client's product", href: "/videos/ai-video-ads" },
    noAudience: true,
  },
  {
    id: "own",
    name: "Sell your own product or service",
    tag: "No audience needed",
    payer: "Your customers",
    needs: "No audience. Something to sell: a shop, an app, a course, your services",
    paid: "Sales the videos bring in",
    watch: "Ads on Meta and TikTok follow each platform's own AI-label and ad rules, on top of the FTC's.",
    fit: { label: "Promo videos", href: "/videos/ai-promo-video" },
    noAudience: true,
  },
  {
    id: "affiliate",
    name: "Affiliate links",
    tag: "Viewers who trust you on one topic",
    payer: "The store or brand, through its affiliate program",
    needs: "Viewers who trust you on one topic. Each program sets its own entry rules",
    paid: "A commission on each sale through your link",
    watch: "Disclose the link in the video itself, not only in the description.",
    fit: { label: "Faceless finance, tech and kitchen explainers", href: "/videos/ai-finance" },
  },
  {
    id: "sponsor",
    name: "Sponsorships",
    tag: "A clear niche and steady views",
    payer: "A brand that wants your viewers",
    needs: "A clear niche and steady views. No platform sets a number; brands judge the fit",
    paid: "A fee per video or per series",
    watch: "On YouTube, select \"Yes, my video includes branded content\" under Paid promotion, and say it's an ad in the video too.",
    fit: { label: "A recurring 3D character or series", href: "/3d-character-videos" },
  },
  {
    id: "tiktok",
    name: "TikTok Creator Rewards",
    tag: `${n(TIKTOK_RULES.followers)} followers, ${n(TIKTOK_RULES.views30d)} views in 30 days`,
    payer: "TikTok",
    needs: `Age ${TIKTOK_RULES.minAge}+, ${n(TIKTOK_RULES.followers)} followers and ${n(TIKTOK_RULES.views30d)} views in the last 30 days`,
    paid: `Per qualified view, only on videos of ${TIKTOK_RULES.minSeconds / 60} minute or longer. Paid out from $${TIKTOK_RULES.payoutMin}`,
    watch: "TikTok asks creators to label realistic AI content. CreatVid switches TikTok's AI-generated label on for every post.",
    fit: { label: "90-second gameplay stories", href: "/gameplay-videos" },
  },
  {
    id: "facebook",
    name: "Facebook Content Monetization",
    tag: "By invitation or Creator Fast Track",
    payer: "Meta",
    needs: "An invitation (ask through your Professional Dashboard), or a big following elsewhere through Meta's Creator Fast Track",
    paid: "On how your videos perform, once you're in",
    watch: "Invite-only for most creators, so don't build a plan on it. Treat it as extra money for videos you already post.",
    fit: { label: "The same video, cross-posted", href: "/faceless-videos" },
  },
  {
    id: "youtube",
    name: "YouTube Shorts revenue",
    tag: `${n(ads.subs)} subscribers, ${m(ads.views90d)} views in 90 days`,
    payer: "YouTube, through the YouTube Partner Program",
    needs: `${n(fan.subs)} subscribers and ${m(fan.views90d)} Shorts views in 90 days for fan funding; ${n(ads.subs)} and ${m(ads.views90d)} for ads (${m(ads2027.views90d)} for new applicants from Feb 1, 2027)`,
    paid: "Memberships, Super Thanks and Shopping first, then a share of the Shorts ad pool",
    watch: "Mass-produced, repetitive uploads lose monetization, whoever made them. AI is allowed; a template with the words swapped isn't.",
    fit: { label: "Faceless Shorts", href: "/for/youtube-shorts" },
  },
];

/** Views a day an account needs, on average, to clear each platform's bar. */
export const DAILY_BARS: { label: string; note: string; perDay: number; gold?: boolean }[] = [
  { label: "TikTok Creator Rewards", note: `${n(TIKTOK_RULES.views30d)} views in 30 days, plus ${n(TIKTOK_RULES.followers)} followers`, perDay: TIKTOK_RULES.views30d / 30, gold: true },
  { label: "YouTube fan funding", note: `${m(fan.views90d)} Shorts views in 90 days, plus ${n(fan.subs)} subscribers`, perDay: fan.views90d / 90 },
  { label: "YouTube Shorts ads", note: `${m(ads.views90d)} Shorts views in 90 days, plus ${n(ads.subs)} subscribers`, perDay: ads.views90d / 90 },
  { label: "YouTube Shorts ads from Feb 1, 2027", note: `${m(ads2027.views90d)} Shorts views in 90 days, for new applicants`, perDay: ads2027.views90d / 90 },
];

export type Rule = { area: string; rule: string; source: { label: string; href: string } };

const FTC_INFLUENCERS = { label: "FTC: Disclosures 101 for Social Media Influencers", href: "https://www.ftc.gov/business-guidance/resources/disclosures-101-social-media-influencers" };
const FTC_REVIEWS = { label: "FTC: Final rule banning fake reviews and testimonials (Aug 14, 2024)", href: "https://www.ftc.gov/news-events/news/press-releases/2024/08/federal-trade-commission-announces-final-rule-banning-fake-reviews-testimonials" };
const YT_BRANDED = { label: "YouTube Help: Add branded content restrictions & disclosure labels", href: "https://support.google.com/youtube/answer/154235?hl=en" };
const YT_AI = { label: "YouTube Help: Disclosing use of GenAI content", href: "https://support.google.com/youtube/answer/14328491" };
const TIKTOK_AI = { label: "TechNode: TikTok launches a feature to label AI-created content (Sep 22, 2023)", href: "https://technode.com/2023/09/22/tiktok-launches-a-new-feature-to-label-ai-created-content/" };
const YT_REUPLOADS = { label: "YouTube Community: Shorts recommendations favor original content (Oct 1, 2026)", href: "https://support.google.com/youtube/thread/470890423" };
const META_FCM = { label: "Meta: Creator Fast Track and Facebook Content Monetization (Mar 18, 2026, updated Nov 13, 2026)", href: "https://about.fb.com/news/2026/03/creator-fast-track-grow-your-audience-earn-money-on-facebook/" };
const IRS_SE = { label: "IRS: Topic 554, Self-employment tax", href: "https://www.irs.gov/taxtopics/tc554" };
const IRS_1099K = { label: "IRS: Understanding your Form 1099-K", href: "https://www.irs.gov/businesses/understanding-your-form-1099-k" };
const IRS_ESTIMATED = { label: "IRS: Estimated taxes", href: "https://www.irs.gov/businesses/small-businesses-self-employed/estimated-taxes" };

/** US rules by route, each read on its primary page on INCOME_CHECKED. */
export const RULES: Rule[] = [
  {
    area: "Sponsors and free products",
    rule: "Disclose any financial, employment, personal or family relationship with a brand, including free or discounted products. In a video, the disclosure goes in the video, not only the description. \"Ad\" and \"sponsored\" work; \"sp\", \"spon\" and \"collab\" don't.",
    source: FTC_INFLUENCERS,
  },
  {
    area: "Sponsors on YouTube",
    rule: "Tell YouTube with the Paid promotion setting (\"Yes, my video includes branded content\"). It adds a disclosure label at the start of the video. The FTC says a platform's tool alone may not be enough, so say it in the video as well.",
    source: YT_BRANDED,
  },
  {
    area: "AI presenters in ads",
    rule: "The FTC's rule bans reviews and testimonials that pretend to come from someone who doesn't exist, such as AI-generated ones, or that misstate the reviewer's experience. Script AI presenters to show the product, never to vouch for it.",
    source: FTC_REVIEWS,
  },
  {
    area: "Realistic AI on YouTube",
    rule: "YouTube asks creators to disclose realistic altered or synthetic content. Every upload CreatVid schedules has that setting turned on.",
    source: YT_AI,
  },
  {
    area: "Realistic AI on TikTok",
    rule: "TikTok asks creators to label realistic AI-generated content. Every post CreatVid sends to TikTok goes out with the AI-generated label on.",
    source: TIKTOK_AI,
  },
  {
    area: "Facebook payouts",
    rule: "Facebook Content Monetization is invite-only. Creators can ask to join through the interest form in their Professional Dashboard; creators accepted into Meta's Creator Fast Track, for those with an established following on Instagram, TikTok or YouTube, get access straight away.",
    source: META_FCM,
  },
  {
    area: "Self-employment tax",
    rule: "Platform payouts, sponsor fees and client invoices are self-employment income. With net earnings of $400 or more you usually owe self-employment tax (12.4% Social Security plus 2.9% Medicare), worked out on Schedule SE.",
    source: IRS_SE,
  },
  {
    area: "Form 1099-K",
    rule: "Payment apps and marketplaces send a Form 1099-K over $20,000 in more than 200 transactions, but you report all income from selling goods or services, with or without one.",
    source: IRS_1099K,
  },
  {
    area: "Paying during the year",
    rule: "Nothing is withheld from payouts or invoices. If you expect to owe $1,000 or more when you file, you generally make estimated tax payments during the year.",
    source: IRS_ESTIMATED,
  },
];

export const INCOME_SOURCES: { label: string; href: string }[] = [
  ...YPP_SOURCES.slice(0, 2),
  SHORTS_SOURCES.monetization,
  SHORTS_SOURCES.ypp2027,
  TIKTOK_SOURCES.terms,
  META_FCM,
  FTC_INFLUENCERS,
  FTC_REVIEWS,
  YT_BRANDED,
  YT_AI,
  YT_REUPLOADS,
  LONG_SOURCES.midroll,
  TIKTOK_AI,
  IRS_SE,
  IRS_1099K,
  IRS_ESTIMATED,
  { label: "CreatVid Terms of Service: Ownership and commercial use", href: `${SITE_URL}/terms` },
];
