import { BARS as INCOME_BARS } from "./ai-video-income";
import { contentAssetUrl } from "./assets";
import { BEST_REDDIT_STORY } from "./best-lists";
import { CREATVID, YOUTUBE_VEO, andList } from "./competitors";
import { STARTER_PLAN, n } from "./video-costs";
import type { AuthorId } from "./authors";
import { dialogueWordBudget } from "../ai-film/timing";

// Registry of blog posts. Each entry's body lives in content/blog/<slug>.mdx;
// everything listed here (cards, metadata, JSON-LD, sitemap) is read without
// loading the MDX.

export type BlogCategory = "How-to" | "Comparisons" | "Ideas" | "Money" | "Stats";

export type BlogPost = {
  slug: string;
  title: string;
  /** Short label for nav lists (footer). */
  shortTitle: string;
  /** Meta description and card summary (~155 chars). */
  description: string;
  /** Longer standfirst under the H1. */
  dek: string;
  category: BlogCategory;
  keywords: string[];
  author: AuthorId;
  /** ISO dates (YYYY-MM-DD). */
  publishedAt: string;
  updatedAt: string;
  readingMinutes: number;
  /** Header media: a looping clip with its poster (absolute URLs, see ./assets.ts). */
  cover: { video: string; poster: string; alt: string };
  /** 1200x630 social preview, file name in tools-assets/og/ (see ./assets.ts). */
  ogImage: string;
  /** Tools this post embeds or points to. */
  tools: string[];
  /** Mode page the post sells. */
  modePath: string;
  faqs: { q: string; a: string }[];
  /** Closing call to action. Defaults to the gameplay one. */
  cta?: { title: string; lead: string; href: string };
};

const STARTER_PRICE = STARTER_PLAN.monthlyPrice;

/** "$1.46" */
function usd2(value: number): string {
  return `$${value.toFixed(2)}`;
}

/** A pick on the Reddit story list, for the FAQ answers that quote its numbers. */
function pick(slug: string): (typeof BEST_REDDIT_STORY.picks)[number] {
  const p = BEST_REDDIT_STORY.picks.find((x) => x.slug === slug);
  if (!p) throw new Error(`Unknown pick: ${slug}`);
  return p;
}

/** A Reddit-list pick's cost per video (every pick on that list has one). */
function perVideo(slug: string): string {
  const value = pick(slug).perVideo;
  if (!value) throw new Error(`No perVideo for ${slug}`);
  return value;
}

