// Content behind "How the TikTok Algorithm Works" (/blog/tiktok-algorithm).
// Quotes come from TikTok's own posts; dated product changes from TikTok's
// announcements as reported at the time. TikTok's newsroom and help center
// block automated fetching from some regions, so each quote was matched in
// at least two independent copies (TikTok's regional newsroom mirrors, a
// court filing, contemporaneous coverage). Checked 2026-10-27.
//
// Don't add a number TikTok hasn't published (test-batch sizes, completion
// thresholds, signal weights). Those go in TIKTOK_MYTHS, marked as unconfirmed.

export type SignalGroup = {
  id: "interactions" | "video" | "settings";
  name: string;
  /** TikTok's own list, quoted. */
  quote: string;
  weight: "Strongest" | "Describes the video" | "Lowest weight";
  /** What it means for a creator. */
  meaning: string;
};

export const SIGNAL_GROUPS: SignalGroup[] = [
  {
    id: "interactions",
    name: "User interactions",
    quote: "the videos you like or share, accounts you follow, comments you post, and content you create",
    weight: "Strongest",
    meaning: "How each viewer behaves, including how much of your video they watch. You can't touch this directly; you earn it with the video.",
  },
  {
    id: "video",
    name: "Video information",
    quote: "details like captions, sounds, and hashtags",
    weight: "Describes the video",
    meaning: "What your video is about. This is how TikTok knows who to try it on, so say the topic in the caption and on screen.",
  },
  {
    id: "settings",
    name: "Device and account settings",
    quote: "language preference, country setting, and device type",
    weight: "Lowest weight",
    meaning: "Mostly about the viewer, not you. TikTok gives these lower weight because people don't actively choose them as preferences.",
  },
];

/** TikTok's own example of a strong and a weak signal (2020). */
export const SIGNAL_EXAMPLE = {
  strong: "whether a user finishes watching a longer video from beginning to end",
  weak: "whether the video's viewer and creator are both in the same country",
};

export type TimelineEntry = { date: string; title: string; what: string; forCreators: string };

/** Changes to how For You works, as TikTok announced them. Newest last. */
export const TIKTOK_TIMELINE: TimelineEntry[] = [
  {
    date: "Jun 2020",
    title: "TikTok explains For You",
    what: "TikTok's newsroom post \"How TikTok recommends videos #ForYou\" names the three signal groups and says follower count isn't a direct factor.",
    forCreators: "Still the most detailed account TikTok has published, and the basis of this guide.",
  },
  {
    date: "Dec 2022",
    title: "\"Why this video\"",
    what: "A panel on For You videos shows viewers the main reasons a video was recommended to them.",
    forCreators: "The reasons it lists are all about the viewer: what they watched, followed and searched. Reach is decided on their side of the screen.",
  },
  {
    date: "Mar 2023",
    title: "Refresh your For You feed",
    what: "Viewers can reset recommendations and start as if they'd just signed up.",
    forCreators: "Some viewers will meet you with no history at all, which is when a clear topic matters most.",
  },
  {
    date: "Mar 2024",
    title: "Creator Search Insights",
    what: "Shows creators what people search for on TikTok, including \"content gap\" topics: searched often, covered by few videos.",
    forCreators: "Search is a second way in. A video that answers a real search can keep getting found after the feed moves on.",
  },
  {
    date: "2024",
    title: "Account-level For You limits",
    what: "Accounts that repeatedly post videos that break TikTok's For You feed standards can be made temporarily ineligible for For You as a whole.",
    forCreators: "One borderline video costs that video. A pattern of them can cost the account.",
  },
  {
    date: "Nov 2025",
    title: "An AI-content control in Manage Topics",
    what: "TikTok announced a control that lets viewers see less AI-generated content, alongside invisible watermarks and support for C2PA Content Credentials.",
    forCreators: "Viewers who turn AI content down may see less of yours if it's labeled or detected as AI. Original scripts and a real point of view matter more, not less.",
  },
  {
    date: "Jan 2026",
    title: "The US joint venture",
    what: "TikTok USDS Joint Venture LLC took over US operations and said it will \"retrain, test, and update the content recommendation algorithm on U.S. user data\" in Oracle's US cloud.",
    forCreators: "We found no published date or details for the retraining as of October 2026. The signals TikTok has described haven't been withdrawn.",
  },
];

