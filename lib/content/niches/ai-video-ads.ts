import type { NicheEntry } from "../niches";
import { contentAssetUrl } from "../assets";
import { STARTER_PLAN, UGC_PRODUCT_COST, n } from "../video-costs";
import { PRODUCT_MIN_SIDE, PRODUCT_SHARP_SIDE } from "../../ugc-product/photo-rules";

// /videos/ai-video-ads: the broad "AI video ad generator" page for anyone who
// runs paid social (Meta, TikTok, YouTube). It owns the ad angle: hooks,
// angles, testing, placements and ad rules. Every claim is product fact:
//  - UGC product mode (pipeline v2, live for every user): one product photo
//    (min 512 px shortest side, 1024+ for sharp labels) plus up to 2 angle
//    photos; poses Auto / Hold it / Both hands / On a table / Next to it
//    (lib/ugc-product/photo-rules.ts suggestInteraction); "3D product shots"
//    toggle, on by default (2/3/4 shots at 30/60/90s, lib/billing/credits.ts);
//    "End card" toggle, off by default (ProductFields.tsx).
//  - The script's claims guard (lib/ugc-product/script.ts) never invents
//    prices, discounts, codes, certifications, health effects, results,
//    timelines, rankings or named-brand comparisons; only the brief and the
//    printed label count. Sensitive categories get a stricter script; blocked
//    ones can't be used (lib/ugc-product/analysis.ts).
//  - The UGC form reads ?brief= (AvatarVideoForm).
// Costs come from the rate card (UGC_PRODUCT_COST in video-costs.ts).
// Samples: the owner's sneaker ad (UGC + product, 2026-11-16) as a web copy
// with sound, and its macro 3D product shot (render.sh nov-16). The older UGC
// showcase clips script first-person experiences ("tastes like dessert", "I
// tried this for seven days"), which this page's FTC advice warns against, so
// none of them is used here.
// /ugc-videos keeps "ai ugc video generator / ai ugc ads"; N31 keeps "ai
// product video generator / ai commercial generator"; N37 keeps "promo video".

