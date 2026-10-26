import type { BioStyleId } from "./bios";

// Content behind "Instagram Bio Ideas: 50 Examples by Account Type"
// (/blog/instagram-bio-ideas). The bio styles are the Bio Generator's own
// (./bios.ts), so the post and the tool use one vocabulary. Every example is
// written for this post, for made-up accounts, and must fit Instagram's
// 150-character limit (BIO_LIMIT); the post's blocks flag any that don't.
//
// Profile facts (checked 2026-10-27): bio 150 characters; up to 5 links in
// their own field (April 2023); professional accounts can show or hide a
// category label and contact options under Edit profile; name changes are
// limited to twice in 14 days. Instagram, "Breaking down how Instagram Search
// works" (Aug 25, 2021): search matches typed text to "relevant usernames,
// bios, captions, hashtags and places", and "sharing your location in your bio
// can make it easier for people in your area to find you".

export const BIO_LIMIT = 150;

export type ProfilePart = { id: string; name: string; does: string; limit: string };

/** The Instagram profile header, top to bottom. Numbers match the anatomy figure. */
export const PROFILE_PARTS: ProfilePart[] = [
  { id: "username", name: "Username", does: "The @handle people tag and type. Searchable.", limit: "Unique to you" },
  { id: "name", name: "Name", does: "Shown above the bio and searchable on its own. Room for one topic word after your name.", limit: "Change twice in 14 days" },
  { id: "category", name: "Category label", does: "Professional accounts only, such as \"Digital creator\". Uses no bio characters; you can hide it.", limit: "Optional" },
  { id: "bio", name: "Bio", does: "What you post, who it's for, why follow, the next step.", limit: "150 characters" },
  { id: "links", name: "Links", does: "Their own field under the bio. The first shows on the profile, the rest open from it.", limit: "Up to 5" },
  { id: "buttons", name: "Contact buttons", does: "Professional accounts can show Email, Call or other contact options instead of writing them into the bio.", limit: "Optional" },
];

/** The four parts of a bio, shown on one worked example. */
export const BIO_FORMULA = {
  example: "For families travelling Europe by train with kids under 10. Routes, timings and what actually worked. Free route planner below.",
  parts: [
    { id: "who", label: "Who it's for", text: "For families travelling Europe by train with kids under 10.", why: "A stranger knows in five words whether this account is for them." },
    { id: "what", label: "What you post", text: "Routes, timings and what actually worked.", why: "The topic in search words, and a hint of honesty that sets it apart." },
    { id: "next", label: "Next step", text: "Free route planner below.", why: "One reason to tap the link that sits right under the bio." },
  ],
  missing: "There's no \"why follow\" line here, and that's fine: \"what actually worked\" does that job. Not every bio needs all four parts; every bio needs the first two.",
};

export type BioIdea = { style: BioStyleId; text: string };
export type BioIdeaGroup = { id: string; name: string; tip: string; bios: BioIdea[] };

