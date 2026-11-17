// YouTube Partner Program rules for /blog/youtube-monetization-requirements.
// The thresholds themselves live in ./youtube-pay.ts (YPP) and
// ./shorts-pay.ts (THRESHOLDS), shared with T2 and T18, so no two pages can
// disagree; this file holds everything else the post states.
//
// Every line is copied from YouTube Help, checked 2026-11-17:
//  - 72851 "YouTube Partner Program overview & eligibility" (requirements,
//    qualified watch hours / Shorts views, apply steps, review, appeal and
//    re-apply periods, inactivity)
//  - 13429240 "Overview of the expanded YouTube Partner Program" (fan funding
//    tier, 3 uploads in 90 days)
//  - 12843009 "Changes to the YouTube Partner Program" (Feb 1, 2027: entry
//    thresholds for new creators, terms by Jan 31, 2027, Shorts Creator Pool
//    10M rule, activity rules)
//  - 12504220 "YouTube Shorts monetization policies" (views that don't earn)
// The August 10, 2026 announcement date is from Tubefilter and PPC Land.

import { YPP } from "./youtube-pay";

export const YPP_CHECKED = "2026-11-17";

/** "What you need to join" (72851), in YouTube's order. */
export const YPP_BASICS: { title: string; body: string }[] = [
  { title: "Follow the channel monetization policies", body: "The whole channel is reviewed against them, not just your latest video." },
  { title: "Live where YPP is available", body: "Your channel's country or region has to be on YouTube's list. The US, Canada, the UK and Australia all are." },
  { title: "No active Community Guidelines strikes", body: "With a strike on the channel you can apply once it expires." },
  { title: "2-Step Verification on your Google Account", body: "Turn it on in your Google Account security settings before you apply." },
  { title: "Advanced features access", body: "Usually unlocked by verifying the channel with a phone number. YouTube can also grant it from your channel history." },
  { title: "One active AdSense for YouTube account", body: "Linked to the channel. You can set it up during the application." },
];

/** What doesn't count toward the watch-hour bar (72851). */
export const WATCH_HOURS_EXCLUDED = [
  "Private videos",
  "Unlisted videos",
  "Deleted videos",
  "Ad campaigns",
  "YouTube Shorts",
  "Livestreams that are unlisted, deleted or not saved as a video",
];

/** What doesn't count toward Shorts views (72851) or earn from the Shorts pool (12504220). */
export const SHORTS_VIEWS_EXCLUDED = [
  "Private, unlisted and deleted Shorts",
  "Ad campaigns",
  "Image posts that appear in the Shorts feed",
];
export const SHORTS_NOT_EARNING = [
  "Non-original Shorts: unedited clips of movies or TV, reuploads of other creators' videos, compilations with nothing added",
  "Fake views from bots",
  "Views of Shorts that break the advertiser-friendly guidelines",
];

/** Applying, in YouTube Studio (72851). */
export const APPLY_STEPS: { title: string; body: string }[] = [
  { title: "Open Earn in YouTube Studio", body: "Sign in, open YouTube Studio from your profile picture and select Earn. Not eligible yet? Select Get notified and YouTube tells you when you are." },
  { title: "Accept the Base terms", body: "Select Apply now, then Start to review and accept the Partner Program terms." },
  { title: "Set up or link AdSense", body: "Select Start to create an AdSense for YouTube account, or link one you already have. One per channel." },
  { title: "Wait for the review", body: "Once the terms are accepted and AdSense is linked, the channel joins the review queue, handled in the order received. You'll see In progress under Get reviewed." },
];

export const REVIEW = {
  /** "typically in about 1 month" */
  typical: "about a month",
  appealDays: 21,
  reapplyDays: 30,
  reapplyLaterDays: 90,
  inactiveMonths: 6,
} as const;

/** February 1, 2027 (12843009). */
export const YPP_2027 = {
  announced: "2026-08-10",
  termsBy: "2027-01-31",
  date: YPP.changeDate,
  shortsViews: 20_000_000,
  /** Monthly Shorts Creator Pool earnings need this many qualified Shorts views over the last 90 days. */
  shortsPoolViews: 10_000_000,
  activity: {
    watchHours: 1_000,
    shortsViews: 1_000_000,
    longUploads: 2,
    shortsUploads: 5,
  },
} as const;

export const YPP_SOURCES = [
  { label: "YouTube Help: YouTube Partner Program overview & eligibility", href: "https://support.google.com/youtube/answer/72851?hl=en" },
  { label: "YouTube Help: Overview of the expanded YouTube Partner Program", href: "https://support.google.com/youtube/answer/13429240?hl=en" },
  { label: "YouTube Help: Changes to the YouTube Partner Program (February 2027)", href: "https://support.google.com/youtube/answer/12843009?hl=en" },
  { label: "YouTube Help: YouTube Shorts monetization policies", href: "https://support.google.com/youtube/answer/12504220?hl=en" },
  { label: "Tubefilter: YouTube's 2027 Partner Program changes (Aug 10, 2026)", href: "https://www.tubefilter.com/2026/08/10/youtube-partner-program-ad-eligibility-requirements-shorts/" },
  { label: "PPC Land: New YouTube creators face 8,000-hour bar from February 2027", href: "https://ppc.land/new-youtube-creators-face-8-000-hour-bar-for-ad-revenue-from-february-2027/" },
] as const;

/** Views a long video needs to earn `hours` of watch time at a given average view duration (minutes). */
export function viewsForHours(hours: number, avgViewMinutes: number): number {
  return Math.ceil((hours * 60) / avgViewMinutes);
}

/** Shorts views per day to reach `views` in 90 days. */
export function shortsPerDay(views: number): number {
  return Math.ceil(views / 90);
}