export const AI_VIDEO_ADS: NicheEntry = {
  slug: "ai-video-ads",
  status: "live",
  name: "AI video ad",
  noun: "ad",
  summary: "A 30-second ad where an AI creator holds your real product and pitches it, with 3D product shots cut in. Test five hooks without a reshoot.",
  meta: {
    title: "AI Video Ad Generator: UGC Ads With Your Product | CreatVid",
    description:
      "Make video ads from one product photo: an AI creator holds your product and pitches it, with 3D product shots and captions, for Meta, TikTok and YouTube.",
    keywords: [
      "ai video ad generator",
      "ai ad generator",
      "ai video ad maker",
      "ai ad maker",
      "video ad maker",
      "facebook video ad maker",
      "ai ad creative generator",
    ],
  },
  ogImage: "niche-ai-video-ads.jpg",
  publishedAt: "2026-11-16",
  updatedAt: "2026-11-16",
  hero: {
    title: "AI Video Ad Generator",
    accent: "Ad",
    lead: "Upload one photo of your product and say what the ad should sell. An AI creator holds it, sets it on the table or stands next to it, and pitches it to camera, while 3D shots of your product cut in. Change the first line, render again, and you have the next variation to test.",
    points: [
      "Your real product in the creator's hands, not a lookalike",
      "3D product shots and captions built into the edit",
      `A 30-second ad for ${n(UGC_PRODUCT_COST.high30)} credits at High`,
    ],
  },
  createPath: "/dashboard/create/ugc",
  brief: {
    label: "What should the ad sell?",
    value:
      "30-second ad for our insulated steel water bottle. Hook: \"This is the bottle that ends warm water at your desk.\" Show three things: double-wall steel, a leak-proof lid, fits a car cup holder. Friendly presenter, no personal stories. End with: tap Shop Now.",
    ideas: [
      "Launch ad for a running shoe: three features, Shop Now",
      "Holiday gift ad for a cast-iron skillet",
      "Problem-and-fix ad for a cable organizer",
      "Ad for a lavender body lotion: scent, texture, routine",
    ],
  },
  studio: { voice: "Jessica", captions: "Spotlight, center", music: "Quiet Impact", spec: "9:16 · 30s" },
  faqLead: "What advertisers ask before running AI video ads.",
  samples: [
    {
      video: contentAssetUrl("niche/ai-video-ads/sneaker-ugc-ad-web.mp4"),
      poster: contentAssetUrl("niche/ai-video-ads/sneaker-ugc-ad.webp"),
      label: "Sneaker ad · UGC with product, 30s",
      sound: true,
    },
    {
      video: contentAssetUrl("niche/ai-video-ads/sneaker-3d-shot-web.mp4"),
      poster: contentAssetUrl("niche/ai-video-ads/sneaker-3d-shot.webp"),
      label: "3D product shot from the same ad",
    },
  ],
  hooks: {
    title: "Ad hooks that stop the scroll",
    lead: "In a paid feed, the first line decides whether you pay for a view or a skip. Each of these names a problem, a promise or a reason to stay, and none of them asks the AI creator to pretend they bought the product.",
    items: [
      "If your water's warm by lunch, this is for you.",
      "Three things this backpack does that yours doesn't.",
      "Don't buy another phone charger until you've seen this one.",
      "Here's the problem with cheap blenders nobody mentions.",
      "Your holiday list is missing this.",
      "Before you spend $150 on a desk chair, sit through this.",
      "Your cutting board is dulling your knives. Here's the fix.",
      "Watch what this lid does when the bottle tips over.",
    ],
  },
  script: {
    title: "A 30-second UGC ad, beat by beat",
    lead: "This is the shape of the sneaker ad above: hook, problem, product, proof, offer, call to action. Paste a brief like this and the script follows it, using only facts you wrote or that are printed on the product. The 3D shots land on the product lines by themselves.",
    name: "The Pacer launch ad",
    length: "30s · 9:16 · UGC + product",
    beats: [
      {
        time: "0–3s",
        label: "Hook",
        line: "\"Your running shoes shouldn't feel dead after one season.\"",
        visual: "The creator at a desk, the shoe on the table in front of them. Pose: On a table.",
      },
      {
        time: "3–8s",
        label: "Problem",
        line: "\"Most foam packs down, and every run starts to feel the same.\"",
        visual: "Creator to camera, one hand resting beside the shoe.",
      },
      {
        time: "8–14s",
        label: "Product",
        line: "\"This is the Pacer. The sole has an air chamber you can actually see.\"",
        visual: "3D product shot: a slow macro move along the glowing sole.",
      },
      {
        time: "14–21s",
        label: "Proof",
        line: "\"Knit upper, a heel tab you can grab, and it's built for daily miles.\"",
        visual: "Back on the creator, who taps the heel tab on the line.",
      },
      {
        time: "21–26s",
        label: "Offer",
        line: "\"Launch week, shipping's free.\"",
        visual: "3D product shot: the shoe on a gym floor, light sweeping across it.",
      },
      {
        time: "26–30s",
        label: "Call to action",
        line: "\"Tap Shop Now and grab your size.\"",
        visual: "The creator smiles and gestures to the shoe. End card optional: product name and CTA.",
      },
    ],
  },
  settings: {
    title: "Best settings for AI video ads",
    lead: "UGC with a product has five extra choices on top of the usual creator, voice and captions. These are the ones that change how an ad performs.",
    items: [
      {
        label: "Product photo",
        value: `${n(PRODUCT_SHARP_SIDE)} px or larger, plain background`,
        why: `CreatVid rejects photos under ${n(PRODUCT_MIN_SIDE)} px on the short side and warns below ${n(PRODUCT_SHARP_SIDE)} px, because small label text turns soft. Use one product, no people, no collage and no watermark. Add up to two more angles (back, side) so 3D shots that turn the product stay true.`,
      },
      {
        label: "How the creator shows it",
        value: "Auto, or pick the pose",
        why: "Auto picks from the product's size: handheld items go in one hand, larger ones in both hands, tabletop items on the table, and cars or furniture stand next to the creator. Override it when the ad needs it, for example On a table for a product with a big front label.",
      },
      {
        label: "3D product shots",
        value: "On",
        why: `Short cinematic clips of your product cut in while the creator talks: two in a 30-second ad, three in 60, four in 90. They give the viewer's eye a reset and show the details a talking shot can't. Off, the ad costs ${n(UGC_PRODUCT_COST.high30FrameOnly)} credits instead of ${n(UGC_PRODUCT_COST.high30)} at 30 seconds.`,
      },
      {
        label: "Length",
        value: "30 seconds",
        why: `Long enough for hook, product, proof and call to action, short enough to watch to the end. Make the 60-second version (${n(UGC_PRODUCT_COST.high60)} credits) only once a 30-second hook is winning.`,
      },
      {
        label: "Quality",
        value: "High to test, Ultra High to scale",
        why: `High renders at 768p, ${n(UGC_PRODUCT_COST.high30)} credits for 30 seconds. Ultra High renders at 1080p for sharper faces and labels, ${n(UGC_PRODUCT_COST.ultra30)} credits. Test hooks on High; re-render the winner on Ultra before you put real budget behind it.`,
      },
      {
        label: "Captions",
        value: "Center placement",
        why: "Meta's Reels ad guide asks you to keep the top 14%, the bottom 35% and 6% on each side of a 9:16 ad free of text, because the account name, ad copy and button sit there. Center captions stay clear of Meta's, TikTok's and YouTube's buttons.",
      },
      {
        label: "End card",
        value: "On for cold traffic",
        why: "Off by default. Turn it on and the ad closes on your product with its name and a call to action, which helps viewers who don't know the brand yet remember what they saw.",
      },
    ],
  },
  subgenres: {
    title: "Six ad angles, and what to put in the brief",
    lead: "The same product can be sold six ways. Each angle is a different first line and a different middle, so make one ad per angle and let the results tell you which one your buyers respond to.",
    items: [
      {
        name: "Problem and fix",
        what: "Open on the annoyance, then show the product ending it. The most dependable angle for products that solve something small and daily.",
        look: "Brief: the problem in one sentence, the three features that fix it. Pose: Hold it.",
        hook: "\"If your cables live in a knot behind the desk, look at this.\"",
      },
      {
        name: "Feature tour",
        what: "Three things the product does, counted out loud. Counting gives viewers a reason to stay until number three.",
        look: "Brief: exactly three features, most surprising last. 3D product shots on, so each feature gets a close-up.",
        hook: "\"Three things this backpack does that yours doesn't.\"",
      },
      {
        name: "Offer and deadline",
        what: "A real sale with a real end date. The script only mentions a price, discount or code that you typed into the brief.",
        look: "Brief: the exact offer, the end date and the CTA. End card on.",
        hook: "\"Through Monday, the whole set ships free.\"",
      },
      {
        name: "Objection",
        what: "Answer the question that stops people buying: the price, the size, whether it's worth it.",
        look: "Brief: the objection as the hook, then the honest answer. Pose: Both hands, product turned toward the lens.",
        hook: "\"Is a $40 water bottle worth it? Here's what the money buys.\"",
      },
      {
        name: "Gift angle",
        what: "Sell to the buyer, not the user. Peaks from Black Friday to Christmas and again before Mother's and Father's Day.",
        look: "Brief: who it's for and why it's an easy gift. 30 seconds.",
        hook: "\"For the dad who says he doesn't need anything.\"",
      },
      {
        name: "Big product, beside the creator",
        what: "Cars, e-bikes, furniture and grills can't be held. The creator stands beside them in the scene and walks the viewer through the features.",
        look: "Pose: Next to it (Auto picks it for vehicles and furniture). 16:9 works well for YouTube.",
        hook: "\"Here's everything that fits in the back of this thing.\"",
      },
    ],
  },
  craft: {
    title: "Run AI ads that last past the first week",
    lead: "Most ad accounts don't fail on production. They fail on testing too little and on claims that get the ad rejected. Both are cheaper to fix here than in the ad manager.",
    items: [
      {
        title: "Test hooks, not edits",
        body: "Keep the product, creator and middle the same, and change only the first line. Five ads with five hooks tell you more than five ads that differ everywhere. Each version is a new render, so write all five briefs before you start.",
      },
      {
        title: "Write the creator as a presenter",
        body: "In the US, the FTC's rule on fake reviews has applied since October 21, 2024. It covers testimonials attributed to people who don't exist and experiences that never happened. An AI creator saying \"here's what it does\" is fine; \"I've used this for a month\" isn't. CreatVid's script won't add claims you didn't give it, but it can't know whether yours are true.",
      },
      {
        title: "Only claim what's in the brief",
        body: "The ad script uses facts from your brief and from what's printed on the product, and nothing else: no invented prices, discounts, codes, \"clinically proven\", \"best-selling\" or comparisons with named brands. Supplements, skincare, alcohol, finance and gambling products get a stricter script. Weapons, vapes, tobacco, adult products and prescription medicine can't be used at all.",
      },
      {
        title: "Shoot the photo for the ad",
        body: "The product in the ad is drawn from your photo, so the photo is the ceiling. Daylight or a softbox, a plain background, the label facing the camera, and nothing else in the frame. A sharp phone photo is enough. Check the label at full size in the finished ad before you spend on it.",
      },
      {
        title: "Keep AI voices off TikTok Shop links",
        body: "TikTok Shop's US quality rules for shoppable videos and LIVEs don't allow AI-generated voices. Run these ads as regular in-feed ads or organic posts, and don't attach a TikTok Shop product link to them. Every other platform takes them as normal video ads.",
      },
      {
        title: "Label it",
        body: "TikTok and YouTube ask you to label realistic AI people, and ad platforms are adding AI labels of their own. Use the disclosure option when you upload the ad. When CreatVid posts organically to TikTok or YouTube, the AI label is switched on for you.",
      },
    ],
  },
  faqs: [
    {
      q: "Can the AI creator hold my actual product?",
      a: "Yes. Upload a photo of your product in the UGC form and the creator holds it in one hand, holds it in both, sets it on a table in front of them, or stands next to it if it's large, like a car or a sofa. Auto picks the pose from the product's size, and you can change it.",
    },
    {
      q: "What makes a good product photo for an AI ad?",
      a: `One product on a plain background, sharp, with the label facing the camera, at least ${n(PRODUCT_SHARP_SIDE)} px on the short side. Photos under ${n(PRODUCT_MIN_SIDE)} px, collages, photos with several products and photos with a person's face are rejected before you pay, so the creator's face never changes.`,
    },
    {
      q: "How much does an AI video ad cost?",
      a: `A 30-second UGC ad with your product and 3D product shots costs ${n(UGC_PRODUCT_COST.high30)} credits at High (768p) or ${n(UGC_PRODUCT_COST.ultra30)} at Ultra High (1080p). Without 3D shots it's ${n(UGC_PRODUCT_COST.high30FrameOnly)}. Plans start at $${STARTER_PLAN.monthlyPrice} a month for ${n(STARTER_PLAN.credits)} credits.`,
    },
    {
      q: "Will the AI make claims about my product?",
      a: "Only the ones you give it. The script uses facts from your brief and the printed label, and leaves out prices, discounts, certifications, health effects and rankings unless you wrote them. Health, skincare, alcohol and finance products get a stricter script with no results claims.",
    },
    {
      q: "Can I run these as Facebook, Instagram and TikTok ads?",
      a: "Yes. Videos made on a paid plan can be used commercially. Download the MP4 and upload it in Meta Ads Manager, TikTok Ads Manager or Google Ads, in 9:16, 1:1 or 16:9. Use each platform's AI disclosure option, and don't attach TikTok Shop product links to AI-voiced videos.",
    },
    {
      q: "Is it legal to use AI people in ads?",
      a: "In the US, yes, as presenters. The FTC's fake-reviews rule forbids presenting AI people as real customers: AI-written testimonials, invented experiences and reviews from people who don't exist. Keep the creator describing the product, keep every claim one you can back up, and disclose the ad as an ad.",
    },
  ],
  related: {
    blog: "viral-hooks-for-shorts",
    tool: "hook-generator",
    mode: "/ugc-videos",
    extra: {
      href: "/videos/ai-promo-video",
      kicker: "Video type",
      title: "AI promo video generator",
      body: "Sales, launches and events: promo videos for your business, scheduled to five platforms.",
    },
  },
};
