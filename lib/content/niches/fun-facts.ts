import { contentAssetUrl } from "../assets";
import type { NicheEntry } from "../niches";
import { COST_30, COST_60, n, planFor } from "../video-costs";

// /videos/fun-facts. Every setting named here exists in the product: modes
// (app/dashboard/components/faceless/constants.ts), styles
// (lib/video-styles/catalog.ts), captions (lib/captions/styles.ts), voices
// (VOICE_OPTIONS), music (lib/music/catalog.ts). Hooks, the script and the
// examples are original and every fact in them was checked; none appear on
// any other CreatVid page (the hooks post has its own myth-vs-fact examples).

const DAILY_SHORT = COST_30.movingLow * 30;
const DAILY_SHORT_PLAN = planFor(DAILY_SHORT);

export const FUN_FACTS: NicheEntry = {
  slug: "fun-facts",
  // Live: a real sample made in CreatVid is in tools-assets/niche/fun-facts/.
  status: "live",
  name: "Fun facts",
  summary: "Did-you-know Shorts built on one true, checkable fact, with an upbeat narrator, word-by-word captions and low-cost visuals.",
  meta: {
    title: "Facts Video Generator for Shorts & TikTok | CreatVid",
    description:
      "Turn one surprising, true fact into a Short: a hook that states it, a script that proves it, visuals for every line, an upbeat voice and bold captions.",
    keywords: [
      "facts video generator",
      "did you know video maker",
      "fun facts video maker",
      "ai facts video generator",
      "facts shorts generator",
    ],
  },
  ogImage: "niche-fun-facts.jpg",
  publishedAt: "2026-10-10",
  updatedAt: "2026-10-10",
  hero: {
    title: "Facts Video Generator",
    accent: "Facts",
    lead: "Type a fact that sounds made up but isn't, and get a narrated Short: a hook that states it, a script that shows why it's true, a visual for every line and captions that land on the number. Built to post often without the cost of Animated AI Scenes.",
    points: [
      "Hook, proof and payoff in under a minute",
      `Moving image or Stock from ${n(COST_30.movingLow)} credits a video`,
      "Upbeat narrator and word-by-word captions",
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "What's the fact?",
    value:
      "Octopuses have three hearts and blue blood. Open on the three hearts, explain what each one does and why the blood is blue (copper, not iron), and end on the fact that the main heart stops beating while they swim.",
    ideas: [
      "Wombats make cube-shaped poop",
      "A day on Venus is longer than its year",
      "Butterflies taste with their feet",
      "Honeybees can learn to recognize human faces",
    ],
  },
  studio: { voice: "Riley - Upbeat US", captions: "Karaoke highlight", music: "Hook Loop" },
  samples: [
    {
      // 540px, muted, faststart web copy of sample-1.mp4 (1080p original kept in R2)
      video: contentAssetUrl("niche/fun-facts/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/fun-facts/sample-1.webp"),
      label: "Facts Short, made in CreatVid",
    },
  ],
  hooks: {
    title: "Fact hooks that state the surprise first",
    lead: "\"Did you know\" tells viewers trivia is coming and gives them a second to leave. These say the surprising part in the first breath. Every one is true and easy to source.",
    items: [
      "There are more possible games of chess than atoms in the observable universe.",
      "Scotland's national animal is the unicorn.",
      "The Eiffel Tower gets up to 15 centimeters taller in summer.",
      "Koala fingerprints are so close to ours they could confuse a crime scene.",
      "Sea otters hold paws while they sleep so they don't drift apart.",
      "A teaspoon of neutron star would weigh about a billion tons on Earth.",
      "Your stomach lining replaces itself every few days so it doesn't digest itself.",
      "Lightning hits the Empire State Building around 20 times a year.",
    ],
  },
  script: {
    title: "A 60-second facts script, beat by beat",
    lead: "A good facts Short isn't a fact over a stock clip. It states the surprise, admits it sounds wrong, proves it, adds one bonus and lands a last line. CreatVid writes to this shape when you paste a fact.",
    name: "Older Than Trees",
    length: "60s · 9:16",
    beats: [
      {
        time: "0–4s",
        label: "Hook",
        line: "Sharks are older than trees. Not a little older. About sixty million years older.",
        visual: "A shark gliding through blue water, then a hard cut to a dense forest.",
      },
      {
        time: "4–16s",
        label: "Sounds wrong",
        line: "It sounds wrong, because we picture forests as ancient and sharks as just another fish. But shark scales turn up in rocks about 450 million years old.",
        visual: "Close-up of tiny tooth-like scales on a fossil slab under a magnifier.",
      },
      {
        time: "16–34s",
        label: "Proof",
        line: "The first true trees only appear around 385 million years ago. Before that, land plants were small: mosses and short stems, nothing with a trunk. Sharks had the oceans long before anything on land cast a shadow.",
        visual: "A bare prehistoric shoreline with low green plants, then the first tall trunks.",
      },
      {
        time: "34–50s",
        label: "Bonus",
        line: "And they never left. Sharks made it through several mass extinctions, including the one that ended the dinosaurs.",
        visual: "A sky streaked by an asteroid, then calm water with a fin breaking the surface.",
      },
      {
        time: "50–60s",
        label: "Payoff",
        line: "So the next time you walk through a forest, remember: sharks were already ancient when the first tree grew.",
        visual: "Sunlight through a forest canopy, slowly dissolving into light through water.",
      },
    ],
  },
  settings: {
    title: "Best settings for facts videos",
    lead: "A facts channel lives on volume, so the settings that work are the ones that stay clear, quick and cheap enough to post often.",
    items: [
      {
        label: "Format",
        value: "Moving image",
        why: `One consistent illustrated style for ${n(COST_60.movingLow)} credits a minute, the same as stock. Use Stock for facts about real places and objects a camera has filmed. Save Animated AI Scenes (${n(COST_60.fullAiHigh)} credits) for the occasional fact that needs a scene nothing else can show.`,
      },
      {
        label: "Visual style",
        value: "Digital Art or Realistic",
        why: "Digital Art keeps animals, planets and objects clean and readable at phone size. Realistic suits nature and food facts. Avoid realistic AI images of real people or real events: they can be taken as genuine photos.",
      },
      {
        label: "Voice",
        value: "Riley - Upbeat US or Sky - Young US",
        why: "Facts land with energy and a hint of \"you won't believe this\". Riley carries that without shouting. For a calmer, documentary feel, Matilda - Knowledgeable UK makes the same fact sound like a lesson.",
      },
      {
        label: "Captions",
        value: "Karaoke highlight or TikTok bold",
        why: "Karaoke highlight lights up each word as it's spoken, so the number or name gets the emphasis the moment it lands. TikTok bold is the safe choice for fast scripts.",
      },
      {
        label: "Music",
        value: "Hook Loop or Tiny Bounce",
        why: "Hook Loop is upbeat without crowding the voice. Tiny Bounce adds a quirky, curious feel that suits animal and body facts.",
      },
      {
        label: "Length",
        value: "30s for one fact, 60s with the proof",
        why: "A single fact with one line of proof fits in 30 seconds and loops well. Add the \"sounds wrong\" and bonus beats and you need 60. A countdown of three facts also fits 60; ten facts never do.",
      },
    ],
  },
  subgenres: {
    title: "Six facts formats that work on Shorts",
    lead: "\"Random facts\" is hard to grow because viewers can't tell what they're subscribing to. These formats give a facts channel a shape.",
    items: [
      {
        name: "Sounds fake, is true",
        what: "One fact that triggers \"no way\", then the proof.",
        look: "Moving image, Digital Art, one subject per scene.",
        hook: "A group of flamingos is called a flamboyance.",
      },
      {
        name: "Myth vs fact",
        what: "Something everyone believes, then what's actually true.",
        look: "Stock or Realistic: the myth shown first, then the correction.",
        hook: "Bulls don't charge at red. They charge at the cape moving.",
      },
      {
        name: "Scale facts",
        what: "Comparisons that make huge or tiny numbers feel real.",
        look: "Minimalist or Digital Art, objects side by side.",
        hook: "If the Sun were the size of a front door, Earth would be about the size of a coin.",
      },
      {
        name: "Body facts",
        what: "What the viewer's own body is doing right now.",
        look: "Digital Art diagrams and close-ups, nothing graphic.",
        hook: "You're about a centimeter taller in the morning than at night.",
      },
      {
        name: "Animal superpowers",
        what: "One ability, how it works and what it's for.",
        look: "Digital Art or Realistic nature scenes.",
        hook: "A mantis shrimp punches so fast the water around its claw flashes with light and heat.",
      },
      {
        name: "Three facts, one theme",
        what: "A countdown of three related facts, strongest last.",
        look: "Moving image, a new scene per fact, the number in the caption.",
        hook: "Three animals that survive things that would kill you, and number one survived open space.",
      },
    ],
  },
  craft: {
    title: "What makes a facts channel people trust",
    lead: "Facts channels live or die on being right. One viral wrong fact fills the comments with corrections and makes every later video look suspect.",
    items: [
      {
        title: "Source every fact before you render",
        body: "AI scripts repeat what's common online, and plenty of what's common online is wrong. Find each fact on a primary source: a university, a museum, NASA, a published study. If the only sources are other facts pages, drop it.",
      },
      {
        title: "Retire the famous fake facts",
        body: "Some of the most shared facts are false: we don't swallow spiders in our sleep, we use far more than 10% of our brains, lightning does strike the same place twice, and bats aren't blind. Use them only as myth-busting videos.",
      },
      {
        title: "One fact per video",
        body: "The proof is what makes a fact stick. Ten facts in a minute leaves no time to prove any of them, and viewers forget the list by the next swipe.",
      },
      {
        title: "Put the number on screen",
        body: "When a fact has a number, it should be in the caption the moment it's spoken. Karaoke highlight does this for you; with other styles, give the number its own short sentence.",
      },
      {
        title: "End on a question the fact leaves open",
        body: "\"So how do they know?\" gives viewers something to answer in the comments. \"Follow for more facts\" gives them nothing to respond to.",
      },
      {
        title: "Turn corrections into videos",
        body: "Someone will say you're wrong. If they're right, pin the correction and make the follow-up. Admitting a mistake in public is how a facts channel keeps viewers' trust.",
      },
    ],
  },
  faqs: [
    {
      q: "Where do facts channels get their facts?",
      a: "From the places a good teacher would use: encyclopedias, museum and university pages, NASA and NOAA, and news coverage of published studies. CreatVid writes the script from a one-line fact, but it doesn't look anything up, so start from a fact you've already checked.",
    },
    {
      q: "How do I avoid posting a wrong fact?",
      a: "Two checks. Find the fact on a source that isn't another facts page. Then read the script for anything the AI added on its own, like a number, a date or \"scientists say\". If you can't verify an added detail, delete it before rendering.",
    },
    {
      q: "Can facts channels be monetized?",
      a: "Yes, if the videos are yours. Channels that read the same viral lists over generic clips run into YouTube's inauthentic content policy. A specific angle (body facts, ocean facts, facts about one country), your own wording and a consistent look are what make a facts channel original.",
    },
    {
      q: "How much does it cost to post facts daily?",
      a: `Daily 30-second videos with Moving image or Stock use about ${n(DAILY_SHORT)} credits a month${DAILY_SHORT_PLAN ? `, which fits the ${DAILY_SHORT_PLAN.name} plan ($${DAILY_SHORT_PLAN.monthlyPrice}/month)` : ""}. Daily 60-second videos need about ${n(COST_60.movingLow * 30)}. Batch a week of facts in one sitting.`,
    },
    {
      q: "Are AI visuals OK for facts videos?",
      a: "For animals, space, science and the body, yes: an illustrated scene is often clearer than a loosely matched stock clip. Avoid realistic AI images of real people, places or events that could pass for genuine photos, or tick YouTube's altered or synthetic content box when you upload.",
    },
  ],
  related: {
    blog: "fun-facts-video-ideas",
    tool: "hook-generator",
    mode: "/faceless-videos",
    extra: { href: "/videos/ai-animal", kicker: "Video type", title: "AI animal video generator", body: "Animal facts, pet clips and wildlife shots with sound, from one line." },
  },
};