export const BIO_IDEA_GROUPS: BioIdeaGroup[] = [
  {
    id: "creators",
    name: "Educational and faceless creators",
    tip: "With no face on the account, the bio carries the identity. Name the format as well as the topic: stories, 60-second explainers, one fact a day.",
    bios: [
      { style: "clear", text: "60-second history stories: the battles, blunders and inventions your textbook skipped. New one every day." },
      { style: "audience", text: "For people who want to understand money without a finance degree. Plain-English explainers, one topic at a time." },
      { style: "promise", text: "One unsolved mystery a night, told in under a minute. Sources in every caption." },
      { style: "lines", text: "Space facts, checked\nThe universe in 60 seconds\nNew video Mon, Wed, Fri" },
      { style: "minimal", text: "Psychology, explained simply." },
    ],
  },
  {
    id: "food",
    name: "Food and recipes",
    tip: "Say the constraint, not just the cuisine. \"Vegan\" is crowded; \"vegan dinners in 20 minutes with five ingredients\" tells a visitor exactly why to follow.",
    bios: [
      { style: "clear", text: "Vegan dinners in 20 minutes with five ingredients or fewer. Full recipe in every caption." },
      { style: "audience", text: "For students cooking on one hob and a tiny budget. Cheap meals that taste like you tried." },
      { style: "personality", text: "I burned the first batch so you don't have to. Sourdough and simple bakes for beginners." },
      { style: "lines", text: "Weeknight Indian food\nOne pan, 30 minutes\nFull recipes on the blog below" },
      { style: "minimal", text: "Meal prep, minus the boredom." },
    ],
  },
  {
    id: "fitness",
    name: "Fitness and health",
    tip: "Credentials matter here, and made-up ones get noticed. If you're qualified, say it once. If you're not, say what you are instead: someone documenting their own progress.",
    bios: [
      { style: "clear", text: "Home workouts with no equipment, 20 minutes or less. Beginner-friendly and easy on the knees." },
      { style: "audience", text: "For desk workers with stiff backs. Five-minute mobility routines you can do without leaving your chair." },
      { style: "promise", text: "Certified PT. Strength training for women over 40, explained without the jargon. Free 4-week plan below." },
      { style: "lines", text: "Training for my first marathon\nEvery run, every mistake\nRace day: April" },
      { style: "personality", text: "Running slowly, on purpose. Easy-pace training for people who think they hate running." },
    ],
  },
  {
    id: "travel",
    name: "Travel",
    tip: "\"Wanderlust\" and \"exploring the world\" describe every travel account. Narrow it by place, budget or the kind of trip.",
    bios: [
      { style: "clear", text: "Japan on a budget: cheap stays, rail passes and where to eat for under ¥1,000. New guide every week." },
      { style: "audience", text: "For families travelling Europe by train with kids under 10. Routes, timings and what actually worked." },
      { style: "promise", text: "Weekend trips from London for under £200, planned hour by hour. Itineraries below." },
      { style: "lines", text: "Solo travel in South America\nSafety, routes, real costs\nCurrently: Peru" },
      { style: "minimal", text: "Slow travel, mostly by train." },
    ],
  },
  {
    id: "beauty",
    name: "Beauty and fashion",
    tip: "If your content is built around a skin type, a budget or a body type, name it. The people who share it will follow for that alone.",
    bios: [
      { style: "clear", text: "Drugstore makeup tested on oily skin. Honest reviews of what lasts past lunch." },
      { style: "audience", text: "For petite women tired of hemming everything. Outfits and brands that actually fit under 5'3\"." },
      { style: "promise", text: "Capsule wardrobes from secondhand finds: thirty outfits from fifteen pieces, every season." },
      { style: "personality", text: "Skincare nerd with sensitive skin and trust issues. Ingredient breakdowns, not hype." },
      { style: "lines", text: "Curly hair routines\nType 3 and 4 curls\nEvery product I use, linked below" },
    ],
  },
  {
    id: "art",
    name: "Art, design and photography",
    tip: "The grid already shows the work, so a short bio is fine. Use the words for what the grid can't show: commissions, prints, tutorials.",
    bios: [
      { style: "clear", text: "Watercolor tutorials for beginners: one painting, start to finish, in every video." },
      { style: "promise", text: "Lightroom edits before and after, with the exact settings in each caption." },
      { style: "lines", text: "Pet portraits in gouache\nCommissions open\nDM to book a slot" },
      { style: "personality", text: "Drawing my city one coffee shop at a time. Ink sketches from Lisbon." },
      { style: "minimal", text: "Film photography, mostly Tokyo." },
    ],
  },
  {
    id: "shops",
    name: "Small shops and product brands",
    tip: "Shoppers want three answers: what you sell, why yours, and how to buy. If shipping area or order deadlines cause the most questions, answer them here.",
    bios: [
      { style: "clear", text: "Handmade soy candles in refillable tins. Small batches, poured in Manchester. Ships UK-wide." },
      { style: "audience", text: "For plant people with no outdoor space. Self-watering pots and indoor herb kits." },
      { style: "promise", text: "Leather wallets built to last a decade, with free repairs if they don't. Shop below." },
      { style: "lines", text: "Hand-thrown mugs and bowls\nNew drop first Friday of the month\nShop the last one below" },
      { style: "personality", text: "Socks with opinions. Loud patterns, organic cotton, knitted in Portugal." },
    ],
  },
  {
    id: "services",
    name: "Coaches, freelancers and local services",
    tip: "Put your town in the bio. Instagram's own search advice is that sharing your location makes it easier for people in your area to find you.",
    bios: [
      { style: "clear", text: "Wedding photographer in Bristol and the South West. Relaxed, unposed coverage. Now booking 2027." },
      { style: "audience", text: "Helping nurses move into tech jobs without starting from zero. Free CV checklist below." },
      { style: "promise", text: "I fix slow WordPress sites. Before and after load times in every post. Enquiries: tap Email." },
      { style: "lines", text: "Dog grooming in Leeds\nNervous dogs welcome\nDM to book" },
      { style: "minimal", text: "Kitchen fitter, Glasgow." },
    ],
  },
  {
    id: "gaming",
    name: "Gaming and streaming",
    tip: "Say the game and when you're live. Viewers who like your clips want to know where the full stream is.",
    bios: [
      { style: "clear", text: "Minecraft builds and survival tips. Live on Twitch Tue, Thu and Sat at 8 p.m. UK time." },
      { style: "audience", text: "For new Valorant players stuck in Iron and Bronze. One fix per video." },
      { style: "personality", text: "Professionally bad at horror games. Screaming so you don't have to." },
      { style: "lines", text: "Cozy games, reviewed\nStardew, Animal Crossing, indie finds\nFull streams below" },
      { style: "promise", text: "Speedrun tricks explained frame by frame, so you can learn them without 400 failed attempts." },
    ],
  },
  {
    id: "personal",
    name: "Personal accounts",
    tip: "A personal account doesn't need a pitch. It needs to sound like you, so the people who know you recognise it and the people who don't get a feel for it.",
    bios: [
      { style: "minimal", text: "Collecting sunsets and secondhand books." },
      { style: "personality", text: "Professional overthinker, amateur baker." },
      { style: "lines", text: "Manchester\nRunning, vinyl and bad puns" },
      { style: "clear", text: "Photos from my walks around the Peak District. Mostly sheep." },
      { style: "personality", text: "Mostly my dog. Occasionally me, if the dog allows it." },
    ],
  },
];