export const POSTS: BlogPost[] = [
  {
    slug: "audience-retention",
    title: "How to Increase Audience Retention (YouTube, TikTok, Reels)",
    shortTitle: "Audience retention",
    description:
      "How to increase audience retention: read the six shapes of a retention graph, find the second viewers leave, and fix the opening, middle or end. 2026.",
    dek: "Retention problems sit at a timestamp, not in a whole video. This guide shows where YouTube, TikTok and Instagram keep their retention numbers, the six shapes a retention graph takes, and the edit that fixes each part of a video, checked against each app's own pages on November 29, 2026.",
    category: "How-to",
    keywords: [
      "how to increase audience retention",
      "audience retention youtube",
      "improve watch time",
      "how to keep viewers watching",
      "good audience retention",
      "shorts retention",
    ],
    author: "author",
    publishedAt: "2026-11-29",
    updatedAt: "2026-11-29",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/audience-retention/cover.mp4"),
      poster: contentAssetUrl("blog/audience-retention/cover.webp"),
      alt: "Six retention graph shapes: cliff at the start, steady slide, sudden dip, bump upward, drop before the end and a Short that ends higher",
    },
    ogImage: "blog-audience-retention.jpg",
    tools: ["retention-calculator", "hook-generator", "words-to-minutes-calculator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "Why is my audience retention so low?",
        a: "Usually because of one part of the video, not all of it. Open the retention graph and find where the line breaks from its slope. An early cliff means the opening didn't match the title, thumbnail or feed; a dip in the middle means a slow stretch at that timestamp; a drop near the end means viewers sensed an outro. Fix that part first.",
      },
      {
        q: "Does audience retention affect the algorithm?",
        a: "Yes, as one signal among several. YouTube lists viewing behavior and satisfaction surveys among what feeds its recommendations, and TikTok has named watching a longer video to the end as a strong signal. Neither publishes a weight or a target, so treat retention as a sign of whether viewers liked the video rather than a score to game.",
      },
      {
        q: "Do longer videos get lower audience retention?",
        a: "As a percentage, almost always: there's more video to leave. That's why YouTube compares a video with your recent videos of similar length instead of with everything. A 12-minute video at 35% kept people for over four minutes, which a 60-second Short at 90% can't.",
      },
      {
        q: "Do replays and loops count in audience retention?",
        a: "They show up in the graph, not in YouTube's averages. YouTube counts a Shorts view every time one starts to play or replay, but works out average view duration and average percentage viewed from engaged views, which leave loops out. On the graph, parts people watched twice can push a segment above the video's view count, which is why a looping Short's line can climb at the end.",
      },
    ],
    cta: {
      title: "Test a new opening tonight",
      lead: `Give CreatVid a topic and get a finished video with script, AI voice, visuals for every scene and word-by-word captions, ready to schedule to ${andList(CREATVID.publishTo)}.`,
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "youtube-automation",
    title: "YouTube Automation: What It Is and Is It Legit? (2026)",
    shortTitle: "YouTube automation",
    description:
      "What YouTube automation really is, whether it's legit, which steps you can automate, the scams the FTC has sued over, and how to start a channel in 2026.",
    dek: "YouTube automation is a way of making videos, not a YouTube program, and it's allowed. This guide separates the four models people mean by it, marks which of the ten steps of a video can be handed to tools, and shows the income pitches the FTC has taken to court, read on their own pages on November 27, 2026.",
    category: "How-to",
    keywords: [
      "youtube automation",
      "what is youtube automation",
      "is youtube automation legit",
      "youtube automation channel",
      "does youtube automation work",
    ],
    author: "author",
    publishedAt: "2026-11-27",
    updatedAt: "2026-11-27",
    readingMinutes: 8,
    cover: {
      video: contentAssetUrl("blog/youtube-automation/cover.mp4"),
      poster: contentAssetUrl("blog/youtube-automation/cover.webp"),
      alt: "The ten steps of a YouTube video, marked as automate, AI assists or keep it yours",
    },
    ogImage: "blog-youtube-automation.jpg",
    tools: ["faceless-channel-ideas", "youtube-money-calculator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "Is YouTube automation allowed?",
        a: "Yes. YouTube's monetization policies allow automated tools and templates, as long as each final video shows a creative vision and gives viewers educational or entertainment value. What isn't allowed to earn is mass-produced, repetitive content and reused content, however it was made.",
      },
      {
        q: "Can you do YouTube automation with no money?",
        a: "Not really, and anyone who says otherwise is usually selling something. Freelancers cost money per video and AI tools cost a monthly subscription, while YouTube pays nothing until the channel joins the Partner Program. Budget for several months of production before the first payout.",
      },
      {
        q: "How long does it take for a YouTube automation channel to make money?",
        a: "There's no reliable timeline. A channel first has to reach the Partner Program thresholds, then pass a review of the whole channel, and only then earns per view. Some channels get there in a few months; many never do. Anyone guaranteeing a date or an income can't know it.",
      },
      {
        q: "Is a YouTube automation course worth it?",
        a: "Be careful with any course or service that promises income. In September 2024 the FTC sued three sellers of AI-powered online business programs over earnings claims that rarely came true. The skills themselves (niche research, scripting, editing, thumbnails) are taught for free in YouTube's own help pages and by plenty of working creators.",
      },
      {
        q: "Do you have to show your face for YouTube automation?",
        a: "No. Most automation channels are faceless: narration over stock footage, AI images, animated scenes or gameplay. YouTube pays faceless channels like any other, as long as the videos are original and not mass-produced.",
      },
    ],
    cta: {
      title: "Automate the production, keep the ideas",
      lead: `Describe a topic and CreatVid makes a finished video with script, AI voice, visuals, captions and music, ready to schedule to ${andList(CREATVID.publishTo)}.`,
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "fantasy-story-ideas",
    title: "40 Fantasy Story Ideas With Opening Lines (2026)",
    shortTitle: "Fantasy story ideas",
    description:
      "40 original fantasy story ideas in 8 lanes, from dark fantasy to cozy, each with an opening line and a twist, sized for a short film, a video or a novel.",
    dek: "Forty original fantasy premises, each built from an ordinary want, one impossible rule and the price of using it. Grouped by lane, with an opening line for every one, and a one-click way to turn any of them into a short film.",
    category: "Ideas",
    keywords: [
      "fantasy story ideas",
      "fantasy video ideas",
      "fantasy plot ideas",
      "short fantasy story ideas",
      "fantasy story prompts",
    ],
    author: "author",
    publishedAt: "2026-11-27",
    updatedAt: "2026-11-27",
    readingMinutes: 12,
    cover: {
      video: contentAssetUrl("blog/fantasy-story-ideas/cover.mp4"),
      poster: contentAssetUrl("blog/fantasy-story-ideas/cover.webp"),
      alt: "A fantasy premise in three parts: a want, one impossible rule and a cost, with example story ideas",
    },
    ogImage: "blog-fantasy-story-ideas.jpg",
    tools: ["short-film-script-generator", "ai-story-generator"],
    modePath: "/ai-film",
    faqs: [
      {
        q: "How do you come up with a fantasy story idea?",
        a: "Start with an ordinary want (keep a shop open, get home, win a rival's respect), add one impossible rule stated as a rule rather than a power, then decide what using that rule costs. If you can't name the cost, keep going: the cost is where the story is.",
      },
      {
        q: "What are the main types of fantasy stories?",
        a: "High fantasy quests, dark fantasy, creature and dragon stories, magic schools, urban fantasy, fairy-tale retellings, cozy fantasy and legends told as lore. Each holds readers or viewers with a different question, from whether the hero makes it to what the curse will cost.",
      },
      {
        q: "Can I use these fantasy story ideas for my own book or channel?",
        a: "Yes. Every premise on this page is original and built from shared fantasy staples, so you can write, film and publish your version. Change the names and the details to make it yours, and avoid borrowing named worlds or characters from existing books, shows and games.",
      },
      {
        q: "How do I turn a fantasy idea into a short video?",
        a: `Cut it down to the one scene where the impossible rule matters, keep it to two characters, write lines of about ${dialogueWordBudget(7)} words, and end on a reveal rather than a resolution. In CreatVid, Make this film opens AI Film with the scene and its first line filled in.`,
      },
    ],
    cta: {
      title: "Turn a fantasy idea into a short film",
      lead: "Describe the scene and CreatVid's AI Film plans the shots, keeps your characters consistent and has them speak their own lines, with the sound of the world around them.",
      href: "/dashboard/create/ai-film",
    },
  },
  {
    slug: "how-to-make-money-with-ai-videos",
    title: "How to Make Money With AI Videos (7 Ways, 2026)",
    shortTitle: "Make money with AI videos",
    description:
      "7 ways to make money with AI videos, from client work that needs no followers to YouTube and TikTok payouts, with what each needs first and the US rules.",
    dek: "Every route that pays for AI videos, ordered by how much audience it needs: client work and your own products first, then affiliate links and sponsors, then TikTok, Facebook and YouTube payouts. Each comes with its threshold, who pays, and the FTC, platform and IRS rules that apply in the US, read on their own pages on November 25, 2026.",
    category: "Money",
    keywords: [
      "how to make money with ai videos",
      "money making ai videos",
      "make money with ai videos",
      "can you make money with ai videos",
      "how to make money with ai video generator",
    ],
    author: "author",
    publishedAt: "2026-11-25",
    updatedAt: "2026-11-25",
    readingMinutes: 10,
    cover: {
      video: contentAssetUrl("blog/how-to-make-money-with-ai-videos/cover.mp4"),
      poster: contentAssetUrl("blog/how-to-make-money-with-ai-videos/cover.webp"),
      alt: "Seven ways to make money with AI videos, from client work and your own products, which need no audience, to TikTok, Facebook and YouTube payouts",
    },
    ogImage: "blog-how-to-make-money-with-ai-videos.jpg",
    tools: ["tiktok-money-calculator", "youtube-shorts-money-calculator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "How much money can you make with AI videos?",
        a: "There's no typical figure, because each route pays differently. Client work pays whatever you charge per video or per monthly pack. Affiliate links pay per sale and sponsors per video. YouTube and TikTok pay per view, but only after an account clears their bars, so most new AI channels earn nothing from platforms for their first months.",
      },
      {
        q: "What is the fastest way to make money with AI videos?",
        a: "Making videos for businesses. It needs no followers: a restaurant, a real estate agent or an online store pays for videos because it needs them every week. Make three or four samples for one kind of business, pitch ten of them, and sell a monthly pack rather than single videos.",
      },
      {
        q: "Can you make money with AI videos on YouTube?",
        a: `Yes, once the channel is in the YouTube Partner Program. Fan funding opens at ${n(INCOME_BARS.fanSubs)} subscribers and ${n(INCOME_BARS.fanViews / 1_000_000)} million Shorts views in 90 days; ad revenue needs ${n(INCOME_BARS.adsSubs)} subscribers and ${n(INCOME_BARS.adsViews / 1_000_000)} million, or ${n(INCOME_BARS.ads2027Views / 1_000_000)} million for new applicants from February 1, 2027. Repetitive, mass-produced uploads don't qualify, whoever made them.`,
      },
      {
        q: "Does TikTok pay for AI videos?",
        a: `Yes, through the Creator Rewards Program, if you're ${INCOME_BARS.tiktokAge} or older with ${n(INCOME_BARS.tiktokFollowers)} followers and ${n(INCOME_BARS.tiktokViews)} views in the last 30 days. It only pays for videos of at least ${INCOME_BARS.tiktokSeconds / 60} minute, so make AI videos for TikTok 90 seconds long, and label them as AI-generated.`,
      },
      {
        q: "Is it legal to sell AI-generated videos to clients?",
        a: "Yes, if the tool's license allows commercial use and the video doesn't break ad rules. CreatVid's terms let paid-plan users use their videos in client work and ads, even after the plan ends. In the US, don't script an AI presenter to claim they used a product: the FTC's fake-reviews rule covers testimonials from people who don't exist.",
      },
      {
        q: "Do you have to pay taxes on money from AI videos?",
        a: "Yes, in the US it's self-employment income. With $400 or more in net earnings you usually owe self-employment tax on top of income tax, and if you expect to owe $1,000 or more you generally pay estimated tax during the year. You report all of it, whether or not a platform sends you a 1099 form.",
      },
    ],
    cta: {
      title: "Make your first client sample today",
      lead: `Describe a local business or product, and CreatVid makes a finished short video with voice, visuals, music and captions, ready to show a client or schedule to ${andList(CREATVID.publishTo)}.`,
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "best-ai-video-generators-for-shorts",
    title: "Best AI Video Generators for YouTube Shorts (2026)",
    shortTitle: "Best AI video generators for Shorts",
    description:
      "The 5 best AI video generators for YouTube Shorts in 2026: CreatVid, YouTube's Veo 3 Fast, OpusClip, Revid and InVideo AI on formats, posting and price.",
    dek: "Five tools that make Shorts with AI, ranked for creators who post several times a week. They do very different jobs, from a free AI clip inside the Shorts camera to complete narrated videos posted for you, and every competitor fact was read from the tool's own pages on November 24, 2026.",
    category: "Comparisons",
    keywords: [
      "best ai video generator for youtube shorts",
      "best ai shorts generator",
      "best ai tool for youtube shorts",
      "best youtube shorts maker",
      "best app to make youtube shorts with ai",
    ],
    author: "author",
    publishedAt: "2026-11-24",
    updatedAt: "2026-11-24",
    readingMinutes: 8,
    cover: {
      video: contentAssetUrl("blog/best-ai-video-generators-for-shorts/cover.mp4"),
      poster: contentAssetUrl("blog/best-ai-video-generators-for-shorts/cover.webp"),
      alt: "The five best AI video generators for YouTube Shorts ranked: CreatVid first as the top pick, then YouTube's Veo 3 Fast, OpusClip, Revid and InVideo AI, each with what it does best",
    },
    ogImage: "blog-best-ai-video-generators-for-shorts.jpg",
    tools: ["youtube-shorts-script-generator", "youtube-shorts-title-generator", "hook-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "What is the best AI video generator for YouTube Shorts?",
        a: `CreatVid, for creators who want finished Shorts: it writes the script from one line, narrates and captions it in one of six formats, and schedules the video to ${andList(CREATVID.publishTo)} with YouTube's altered or synthetic content setting on. For a free AI clip inside the YouTube app, use the Shorts camera's Veo 3 Fast; for Shorts cut from long videos, OpusClip.`,
      },
      {
        q: "Is there a free AI video generator for YouTube Shorts?",
        a: `Yes: YouTube's Shorts camera includes a custom Veo 3 Fast model that makes ${YOUTUBE_VEO.resolution} clips with sound from a text idea, free, in the ${andList(YOUTUBE_VEO.countries)} at launch. OpusClip also has a free plan for clipping long videos, with watermarked caption templates. CreatVid has no free plan.`,
      },
      {
        q: "Can AI-generated Shorts be monetized?",
        a: "Yes, if they're original. YouTube's monetization rules target mass-produced, repetitive videos, not AI itself, and realistic AI footage should carry the altered or synthetic content disclosure. An original script, a consistent voice and a recognizable format keep a channel eligible.",
      },
      {
        q: "Which AI Shorts tool posts to YouTube automatically?",
        a: `CreatVid, Revid and OpusClip. CreatVid schedules each approved Short to ${andList(CREATVID.publishTo)} with YouTube's altered or synthetic content setting on; Revid publishes to YouTube, TikTok, Instagram and X; OpusClip uploads clips from its paid plans. With YouTube's Veo you post from the Shorts camera, and InVideo AI leaves the upload to you.`,
      },
    ],
    cta: {
      title: "Make your first Short",
      lead: `Type a one-line idea, pick a format, and schedule the finished Short to YouTube and ${CREATVID.publishTo.length - 1} more platforms.`,
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "best-ai-tools-for-tiktok",
    title: "Best AI Tools for TikTok Creators (2026, Ranked)",
    shortTitle: "Best AI tools for TikTok",
    description:
      "The 5 best AI tools for TikTok creators in 2026, ranked: CreatVid, CapCut, TikTok Symphony, OpusClip and Buffer on making, editing and posting TikToks.",
    dek: "Five AI tools TikTok creators actually use, ranked by how much of the path from idea to posted video each one covers: making it, editing it, clipping it from longer content and scheduling it. Competitor facts were read from each tool's own pages on November 24, 2026, through search where a site blocks automated reads.",
    category: "Comparisons",
    keywords: [
      "best ai tools for tiktok creators",
      "best ai tools for tiktok",
      "best ai apps for tiktok",
      "ai tools for tiktok videos",
      "best ai tiktok tools 2026",
    ],
    author: "author",
    publishedAt: "2026-11-24",
    updatedAt: "2026-11-24",
    readingMinutes: 8,
    cover: {
      video: contentAssetUrl("blog/best-ai-tools-for-tiktok/cover.mp4"),
      poster: contentAssetUrl("blog/best-ai-tools-for-tiktok/cover.webp"),
      alt: "The five best AI tools for TikTok creators ranked: CreatVid first as the top pick, then CapCut, TikTok Symphony Creative Studio, OpusClip and Buffer, each with what it does best",
    },
    ogImage: "blog-best-ai-tools-for-tiktok.jpg",
    tools: ["caption-generator", "hashtag-generator", "tiktok-money-calculator"],
    modePath: "/gameplay-videos",
    faqs: [
      {
        q: "What is the best AI tool for TikTok?",
        a: `CreatVid, for creators who want the whole video done: it writes, voices, captions and renders TikToks in six formats, then posts them with TikTok's AI-generated content label on, and can send the same video to ${andList(CREATVID.publishTo.filter((p) => p !== "TikTok"))}. CapCut is the best free editor, and OpusClip the best for clips from long videos.`,
      },
      {
        q: "Are there free AI tools for TikTok?",
        a: "Yes. CapCut's editor is free, with paid AI credits on Pro. TikTok Symphony Creative Studio is free for TikTok for Business accounts. OpusClip and Buffer have free plans, and CreatVid's free tools, like the caption and hashtag generators, need no sign-up. CreatVid's video plans start at a paid tier.",
      },
      {
        q: "Do I have to label AI videos on TikTok?",
        a: "TikTok asks creators to label content with realistic AI-generated people or scenes. Symphony labels everything it makes, and CreatVid sets TikTok's AI-generated content label on every post it publishes. With other tools, switch the AI-generated content setting on in TikTok's post screen.",
      },
      {
        q: "Can AI tools post to TikTok for me?",
        a: "CreatVid, OpusClip and Buffer can. CreatVid posts videos it made at the time you pick, OpusClip posts clips from its Starter plan, and Buffer auto-publishes videos that meet TikTok's requirements; posts that need a trending sound or an in-app effect still have to be finished in TikTok.",
      },
    ],
    cta: {
      title: "Make your first TikTok",
      lead: "Type a one-line idea, pick a format, and post the finished video to TikTok with the AI label set.",
      href: "/dashboard/create/gameplay",
    },
  },
  {
    slug: "how-much-do-faceless-youtube-channels-make",
    title: "How Much Do Faceless YouTube Channels Make? (2026 Math)",
    shortTitle: "Faceless YouTube channel earnings",
    description:
      "Faceless YouTube channels earn $64–$195 per million Shorts views or far more on long videos. What each video costs, and the views it takes to profit.",
    dek: "What a faceless channel earns per million views on Shorts, long videos and TikTok, what each video costs to make, and three channels worked out month by month, from the months that pay nothing to the ones that do. Every rate comes from the same data as our money calculators, and every cost from CreatVid's live rate card.",
    category: "Money",
    keywords: [
      "how much do faceless youtube channels make",
      "faceless youtube channel earnings",
      "faceless youtube channel income",
      "are faceless youtube channels profitable",
      "how much does a faceless youtube channel make per month",
      "faceless youtube shorts income",
    ],
    author: "author",
    publishedAt: "2026-11-23",
    updatedAt: "2026-11-23",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/how-much-do-faceless-youtube-channels-make/cover.mp4"),
      poster: contentAssetUrl("blog/how-much-do-faceless-youtube-channels-make/cover.webp"),
      alt: "What 1 million views pays a faceless channel: long finance videos, long entertainment videos, TikTok and YouTube Shorts, next to what a faceless Short costs to make",
    },
    ogImage: "blog-how-much-do-faceless-youtube-channels-make.jpg",
    tools: ["youtube-shorts-money-calculator", "youtube-money-calculator", "faceless-channel-ideas"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "How much do faceless YouTube channels make a month?",
        a: "Most make nothing, because they never reach the YouTube Partner Program. A monetized faceless Shorts channel with 4 million views a month from mostly US viewers earns roughly $255 to $780 from ads. A long-video channel with the same views can earn twenty to two hundred times more, depending on the niche and where viewers live.",
      },
      {
        q: "Are faceless YouTube channels still profitable in 2026?",
        a: "They can be, because AI has cut the cost of a video to around a dollar. A 30-second faceless Short costs about $1.25 to make in CreatVid and pays itself back after roughly 11,000 monetized views. What isn't profitable is the months before monetization, when views earn nothing, and repetitive videos YouTube won't pay for.",
      },
      {
        q: "How many views does a faceless channel need to make $1,000 a month?",
        a: "On Shorts with mostly US viewers, about 9 million views a month, at a typical $0.11 per 1,000 views. On long videos it's far fewer: about 40,000 views a month of finance videos with mostly US viewers at creator-reported rates, or around 435,000 at the $2.30 median across monetized channels of all kinds.",
      },
      {
        q: "Do faceless YouTube Shorts make money?",
        a: "Yes, once the channel is in the YouTube Partner Program: 1,000 subscribers and 10 million Shorts views in 90 days. Shorts are paid from a shared pool, about $0.06 to $0.20 per 1,000 views with mostly US viewers. They pay less per view than long videos, but they're faster and cheaper to make.",
      },
      {
        q: "Can YouTube demonetize a faceless channel?",
        a: "Yes, if the videos are mass-produced and repetitive, or reuse other people's content with nothing added. That's YouTube's inauthentic content policy, and it applies whether a face is on camera or not. Original scripts, a recognizable format and a different topic in every video keep a faceless channel eligible.",
      },
    ],
    cta: {
      title: "Make your first faceless Short for about a dollar",
      lead: "Type a topic, and CreatVid writes the script, adds a voiceover, visuals, music and captions, then posts to YouTube, TikTok, Instagram, Facebook and Threads on your schedule.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "best-ai-video-models",
    title: "Best AI Video Models for Shorts (2026, Ranked)",
    shortTitle: "Best AI video models",
    description:
      "The 6 best AI video models for Shorts in 2026, ranked: Seedance 2.0, Kling 4.0, Seedance 2.0 Fast, Wan 3, Grok Imagine and P-Video 2, with real clips.",
    dek: "Six text-to-video models ranked for the jobs short-form creators actually give them: a line spoken to camera, a product shot, an animal in motion, a scene no camera could film. Specs come from each model as CreatVid runs it, and the clips are real outputs, labeled with the model that made them.",
    category: "Comparisons",
    keywords: [
      "best ai video model",
      "best ai video model 2026",
      "best text to video ai",
      "seedance 2.0 vs kling 4.0",
      "best ai video model for shorts",
      "cheapest ai video model",
    ],
    author: "author",
    publishedAt: "2026-11-21",
    updatedAt: "2026-11-21",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/best-ai-video-models/cover.mp4"),
      poster: contentAssetUrl("blog/best-ai-video-models/cover.webp"),
      alt: "Six AI video models ranked: Seedance 2.0, Kling 4.0, Seedance 2.0 Fast, Wan 3, Grok Imagine and P-Video 2, each with what it does best",
    },
    ogImage: "blog-best-ai-video-models.jpg",
    tools: ["ai-video-prompt-generator"],
    modePath: "/ai-clip",
    faqs: [
      {
        q: "What is the best AI video model in 2026?",
        a: "For short-form, Seedance 2.0: it speaks a line written in quotes inside the shot, moves the camera well and keeps characters consistent. Kling 4.0 is the pick for realistic people, animals and physics, Wan 3 for sharp 1080p on a budget, and P-Video 2 for cheap, fast drafts.",
      },
      {
        q: "Which AI video model can make characters talk?",
        a: "Of the six here, Seedance 2.0 and Seedance 2.0 Fast speak dialogue written in quotes inside the shot, with lip-sync and the scene's own sound. All six make sound, but quoted dialogue is documented in CreatVid only for the two Seedance models.",
      },
      {
        q: "Is Seedance 2.0 better than Kling 4.0?",
        a: "For talking scenes and cinematic camera work, Seedance 2.0. For realistic people, animals, water and fast motion, Kling 4.0, which also takes a start frame, an end frame and reference images in the same clip. Seedance costs a little more per second.",
      },
      {
        q: "What's the cheapest AI video model?",
        a: "Of the six, P-Video 2 is the cheapest, followed by Wan 3 and Grok Imagine. Use P-Video 2 to test a prompt or a camera move, then render the keeper with Seedance 2.0 or Kling 4.0.",
      },
      {
        q: "Can I use all these models without separate subscriptions?",
        a: "Yes. CreatVid's AI Clip has all six in one place: pick the model per clip, set the length from 1 to 15 seconds, add a start frame or reference images where the model takes them, and schedule the result to five platforms.",
      },
    ],
    cta: {
      title: "Try every model in one place",
      lead: "Write one prompt and render it with Seedance 2.0, Kling 4.0, Wan 3, Grok Imagine or P-Video 2, from one CreatVid plan.",
      href: "/dashboard/create/ai-clip",
    },
  },
  {
    slug: "best-ai-ugc-video-generators",
    title: "Best AI UGC Video Generators (2026, Ranked)",
    shortTitle: "Best AI UGC video generators",
    description:
      "The 5 best AI UGC video generators in 2026, ranked: CreatVid, Arcads, MakeUGC, Creatify and HeyGen on product-in-hand ads, actors, price and posting.",
    dek: "Five tools that put an AI creator on camera to sell your product, ranked for creators and small brands running UGC-style ads on TikTok, Reels and Shorts. Every competitor fact was read from the tool's own pages on November 21, 2026, and each card says where a page couldn't be checked directly.",
    category: "Comparisons",
    keywords: [
      "best ai ugc video generator",
      "best ai ugc video generator for product ads",
      "ai ugc video generator with product in hand",
      "best ai ugc ad generator 2026",
      "arcads vs makeugc vs creatify",
      "best ai ugc app",
    ],
    author: "author",
    publishedAt: "2026-11-21",
    updatedAt: "2026-11-21",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/best-ai-ugc-video-generators/cover.mp4"),
      poster: contentAssetUrl("blog/best-ai-ugc-video-generators/cover.webp"),
      alt: "The five best AI UGC video generators ranked: CreatVid first as the top pick, then Arcads, MakeUGC, Creatify and HeyGen, each with what it does best",
    },
    ogImage: "blog-best-ai-ugc-video-generators.jpg",
    tools: ["hook-generator", "youtube-shorts-script-generator"],
    modePath: "/ugc-videos",
    faqs: [
      {
        q: "What is the best AI UGC video generator?",
        a: `CreatVid, for creators and small brands: an AI creator speaks your script lip-synced, holds your real product while 3D product shots cut in, and CreatVid schedules the ad to ${andList(CREATVID.publishTo)}. Arcads is the pick for performance teams that need a 1,000+ actor library, MakeUGC for product-in-hand ads in 4K.`,
      },
      {
        q: "Can an AI UGC creator hold my product?",
        a: "Yes, in CreatVid, Arcads and MakeUGC: you upload a product photo and the AI creator holds it on camera. CreatVid's creator can also set it down or stand beside it, and 3D shots of the product cut into the same video. Check the product's label and logo in every take before you post.",
      },
      {
        q: "Are AI UGC ads allowed on TikTok and Meta?",
        a: "Yes, with two conditions. Label realistic AI-generated people where the platform asks, and don't script the AI creator to claim they've used your product: an AI actor isn't a customer, so a first-person review is a fake testimonial under rules like the FTC's.",
      },
      {
        q: "Is there a free AI UGC video generator?",
        a: "Creatify and HeyGen both have free plans with watermarked exports. Arcads offers a 72-hour trial that needs a card and rolls into its Starter plan unless you cancel, and MakeUGC starts with a $1 trial. CreatVid has no free plan.",
      },
    ],
    cta: {
      title: "Make your first UGC ad",
      lead: "Write the script, pick an AI creator, upload your product photo, and schedule the ad to five platforms when it's ready.",
      href: "/dashboard/create/ugc",
    },
  },
  {
    slug: "how-to-make-an-ai-short-film",
    title: "How to Make an AI Short Film (Step by Step)",
    shortTitle: "How to make an AI short film",
    description:
      "How to make an AI short film: one scene with a turn, a script written as shots, a cast that stays the same, dialogue spoken in the shot, then the edit.",
    dek: "AI can't make a whole movie from one prompt, but it can make a very good 30 to 60 second film if you plan it like a director: one scene, a script written as shots, a cast described once, and lines sized to the shot. Here's the whole process, a full example script, and how to do it with separate tools or in one place.",
    category: "How-to",
    keywords: [
      "how to make an ai short film",
      "how to make an ai movie",
      "ai short film from script",
      "ai short film with consistent characters",
      "ai short film tutorial",
      "how to make a cinematic ai video",
    ],
    author: "author",
    publishedAt: "2026-11-21",
    updatedAt: "2026-11-21",
    readingMinutes: 10,
    cover: {
      video: contentAssetUrl("blog/how-to-make-an-ai-short-film/cover.mp4"),
      poster: contentAssetUrl("blog/how-to-make-an-ai-short-film/cover.webp"),
      alt: "An AI short film planned as a shot list: an establishing shot, two close-ups with lines and a reaction shot, with the seconds each one takes",
    },
    ogImage: "blog-how-to-make-an-ai-short-film.jpg",
    tools: ["short-film-script-generator", "ai-story-generator", "words-to-minutes-calculator"],
    modePath: "/ai-film",
    faqs: [
      {
        q: "Can AI make a whole short film from one prompt?",
        a: "Not a good one. Video models make clips of a few seconds to about 15 seconds, so a film is several shots that have to share a cast, a look and a story. Tools like CreatVid's AI Film plan those shots for you from one scene description, but the scene itself, and the line it ends on, should be yours.",
      },
      {
        q: "How long should an AI short film be?",
        a: "30 to 60 seconds for Shorts, TikTok and Reels: one scene, four to eight shots and one turn. That length holds a story without the characters drifting. For something longer, make it a series of short episodes with the same cast rather than one long film.",
      },
      {
        q: "How do you keep AI characters consistent between shots?",
        a: "Describe each character once, by color, shape, clothing and one detail, and reuse that exact wording in every shot. Add a reference image where the tool takes one, keep the same visual style, and generate the whole scene in one tool rather than mixing models shot by shot.",
      },
      {
        q: "Can AI characters speak dialogue in a short film?",
        a: "Yes. Models such as Seedance 2.0 speak a line written in quotes inside the shot, with lip-sync and the scene's own sound. Keep each line short enough for its shot: at a natural pace of about 150 words a minute, a 5-second shot fits roughly 12 words.",
      },
    ],
    cta: {
      title: "Make your first AI short film",
      lead: "Describe one scene and the line it ends on. CreatVid plans the shots, keeps the cast consistent and has the characters speak their lines with sound.",
      href: "/dashboard/create/ai-film",
    },
  },
  {
    slug: "best-faceless-video-generators",
    title: "Best Faceless Video Generators (2026, Ranked)",
    shortTitle: "Best faceless video generators",
    description:
      "The 6 best faceless video generators in 2026, ranked: CreatVid, Revid, InVideo AI, AutoShorts.ai, Faceless.video and Fliki on price, visuals and posting.",
    dek: "Six AI tools that turn a topic into a narrated, captioned video nobody has to appear in, ranked for creators posting Shorts, TikToks and Reels. Each competitor fact was copied from the tool's own site on November 21, 2026, with the cost of one video worked out for every plan that says what it makes.",
    category: "Comparisons",
    keywords: [
      "best faceless video generator",
      "best ai faceless video generator",
      "best faceless video generator 2026",
      "best faceless video generator for youtube shorts",
      "faceless video generator that posts automatically",
      "best ai faceless video generator for tiktok",
    ],
    author: "author",
    publishedAt: "2026-11-21",
    updatedAt: "2026-11-21",
    readingMinutes: 10,
    cover: {
      video: contentAssetUrl("blog/best-faceless-video-generators/cover.mp4"),
      poster: contentAssetUrl("blog/best-faceless-video-generators/cover.webp"),
      alt: "The six best faceless video generators ranked: CreatVid first as the top pick, then Revid, InVideo AI, AutoShorts.ai, Faceless.video and Fliki, each with what it does best",
    },
    ogImage: "blog-best-faceless-video-generators.jpg",
    tools: ["faceless-channel-ideas", "youtube-shorts-script-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "What is the best faceless video generator?",
        a: `CreatVid, for most Shorts and TikTok creators: it writes the script from a one-line brief, narrates it in ${CREATVID.voiceLanguages} languages, builds the visuals from stock footage, moving AI images or animated AI scenes, and schedules the video to ${andList(CREATVID.publishTo)}. AutoShorts.ai is the pick for one channel fully on autopilot, Fliki for a free plan.`,
      },
      {
        q: "Is there a free faceless video generator?",
        a: "Fliki has a free-forever plan with 3 credits a month, 720p exports and a watermark. Revid gives new accounts some free credits. AutoShorts.ai lists a free plan but marks it paused, and CreatVid, InVideo AI and Faceless.video show no free plan. For more than a test video a month, expect to pay.",
      },
      {
        q: "Which faceless video generator posts to YouTube and TikTok automatically?",
        a: `CreatVid schedules to ${andList(CREATVID.publishTo)}; Revid publishes to TikTok, Instagram, YouTube and X. AutoShorts.ai and Faceless.video post on autopilot to TikTok, YouTube or Instagram, one account per series. InVideo AI's pricing page doesn't mention direct posting.`,
      },
      {
        q: "Can you monetize videos from a faceless video generator?",
        a: "Yes, if the channel adds something of its own. YouTube pays faceless channels like any other, but its inauthentic content rules exclude mass-produced videos that only swap a keyword. Pick your own topics and angles, keep one narrator and style, and watch each video before it posts.",
      },
      {
        q: "How much does a faceless video cost to make?",
        a: `On each tool's entry plan: about ${usd2(20 / 15)} on Faceless.video and ${usd2(19 / 13)} on AutoShorts.ai at their posting pace, ${usd2(39 / 50)} to ${usd2(39 / 25)} per 30-second video on Revid by its own estimate, and ${usd2(STARTER_PRICE / CREATVID.starterVideos60)} per one-minute stock video on CreatVid, with the script and posting to five platforms included.`,
      },
    ],
    cta: {
      title: "Make your first faceless video",
      lead: "Type a one-line brief, pick stock, moving images or Animated AI Scenes and a narrator, and schedule it to five platforms when it's ready.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "ai-fruit-drama",
    title: "How to Make AI Fruit Drama Videos (2026 Guide)",
    shortTitle: "AI fruit drama videos",
    description:
      "Make AI fruit drama videos like Fruit Love Island: a cast sheet, the 30-second episode shape, 12 storylines, a full script, and how to post the series.",
    dek: "Strawberries cheating with eggplants, a banana breaking hearts in a reality-show villa: AI fruit soap operas took over TikTok in 2026. This guide covers the part most copycats skip, a cast that stays the same and episodes with one clear twist, plus a full script, twelve original storylines and how to post the series.",
    category: "How-to",
    keywords: [
      "ai fruit drama",
      "how to make ai fruit drama videos",
      "fruit love island ai",
      "cheating fruit ai video",
      "ai fruit drama generator",
      "ai fruit story video",
    ],
    author: "author",
    publishedAt: "2026-11-21",
    updatedAt: "2026-11-21",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/ai-fruit-drama/cover-v2.mp4"),
      poster: contentAssetUrl("blog/ai-fruit-drama/cover-v2.webp"),
      alt: "A fruit drama episode laid out as three beats, cold open, build and cliffhanger, next to a cast of four fruit characters",
    },
    ogImage: "blog-ai-fruit-drama.jpg",
    tools: ["ai-story-generator", "hook-generator"],
    modePath: "/ai-film",
    faqs: [
      {
        q: "What is the AI fruit drama trend?",
        a: "Short AI-generated soap operas starring fruit characters: affairs, breakups and Love Island-style villa drama, posted as numbered episodes. It started on TikTok in February 2026 with trombonechef's videos about a strawberry's affair with her eggplant boss, and AI.Cinema021's Fruit Love Island passed 3.3 million followers in about 10 days.",
      },
      {
        q: "What app do people use to make AI fruit videos?",
        a: "Any AI video tool that keeps characters consistent and can voice their lines. In CreatVid, AI Film turns a scene description into shots where the fruit characters speak their own lines with sound, in a 3D animated look, and Next episode continues the story with the same cast.",
      },
      {
        q: "How long should an AI fruit drama episode be?",
        a: "30 seconds suits most episodes: a 3-second cold open, one reveal, and a cliffhanger line. Use 60 seconds for a season premiere or finale with two reveals. Anything longer tends to drift, which is where the trend's choppy, nonsensical episodes come from.",
      },
      {
        q: "Can you make money from AI fruit drama videos?",
        a: "On YouTube Shorts, yes, if the stories and characters are your own and you post consistently. TikTok's Creator Rewards Program only counts videos longer than one minute, so 30- and 60-second episodes don't earn from it. Never copy another channel's characters or names.",
      },
    ],
    cta: {
      title: "Film your first episode",
      lead: "Describe the scene and your fruit cast, pick 3D animated and 30 seconds, and CreatVid voices every line. Next episode keeps the cast for Part 2.",
      href: "/dashboard/create/ai-film",
    },
  },
  {
    slug: "best-reddit-story-video-generators",
    title: "Best Reddit Story Video Generators (2026, Ranked)",
    shortTitle: "Best Reddit story video generators",
    description:
      "The 5 best Reddit story video generators in 2026, ranked: CreatVid, Revid, Crayo, Hooked and Zebracat compared on price, gameplay, voices and auto-posting.",
    dek: "Five tools that turn a story into a narrated, captioned gameplay video, ranked by what a story channel actually needs: a good story, gameplay that holds attention, a clear narrator, and a video that gets posted. Every competitor fact was copied from the tool's own site on November 21, 2026, with the cost of one video worked out for each.",
    category: "Comparisons",
    keywords: [
      "best reddit story video generator",
      "best reddit story video maker",
      "best reddit story video generator 2026",
      "ai reddit story video generator comparison",
      "best minecraft parkour video generator",
      "crayo vs revid",
    ],
    author: "author",
    publishedAt: "2026-11-21",
    updatedAt: "2026-11-21",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/best-reddit-story-video-generators/cover.mp4"),
      poster: contentAssetUrl("blog/best-reddit-story-video-generators/cover.webp"),
      alt: "The five best Reddit story video generators ranked: CreatVid first as the top pick, then Revid, Crayo, Hooked and Zebracat, each with what it does best",
    },
    ogImage: "blog-best-reddit-story-video-generators.jpg",
    tools: ["reddit-post-generator", "ai-story-generator"],
    modePath: "/gameplay-videos",
    faqs: [
      {
        q: "What is the best Reddit story video generator?",
        a: `CreatVid, for most story channels: it writes the story from a pasted post or a one-line premise, narrates it in ${CREATVID.voiceLanguages} languages, lays word-by-word captions over licensed gameplay, and schedules it to ${andList(CREATVID.publishTo)}. Crayo is the pick for a built-in Reddit intro card, Hooked for the most gameplay choices.`,
      },
      {
        q: "Is there a free Reddit story video generator?",
        a: "Not a full one. Of the five tools here, Revid gives new accounts some free credits and Zebracat lets you sign up with no card, but neither states an ongoing free plan. CreatVid, Crayo and Hooked list no free plan. The free route is editing by hand: free text to speech, auto captions, and gameplay footage you're allowed to use.",
      },
      {
        q: "Which Reddit story generator posts straight to TikTok?",
        a: `CreatVid, Revid, Hooked and Zebracat all list direct posting to TikTok, Instagram and YouTube. CreatVid adds Facebook and Threads, for ${CREATVID.publishTo.length} platforms; Revid adds X. Crayo lists no direct posting, so you download each video and upload it yourself.`,
      },
      {
        q: "Is it OK to use a real Reddit post if the tool fetches it for me?",
        a: "A tool fetching the post doesn't make it yours. Reading someone's post and comments word for word is what YouTube's reused content rules target, whichever app did the fetching. Use the post as a premise, then change the names, places and details and tell it in your own words.",
      },
      {
        q: "How much does one Reddit story video cost to make?",
        a: `On each tool's entry plan: ${perVideo("crayo").replace(/, since.*/, "")} on Crayo (quarterly price, with voiceover minutes as the limit), ${perVideo("revid").replace(/, from.*/, "")} on Revid by its own estimate, ${perVideo("creatvid").replace(/, .*/, "")} on CreatVid with writing and posting included, and ${perVideo("zebracat")} on Zebracat.`,
      },
    ],
    cta: {
      title: "Make your first story video",
      lead: "Paste a story or type a one-line premise, pick the gameplay and a narrator, and schedule it to five platforms when it's ready.",
      href: "/dashboard/create/gameplay",
    },
  },
  {
    slug: "youtube-monetization-requirements",
    title: "YouTube Monetization Requirements 2026 (and 2027)",
    shortTitle: "YouTube monetization requirements",
    description:
      "YouTube monetization requirements: 1,000 subscribers plus 4,000 watch hours or 10M Shorts views, what counts, how to apply, and the 2027 change.",
    dek: "Two tiers, two routes into each, six basics most guides skip, and a bar that doubles for new channels on February 1, 2027. Every requirement for the YouTube Partner Program, copied from YouTube's own help pages, with what counts toward each number, how long it really takes to qualify, and how to stay monetized once you're in.",
    category: "Money",
    keywords: [
      "youtube monetization requirements",
      "youtube partner program requirements",
      "how to get monetized on youtube",
      "how many subscribers to get paid on youtube",
      "youtube monetization requirements 2027",
      "ypp requirements",
    ],
    author: "author",
    publishedAt: "2026-11-17",
    updatedAt: "2026-11-17",
    readingMinutes: 10,
    cover: {
      video: contentAssetUrl("blog/youtube-monetization-requirements/cover.mp4"),
      poster: contentAssetUrl("blog/youtube-monetization-requirements/cover.webp"),
      alt: "The YouTube Partner Program bars: 500 subscribers for fan funding, 1,000 subscribers plus 4,000 watch hours or 10M Shorts views for ads, and 8,000 hours or 20M Shorts views for new creators from February 1, 2027",
    },
    ogImage: "blog-youtube-monetization-requirements.jpg",
    tools: ["youtube-money-calculator", "youtube-shorts-money-calculator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "How many subscribers do you need to get paid on YouTube?",
        a: "500 subscribers to earn from memberships, Super Chat, Super Thanks and Shopping, and 1,000 subscribers to earn from ads. Subscribers alone aren't enough: you also need watch hours on long videos or Shorts views, plus 3 public uploads in 90 days for the 500-subscriber tier.",
      },
      {
        q: "How many views do you need to get monetized on YouTube?",
        a: "For long videos there's no views target, only watch time: 4,000 public watch hours in 12 months, which is about 75,000 views of an 8-minute video watched for 40%. For Shorts it's 10 million views of public Shorts in the last 90 days, or 3 million for the fan funding tier.",
      },
      {
        q: "Do YouTube Shorts count toward the 4,000 watch hours?",
        a: "No. Watch time from Shorts in the Shorts feed never counts toward the 4,000-hour bar. Shorts have their own route instead: 10 million Shorts views in 90 days. Private, unlisted and deleted videos don't count toward watch hours either.",
      },
      {
        q: "How long does YouTube take to review a monetization application?",
        a: "About a month, YouTube says, though it can take longer when many channels apply at once or a channel needs more than one review. Applications are handled in the order they arrive, and dropping below the numbers while you wait doesn't count against you.",
      },
      {
        q: "Will I lose monetization in 2027 if I'm already in the Partner Program?",
        a: "No. The higher 8,000-hour and 20-million-view bars only apply to new creators from February 1, 2027. But you need to accept the updated terms in YouTube Studio by January 31, 2027 to keep earning, and Shorts ad earnings will need 10 million Shorts views over the last 90 days each month.",
      },
    ],
    cta: {
      title: "Post often enough to stay active",
      lead: "Turn a topic into a scripted, voiced, captioned video in minutes, and schedule it to YouTube, TikTok, Instagram, Facebook and Threads.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "horizontal-to-vertical-video",
    title: "How to Convert Horizontal Video to Vertical",
    shortTitle: "Horizontal video to vertical",
    description:
      "How to convert horizontal video to vertical (16:9 to 9:16): crop, reframe, fit or stack, with steps for CapCut, Premiere, Final Cut, Resolve and ffmpeg.",
    dek: "Turning a 16:9 video into a 9:16 one always throws away about two-thirds of something. The skill is choosing which two-thirds. Here are the five ways to do it, what each one costs, which suits your kind of video, and the exact steps in five editors, including free ffmpeg commands we tested.",
    category: "How-to",
    keywords: [
      "how to convert horizontal video to vertical",
      "horizontal to vertical video",
      "convert 16:9 to 9:16",
      "landscape to portrait video",
      "how to make a video vertical",
      "turn youtube video into short",
    ],
    author: "author",
    publishedAt: "2026-11-17",
    updatedAt: "2026-11-17",
    readingMinutes: 11,
    cover: {
      video: contentAssetUrl("blog/horizontal-to-vertical-video/cover.mp4"),
      poster: contentAssetUrl("blog/horizontal-to-vertical-video/cover.webp"),
      alt: "A 1920 by 1080 shot with the 9:16 window a crop keeps, panning across the frame, next to a phone showing what the window sees",
    },
    ogImage: "blog-horizontal-to-vertical-video.jpg",
    tools: ["aspect-ratio-calculator", "safe-zone-checker", "hook-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "Can I convert a horizontal video to vertical without cropping?",
        a: "Yes, by fitting it: the whole 16:9 picture sits across the middle of a 9:16 frame, with black bars or a blurred copy of the video above and below. Nothing is cut, but the picture fills only about a third of the screen, so faces and text get small.",
      },
      {
        q: "Does converting a video to vertical lower the quality?",
        a: "Cropping does if the footage is 1080p. The 9:16 window is 608 × 1080 pixels and has to be enlarged 1.78 times to fill 1080 × 1920, which looks softer. From 4K footage the window is 1216 × 2160 and is shrunk instead, so it stays sharp.",
      },
      {
        q: "What's the best free way to convert horizontal video to vertical?",
        a: "CapCut's free plan for manual cropping and keyframed panning, DaVinci Resolve's free version for a vertical timeline with manual reframing, or ffmpeg for one-command crops on any computer. Automatic subject tracking is a paid feature in CapCut, Premiere Pro, Final Cut Pro and Resolve Studio.",
      },
      {
        q: "How do I turn a YouTube video into a Short?",
        a: "In the YouTube app, open one of your public videos, tap Remix, then Edit into a Short, and pick a section of up to 60 seconds. For more control, cut the clip in an editor, reframe it to 9:16 and upload it as a vertical video of up to three minutes.",
      },
    ],
    cta: {
      title: "Make it vertical from the start",
      lead: "Give CreatVid a topic and get a scripted, voiced video with word-by-word captions, rendered at 9:16, 16:9 or 1:1, so nothing gets cropped away.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "how-to-make-ai-videos",
    title: "How to Make AI Videos: Every Kind, Step by Step",
    shortTitle: "How to make AI videos",
    description:
      "How to make AI videos in 2026: pick the right kind first, then write the script or prompt, make the visuals, add voice, caption and post. With real costs.",
    dek: "Most guides start with a list of tools. This one starts with the decision that matters more: which of the six kinds of AI video you're making. Then it walks through the script, the prompt, the visuals, the voice and the export, with the mistakes that make AI video look fake and what each kind really costs.",
    category: "How-to",
    keywords: [
      "how to make ai videos",
      "how to make ai video",
      "how to create ai videos",
      "make ai videos",
      "ai video tutorial",
      "how to make an ai video for youtube",
    ],
    author: "author",
    publishedAt: "2026-11-12",
    updatedAt: "2026-11-12",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/how-to-make-ai-videos/cover.mp4"),
      poster: contentAssetUrl("blog/how-to-make-ai-videos/cover.webp"),
      alt: "A phone playing real CreatVid renders of each kind of AI video, next to the six kinds: narrated faceless, AI presenter, 3D character, story over gameplay, AI film and AI clip",
    },
    ogImage: "blog-how-to-make-ai-videos.jpg",
    tools: ["ai-video-prompt-generator", "youtube-shorts-script-generator", "hook-generator", "words-to-minutes-calculator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "Can I make AI videos for free?",
        a: "You can make parts of one for free: scripts, hooks and prompts with free tools, and short clips on most video models' free tiers, which usually cap length or add a watermark. A finished video with narration, scenes, captions and music generally needs a paid tool or several free ones stitched together in an editor.",
      },
      {
        q: "How long does it take to make an AI video?",
        a: "Writing the idea and script takes the longest, often 10 to 20 minutes for a good one-minute Short. Generating a narrated video with scenes, voice and captions takes minutes in an all-in-one tool. Building the same video by hand across a chatbot, an image model, a voice tool and an editor usually takes an hour or more.",
      },
      {
        q: "Can you make money with AI videos?",
        a: "Yes, as long as the videos are original and each one is clearly different. YouTube's rules target mass-produced, repetitive content, not AI itself. Channels get turned down when every video is the same template with the words swapped, or when they reuse other people's stories or footage.",
      },
      {
        q: "What's the best AI video generator for beginners?",
        a: "The one built for the kind of video you're making. For a faceless channel, a tool that goes from a topic to a narrated, captioned video in one step is the easiest start. For single cinematic shots, a model like Seedance 2.0 or Kling 4.0 with a well-structured prompt.",
      },
    ],
    cta: {
      title: "Make your first AI video",
      lead: "Type a topic or paste a script, pick a voice and a look, and CreatVid writes, generates, narrates and captions it.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "reddit-story-ideas",
    title: "48 Reddit Story Ideas for TikTok & Shorts (Original)",
    shortTitle: "Reddit story ideas",
    description:
      "48 original Reddit story ideas for TikTok and Shorts: AITA, petty revenge, entitled people, TIFU and more, each with an opening line and best gameplay.",
    dek: "Most lists tell you to copy posts from Reddit, which is the quickest way to get a story channel demonetized. These 48 premises are original, written in the formats viewers binge, and each comes with an opening line and the gameplay that suits it. One click turns any of them into a video.",
    category: "Ideas",
    keywords: [
      "reddit story ideas",
      "reddit story ideas for tiktok",
      "aita story ideas",
      "reddit stories for tiktok",
      "reddit story video ideas",
      "petty revenge story ideas",
    ],
    author: "author",
    publishedAt: "2026-11-10",
    updatedAt: "2026-11-10",
    readingMinutes: 10,
    cover: {
      video: contentAssetUrl("blog/reddit-story-ideas/cover.mp4"),
      poster: contentAssetUrl("blog/reddit-story-ideas/cover.webp"),
      alt: "Reddit-style story cards for AITA, petty revenge, TIFU and confession stories, each with an opening line, next to the title 48 Reddit story ideas",
    },
    ogImage: "blog-reddit-story-ideas.jpg",
    tools: ["reddit-post-generator", "hook-generator", "ai-story-generator"],
    modePath: "/gameplay-videos",
    faqs: [
      {
        q: "Can I use real Reddit stories for my videos?",
        a: "Only as a starting point. A post belongs to the person who wrote it, and channels that read other people's posts word for word are what YouTube's reused content rules target. Change the names, place and details and write it in your own words, or use an original premise like the 48 in this list.",
      },
      {
        q: "What Reddit stories get the most views?",
        a: "Stories that give viewers something to judge: AITA, petty revenge and entitled-people stories, where the comments argue about who was wrong. Relationship stories hold attention longest and work well as two parts. Whatever the format, the first sentence has to state the conflict.",
      },
      {
        q: "How long should a Reddit story video be?",
        a: "45 to 60 seconds suits most AITA and revenge stories, about 110 to 150 spoken words. Short entitled-people and TIFU stories work at 30 to 45 seconds. If a story needs more than 90 seconds, split it into Part 1 and Part 2, with Part 1 ending just before the reveal.",
      },
      {
        q: "What gameplay works best for Reddit stories?",
        a: "Fast, steady gameplay that never competes with the narration: Subway Surfer for drama and AITA, Minecraft parkour for longer stories and workplace drama, GTA 5 for revenge plots. Keep one game per series so viewers recognize your channel.",
      },
    ],
    cta: {
      title: "Turn a story idea into a video",
      lead: "Type a one-line premise, pick the gameplay and a narrator, and CreatVid writes, narrates and captions the story.",
      href: "/dashboard/create/gameplay",
    },
  },
  {
    slug: "how-to-make-talking-object-videos",
    title: "How to Make Talking Object Videos With AI",
    shortTitle: "Talking object videos",
    description:
      "Make talking object videos people finish: pick an object with a complaint, write a 5-beat bit, then design and voice it. Full 30-second script included.",
    dek: "Most tutorials start with which AI tool to use. That's the easy part. This guide starts with what decides whether anyone watches: an object with a point of view and a bit with a punchline. Then it covers the character description, the voice and keeping one character across a series.",
    category: "How-to",
    keywords: [
      "how to make talking object videos",
      "talking object videos",
      "talking fruit videos",
      "ai talking object video",
      "talking food videos ai",
    ],
    author: "author",
    publishedAt: "2026-11-08",
    updatedAt: "2026-11-08",
    readingMinutes: 8,
    cover: {
      video: contentAssetUrl("blog/talking-object-videos/cover.mp4"),
      poster: contentAssetUrl("blog/talking-object-videos/cover.webp"),
      alt: "Three 3D talking objects made in CreatVid, a piggy bank, a cactus and an avocado, each speaking with captions, next to the five beats of a talking object bit",
    },
    ogImage: "blog-how-to-make-talking-object-videos.jpg",
    tools: ["hook-generator", "words-to-minutes-calculator", "youtube-shorts-script-generator"],
    modePath: "/3d-character-videos",
    faqs: [
      {
        q: "What app makes talking fruit and object videos?",
        a: "Any tool that turns a character description and a script into a lip-synced talking clip. Many creators chain an image model, a voice tool, a lip-sync model and an editor. CreatVid's 3D character mode does the character, voice, lip-sync, captions and music in one step from a description and a script.",
      },
      {
        q: "How long should a talking object video be?",
        a: "30 seconds suits most bits: about 74 spoken words at a typical Shorts pace, enough for a hook, a complaint, one example, a tip and a punchline. Go to 60 seconds only when the object is teaching several steps. If the punchline arrives after people have swiped, the video is too long.",
      },
      {
        q: "How do I keep the same talking object in every video?",
        a: "Save one character description and reuse it word for word, changing only the setting. Fix one color, one accessory and one expression, and use the same voice every time. AI recreates the character on each video, so small details can drift, but a fixed description and voice keep a series recognizable.",
      },
      {
        q: "What objects work best for talking object videos?",
        a: "Objects that see something about the viewer's life: an alarm clock, a piggy bank, a phone battery, a fridge or gym gear. Food that people misunderstand works too, like an avocado or sunscreen. If you can say in one sentence what annoys the object, it can carry a video.",
      },
    ],
    cta: {
      title: "Give your object a voice",
      lead: "Paste the bit, describe the object, and CreatVid animates it speaking with lip-sync, captions and music.",
      href: "/dashboard/create/3d-character",
    },
  },
  {
    slug: "would-you-rather-questions",
    title: "120 Would You Rather Questions, Sorted by Mood",
    shortTitle: "Would you rather questions",
    description:
      "120 original would you rather questions in ten lists: funny, hard, deep, kids, teens, couples, food, superpowers, work and travel. Each one balanced.",
    dek: "Most lists pad out to 500 questions, and half of them have an obvious answer. We wrote 120 and checked each one against four tests: both sides pull, the stakes match, you can picture it, and picking says something about you. Then we fixed five classic weak questions to show how.",
    category: "Ideas",
    keywords: [
      "would you rather questions",
      "funny would you rather questions",
      "would you rather questions for kids",
      "hard would you rather questions",
      "deep would you rather questions",
      "would you rather questions for couples",
      "would you rather questions for work",
    ],
    author: "author",
    publishedAt: "2026-10-30",
    updatedAt: "2026-10-30",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/would-you-rather-questions/cover.mp4"),
      poster: contentAssetUrl("blog/would-you-rather-questions/cover.webp"),
      alt: "A red and blue would you rather card cycling through three questions from the post, from pet geese to superpowers with a catch",
    },
    ogImage: "blog-would-you-rather-questions.jpg",
    tools: ["would-you-rather-generator", "hook-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "What makes a good would you rather question?",
        a: "Two options that pull about equally hard, so a group splits instead of agreeing. Match the size of the stakes, make each option easy to picture, and give each side a reason someone would defend it. If you can guess what nearly everyone will pick, the question needs another cost on the winning side.",
      },
      {
        q: "What are some funny would you rather questions?",
        a: "Silly, harmless ones that are easy to picture: would you rather narrate everything you do in a sports-commentator voice, or hear dramatic movie music every time you walk into a room? Would you rather be followed everywhere by a mariachi band, or by one very serious bagpipe player? There are ten more in the funny list above.",
      },
      {
        q: "What are good would you rather questions for kids?",
        a: "Big, imaginative choices with nothing scary in them, like having a dragon as a pet or being a dragon for a day, or living in a treehouse or a submarine. Questions about animals, food, school and superpowers work from about age five. Let younger kids point to their answer, then ask what they'd do first.",
      },
      {
        q: "How do you play would you rather?",
        a: "One person reads a question with two options, and everyone picks one at the same moment, on a count of three. Then each side gets a sentence to explain its choice before the next question. Variations include scoring a point for being on the smaller side, or keeping the winning option as half of the next question.",
      },
      {
        q: "What is the hardest would you rather question?",
        a: "The hardest ones trade two things people value, so neither answer feels safe: would you rather have unlimited money but no close friends, or amazing friends but always just scrape by? Or forget everything you learned in the last five years, or forget your five happiest memories? There's no single hardest; the best ones split the room you're in.",
      },
    ],
    cta: {
      title: "Turn a round into a Short",
      lead: "Paste five questions. CreatVid writes the round, voices it, shows a scene for every option and times captions to each word.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "short-form-video-statistics",
    title: "Short-Form Video Statistics 2026, All Sourced",
    shortTitle: "Short-form video statistics",
    description:
      "Shorts get 200 billion daily views and 37% of US adults use TikTok. The 2026 short-form video statistics, each from its primary source, dated and citable.",
    dek: "Most statistics pages copy each other. We traced every number back to the company that published it or the study that measured it, dated it, and left out the popular figures we couldn't verify. Each card has a copy button with the figure, its source and the date.",
    category: "Stats",
    keywords: [
      "short form video statistics",
      "short form video statistics 2026",
      "youtube shorts statistics",
      "tiktok statistics",
      "instagram reels statistics",
      "short form video stats",
    ],
    author: "author",
    publishedAt: "2026-10-29",
    updatedAt: "2026-10-29",
    readingMinutes: 7,
    cover: {
      video: contentAssetUrl("blog/short-form-video-statistics/cover.mp4"),
      poster: contentAssetUrl("blog/short-form-video-statistics/cover.webp"),
      alt: "Four short-form video statistics counting up on dark cards: 200 billion daily Shorts views, 3 billion Instagram users, 37% of US adults on TikTok and Reels watch time up 30%",
    },
    ogImage: "blog-short-form-video-statistics.jpg",
    tools: ["youtube-shorts-money-calculator", "engagement-rate-calculator", "tiktok-money-calculator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "How many views do YouTube Shorts get a day?",
        a: "YouTube Shorts average 200 billion views a day, according to YouTube's CEO Neal Mohan in January 2026. Since March 31, 2025 every start or replay counts as a view, so totals from before that date aren't directly comparable.",
      },
      {
        q: "What percentage of adults use TikTok?",
        a: "37% of US adults used TikTok in 2025, up from 21% in 2021, according to Pew Research Center. About a quarter of US adults use it daily, and roughly half of 18 to 29-year-olds do.",
      },
      {
        q: "Is short-form video still growing in 2026?",
        a: "Yes. Meta reported that Instagram Reels watch time in the US grew more than 30% year over year in late 2025, and YouTube reported Shorts averaging 200 billion daily views in January 2026.",
      },
      {
        q: "Which short-form platform pays creators the most?",
        a: "Per view, TikTok's Creator Rewards Program pays a typical $0.85 per 1,000 qualified US views on videos over a minute, against about $0.10 to $0.32 per 1,000 for US Shorts views. Both are creator-reported estimates; neither company publishes a rate.",
      },
    ],
    cta: {
      title: "Turn the numbers into Shorts",
      lead: "Type a topic and CreatVid writes, narrates, captions and renders it in 9:16, then schedules it to YouTube, TikTok, Instagram, Facebook or Threads.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "youtube-thumbnail-size",
    title: "YouTube Thumbnail Size 2026: Videos, Shorts & 4K",
    shortTitle: "YouTube thumbnail size",
    description:
      "YouTube thumbnails are now 3840 × 2160 and up to 50 MB. The 2026 sizes for videos, Shorts and podcasts, the 4:5 rule and how to read your CTR.",
    dek: "Most thumbnail guides still say 1280 × 720 and 2 MB. YouTube changed both, added custom thumbnails for Shorts, and quietly swaps the thumbnail on some vertical videos. We went through YouTube's own help pages to get every number right, then looked at the size that matters most: the one viewers actually see.",
    category: "How-to",
    keywords: [
      "youtube thumbnail size",
      "youtube thumbnail dimensions",
      "youtube shorts thumbnail size",
      "youtube thumbnail file size limit",
      "youtube thumbnail aspect ratio",
      "youtube thumbnail resolution",
    ],
    author: "author",
    publishedAt: "2026-10-28",
    updatedAt: "2026-10-28",
    readingMinutes: 8,
    cover: {
      video: contentAssetUrl("blog/youtube-thumbnail-size/cover.mp4"),
      poster: contentAssetUrl("blog/youtube-thumbnail-size/cover.webp"),
      alt: "A sample YouTube thumbnail shrinking from its 3840 by 2160 upload size to the phone feed, the Home page and the 168 pixel Up next column, with its size at each step",
    },
    ogImage: "blog-youtube-thumbnail-size.jpg",
    tools: ["youtube-thumbnail-preview", "youtube-shorts-title-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "What size is a YouTube thumbnail?",
        a: "3840 × 2160 pixels, a 16:9 image, saved as a JPG or PNG. The minimum is 640 pixels wide. YouTube's help page recommends making it as large as possible, because the same image is used as the preview in the embedded player.",
      },
      {
        q: "What size is a YouTube Shorts thumbnail?",
        a: "2160 × 3840 pixels at 9:16, with a minimum height of 640 pixels. Custom Shorts thumbnails can only be added in YouTube Studio on a computer, from a verified account, and they show on the Home page and your channel's Shorts tab, not in the Shorts feed.",
      },
      {
        q: "What is the file size limit for a YouTube thumbnail?",
        a: "50 MB when you upload in YouTube Studio on a computer, and 2 MB from the phone app, or 10 MB for podcast thumbnails. The limit depends on where you upload, so a file the app rejects will often upload fine on a computer.",
      },
      {
        q: "Is 1280 × 720 still a good thumbnail size?",
        a: "It works and uploads anywhere, but it's no longer what YouTube recommends. Use 3840 × 2160 if you upload on a computer. Keep 1280 × 720 as the floor if you A/B test: one option smaller than that drops every option in the test to 854 × 480.",
      },
      {
        q: "Why is YouTube showing a different thumbnail on my vertical video?",
        a: "A vertical video with a 16:9 custom thumbnail gets an automatically generated 4:5 thumbnail on the Home, Explore and Subscriptions pages. Your own thumbnail still shows in the watch feed, watch history and on computers and TVs. Upload a 9:16 thumbnail to have it shown everywhere.",
      },
    ],
    cta: {
      title: "Spend your time on the thumbnail, not the edit",
      lead: "Paste a topic. CreatVid writes an original script, records the voice, builds a visual for every line and renders the video with captions, in 16:9 or 9:16, ready to schedule to YouTube.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "vertical-video-size",
    title: "Vertical Video Size: TikTok, Reels & Shorts 2026",
    shortTitle: "Vertical video size",
    description:
      "The right size, length and export settings for TikTok, Instagram Reels and YouTube Shorts in 2026, plus the one area of the frame no app covers.",
    dek: "All three apps say 9:16, then disagree on nearly everything else: how long a video can run, what the buttons cover and where your cover gets cropped. We checked every rule against the apps' own help and ad spec pages and turned them into one file that works on all three.",
    category: "How-to",
    keywords: [
      "vertical video size",
      "tiktok video size",
      "instagram reels size",
      "youtube shorts size",
      "9:16 video resolution",
      "how long can a youtube short be",
      "instagram reels length",
    ],
    author: "author",
    publishedAt: "2026-10-27",
    updatedAt: "2026-10-27",
    readingMinutes: 8,
    cover: {
      video: contentAssetUrl("blog/vertical-video-size/cover.mp4"),
      poster: contentAssetUrl("blog/vertical-video-size/cover.webp"),
      alt: "A 1080 by 1920 vertical frame with the areas TikTok, Instagram Reels and YouTube Shorts cover shaded in turn, and the 768 by 960 box none of them covers",
    },
    ogImage: "blog-vertical-video-size.jpg",
    tools: ["safe-zone-checker", "words-to-minutes-calculator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "What size is a TikTok video?",
        a: "1080 × 1920 pixels, a 9:16 vertical frame. TikTok's ad specs accept vertical video from 540 × 960, but 1080 × 1920 is the size to export at. Keep text out of the top 240 px, the bottom 660 px and 120 px on each side, where TikTok's buttons and caption sit.",
      },
      {
        q: "What is the size of an Instagram Reel?",
        a: "1080 × 1920 pixels at 9:16. Meta's ad specs recommend 1440 × 2560, the same shape at a higher resolution, so either works. On your profile grid the Reel's cover is cropped to 3:4, which cuts 240 px from the top and bottom of a 1080 × 1920 frame.",
      },
      {
        q: "What size are YouTube Shorts?",
        a: "1080 × 1920 pixels. A Short can be vertical or square and up to three minutes long, and YouTube says Shorts upload at a maximum resolution of 1080p. A horizontal 16:9 video is never treated as a Short, whatever its length.",
      },
      {
        q: "How long can a YouTube Short be?",
        a: "Three minutes, for videos uploaded on or after October 15, 2024. A vertical or square video over three minutes is published as a regular video. Shorts over one minute that have an active copyright claim of any kind are blocked worldwide, so check music rights on longer Shorts.",
      },
      {
        q: "Should I upload vertical videos in 4K?",
        a: "Not for Shorts: YouTube caps Shorts uploads at 1080p, so a 4K file just takes longer to upload. Meta recommends 1440 × 2560 for Reels ads, so a higher-resolution Reel does no harm. If you shot in 4K, keep it for editing and export the master at 1080 × 1920.",
      },
    ],
    cta: {
      title: "Vertical videos at the right size, every time",
      lead: "Paste a topic. CreatVid writes an original script, records the voice, builds a visual for every line and renders a 1080 × 1920 video with word-by-word captions, ready for TikTok, Reels or Shorts.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "tiktok-algorithm",
    title: "How the TikTok Algorithm Works (2026 Guide)",
    shortTitle: "TikTok algorithm",
    description:
      "How TikTok's For You feed ranks videos, from TikTok's own explanations: the three signal groups, why followers aren't a factor, what changed, and 7 myths.",
    dek: "Most TikTok algorithm advice is one creator's theory repeated until it sounds like fact. TikTok has explained how For You works in its own words. We went back to those explanations, dated every change since, and checked the most repeated claims against what TikTok has actually said.",
    category: "How-to",
    keywords: [
      "tiktok algorithm",
      "how does the tiktok algorithm work",
      "tiktok algorithm 2026",
      "tiktok for you page algorithm",
      "how to get on the fyp",
      "does follower count matter on tiktok",
    ],
    author: "author",
    publishedAt: "2026-10-27",
    updatedAt: "2026-10-27",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/tiktok-algorithm/cover.mp4"),
      poster: contentAssetUrl("blog/tiktok-algorithm/cover.webp"),
      alt: "The three signal groups TikTok says it uses to rank For You videos, lighting up in turn: user interactions with the strongest weight, video information like captions, sounds and hashtags, and device and account settings with the lowest weight",
    },
    ogImage: "blog-tiktok-algorithm.jpg",
    tools: ["hook-generator", "caption-generator", "bio-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "How does the TikTok algorithm work?",
        a: "It ranks videos separately for each viewer by how likely they are to enjoy them. TikTok says it uses three groups of signals: the viewer's interactions (what they watch, like, share, comment on and follow), information about the video (captions, sounds, hashtags) and device and account settings, which get the lowest weight.",
      },
      {
        q: "Does follower count matter on TikTok?",
        a: "Not directly. TikTok says neither follower count nor an account's past high-performing videos are direct factors in what it recommends. Accounts with more followers still tend to get more views, because more people follow them and see their videos in the Following feed.",
      },
      {
        q: "How do I get on the For You page?",
        a: "Every eligible video can be recommended on For You; there's no separate step to get there. What decides how far it goes is how viewers react, especially whether they watch to the end. Make the first second count, say what the video is about in the caption, and keep it original: unoriginal and duplicated videos are the ones TikTok says it doesn't recommend.",
      },
      {
        q: "Does using #fyp help on TikTok?",
        a: "TikTok has never said it does. It lists hashtags as information that describes a video, and a tag that every video uses describes nothing. Three to five hashtags that name your actual topic do more, because they help TikTok and searchers understand what the video is.",
      },
      {
        q: "Did the TikTok algorithm change in 2026?",
        a: "TikTok's US operations moved to a new joint venture in January 2026, which said it would retrain the recommendation algorithm on US user data. As of October 2026 we found no published date or details for that retraining. Viewer controls have changed more visibly, including a control to see less AI-generated content announced in November 2025.",
      },
    ],
    cta: {
      title: "Give the algorithm something worth recommending",
      lead: "Paste a topic. CreatVid writes an original script, records the voice, builds a visual for every line and adds word-by-word captions, sized for TikTok.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "instagram-bio-ideas",
    title: "Instagram Bio Ideas: 50 Examples by Account Type",
    shortTitle: "Instagram bio ideas",
    description:
      "50 Instagram bio ideas sorted by account type, from creators to local shops, plus the formula behind them and what Instagram's search reads in a bio.",
    dek: "Most bio lists give you a hundred cute lines and no reason to pick one. These 50 are sorted by the kind of account you run, tagged with the move each one makes, and checked against Instagram's 150-character limit, with five weak bios rewritten and the fields around the bio explained.",
    category: "Ideas",
    keywords: [
      "instagram bio ideas",
      "instagram bio examples",
      "instagram bio for creators",
      "good instagram bios",
      "what to put in instagram bio",
      "instagram bio for business",
    ],
    author: "author",
    publishedAt: "2026-10-27",
    updatedAt: "2026-10-27",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/instagram-bio-ideas/cover.mp4"),
      poster: contentAssetUrl("blog/instagram-bio-ideas/cover.webp"),
      alt: "An Instagram profile header whose bio changes between three examples from the post, a travel account, a recipe account and a local business, with a character counter showing each one under 150",
    },
    ogImage: "blog-instagram-bio-ideas.jpg",
    tools: ["bio-generator", "caption-generator", "hashtag-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "What should I put in my Instagram bio?",
        a: "What you post and who it's for, first. Then, if there's room, why someone should follow and one next step, like a link or a way to book you. A stranger should be able to tell from the bio alone whether your account is for them.",
      },
      {
        q: "How many characters can an Instagram bio have?",
        a: "150, counting spaces, line breaks and emoji. Your name, username, category label, contact buttons and up to five links have their own fields, so none of them use bio characters.",
      },
      {
        q: "Do keywords in an Instagram bio help you get found?",
        a: "Yes. Instagram says the text people type into search is matched against usernames, bios, captions, hashtags and places, and recommends a bio with keywords about who you are and what your profile is about. Say your topic once, in plain words; your name field is a good second place for it.",
      },
      {
        q: "Should I use emoji in my Instagram bio?",
        a: "One or two, as tone or to mark a line, is fine. Don't let emoji replace words: search can't match them and visitors have to decode them. Avoid \"fancy font\" letters entirely; they're Unicode symbols that search can't read and screen readers often skip.",
      },
      {
        q: "How do I add more than one link to my Instagram bio?",
        a: "In Edit profile, under Links. Instagram allows up to five links in their own field under the bio. The first shows on your profile and the rest open from it, so put the most important one first and use the bio to say why it's worth tapping.",
      },
    ],
    cta: {
      title: "Your bio says what you post. Make the videos that prove it.",
      lead: "Paste a topic. CreatVid writes the script, records the voice, builds a visual for every line and adds word-by-word captions, ready for Reels, TikTok and Shorts.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "youtube-seo",
    title: "YouTube SEO: How to Rank Videos in Search (2026)",
    shortTitle: "YouTube SEO",
    description:
      "How YouTube search ranks videos in 2026, from YouTube's own pages: what each field does, how to pick the phrase, and a 10-minute routine for every upload.",
    dek: "Most YouTube SEO advice is guesswork passed from one blog to the next. YouTube has actually published how its search ranks videos. We went through its help pages field by field, separated what's confirmed from what isn't, and turned it into a routine you can run on every upload, Shorts included.",
    category: "How-to",
    keywords: [
      "youtube seo",
      "how to rank youtube videos",
      "youtube search ranking",
      "how to rank on youtube search",
      "youtube seo 2026",
      "do youtube tags matter",
      "youtube keyword research",
    ],
    author: "author",
    publishedAt: "2026-10-25",
    updatedAt: "2026-10-25",
    readingMinutes: 10,
    cover: {
      video: contentAssetUrl("blog/youtube-seo/cover.mp4"),
      poster: contentAssetUrl("blog/youtube-seo/cover.webp"),
      alt: "A YouTube search result for \"cheap meal prep for the week\", with YouTube's three ranking elements highlighted in turn: relevance on the title and description, engagement on watch time for that search, and quality on the channel's videos about the topic",
    },
    ogImage: "blog-youtube-seo.jpg",
    tools: ["youtube-description-generator", "youtube-shorts-title-generator", "hashtag-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "What is YouTube SEO?",
        a: "It's making a video easy for YouTube search to match to what people type, and worth watching once they click. In practice: choosing one search phrase per video, using it in the title, the first line of the description and the first 30 seconds of the video, and then delivering what the search promised quickly.",
      },
      {
        q: "What matters most for ranking in YouTube search?",
        a: "YouTube names three elements: relevance, engagement and quality, and says their weight varies by search type. Relevance gets a video considered, through the title, description, tags and what's said in the video. Engagement, including watch time for that particular search, decides whether it holds its place. Quality builds at the channel level, topic by topic.",
      },
      {
        q: "Do tags help YouTube SEO?",
        a: "Very little. YouTube's help page says tags play a minimal role in discovery and are mainly useful when your topic is commonly misspelled. Add your main phrase and its common misspellings, stay under the 500-character limit, and spend the time on the title, thumbnail and description instead.",
      },
      {
        q: "Does YouTube SEO work for Shorts?",
        a: "Yes. Shorts show up in YouTube search, and since January 2026 viewers can filter results to Shorts only. The title carries most of the weight on a Short, so put the search phrase there and say it in the first line of the voiceover. Keep the description to a few lines; links in Shorts descriptions aren't clickable.",
      },
      {
        q: "Is YouTube SEO different from Google SEO?",
        a: "Yes. YouTube ranks on how viewers who searched a phrase actually watch, and it can personalize results from each viewer's history. Google ranks web pages on its own signals, though it shows YouTube videos too, and it can use the chapters in your description as key moments in its results.",
      },
    ],
    cta: {
      title: "Make the video your search phrase deserves",
      lead: "Paste a topic. CreatVid writes an original script, records the voice, builds a visual for every line and adds word-by-word captions, then schedules it to YouTube with your title and description.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "good-engagement-rate",
    title: "What Is a Good Engagement Rate? (2026 Benchmarks)",
    shortTitle: "Good engagement rate",
    description:
      "What counts as a good engagement rate on TikTok, Reels and Shorts in 2026, by views, reach and followers, from six studies, and why their numbers disagree.",
    dek: "Ask what a good engagement rate is and you'll get answers from 0.2% to over 5%. Most of that spread is the denominator, not the platform. We pulled every figure from the original 2026 studies, kept views, reach and followers apart, and checked what each one actually counted.",
    category: "How-to",
    keywords: [
      "what is a good engagement rate",
      "good engagement rate on tiktok",
      "good engagement rate on instagram",
      "average engagement rate",
      "engagement rate benchmarks 2026",
      "youtube shorts engagement rate",
    ],
    author: "author",
    publishedAt: "2026-10-23",
    updatedAt: "2026-10-23",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/good-engagement-rate/cover.mp4"),
      poster: contentAssetUrl("blog/good-engagement-rate/cover.webp"),
      alt: "The same 1,000 interactions divided three ways: by 20,000 views is 5.00%, by 16,000 people reached is 6.25%, by 4,800 followers is 20.8%",
    },
    ogImage: "blog-good-engagement-rate.jpg",
    tools: ["engagement-rate-calculator", "caption-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "What is a good engagement rate on TikTok?",
        a: "Above about 4.2% of views. Socialinsider's 2026 benchmarks put the TikTok average at 4.20% for 2025 and 3.85% for the first half of 2026, and Dash Social's average for late 2025 was 3.4%. Divided by followers, brand accounts average 2.0 to 2.6%, so check which one a number uses before you compare.",
      },
      {
        q: "What is a good engagement rate on Instagram Reels?",
        a: "Above 2.7% of views, Dash Social's 2026 average for Reels. Divided by reach, Buffer's median for Reels is 3.31%. Divided by followers, the averages are much lower: 0.45% for Reels in Socialinsider's 2026 data and 0.30% for all Instagram posts in Rival IQ's.",
      },
      {
        q: "What is a good engagement rate for YouTube Shorts?",
        a: "Above about 2.6% of public views, counting likes and comments. That's CreatorDB's median across 1.47 million channels. Divided by subscribers, Shorts average 0.30% in Socialinsider's 2026 data. Shorts typically score below long videos because they get far fewer comments per view.",
      },
      {
        q: "Is a 10% engagement rate good?",
        a: "By views, yes: it's more than double every 2026 average for TikTok, Reels and Shorts. By followers it depends on your size. A small account whose video reached the feed can pass 10% easily, while a big account rarely does, because only part of its followers see any given post.",
      },
      {
        q: "Why is my engagement rate going down?",
        a: "Usually one of three things. The way views are counted changed: YouTube has counted every Shorts play and replay since March 2025, and long videos from the first frame since August 2026, so the same likes sit over more views. The platform dipped: Socialinsider's TikTok average fell from 4.20% in 2025 to 3.85% in the first half of 2026. Or, if you divide by followers, your account grew faster than the share of followers who see each video.",
      },
    ],
    cta: {
      title: "More videos worth measuring",
      lead: "Paste a topic. CreatVid writes an original script, records the voice, builds a visual for every line and adds word-by-word captions, ready for TikTok, Reels or Shorts.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "best-time-to-post",
    title: "Best Time to Post on TikTok, Reels & Shorts (2026)",
    shortTitle: "Best time to post",
    description:
      "The best time to post on TikTok, Instagram Reels and YouTube Shorts in 2026, from the original studies, why they disagree, and how to find your own time.",
    dek: "Every guide quotes a different \"best time\". We went back to the original 2026 studies, lined them up day by day, and found where they agree, where they flatly contradict each other, and why. Then: how to move the times to your own clock and test them on your account.",
    category: "How-to",
    keywords: [
      "best time to post",
      "best time to post on tiktok",
      "best time to post reels on instagram",
      "best time to post youtube shorts",
      "best time to post on instagram",
      "best day to post on tiktok",
    ],
    author: "author",
    publishedAt: "2026-10-22",
    updatedAt: "2026-10-22",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/best-time-to-post/cover.mp4"),
      poster: contentAssetUrl("blog/best-time-to-post/cover.webp"),
      alt: "A week-by-hour grid that highlights each app's start slot in turn: Thursday 1 to 5 p.m. for TikTok, Wednesday 12 to 6 p.m. for Instagram Reels and Friday 4 to 7 p.m. for YouTube Shorts",
    },
    ogImage: "blog-best-time-to-post.jpg",
    tools: ["caption-generator", "hashtag-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "What is the best time to post on TikTok?",
        a: "Weekday afternoons in your audience's local time are the safest start, and Thursday from 1 to 5 p.m. is the one slot both large 2026 studies support. They disagree about weekends: Buffer found Saturday the best day, Sprout Social the worst. Test a weekend slot on your own account before ruling it in or out.",
      },
      {
        q: "What is the best day to post Reels on Instagram?",
        a: "Wednesday. It's a top day in both Buffer's study of 9.6 million posts and Sprout Social's 2026 data, with noon to 6 p.m. the window they share. Later's Reels-only study from 2024 found Monday instead, so if Wednesday doesn't work for your account, Monday is the next one to try.",
      },
      {
        q: "What time should I post YouTube Shorts?",
        a: "Early evening in your viewers' time zone. In Buffer's analysis of 1.8 million videos, the best Shorts slot was around 7 to 8 p.m. on most days, and Friday between 4 and 7 p.m. held the three best slots of the week. Monday and Tuesday were the weakest days.",
      },
      {
        q: "Should I post at the same time every day?",
        a: "Posting at a regular time makes a schedule easier to keep, and keeping it matters more than the exact hour. No platform has said that a fixed time is rewarded in itself. Pick one or two times your audience is awake and stick to them long enough to compare results.",
      },
      {
        q: "Does the time I post matter for a small account?",
        a: "Less than for a big one. With a few hundred followers, most of a new video's first viewers come from the feed rather than from your followers, so their online hours count for less. Focus on whether people watch the whole video; once that's working, timing is worth testing.",
      },
    ],
    cta: {
      title: "Know when to post. Have something worth posting.",
      lead: "Paste a topic. CreatVid writes the script, records the voice, builds a visual for every line and adds word-by-word captions, ready for whichever slot you choose.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "youtube-shorts-ideas",
    title: "50 YouTube Shorts Ideas for Any Niche (2026)",
    shortTitle: "YouTube Shorts ideas",
    description:
      "50 YouTube Shorts ideas in ten formats that work in any niche, each with an opening line, plus a two-week test to find the format your viewers stay for.",
    dek: "Stop hunting for topics and start with formats. These ten work in any niche, from cooking to coding to cats, and every idea comes with the first line to say and a way to make it without showing your face.",
    category: "Ideas",
    keywords: [
      "youtube shorts ideas",
      "shorts ideas",
      "short video ideas",
      "youtube shorts ideas for beginners",
      "youtube shorts ideas without showing face",
      "tiktok video ideas",
    ],
    author: "author",
    publishedAt: "2026-10-21",
    updatedAt: "2026-10-21",
    readingMinutes: 12,
    cover: {
      video: contentAssetUrl("blog/youtube-shorts-ideas/cover.mp4"),
      poster: contentAssetUrl("blog/youtube-shorts-ideas/cover.webp"),
      alt: "The ten Shorts formats listed beside a vertical video card that cycles through four ideas, each showing its format and opening line as the matching format lights up",
    },
    ogImage: "blog-youtube-shorts-ideas.jpg",
    tools: ["video-ideas-generator", "hashtag-generator", "hook-generator", "youtube-shorts-title-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "What kind of YouTube Shorts get the most views?",
        a: "No single topic wins everywhere. What travels is a clear format with a strong first second: a myth people believe, a mistake they're making, a story with a turn. Search formats like how-tos and comparisons get fewer views at first but keep being found for months. Test a few formats on your own channel and let your viewers decide.",
      },
      {
        q: "Can I make YouTube Shorts without showing my face?",
        a: "Yes. Every idea in this post works with stock footage, illustrations, screen recordings or close-ups of your hands, plus a voiceover and captions. Faceless channels can join the YouTube Partner Program as long as the videos are original and not mass-produced.",
      },
      {
        q: "How long should a YouTube Short be?",
        a: "A Short can be up to three minutes, but most of the ideas here fit in 30 to 60 seconds. Length should follow the idea: a fact needs 20 seconds, a how-to with three steps might need 50. Cut anything that doesn't move the video forward.",
      },
      {
        q: "How many Shorts should I post a week?",
        a: "YouTube doesn't publish a number. Post as often as you can keep the quality up. One a day for two weeks is a good pace for testing formats, but three good Shorts a week beat seven rushed ones.",
      },
    ],
    cta: {
      title: "Pick an idea. CreatVid makes the Short.",
      lead: "Paste any idea from this list. CreatVid writes the script, records the voice, adds a visual for every line and word-by-word captions, ready to post.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "how-to-start-kids-story-channel",
    title: "How to Start a Kids Story YouTube Channel (2026)",
    shortTitle: "Kids' story channel",
    description:
      "Start a kids' story YouTube channel that lasts: one age, a reusable cast, made for kids set right, and the scene check 2026's AI crackdown made essential.",
    dek: "A kids' story channel is a made for kids channel, and in 2026 that means something new. After a newspaper investigation into bizarre AI videos for children, YouTube started pulling channels from its Partner Program. Here's how to build one parents trust: the age, the cast, the setting, the quality bar and what it really earns.",
    category: "How-to",
    keywords: [
      "how to start a kids story youtube channel",
      "kids story youtube channel",
      "bedtime story youtube channel",
      "faceless kids youtube channel",
      "made for kids youtube monetization",
    ],
    author: "author",
    publishedAt: "2026-10-18",
    updatedAt: "2026-10-18",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/kids-story-channel/cover.mp4"),
      poster: contentAssetUrl("blog/kids-story-channel/cover.webp"),
      alt: "A clay snail climbs a sunflower at dusk while a checklist beside it ticks off made for kids, one age group, a recurring cast and a scene check",
    },
    ogImage: "blog-how-to-start-kids-story-channel.jpg",
    tools: ["bedtime-story-generator", "words-to-minutes-calculator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "Can you make money from a made for kids channel?",
        a: "Yes. Made for kids videos still show ads and count toward the Partner Program, but the ads aren't personalized, so they pay less per view than the same video for adults. Kids' channels make up for it with volume and shelf life: children rewatch stories, and a good one keeps getting views for years.",
      },
      {
        q: "Can I use AI to make kids' videos on YouTube?",
        a: "Yes, and many channels do, but they're under more scrutiny since 2026. YouTube's quality principles say kids' videos that are hard to follow, mass produced or bizarre can get limited or no ads, and five AI kids' channels were suspended from the Partner Program in February 2026. Check every scene before you upload, and keep realistic AI scenes labeled.",
      },
      {
        q: "Is a faceless kids' channel allowed?",
        a: "Yes. Many of the biggest children's channels are animated and never show a presenter. What matters is that the videos are original, set as made for kids, and meet YouTube's quality principles for kids and family content.",
      },
      {
        q: "What happens if I don't mark a video as made for kids?",
        a: "YouTube can change the setting itself if it decides your video is aimed at children, and it can take action on the channel if you keep getting it wrong. More seriously, COPPA, the US children's privacy law, lets the Federal Trade Commission fine creators whose child-directed videos are set up to collect data from children.",
      },
    ],
    cta: {
      title: "Turn a story into a calm, illustrated video",
      lead: "Paste a story and your channel bible into CreatVid and get a narrated video back: soft clay or storybook scenes, a gentle voice and read-along captions, in 16:9 or 9:16.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "youtube-shorts-algorithm",
    title: "How the YouTube Shorts Algorithm Works in 2026",
    shortTitle: "Shorts algorithm",
    description:
      "How the YouTube Shorts algorithm tests and widens every Short, what YouTube has confirmed, and every 2026 change, including October's originality update.",
    dek: "No global ranking, no magic posting time. Each Short is tested on a small audience and widened if they respond, and 2026 changed what happens around that loop: dislikes gone, views counted from the first frame, and less reach for channels that re-upload other people's videos. Here's the loop, every dated change with its source, and how to read your own numbers.",
    category: "How-to",
    keywords: [
      "youtube shorts algorithm",
      "how does the youtube shorts algorithm work",
      "youtube shorts algorithm 2026",
      "youtube shorts original content update",
      "how to get more views on youtube shorts",
    ],
    author: "author",
    publishedAt: "2026-10-17",
    updatedAt: "2026-10-17",
    readingMinutes: 8,
    cover: {
      video: contentAssetUrl("blog/youtube-shorts-algorithm/cover.mp4"),
      poster: contentAssetUrl("blog/youtube-shorts-algorithm/cover.webp"),
      alt: "A diagram of the Shorts loop: a new Short is shown to a small ring of viewers, they stay or swipe, and the ring widens step by step while the four stages light up in turn",
    },
    ogImage: "blog-youtube-shorts-algorithm.jpg",
    tools: ["hook-generator", "youtube-shorts-title-generator", "words-to-minutes-calculator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "How long does it take for a Short to get views?",
        a: "Most Shorts get their first test audience within hours of going public, but there's no fixed schedule. Some take off in the first day, others sit quietly and pick up weeks later when they're tried on a new group of viewers. Judge a Short after a week, and compare it with your other Shorts rather than with a number from someone else's channel.",
      },
      {
        q: "Why did my Shorts views drop in October 2026?",
        a: "If most of your uploads are clips, compilations or reposts of other creators' videos, the likely cause is YouTube's October 1 change, which gives channels that mainly re-upload less reach in the Shorts feed. If your videos are original, look at your own numbers first: a falling stayed-to-watch rate points to weaker hooks, and a whole-channel drop after a topic change usually means the new videos are being tested on a different audience.",
      },
      {
        q: "Do I need #shorts in the title?",
        a: "No. A video up to three minutes long in a vertical or square format is treated as a Short without it. Hashtags can still help describe the topic, but #shorts itself doesn't decide whether a video goes to the Shorts feed.",
      },
      {
        q: "Should I delete Shorts that didn't do well?",
        a: "Usually not. A Short that stalled can still be shown to a new audience later, and deleting it throws that chance away. If an idea flopped, make a better version with a new hook rather than re-uploading the same video, which looks like duplicate content.",
      },
    ],
    cta: {
      title: "Spend your time on the idea, not the edit.",
      lead: "Give CreatVid a topic. It writes an original script, adds a visual for every line, a narrator and word-by-word captions, ready to schedule to YouTube.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "how-to-make-minecraft-parkour-videos",
    title: "How to Make Minecraft Parkour Videos in 2026",
    shortTitle: "Minecraft parkour videos",
    description:
      "Make Minecraft parkour videos that still get reach: what to put on top, how to record footage you're allowed to use, 9:16 crop math and three layouts.",
    dek: "The parkour is the background, never the content. This guide covers the part that decides whether a parkour video works: what you put on top, where footage you're allowed to use comes from, how to record and crop it for vertical, and the three layouts every parkour channel uses.",
    category: "How-to",
    keywords: [
      "how to make minecraft parkour videos",
      "minecraft parkour video",
      "minecraft parkour gameplay for tiktok",
      "minecraft parkour background",
      "how to record minecraft parkour",
    ],
    author: "author",
    publishedAt: "2026-10-17",
    updatedAt: "2026-10-17",
    readingMinutes: 8,
    cover: {
      video: contentAssetUrl("blog/minecraft-parkour-videos/cover.mp4"),
      poster: contentAssetUrl("blog/minecraft-parkour-videos/cover.webp"),
      alt: "Minecraft parkour gameplay plays inside a vertical phone frame that switches between three layouts, full screen with captions, split screen and a card on top, as each layout lights up in a list",
    },
    ogImage: "blog-how-to-make-minecraft-parkour-videos.jpg",
    tools: ["hook-generator", "reddit-post-generator", "words-to-minutes-calculator"],
    modePath: "/gameplay-videos",
    faqs: [
      {
        q: "Can you monetize Minecraft parkour videos?",
        a: "Yes, if the video adds something of yours. Mojang's usage guidelines allow ad revenue from Minecraft videos as long as you add enough of your own content, like commentary or a story, and YouTube's Partner Program wants the same. Parkour with music on top, or someone else's clip with a new caption, doesn't qualify.",
      },
      {
        q: "Where can I get Minecraft parkour gameplay for free?",
        a: "Record it yourself: Minecraft Java Edition, a free parkour map and OBS Studio are all you need, and one 20-minute session gives you dozens of backgrounds. Free clip packs exist too, but read the license for commercial use and credit. Don't download parkour clips from other people's YouTube or TikTok videos.",
      },
      {
        q: "How long should a Minecraft parkour video be?",
        a: "As long as what's on top needs: 30–45 seconds for facts or a quiz, 60–90 seconds for a narrated story. Cut the parkour to end with the voice. A run that keeps going after the story ends gives people a reason to swipe before the loop.",
      },
      {
        q: "Java or Bedrock for recording parkour?",
        a: "Java Edition is the easier choice. Most parkour maps are made for it, F1 hides the whole interface in one key, and mods like Replay Mod let you render smooth camera paths after you play. Bedrock works if it's what you have, with fewer parkour maps to choose from.",
      },
    ],
  },
  {
    slug: "how-to-make-fake-text-story-videos",
    title: "How to Make Fake Text Story Videos, Step by Step",
    shortTitle: "Fake text story videos",
    description:
      "Write a text story that holds viewers, export a frame per message and time each bubble with a simple reading rule. With a full 14-message example, timed.",
    dek: "Five story shapes that work as chats, a complete example you can paste into the generator, and the step most tutorials skip: how long to hold each message so people can read it without getting ahead of the twist.",
    category: "How-to",
    keywords: [
      "fake text story video",
      "how to make text story videos",
      "text message story video tiktok",
      "texting story video",
      "fake text conversation video",
    ],
    author: "author",
    publishedAt: "2026-10-17",
    updatedAt: "2026-10-17",
    readingMinutes: 8,
    cover: {
      video: contentAssetUrl("blog/fake-text-story-videos/cover.mp4"),
      poster: contentAssetUrl("blog/fake-text-story-videos/cover.webp"),
      alt: "A text conversation builds up one message at a time on a phone screen, with a typing bubble before each reply, while a timeline beside it shows how long each message is held",
    },
    ogImage: "blog-how-to-make-fake-text-story-videos.jpg",
    tools: ["fake-text-message-generator", "hook-generator"],
    modePath: "/gameplay-videos",
    faqs: [
      {
        q: "How long should a text story video be?",
        a: "Most work best at 30–60 seconds, which is 10–16 short messages once each is held long enough to read. The worked example in this guide is 14 messages and runs 44 seconds. If a story needs more than about 20 messages, split it into parts and end part one on an unanswered message.",
      },
      {
        q: "Are fake text story videos allowed on TikTok and YouTube?",
        a: "Yes, as fiction. Text-story skits are a long-running format on both. What gets them removed is misleading people or targeting someone: presenting a made-up chat as a real leak, or using real names, numbers or photos. Call it a story when viewers could take it as real.",
      },
      {
        q: "Can you monetize text story videos?",
        a: "Original ones, yes. A chat you wrote, with your own timing and sound, is your content. Re-posting text stories from other channels is re-uploading, which YouTube's monetization rules exclude and its October 2026 Shorts update shows less of.",
      },
      {
        q: "Do text story videos need a voiceover?",
        a: "No. Chats under about 30 seconds often work silent, with a message sound on each bubble and quiet music. For longer chats, two text-to-speech voices reading each side make the story easier to follow. Try both versions of the same story and keep whichever people watch longer.",
      },
    ],
  },
  {
    slug: "fun-facts-video-ideas",
    title: "40 Fun Facts Video Ideas, Each With Its Source",
    shortTitle: "Fun facts video ideas",
    description:
      "40 fun facts video ideas in eight lanes, from space to word origins. Each has an opening line and its source, plus five viral facts that need rewording.",
    dek: "Space, animals, the body, food, words, maps, everyday objects and numbers, five ideas each. Every one comes with a ready opening line and the source to check, and the second half covers what trips facts channels up: famous facts that are only half true, and where to find ones nobody has used yet.",
    category: "Ideas",
    keywords: [
      "fun facts video ideas",
      "facts channel ideas",
      "did you know video ideas",
      "fun facts for youtube shorts",
      "facts shorts ideas",
    ],
    author: "author",
    publishedAt: "2026-10-16",
    updatedAt: "2026-10-16",
    readingMinutes: 11,
    cover: {
      video: contentAssetUrl("blog/fun-facts-video-ideas/cover.mp4"),
      poster: contentAssetUrl("blog/fun-facts-video-ideas/cover.webp"),
      alt: "A vertical video card cycles through four facts lanes, space, animals, word origins and geography, each showing its opening line and the source to check",
    },
    ogImage: "blog-fun-facts-video-ideas.jpg",
    tools: ["hook-generator", "faceless-channel-ideas", "youtube-shorts-title-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "Can I use facts I found on another channel?",
        a: "Facts themselves aren't owned by anyone, but the way another channel wrote, voiced and illustrated them is. Treat their video as a lead: find the original source, check it, and write the script in your own words with your own visuals. Reposting or lightly rewording other people's videos is also what YouTube's reused content rules are aimed at.",
      },
      {
        q: "How do I find new facts when I run out?",
        a: "Go one level deeper in your lane instead of wider. A space channel that has covered the planets can do their moons, then the missions that visited them. For brand-new material, read the source pages in this post every week: Wikipedia's \"Did you know\", NASA's Astronomy Picture of the Day, university news pages and Etymonline all add new items daily.",
      },
      {
        q: "Is a fun facts channel still worth starting?",
        a: "A general \"random facts\" channel is a hard start, because it competes with thousands of near-identical ones and gives viewers no reason to follow. A lane with a clear promise, like word origins or facts about the body, is easier to grow and easier to keep original. Write 20 facts with sources before you start; if you can't, pick a wider lane.",
      },
    ],
    cta: {
      title: "Got a fact? Make the Short.",
      lead: "Paste one checked fact. CreatVid writes a hook that states it and a script that proves it, then adds a visual for every line, an upbeat narrator and captions.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "christian-youtube-channel-ideas",
    title: "14 Faceless Christian YouTube Channel Ideas",
    shortTitle: "Christian channel ideas",
    description:
      "14 faceless Christian YouTube channel ideas, each with a first video and a verse to check, plus which passages fit a Short and which Bibles you can use.",
    dek: "Bible stories, verses in context, guided prayers, hymn stories and more, sorted by what viewers actually come looking for. Every idea has an opening line and a reference to check, and the end of the post covers the two things that trip up faith channels: passage length and translation rights.",
    category: "Ideas",
    keywords: [
      "christian youtube channel ideas",
      "faceless christian youtube channel",
      "christian content ideas for youtube",
      "bible youtube channel ideas",
      "faith based youtube channel ideas",
    ],
    author: "author",
    publishedAt: "2026-10-15",
    updatedAt: "2026-10-15",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/christian-channel-ideas/cover.mp4"),
      poster: contentAssetUrl("blog/christian-channel-ideas/cover.webp"),
      alt: "A vertical video card cycles through four Christian channel formats, a Bible story, a verse in context, a guided prayer and a kids' story, each with its opening line and reference",
    },
    ogImage: "blog-christian-youtube-channel-ideas.jpg",
    tools: ["words-to-minutes-calculator", "faceless-channel-ideas"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "Can a Christian YouTube channel be faceless?",
        a: "Yes, and most faith formats work better that way. Bible stories, readings, verse explainers and guided prayers depend on the voice, the scenes and getting the text right, not on a presenter. What viewers notice is a careless quote or a rushed reading, so spend the time you save on camera work checking the script against the passage.",
      },
      {
        q: "Do Christian YouTube channels make money?",
        a: "They can earn from ads like any other channel once they join the YouTube Partner Program, and YouTube's ad rules don't treat faith content differently. What limits ads is the same as anywhere: graphic violence, which matters for crucifixion and martyr stories, and repetitive mass-produced videos, which can cost a channel its monetization entirely.",
      },
      {
        q: "What should I name a Christian YouTube channel?",
        a: "Name it after what viewers get, not after you: a name that says \"one Bible story a day\" or \"verses explained\" tells a stranger why to subscribe, while a pun only works once they already know you. Check the name is free as a YouTube handle and on the other apps you'll post to before you design anything around it.",
      },
    ],
    cta: {
      title: "Pick a passage. Make the first video.",
      lead: "Name a chapter and a translation. CreatVid writes a script that stays with the text, builds reverent scenes, and adds a calm narrator and captions with the reference.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "tiktok-vs-youtube-shorts-vs-reels-pay",
    title: "TikTok vs Shorts vs Reels: Who Pays More in 2026?",
    shortTitle: "TikTok vs Shorts vs Reels pay",
    description:
      "We ran one video through TikTok, YouTube Shorts and Instagram Reels pay rules. Which pays more depends on video length and where your viewers live.",
    dek: "Per view, TikTok pays several times what Shorts does, and Reels pays nothing unless Instagram invites you. That ranking flips once you look at video length, where your viewers live and how long each program takes to let you in. Here is the same video worked through all three, with the numbers.",
    category: "Money",
    keywords: [
      "tiktok vs youtube shorts vs reels pay",
      "tiktok creator rewards vs youtube shorts",
      "does tiktok pay more than youtube shorts",
      "instagram reels vs tiktok pay",
      "which platform pays the most for short videos",
    ],
    author: "author",
    publishedAt: "2026-10-13",
    updatedAt: "2026-10-13",
    readingMinutes: 10,
    cover: {
      video: contentAssetUrl("blog/tiktok-vs-shorts-vs-reels/cover.mp4"),
      poster: contentAssetUrl("blog/tiktok-vs-shorts-vs-reels/cover.webp"),
      alt: "Three paycheck cards for TikTok, YouTube Shorts and Instagram Reels; as a video's length passes one minute, TikTok's card unlocks and overtakes Shorts while Reels stays at zero",
    },
    ogImage: "blog-tiktok-vs-youtube-shorts-vs-reels-pay.jpg",
    tools: ["tiktok-money-calculator", "youtube-shorts-money-calculator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "Does TikTok pay more than YouTube Shorts?",
        a: "Per view, usually yes, by about three to five times, but only for videos of a minute or more and only for viewers in TikTok's eight program countries. For videos under a minute, or an audience mostly outside those countries, Shorts pays more because TikTok's Creator Rewards pays nothing at all.",
      },
      {
        q: "Can I post the same video on TikTok, YouTube Shorts and Instagram Reels?",
        a: "Yes, if it's your own video. None of the three bans cross-posting your own work. Upload the clean master file to each app rather than a download that carries another app's watermark, and keep each channel's videos distinct from one another so YouTube doesn't see the channel as mass-produced.",
      },
      {
        q: "Does Instagram pay for Reels views in 2026?",
        a: "Not as an open program. Instagram stopped new Reels Play bonus deals in the US and India in March 2023. Its current bonuses are limited-time and invite-only, and Instagram doesn't publish how they're calculated. Most Reels income comes from brand deals, affiliate links, Gifts and Subscriptions.",
      },
      {
        q: "Is it easier to get monetized on TikTok or YouTube Shorts?",
        a: "It depends which bar is harder for you. TikTok asks for 10,000 followers but only 100,000 views in 30 days. Shorts asks for 1,000 subscribers but 10 million Shorts views in 90 days, rising to 20 million for new applicants from February 2027. Small accounts with steady views usually reach TikTok's view bar first and Shorts' subscriber bar first.",
      },
    ],
    cta: {
      title: "One video, every platform",
      lead: "CreatVid turns a topic into a finished vertical video: script, voice, visuals and word-by-word captions. Pick 90 seconds so it qualifies for TikTok's Creator Rewards, then schedule it to TikTok, YouTube, Instagram, Facebook and Threads from one calendar.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "how-to-start-true-crime-channel",
    title: "How to Start a True Crime YouTube Channel (2026)",
    shortTitle: "Start a true crime channel",
    description:
      "How to start a true crime YouTube channel that lasts: pick a safe lane, test each case, source it from the record and keep violence out of the details.",
    dek: "Most true crime channels that vanish lose to a strike, a takedown or a lawyer's letter, not a lack of views. Seven steps to avoid all three: the lanes to start in, a five-question test for any case, where facts should come from, and the exact wording that keeps you out of trouble.",
    category: "How-to",
    keywords: [
      "how to start a true crime youtube channel",
      "true crime youtube channel",
      "faceless true crime channel",
      "true crime channel tips",
      "true crime youtube monetization",
    ],
    author: "author",
    publishedAt: "2026-10-12",
    updatedAt: "2026-10-12",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/true-crime-channel/cover.mp4"),
      poster: contentAssetUrl("blog/true-crime-channel/cover.webp"),
      alt: "A case file card cycles through people in a case, each tagged with their legal status and the word a script should use for them",
    },
    ogImage: "blog-how-to-start-true-crime-channel.jpg",
    tools: ["youtube-shorts-title-generator", "youtube-shorts-script-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "Do I need permission to make a video about a real case?",
        a: "No. Court records and published reporting are public, and you can tell the story of a real case without anyone's permission. What you can't do is state things about real people that the record doesn't support, or use other people's footage and photos without the rights.",
      },
      {
        q: "Can I use news clips or police footage in true crime videos?",
        a: "News clips belong to the broadcaster, so not without a license or a strong fair-use case. Material made by the US federal government is generally public domain. State and local police footage depends on the agency and the state, so check the rights for each file before you use it.",
      },
      {
        q: "How long does it take to research one true crime Short?",
        a: "For a well-documented closed case, about an hour to build the timeline, the people list and the disputed points, then a few minutes to write and render. Recent or poorly documented cases take far longer, which is one more reason to start with historic heists and frauds.",
      },
    ],
    cta: {
      title: "Checked the case? Make the Short.",
      lead: "Paste your case summary and the facts you've sourced. CreatVid writes the script, builds the scenes without inventing faces and adds a steady narrator and captions.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "can-you-monetize-ai-videos-on-youtube",
    title: "Does YouTube Monetize AI Videos? The 2026 Rules",
    shortTitle: "Monetizing AI videos",
    description:
      "Yes, AI videos can earn on YouTube. The four policy rules that decide AI channels, 11 setups rated, when to disclose AI and what to fix before applying.",
    dek: "YouTube doesn't ban AI. It refuses channels that feel mass-produced, reuse other people's material, exist to shock, or use AI personas for advice. Here are the exact policy lines, eleven common setups and how each fares, and a checklist to run before you apply.",
    category: "Money",
    keywords: [
      "does youtube monetize ai videos",
      "can you monetize ai videos on youtube",
      "youtube ai monetization policy",
      "youtube inauthentic content policy",
      "ai generated content youtube monetization",
    ],
    author: "author",
    publishedAt: "2026-10-11",
    updatedAt: "2026-10-11",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/ai-monetization/cover.mp4"),
      poster: contentAssetUrl("blog/ai-monetization/cover.webp"),
      alt: "A channel review checks a row of AI-made Shorts against YouTube's four monetization rules, passing a varied channel and flagging a templated one",
    },
    ogImage: "blog-can-you-monetize-ai-videos-on-youtube.jpg",
    tools: ["youtube-shorts-money-calculator", "youtube-shorts-title-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "Can a 100% AI-generated YouTube channel be monetized?",
        a: "Yes, if every video is materially different and adds something: its own story, angle or information. Fully AI-made channels are refused when the videos feel templated or mass-produced, reuse other people's text, or use an AI persona to give health, legal, financial or political advice.",
      },
      {
        q: "Does YouTube demonetize AI voices?",
        a: "No. AI narration isn't against any monetization rule. Problems start when the voice reads material you didn't create, or imitates a real, identifiable person, which needs the altered or synthetic content label and that person's permission.",
      },
      {
        q: "Do I have to disclose that AI wrote my script?",
        a: "No. YouTube treats AI help with a video outline, script, thumbnail, title or infographic as production assistance that doesn't need a label. Disclosure is for photorealistic content: real people saying things they didn't, altered footage of real events or places, and realistic scenes that never happened.",
      },
      {
        q: "Does YouTube detect AI-generated content?",
        a: "Sometimes. It may label videos automatically when they were made with YouTube's own AI tools, carry C2PA content credentials, or are flagged by its internal systems. But detection isn't what costs channels money. The monetization rules are about repetitive, reused or misleading content, whatever made it.",
      },
      {
        q: "What changed in YouTube's AI policy in July 2026?",
        a: "On July 16, 2026 YouTube added detail to its inauthentic content rules: template-based content that varies little between uploads, content designed to distress viewers, and AI personas on sensitive topics like health, law and finance. Channels with too much of any of these can't earn. The 2025 rules already covered this; the update spelled it out.",
      },
    ],
    cta: {
      title: "Fast production. Your ideas.",
      lead: "CreatVid writes a new script for every topic, then adds the voice, visuals and word-by-word captions. You bring the angle that makes each video worth watching.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "faceless-youtube-channel-ideas",
    title: "Faceless YouTube Channel Ideas: 24 Niches, Scored",
    shortTitle: "Faceless channel ideas",
    description:
      "24 faceless YouTube channel ideas scored on what decides Shorts income: how long the niche lasts, who watches, what it costs to make and policy risk.",
    dek: "Most lists stop at the niche name. These 24 are scored on the four things that decide whether a faceless channel lasts: depth, audience, production cost and risk. Plus the format each one needs, what it costs to post daily, and the niches we'd skip.",
    category: "Ideas",
    keywords: [
      "faceless youtube channel ideas",
      "faceless channel ideas",
      "faceless youtube niches",
      "best faceless niches",
      "youtube channel ideas without showing face",
    ],
    author: "author",
    publishedAt: "2026-10-10",
    updatedAt: "2026-10-10",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/faceless-channel-ideas/cover.mp4"),
      poster: contentAssetUrl("blog/faceless-channel-ideas/cover.webp"),
      alt: "A niche scorecard fills in one test at a time, depth, audience, cost and risk, for a different faceless niche in each pass",
    },
    ogImage: "blog-faceless-youtube-channel-ideas.jpg",
    tools: ["faceless-channel-ideas", "youtube-shorts-money-calculator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "What is the most profitable faceless YouTube niche?",
        a: "For long videos, finance and business topics usually earn the most per view. For Shorts, the topic matters less than where your viewers live, because Shorts ad money is pooled per country. A finance Short and a history Short watched in the US are paid from the same US pool.",
      },
      {
        q: "Can faceless channels made with AI be monetized?",
        a: "Yes, if each video is original. YouTube's inauthentic content policy targets mass-produced, near-identical videos, not the tools used to make them. Give every video its own script, angle and structure, and keep realistic AI depictions of real people out of it.",
      },
      {
        q: "How long does a faceless channel take to start earning from Shorts?",
        a: "Shorts ad revenue needs the full YouTube Partner Program: 1,000 subscribers and 10 million Shorts views in 90 days, rising to 20 million for new applicants from February 2027. There's no set number of videos. Posting daily gives you about 90 chances in each 90-day window.",
      },
      {
        q: "Should I pick a niche I like or one that pays?",
        a: "One you could make 100 videos about. A well-paying niche you lose interest in by video 20 earns nothing. Among the niches you'd enjoy, choose the one with the audience you want and a format you can afford to post often.",
      },
    ],
    cta: {
      title: "Pick a niche. Make the first video today.",
      lead: "Give CreatVid a topic from your niche. It writes the script, adds the voice and visuals, and times the captions to every word.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "history-video-ideas",
    title: "40 History Video Ideas With the Fact to Check",
    shortTitle: "40 history video ideas",
    description:
      "40 history video ideas for YouTube Shorts, each with an opening line and the one fact the video rests on, so you can check it before you post.",
    dek: "Forty history ideas sorted by the question each one makes a viewer ask, from \"wait, how?\" to \"how did they get away with it?\". Every one has an opening line and the single fact to check before you render, plus seven famous history \"facts\" that are wrong.",
    category: "Ideas",
    keywords: [
      "history video ideas",
      "history video ideas for youtube",
      "history shorts ideas",
      "history youtube shorts ideas",
      "history channel ideas",
    ],
    author: "author",
    publishedAt: "2026-10-10",
    updatedAt: "2026-10-10",
    readingMinutes: 11,
    cover: {
      video: contentAssetUrl("blog/history-video-ideas/cover.mp4"),
      poster: contentAssetUrl("blog/history-video-ideas/cover.webp"),
      alt: "History opening lines appear one after another, each tagged with the question it raises and the year it happened",
    },
    ogImage: "blog-history-video-ideas.jpg",
    tools: ["youtube-shorts-script-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "Where do I find history ideas that aren't overused?",
        a: "Go one step past the famous event. Museum collection pages, local history societies, old newspaper archives and the people mentioned in passing on encyclopedia pages are full of stories other channels haven't told.",
      },
      {
        q: "Can I use old photos and paintings in history Shorts?",
        a: "Often, yes. In the US, works published more than 95 years ago are in the public domain, and archives like the Library of Congress and Wikimedia Commons state the rights for each image. Newer photos and some photos of artworks can still carry rights, so check each one.",
      },
      {
        q: "How many history ideas should I have before starting a channel?",
        a: "Enough for your first month: about 30 if you post daily. The groups above give you 40. Pick the two or three questions that suit you and write more of those.",
      },
    ],
    cta: {
      title: "Pick an idea. Have the Short ready tonight.",
      lead: "Paste the idea and the fact you checked. CreatVid writes a script that opens on your hook, builds period scenes and times the captions.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "motivational-video-ideas",
    title: "50 Motivational Video Ideas for Shorts + Hooks",
    shortTitle: "50 motivational video ideas",
    description:
      "50 original motivational video ideas for Shorts and TikTok, grouped by the viewer's moment, each with an opening line. Plus the 5-beat script shape.",
    dek: "Fifty original ideas for motivation Shorts, sorted by when your viewer is watching: the alarm, the study session, the bad week. Each comes with an opening line, then the five-beat shape that turns any of them into a 60-second script.",
    category: "Ideas",
    keywords: [
      "motivational video ideas",
      "motivational shorts ideas",
      "motivation video ideas for youtube",
      "study motivation video ideas",
      "discipline motivation ideas",
    ],
    author: "author",
    publishedAt: "2026-10-09",
    updatedAt: "2026-10-09",
    readingMinutes: 10,
    cover: {
      video: contentAssetUrl("blog/motivational-video-ideas/cover.mp4"),
      poster: contentAssetUrl("blog/motivational-video-ideas/cover.webp"),
      alt: "A generic motivational slogan crossed out and replaced by a specific opening line, one after another",
    },
    ogImage: "blog-motivational-video-ideas.jpg",
    tools: ["youtube-shorts-script-generator", "hook-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "Can I use clips of famous speeches in motivation videos?",
        a: "Not as the backbone of your channel. Speeches belong to the speaker or the publisher, and channels built mostly on other people's clips get copyright claims and are rejected from the YouTube Partner Program for reused content. Write your own script and use licensed footage.",
      },
      {
        q: "How long should a motivational Short be?",
        a: "30 seconds for one line of advice, 60 seconds when the script needs a problem, a shift and proof. Viewers of motivation content want to go and act, so they rarely need 90.",
      },
      {
        q: "How do I make motivation videos without showing my face?",
        a: "Write an original script, pair it with stock footage of the moment you're describing and add a voice-over. Faceless tools like CreatVid do the voice, footage and captions from the script in one step.",
      },
      {
        q: "How often should a motivation channel post?",
        a: "Daily works well for Shorts, and the five-beat shape makes it realistic. Write a week of scripts in one sitting from one group of ideas, then generate them in a batch.",
      },
    ],
    cta: {
      title: "One idea in. A finished motivation Short out.",
      lead: "Give CreatVid the idea and the action you want viewers to take. It writes the script, picks footage for every line, adds the narrator and times the captions.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "viral-hooks-for-shorts",
    title: "Viral Hooks for Shorts: 8 Patterns, 48 Examples",
    shortTitle: "Viral hooks for Shorts",
    description:
      "48 original hook examples for YouTube Shorts and TikTok, sorted into 8 patterns that hold viewers, plus five common hook mistakes and how to fix them.",
    dek: "A hook is three things at once: the first frame, the words on screen and the first line spoken. Here are the eight patterns that keep people watching, six examples of each from different niches, and how to rescue a hook that isn't working.",
    category: "Ideas",
    keywords: [
      "viral hooks examples",
      "hooks for youtube shorts",
      "tiktok hook examples",
      "video hook ideas",
      "how to write a hook for shorts",
    ],
    author: "author",
    publishedAt: "2026-10-08",
    updatedAt: "2026-10-08",
    readingMinutes: 10,
    cover: {
      video: contentAssetUrl("blog/viral-hooks/cover.mp4"),
      poster: contentAssetUrl("blog/viral-hooks/cover.webp"),
      alt: "Opening lines for Shorts appear one after another, each tagged with its hook pattern, while a three-second timer counts down",
    },
    ogImage: "blog-viral-hooks-for-shorts.jpg",
    tools: ["hook-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "How long should a hook be on YouTube Shorts?",
        a: "The surprising part should be said within about three seconds, which is roughly the first eight words at a normal narration pace. The full opening can run a little longer, but if the first three seconds are setup, most viewers never reach the payoff.",
      },
      {
        q: "Should my title and my hook say the same thing?",
        a: "No. Viewers in the Shorts feed hear the hook before they read the title, and the title matters more in search. Let the hook create the question and use the title to name the topic in plain words.",
      },
      {
        q: "Do the same hooks work on TikTok and Instagram Reels?",
        a: "Yes. All three feeds reward videos people don't swipe past, so the patterns carry over. What changes is on-screen space: keep the text clear of each app's buttons and captions, which sit in slightly different places.",
      },
      {
        q: "Can I use the same hook on more than one video?",
        a: "Reuse the pattern, not the sentence. A series can share a recurring opener, but if every video starts with the same line and only the topic changes, it starts to look like the templated content YouTube's inauthentic content policy describes.",
      },
      {
        q: "How do I know if my hook is the problem?",
        a: "In YouTube Studio, open the Short's analytics and check Viewed vs. swiped away. Compare it with your recent Shorts. If far more people swipe away than usual, the first three seconds are the problem, not the rest of the video.",
      },
    ],
    cta: {
      title: "Start with the hook. CreatVid makes the rest.",
      lead: "Give CreatVid a topic and the first line you want. It writes the script that pays it off, then adds the voice, visuals and captions.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "how-to-make-faceless-youtube-shorts",
    title: "How to Make Faceless YouTube Shorts (2026 Guide)",
    shortTitle: "How to make faceless Shorts",
    description:
      "Make faceless YouTube Shorts step by step: niche, a 150-word script, voiceover, visuals, captions and export settings, plus the YouTube rules that matter.",
    dek: "Eight steps from blank page to posted Short, done by hand or with AI. The word counts, formats and export settings that matter, and the policy lines that decide whether a faceless channel can earn.",
    category: "How-to",
    keywords: [
      "how to make faceless youtube shorts",
      "faceless youtube shorts",
      "how to make faceless shorts with ai",
      "faceless shorts channel",
      "youtube shorts without showing your face",
    ],
    author: "author",
    publishedAt: "2026-10-08",
    updatedAt: "2026-10-19",
    readingMinutes: 10,
    cover: {
      video: contentAssetUrl("blog/faceless-shorts/cover.mp4"),
      poster: contentAssetUrl("blog/faceless-shorts/cover.webp"),
      alt: "A vertical Short builds itself layer by layer: script, voiceover waveform, scene visuals, then word-by-word captions",
    },
    ogImage: "blog-how-to-make-faceless-youtube-shorts.jpg",
    tools: ["hook-generator", "youtube-shorts-money-calculator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "Can faceless YouTube Shorts be monetized?",
        a: "Yes. YouTube pays faceless channels the same way as any other once they're in the Partner Program. What it doesn't pay for is inauthentic content: near-identical, templated or mass-produced videos. Give each Short its own script, angle and edit.",
      },
      {
        q: "Is it OK to use an AI voice on YouTube Shorts?",
        a: "Yes. AI narration is allowed and widely used. If the voice imitates a real, identifiable person, or the video shows realistic events that didn't happen, tick the altered or synthetic content box when you upload.",
      },
      {
        q: "How long should a faceless Short be?",
        a: "Most faceless Shorts work best at 30 to 60 seconds: long enough for one idea told properly, short enough that people finish and rewatch. Shorts can run up to three minutes, but longer only helps if the story needs the time.",
      },
      {
        q: "Do I need to show my face to grow on Shorts?",
        a: "No. Many large Shorts channels never show a person. A recognizable voice, a consistent visual style and a clear niche do the job a face would.",
      },
      {
        q: "What equipment do I need to start?",
        a: "Nothing beyond a computer if you use an AI video generator. To do it by hand you'll want a decent USB microphone, a free video editor and a source of stock footage or AI images.",
      },
    ],
    cta: {
      title: "Skip the editing. Post the Short.",
      lead: "Type a topic, pick the look and a voice. CreatVid writes, narrates, illustrates and captions it, then posts it to YouTube on your schedule.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "how-much-does-youtube-pay-for-shorts",
    title: "How Much Does YouTube Pay for Shorts in 2026?",
    shortTitle: "How much YouTube pays for Shorts",
    description:
      "Most Shorts earn $0.03 to $0.10 per 1,000 engaged views, so 1M views is roughly $30 to $100. Why the range is so wide, and what moves your number.",
    dek: "The short answer is not much per view. The useful answer is why: a shared ad pool, a 45% cut and a map of where your viewers live. Here's how the money moves, with YouTube's own example and three channels worked through.",
    category: "Money",
    keywords: [
      "how much does youtube pay for shorts",
      "youtube shorts pay per 1000 views",
      "youtube shorts rpm",
      "how much do youtube shorts pay per million views",
      "youtube shorts monetization 2026",
    ],
    author: "author",
    publishedAt: "2026-10-07",
    updatedAt: "2026-10-07",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/shorts-pay/cover-v2.mp4"),
      poster: contentAssetUrl("blog/shorts-pay/cover.webp"),
      alt: "A Short's engaged view counter climbs while a payout statement splits the ad pool down to the creator's 45%",
    },
    ogImage: "blog-how-much-does-youtube-pay-for-shorts.jpg",
    tools: ["youtube-shorts-money-calculator", "youtube-money-calculator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "How much does YouTube pay for 1 million Shorts views?",
        a: "Usually $30 to $100 for 1 million engaged views, depending mostly on where your viewers are. A channel watched mainly in the US can clear $100. One watched mainly in India often lands under $30.",
      },
      {
        q: "Do I get paid for Shorts views before I'm in the Partner Program?",
        a: "No. Only engaged views that happen after you join the program and accept the Shorts Monetization Module are paid. Earlier views help you qualify, but they never pay.",
      },
      {
        q: "Why did my Shorts views go up but my earnings didn't?",
        a: "Since March 31, 2025 the view count includes every play, even a half-second swipe-past. Payouts only count engaged views. Compare engaged views month to month, not the public number.",
      },
      {
        q: "Are Shorts worth it if they pay so little?",
        a: "As ad income on their own, rarely. As a way to get found, often. Most channels that make real money from Shorts use them to grow subscribers, then earn from long videos, sponsors, affiliate links or their own products.",
      },
      {
        q: "When does YouTube pay Shorts revenue?",
        a: "Monthly, through AdSense for YouTube, along with your other YouTube earnings. Payment goes out once your balance is above the payment threshold for your country.",
      },
    ],
    cta: {
      title: "Shorts reward volume. Make more of them.",
      lead: "Give CreatVid a topic. It writes the script, records the voice, builds the visuals and captions, and hands back a finished Short.",
      href: "/dashboard/create/faceless",
    },
  },
  {
    slug: "horror-story-ideas",
    title: "50 Horror Story Ideas for TikTok & Shorts (With Hooks)",
    shortTitle: "50 horror story ideas",
    description:
      "50 original horror story ideas for TikTok and YouTube Shorts, each with a ready-to-use opening line. Plus how to pick the ones worth filming.",
    dek: "Fifty original premises for short horror videos, grouped by setting, each with an opening line you can use as it is. Then a quick way to tell which ones will hold an audience.",
    category: "Ideas",
    keywords: [
      "horror story ideas",
      "scary story ideas for tiktok",
      "horror story ideas for youtube shorts",
      "short horror story ideas",
      "creepy story ideas",
    ],
    author: "author",
    publishedAt: "2026-10-07",
    updatedAt: "2026-10-07",
    readingMinutes: 9,
    cover: {
      video: contentAssetUrl("blog/horror-story-ideas/cover-v2.mp4"),
      poster: contentAssetUrl("blog/horror-story-ideas/cover.webp"),
      alt: "Horror story opening lines typing out one by one on a dark screen",
    },
    ogImage: "blog-horror-story-ideas.jpg",
    tools: ["reddit-post-generator", "ai-story-generator"],
    modePath: "/faceless-videos",
    faqs: [
      {
        q: "Can I use stories from r/nosleep in my videos?",
        a: "Not without permission. Those stories belong to their authors, and many have been published or optioned. Message the author and ask, credit them in the video, or write an original story in the same style.",
      },
      {
        q: "How do I come up with my own horror ideas?",
        a: "Start with a place you know and change one thing about it. Your commute, your office, your phone. The more ordinary the setting, the more the single wrong detail stands out.",
      },
      {
        q: "How many horror videos should I post a week?",
        a: "Most growing horror channels post daily. Pick 7 ideas on Sunday, write them in one sitting and generate them in a batch so you never post in a hurry.",
      },
      {
        q: "What if an idea flops?",
        a: "Change the opening line before you give up on the premise. The same story often does far better with a hook that shows the wrong detail in the first sentence.",
      },
    ],
  },
  {
    slug: "how-to-make-reddit-story-videos",
    title: "How to Make Reddit Story Videos (2026 Guide)",
    shortTitle: "How to make Reddit story videos",
    description:
      "Step by step: find a Reddit story, rewrite it in your own words, make the post image, add voiceover, captions and gameplay. Free post generator included.",
    dek: "The format is simple: a Reddit post on screen, a voice reading it, big captions and gameplay underneath. Here's how to make one that people watch to the end, by hand or in a couple of minutes.",
    category: "How-to",
    keywords: [
      "how to make reddit story videos",
      "reddit story video",
      "reddit stories tiktok",
      "minecraft parkour reddit story",
    ],
    author: "author",
    publishedAt: "2026-10-06",
    updatedAt: "2026-10-19",
    readingMinutes: 8,
    cover: {
      video: contentAssetUrl("blog/reddit-story-videos/anatomy.mp4"),
      poster: contentAssetUrl("blog/reddit-story-videos/anatomy.webp"),
      alt: "A Reddit-style post pops up over gameplay, then captions read the story word by word",
    },
    ogImage: "blog-reddit-story-videos.jpg",
    tools: ["reddit-post-generator"],
    modePath: "/gameplay-videos",
    faqs: [
      {
        q: "Is it allowed to use Reddit stories in videos?",
        a: "Posts belong to the people who wrote them. The safest route is to rewrite the story in your own words, change names and details, or write an original story in the same style. Don't show real usernames.",
      },
      {
        q: "Can Reddit story channels be monetized?",
        a: "Yes, but YouTube and TikTok demonetize channels that only re-upload or read other people's text with no added value. Rewritten or original stories, your own pacing, voice and edits are what count as your own work.",
      },
      {
        q: "How long should a Reddit story video be?",
        a: "60–90 seconds works best for Shorts and TikTok. Long stories can be split into parts, with a cliffhanger at the end of each part.",
      },
      {
        q: "What gameplay works best under Reddit stories?",
        a: "Minecraft parkour and Subway Surfers are the classics because they move constantly without being distracting. GTA driving suits crime or revenge stories.",
      },
    ],
  },
];

