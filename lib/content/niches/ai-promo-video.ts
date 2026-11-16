import type { NicheEntry } from "../niches";
import { CLIP_COST } from "../ai-clip-costs";
import { contentAssetUrl } from "../assets";
import { CREATVID, andList } from "../competitors";
import { AI_FILM_COST, COST_30, UGC_PRODUCT_COST, n } from "../video-costs";

// /videos/ai-promo-video: the broad "AI promo video generator" page for small
// businesses, shops and anyone announcing a sale, launch or event. It owns
// promotions (organic posts on a schedule), not paid-ad testing (N36
// /videos/ai-video-ads) or product shots (N31 /videos/ai-product-video).
// Every claim is product fact:
//  - Faceless Stock reads ?brief= (the CTA); 30/60/90 s; voices, caption
//    looks and music names exist in the form (faceless/constants.ts,
//    lib/captions/styles.ts, lib/music/catalog.ts).
//  - AI Film references are tagged Character / Object / Place
//    (lib/ai-media/images.ts), so a storefront photo can be the Place.
//  - UGC product mode and AI Clip start frames as on N31/N36.
//  - Auto-post platforms come from CREATVID.publishTo.
// US dates checked: Thanksgiving Nov 26, Black Friday Nov 27, Small Business
// Saturday Nov 28, Cyber Monday Nov 30, 2026. Former-price rule: FTC Guides
// Against Deceptive Pricing, 16 CFR 233.1.
// Samples: the landing use-case bakery clip (AI Film, with sound), the
// dashboard AI Clip street-food clip and the gym-floor product shot from the owner's sneaker ad
// (render.sh nov-16).