export type Myth = { myth: string; verdict: "Not from TikTok" | "Half true" | "False"; truth: string };

export const TIKTOK_MYTHS: Myth[] = [
  {
    myth: "Your first 200 to 300 viewers decide everything.",
    verdict: "Not from TikTok",
    truth: "TikTok has never published a test-batch size. Early viewers' reactions are signals like any others; a video can find its audience days later.",
  },
  {
    myth: "You need a 70% completion rate to go viral.",
    verdict: "Not from TikTok",
    truth: "TikTok names finishing a longer video as a strong signal and publishes no threshold. Any exact percentage you read is someone's guess.",
  },
  {
    myth: "Big accounts get pushed; small ones don't.",
    verdict: "False",
    truth: "TikTok says follower count and past hits aren't direct factors. Bigger accounts get more views mainly because more people follow them.",
  },
  {
    myth: "One flop gets your account shadowbanned.",
    verdict: "False",
    truth: "A video that doesn't take off isn't a penalty. What TikTok does have is For You ineligibility for content that breaks its standards, shown in your analytics and open to appeal.",
  },
  {
    myth: "#fyp and #foryou push videos onto the For You feed.",
    verdict: "Not from TikTok",
    truth: "TikTok lists hashtags as information that describes a video. A tag every video uses describes nothing; tags that name your topic do.",
  },
  {
    myth: "Delete a flop and re-upload it for a second chance.",
    verdict: "Half true",
    truth: "TikTok says it doesn't recommend duplicated content or videos someone has already seen. A new edit with a better first second is a new video; the same file isn't.",
  },
  {
    myth: "Since the US deal, it's a whole new algorithm.",
    verdict: "Not from TikTok",
    truth: "The joint venture committed to retraining on US data. We found no published date or details, and claims of a sudden switch rest on anecdotes.",
  },
];

export type FeedRule = { title: string; quote: string; meaning: string };

/** What TikTok says it filters or spreads out, from the 2020 post. */
export const FEED_RULES: FeedRule[] = [
  {
    title: "Variety on purpose",
    quote: "your For You feed generally won't show two videos in a row made with the same sound or by the same creator",
    meaning: "A viewer who loved your last video won't necessarily get the next one straight after. Each video earns its own place.",
  },
  {
    title: "No repeats, no duplicates",
    quote: "We also don't recommend duplicated content, content you've already seen before, or any content that's considered spam.",
    meaning: "Reposting the same file, or someone else's, works against you. So does anything built to fake engagement.",
  },
];

export type Source = { label: string; href: string };

export const TIKTOK_ALGORITHM_SOURCES: Source[] = [
  { label: "TikTok Newsroom: How TikTok recommends videos #ForYou (Jun 18, 2020)", href: "https://newsroom.tiktok.com/en-us/how-tiktok-recommends-videos-for-you" },
  { label: "TikTok Newsroom: Learn why a video is recommended For You (Dec 20, 2022)", href: "https://newsroom.tiktok.com/en-us/learn-why-a-video-is-recommended-for-you" },
  { label: "TechCrunch: TikTok will let you choose how much AI-generated content you want to see (Nov 18, 2025)", href: "https://techcrunch.com/2025/11/18/tiktok-now-lets-you-choose-how-much-ai-generated-content-you-want-to-see/" },
  { label: "Social Media Today: TikTok confirms joint venture to comply with US law (Jan 2026)", href: "https://www.socialmediatoday.com/news/tiktok-confirms-joint-venture-to-comply-with-us-law/810318/" },
];