export function getPost(slug: string): BlogPost | undefined {
  return POSTS.find((p) => p.slug === slug);
}

export function postPath(slug: string): string {
  return `/blog/${slug}`;
}

/** Newest first. */
export function sortedPosts(): BlogPost[] {
  return [...POSTS].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/**
 * "Keep reading" picks for a post: the closest topics first (shared tools,
 * same category, same mode page), newest as the tiebreak. Picking by topic
 * instead of date spreads internal links across older posts too, which
 * helps search engines find and value them.
 */
export function relatedPosts(slug: string, count = 3): BlogPost[] {
  return (relatedMap(count).get(slug) ?? []).map((s) => POSTS.find((p) => p.slug === s)!);
}

const relatedCache = new Map<number, Map<string, string[]>>();

/** Words too common across posts to say anything about the topic. */
const COMMON_WORDS = new Set(
  "a an and the for of to in on how what with your you is are it best ideas idea video videos make making 2026 guide youtube shorts short tiktok reels channel faceless".split(" "),
);

/** Distinct topic words from a post's title and keywords. */
function topicWords(p: BlogPost): Set<string> {
  const text = `${p.title} ${p.keywords.join(" ")}`.toLowerCase();
  return new Set(text.split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !COMMON_WORDS.has(w)));
}

