import { ARCADS, ARCADS_STARTER_VIDEOS, CREATVID, andList, otherTool, usdPerMonth } from "../competitors";
import type { AlternativesPage } from "../compare";
import { UGC_PRODUCT_COST, n } from "../video-costs";

// /alternatives/arcads. Each reason to look elsewhere is tied to something on
// Arcads' own help center or home page (checked ARCADS.checkedAt), not to
// anonymous reviews. Arcads publishes no dollar prices outside its app, so this
// page never quotes one. Picks come from OTHER_TOOLS in ../competitors.ts.
// There's no CreatVid vs Arcads page yet (V8), so vsSlug is left out.

const starter = CREATVID.starter;
const platforms = andList(CREATVID.publishTo);
const makeugc = otherTool("makeugc");
const creatify = otherTool("creatify");
const billo = otherTool("billo");
const arcadsStarter = ARCADS.plans[0];

export const ARCADS_ALTERNATIVES: AlternativesPage = {
  kind: "alternatives",
  slug: "arcads",
  status: "live",
  competitor: "Arcads",
  shortTitle: "Arcads alternatives",
  summary: "Five tools to use instead of Arcads for AI UGC ads, led by CreatVid, with prices, product-in-hand support and what each one is best at.",
  meta: {
    title: "5 Arcads Alternatives for AI UGC Ads (2026) | CreatVid",
    description: "The best Arcads alternatives in 2026, led by CreatVid, plus MakeUGC, Creatify, HeyGen and Billo, with public prices, free plans and product-in-hand ads.",
    keywords: [
      "arcads alternative",
      "arcads alternatives",
      "arcads ai alternative",
      "cheaper alternative to arcads",
      "apps like arcads",
      "sites like arcads",
    ],
  },
  ogImage: "alternatives-arcads.jpg",
  publishedAt: "2026-11-21",
  updatedAt: "2026-11-21",
  checkedAt: ARCADS.checkedAt,
  ctaHref: "/dashboard/create/ugc",
  creatvidPath: "/ugc-videos",
  creatvidCard: {
    what: "AI UGC videos from a script: one of 19 AI creators speaks it lip-synced, with captions, and can hold, set down or stand beside your uploaded product while 3D product shots cut in. The same plan makes faceless, 3D character, gameplay and AI Film videos.",
    bestFor: "Creators and small brands that want UGC ads with their real product at a listed price, posted to five platforms.",
    priceNote: `${starter.name}: ${n(starter.credits)} credits, about ${Math.floor(starter.credits / UGC_PRODUCT_COST.high30)} 30-second UGC ads with your product at High quality`,
  },
  hero: {
    title: "Arcads alternatives",
    lead: `Arcads is built for ad teams that test hundreds of creatives, and it shows its prices only inside the app. If you want a price you can see first, and UGC ads that sit next to your organic videos and post themselves, CreatVid is our top pick: its AI creators hold your real product, and it schedules each video to ${platforms}. Four more alternatives follow, each checked on its own site on November 21, 2026.`,
  },
  takeaways: [
    `CreatVid is the top Arcads alternative for creators and small brands: an AI creator holds, sets down or stands beside your uploaded product, 3D product shots cut in, and the video is scheduled to ${platforms}. Plans start at ${usdPerMonth(starter.monthlyPrice)}, listed on its site.`,
    `Arcads lists plans in credits (Starter is ${n(arcadsStarter.credits)} a month) and says current dollar prices are on the pricing page inside its app; a talking-actor video of up to ${ARCADS.talkingActorMaxMinutes} minutes uses ${n(ARCADS.talkingActorCredits)} credits, so Starter covers about ${ARCADS_STARTER_VIDEOS} (checked November 21, 2026).`,
    `MakeUGC (from ${makeugc.startingPrice?.label}) has AI actors who can hold your product, 300+ on Starter and 1,000+ on Pro, with exports up to 4K and a $1 trial.`,
    `Creatify has a free plan (10 credits a month, watermarked exports) and paid plans from ${creatify.startingPrice?.label}.`,
    `Billo isn't AI: real people film your product, from about ${billo.startingPrice?.label} per Billo's own blog, which suits ads that need a genuine testimonial.`,
  ],
  verdict: `CreatVid is the Arcads alternative to pick if you're a creator or a small brand: the price is on the site, an AI creator speaks your script while holding your real product, and CreatVid schedules it to ${platforms}. The same plan makes faceless, 3D character and AI Film videos for your organic channels.`,
  edgeLead: "Arcads is ahead on actor choice, custom actors, longer takes and translation.",
  reasons: [
    {
      title: "You want to see the price before you sign up",
      body: `Arcads' help center lists its plans in credits and says current prices are on the pricing page inside the app. Its trial needs a card and starts the Starter plan after 72 hours unless you cancel. CreatVid's plans are listed on its site, from ${usdPerMonth(starter.monthlyPrice)} for ${n(starter.credits)} credits.`,
    },
    {
      title: "Your ads should post themselves",
      body: `Arcads' pages describe making and translating ads, not posting them. CreatVid schedules each finished video to ${platforms}, so organic UGC-style posts go out on the days you pick without a separate scheduler.`,
    },
    {
      title: "You want product shots in the same video",
      body: `Arcads can put your product in an actor's hand. In CreatVid, the creator holds, sets down or stands beside your uploaded product, and 3D shots of the product cut into the same video. A 30-second UGC ad with your product is ${n(UGC_PRODUCT_COST.high30)} credits at High quality.`,
    },
    {
      title: "You make more than ads",
      body: "Arcads is an ad studio. CreatVid's same credits also make faceless videos, Reddit stories over gameplay, lip-synced 3D characters, AI films and single AI clips, so a brand's ads and its organic channels come from one plan.",
    },
  ],
  picks: ["creatvid", "makeugc", "creatify", "heygen", "billo"],
  creatvidHighlights: [
    `Prices on the site: Starter is ${usdPerMonth(starter.monthlyPrice)} for ${n(starter.credits)} credits`,
    "The creator holds, sets down or stands beside your product, with 3D product shots cut in",
    `Lip-synced creators, with the script and captions in ${CREATVID.voiceLanguages} languages`,
    `Scheduled to ${platforms}, plus faceless, 3D and AI Film videos from the same credits`,
  ],
  howToChoose: [
    { need: `UGC ads with your real product, at a price you can see, posted to ${platforms}`, pick: "creatvid" },
    { need: "One plan for ads plus organic faceless, 3D character and AI Film videos", pick: "creatvid" },
    { need: "The biggest actor library with product in hand, exported in 4K", pick: "makeugc" },
    { need: "Ads from a product page link, and a free plan to try first", pick: "creatify" },
    { need: "An avatar of yourself, translated into other languages", pick: "heygen" },
    { need: "Real people filming a genuine testimonial", pick: "billo" },
  ],
  faqs: [
    {
      q: "What is the best alternative to Arcads?",
      a: `For creators and small brands, CreatVid: its price is on the site, its AI creators hold your real product with 3D product shots cut in, and it schedules videos to ${platforms}. For the biggest actor library, MakeUGC. For a free plan, Creatify. For real human creators, Billo.`,
    },
    {
      q: "How much does Arcads cost?",
      a: `Arcads doesn't publish dollar prices outside its app. Its help center lists plans by credits, from ${n(arcadsStarter.credits)} a month on Starter to ${n(ARCADS.plans[ARCADS.plans.length - 1].credits)} on Business, with ${ARCADS.yearlyDiscount} off yearly. A talking-actor video of up to ${ARCADS.talkingActorMaxMinutes} minutes uses ${n(ARCADS.talkingActorCredits)} credits, so Starter covers about ${ARCADS_STARTER_VIDEOS} a month.`,
    },
    {
      q: "Is there a free alternative to Arcads?",
      a: "Creatify and HeyGen both list free plans with watermarked exports: Creatify gives 10 credits a month, HeyGen 3 videos a month of up to a minute. Arcads itself offers a 72-hour trial with 1,000 credits, but it needs a card and rolls into the Starter plan unless you cancel.",
    },
    {
      q: "Which AI UGC tools can show the creator holding my product?",
      a: "CreatVid, Arcads and MakeUGC all put your product in the AI creator's hand from a product photo. CreatVid also lets the creator set it down or stand beside it, and cuts in 3D shots of the product. Whichever you use, don't script the AI creator to claim they've used it: that's a fake testimonial.",
    },
  ],
  sources: [...ARCADS.sources],
  related: [
    { href: "/ugc-videos", kicker: "Video mode", title: "AI UGC video generator", body: `AI creators lip-synced in one take, ${starter.name} plan from ${usdPerMonth(starter.monthlyPrice)}.` },
    { href: "/videos/ai-video-ads", kicker: "Ads", title: "AI video ad generator", body: "Six ad angles and the settings for UGC ads where the creator holds your product." },
    { href: "/videos/ai-product-video", kicker: "Product", title: "AI product video generator", body: "Cinematic shots of your product from one photo, plus 3D brand mascots." },
    { href: "/blog/best-ai-ugc-video-generators", kicker: "Ranked", title: "Best AI UGC video generators", body: "Five AI UGC tools ranked on product-in-hand ads, actors, price and posting." },
  ],
};