export type BioRewrite = { before: string; after: string; fix: string };

export const BIO_REWRITES: BioRewrite[] = [
  {
    before: "✨ Living my best life ✨ Mom, wife, coffee lover ☕ Dreamer 💭",
    after: "Family dinners in 30 minutes from what's already in your cupboard. New recipe every Sunday.",
    fix: "Four identities and no topic became one topic, one promise and a schedule. Keep \"mom\" only if the videos are about being one.",
  },
  {
    before: "Fitness 💪 Nutrition 🥗 Mindset 🧠 DM me!",
    after: "Strength training for beginners over 40. Short home routines, no gym needed. Free 4-week plan below.",
    fix: "Three broad words covered everything. Naming the viewer and the setting covers someone, and the link replaces a vague \"DM me\".",
  },
  {
    before: "Official account of Sam's Bakery. Follow us for updates!",
    after: "Sourdough, cinnamon buns and birthday cakes in Hove. Order by Thursday for Saturday collection.",
    fix: "\"Official account\" and \"updates\" say nothing. What's sold, where, and the one rule customers ask about most say everything.",
  },
  {
    before: "𝓐𝓻𝓽𝓲𝓼𝓽 & 𝓭𝓻𝓮𝓪𝓶𝓮𝓻",
    after: "Botanical illustrations in ink and watercolor. Prints and commissions below.",
    fix: "The script letters were Unicode symbols, so search couldn't match them and screen readers stumbled. Plain words fixed both.",
  },
  {
    before: "Tech reviews, unboxings, tips, tricks, news, deals, gaming, phones, laptops and more!",
    after: "Budget phone reviews: which cheap phone is actually worth it. One honest verdict per video.",
    fix: "A list of every topic reads as no topic. One lane, said once, tells a visitor what the next video will be.",
  },
];

/** Every example in the post, for the length check. */
export function allBioExamples(): string[] {
  return [
    ...BIO_IDEA_GROUPS.flatMap((g) => g.bios.map((b) => b.text)),
    ...BIO_REWRITES.map((r) => r.after),
    BIO_FORMULA.example,
  ];
}

export const BIO_IDEA_COUNT = BIO_IDEA_GROUPS.reduce((n, g) => n + g.bios.length, 0);