/**
 * Picks for every post at once, so links can be balanced: each pick that a
 * post already received lowers its score a little, so close topics still win
 * but no post ends up with none. Deterministic (oldest post first).
 */
function relatedMap(count: number): Map<string, string[]> {
  const cached = relatedCache.get(count);
  if (cached) return cached;
  const words = new Map(POSTS.map((p) => [p.slug, topicWords(p)]));
  const topic = (a: BlogPost, b: BlogPost): number => {
    const wa = words.get(a.slug)!;
    const wb = words.get(b.slug)!;
    const shared = [...wa].filter((w) => wb.has(w)).length;
    const keywordOverlap = shared / Math.max(1, Math.min(wa.size, wb.size));
    return (
      keywordOverlap * 6 +
      a.tools.filter((t) => b.tools.includes(t)).length * 2 +
      (a.category === b.category ? 1 : 0) +
      (a.modePath === b.modePath ? 1 : 0)
    );
  };
  const inbound = new Map<string, number>(POSTS.map((p) => [p.slug, 0]));
  const map = new Map<string, string[]>();
  const newestFirst = sortedPosts();
  for (const post of [...newestFirst].reverse()) {
    const picks = newestFirst
      .filter((p) => p.slug !== post.slug)
      .map((p) => ({ p, s: topic(post, p) - 0.75 * (inbound.get(p.slug) ?? 0) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, count)
      .map(({ p }) => p.slug);
    for (const s of picks) inbound.set(s, (inbound.get(s) ?? 0) + 1);
    map.set(post.slug, picks);
  }
  relatedCache.set(count, map);
  return map;
}

export function formatPostDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