export const AI_PROMO_VIDEO: NicheEntry = {
  slug: "ai-promo-video",
  status: "live",
  name: "AI promo video",
  noun: "promo",
  summary: "Sale, launch, event or weekly special: a narrated promo video for your business in minutes, then scheduled to five platforms.",
  meta: {
    title: "AI Promo Video Generator for Sales & Launches | CreatVid",
    description:
      "Turn an offer into a promo video: a narrated sale, launch or event video with captions and music, or a scene in your own shop. Schedule it to 5 platforms.",
    keywords: [
      "ai promo video generator",
      "promo video maker",
      "promotional video maker",
      "ai promotional video generator",
      "business promo video maker",
      "sale promo video",
    ],
  },
  ogImage: "niche-ai-promo-video.jpg",
  publishedAt: "2026-11-16",
  updatedAt: "2026-11-16",
  hero: {
    title: "AI Promo Video Generator",
    accent: "Promo",
    lead: "Type the offer, the dates and where to find you, and get a 30-second promo video with a voiceover, captions and music, ready for Reels, TikTok and Shorts. Want your own shop or product in it? Use a photo of it. Then schedule the announcement, the reminder and the last call in one sitting.",
    points: [
      `A 30-second promo from ${n(COST_30.stock)} credits`,
      "Your storefront or product from a photo",
      `Scheduled to ${andList([...CREATVID.publishTo])}`,
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "What are you promoting?",
    value:
      "30-second Black Friday promo for Maple Street Coffee, a neighborhood coffee shop. Offer: buy one bag of whole beans, get the second half off, Friday through Sunday only. Cozy café scenes, warm and upbeat. End with: 214 Maple Street, open 7 a.m.",
    ideas: [
      "Grand opening of a yoga studio, first class free",
      "Small Business Saturday sale at a bookstore",
      "Back in stock: our best-selling candle scents",
      "Weekend brunch special at a diner",
    ],
  },
  studio: { voice: "Riley - Upbeat US", captions: "Bold box, center", music: "Pop Pulse", spec: "9:16 · 30s" },
  faqLead: "What business owners ask before making promo videos with AI.",
  samples: [
    {
      video: contentAssetUrl("niche/ai-promo-video/bakery-brand-story-web.mp4"),
      poster: contentAssetUrl("niche/ai-promo-video/bakery-brand-story.webp"),
      label: "Bakery brand story · AI Film",
      sound: true,
    },
    {
      video: contentAssetUrl("niche/ai-promo-video/street-food-teaser-web.mp4"),
      poster: contentAssetUrl("niche/ai-promo-video/street-food-teaser.webp"),
      label: "Street food teaser · AI Clip",
    },
    {
      video: contentAssetUrl("niche/ai-promo-video/sneaker-launch-shot-web.mp4"),
      poster: contentAssetUrl("niche/ai-promo-video/sneaker-launch-shot.webp"),
      label: "Launch teaser shot · from a product photo",
    },
  ],
  hooks: {
    title: "Promo openers that put the offer first",
    lead: "A promo has one job in its first second: say what's on offer and why now. Each of these leads with the deal, the date or the news, not the business name, and fits a 30-second voiceover.",
    items: [
      "Three days only: the second bag is half off.",
      "We're open. First class is on us this week.",
      "Small Business Saturday: everything in the window is 20% off.",
      "Back in stock, and last time it sold out in a weekend.",
      "Thanksgiving pies, pre-ordered by Monday, picked up warm Wednesday.",
      "Your Sunday plans: bottomless coffee and the best pancakes on Main Street.",
      "Last call. The sale ends at midnight.",
      "New on the menu, and only until the snow melts.",
    ],
  },
  script: {
    title: "A 30-second Black Friday promo, line by line",
    lead: "This is the brief from the box above, written out. Faceless writes a script like it from your offer and covers it with matching stock footage. Black Friday 2026 falls on November 27, with Small Business Saturday on the 28th and Cyber Monday on the 30th.",
    name: "Maple Street Coffee, Black Friday",
    length: "30s · 9:16 · Stock footage",
    beats: [
      {
        time: "0–4s",
        label: "Hook",
        line: "Black Friday at Maple Street: the second bag is half off.",
        visual: "Close-up of coffee beans pouring into a paper bag, warm morning light.",
      },
      {
        time: "4–11s",
        label: "Offer",
        line: "Buy any bag of whole beans and take the second one home for half price.",
        visual: "Shelves of coffee bags, a hand picking two of them.",
      },
      {
        time: "11–18s",
        label: "Why it's worth it",
        line: "Roasted here every Tuesday, ground to order, and enough to last you past New Year's.",
        visual: "A small roaster turning, beans tumbling; then a grinder at the counter.",
      },
      {
        time: "18–24s",
        label: "When",
        line: "Friday through Sunday only. When the shelf's empty, it's over.",
        visual: "A busy café counter, a barista handing over a cup.",
      },
      {
        time: "24–30s",
        label: "Where",
        line: "214 Maple Street. Doors open at seven. See you there.",
        visual: "A cozy storefront at dawn, lights on inside, steam rising from a cup.",
      },
    ],
  },
  settings: {
    title: "Best settings for promo videos",
    lead: "A promo gets watched once, in a feed, by people who mostly know you already. These settings get the offer across in that one watch.",
    items: [
      {
        label: "Format",
        value: "Stock footage, to start",
        why: `A narrated promo over real stock footage is the cheapest promo that still looks like a real video: ${n(COST_30.stock)} credits for 30 seconds. Switch to AI Film when you want your own shop on screen, or to UGC when a person should present the product.`,
      },
      {
        label: "Length",
        value: "30 seconds",
        why: "Enough for the offer, one reason to care, the dates and the address. A promo has nothing to explain at 60 seconds that it couldn't at 30, and it gets watched to the end, where the address is.",
      },
      {
        label: "Voice",
        value: "Riley - Upbeat US",
        why: "Sales and openings want energy. For a brand story or a family business anniversary, switch to Jordan - Warm US, which sounds like the owner, not an announcer.",
      },
      {
        label: "Captions",
        value: "Bold box, center",
        why: "Many people watch promos with the sound off. A boxed caption keeps the offer readable over any footage, and the center keeps it clear of each app's buttons and captions.",
      },
      {
        label: "Music",
        value: "Pop Pulse",
        why: "Bright and steady under a voiceover. For a café, bakery or bookstore, Corner Café's acoustic guitar fits better than anything with a drop.",
      },
      {
        label: "Posting",
        value: "Three posts per promo",
        why: `Schedule the announcement, a reminder halfway through and a last call on the final day. CreatVid posts each one at the time you pick to ${andList([...CREATVID.publishTo])}, so a weekend sale is planned in one sitting.`,
      },
    ],
  },
  subgenres: {
    title: "Six kinds of promo video, and the format for each",
    lead: "\"Promo\" covers a weekend sale, a grand opening and a product drop. Each one has a different job, and CreatVid has a format that fits it.",
    items: [
      {
        name: "The sale",
        what: "A discount with a start and an end date, read out clearly. Holiday weekends, anniversaries, clearance.",
        look: `Faceless with Stock footage, ${n(COST_30.stock)} credits for 30 seconds.`,
        hook: "Three days only: the second bag is half off.",
      },
      {
        name: "The launch teaser",
        what: "A few seconds of a new product looking its best, posted before the drop. Built from your own product photo.",
        look: `AI Clip with your photo as the start frame, from ${n(CLIP_COST.pvideo5)} credits for 5 seconds; ${n(CLIP_COST.seedance5)} on Seedance 2.0.`,
        hook: "Friday at 9 a.m. You've been asking.",
      },
      {
        name: "Grand opening or event",
        what: "Your actual storefront, a crowd, a ribbon. Add a photo of the shop as a Place reference and AI Film sets the scene there.",
        look: `AI Film with a Place reference, ${n(AI_FILM_COST.high30)} credits for 30 seconds.`,
        hook: "We're open. First class is on us this week.",
      },
      {
        name: "The brand story",
        what: "Why the business exists, told in one scene: the 5 a.m. bake, the first customer, the family recipe. Like the bakery sample above.",
        look: `AI Film, ${n(AI_FILM_COST.high30)} credits for 30 seconds, characters speak their own lines.`,
        hook: "Worth every early morning.",
      },
      {
        name: "The presented product",
        what: "A person holds the product and says why it's on sale this week. Works for shops that sell a few hero products.",
        look: `UGC with your product photo, ${n(UGC_PRODUCT_COST.high30)} credits for 30 seconds at High.`,
        hook: "This is the one people come back for. It's 20% off till Sunday.",
      },
      {
        name: "Weekly special",
        what: "The same slot every week: Tuesday's menu, Friday's new arrivals, the weekend class. Regulars start watching for it.",
        look: `Faceless with Stock footage, ${n(COST_30.stock)} credits, one brief per week.`,
        hook: "This week's special lasts exactly as long as the dough does.",
      },
    ],
  },
  craft: {
    title: "What makes a promo video bring people in",
    lead: "A promo is judged by who shows up, not by views. These are the details that turn a watch into a visit or an order.",
    items: [
      {
        title: "Say the deal before the name",
        body: "People who don't know you yet won't wait for the offer. Open on what it is and when it ends, and say the business name once, near the end, with the address or link.",
      },
      {
        title: "Put the date and place on screen",
        body: "Write the dates and the street address into the brief so they're spoken and captioned. Viewers who watch on mute should still know where to go and until when.",
      },
      {
        title: "Use your real shop and product",
        body: "Stock footage is fine for a sale, but regulars should recognize you. Add your storefront as a Place reference in AI Film, your product photo in UGC, or your product as the first frame in AI Clip.",
      },
      {
        title: "Make \"was\" prices real",
        body: "In the US, the FTC's pricing guides say a \"was $40, now $25\" comparison only holds up if you actually offered the item at $40, openly and in good faith, for a reasonably long time before the sale. Don't invent a former price to make the discount look bigger.",
      },
      {
        title: "Giveaways need a free way in",
        body: "In the US, a contest that requires a purchase to enter can count as an illegal lottery, which is why sweepstakes say \"No purchase necessary.\" If the promo is a giveaway, put the free entry route and the end date in the caption.",
      },
      {
        title: "Schedule the whole run at once",
        body: "One video posted once is forgotten by the next day. Render the announcement and the last call together and schedule them in one sitting; the last call is often the post that brings people in.",
      },
    ],
  },
  faqs: [
    {
      q: "Can AI make a promo video for my business?",
      a: "Yes. Type the offer, the dates and where to find you, and CreatVid writes the script, records the voiceover and adds footage, captions and music. You get a finished 9:16, 1:1 or 16:9 promo in a few minutes and can change any line before you render.",
    },
    {
      q: "How long should a promo video be?",
      a: "30 seconds for social posts. It's long enough for the offer, one reason to care, the dates and the address, and short enough that people see the end. Use 60 seconds only for a brand story or an event with a lot to show.",
    },
    {
      q: "Can I put my own shop or product in the video?",
      a: "Yes. In AI Film, add a photo of your storefront as a Place reference and the scenes happen there. In UGC, upload a product photo and an AI creator holds it or stands beside it. In AI Clip, use your product photo as the first frame.",
    },
    {
      q: "Can I schedule promo videos to post automatically?",
      a: `Yes. Connect your accounts once, then put each video on the calendar with its caption. CreatVid posts it at that time to ${andList([...CREATVID.publishTo])}, so the announcement, reminder and last call go out on their own.`,
    },
    {
      q: "How much does an AI promo video cost?",
      a: `A 30-second Stock footage promo costs ${n(COST_30.stock)} credits. A 30-second AI Film scene in your own shop costs ${n(AI_FILM_COST.high30)}, and a 30-second UGC promo with your product ${n(UGC_PRODUCT_COST.high30)} at High. A 5-second AI Clip teaser starts at ${n(CLIP_COST.pvideo5)} credits.`,
    },
    {
      q: "Do I need to label AI promo videos?",
      a: "TikTok and YouTube ask you to label realistic AI-generated people and scenes, so AI Film and UGC promos should carry the label. When CreatVid posts to TikTok or YouTube, the AI label is switched on for every video, and on TikTok you can also mark the post as promoting your own brand.",
    },
  ],
  related: {
    blog: "how-to-make-ai-videos",
    tool: "youtube-shorts-script-generator",
    mode: "/faceless-videos",
    extra: {
      href: "/videos/ai-video-ads",
      kicker: "Video type",
      title: "AI video ad generator",
      body: "Paid ads where an AI creator holds your product, with 3D product shots and hooks to test.",
    },
  },
};
