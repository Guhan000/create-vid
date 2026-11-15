import { contentAssetUrl } from "../assets";
import type { NicheEntry } from "../niches";
import { COST_60, n } from "../video-costs";

// /videos/history. Every setting named here exists in the product: modes
// (app/dashboard/components/faceless/constants.ts), styles
// (lib/video-styles/catalog.ts), captions (lib/captions/styles.ts), voices
// (VOICE_OPTIONS), music (lib/music/catalog.ts). Hooks, the script and the
// examples are original and every fact in them was checked; none appear on
// any other CreatVid page.

export const HISTORY: NicheEntry = {
  slug: "history",
  // Live: a real sample made in CreatVid is in tools-assets/niche/history/.
  status: "live",
  name: "History",
  summary: "Narrated history Shorts that open at the turning point, with period-style AI scenes and a storyteller voice.",
  meta: {
    title: "AI History Video Generator for Shorts & TikTok | CreatVid",
    description:
      "Turn a moment from history into a narrated Short: a script that opens at the turning point, period-style AI scenes, a storyteller voice and captions.",
    keywords: [
      "ai history video generator",
      "history shorts maker",
      "history video maker",
      "ai history shorts",
      "history youtube shorts generator",
    ],
  },
  ogImage: "niche-history.jpg",
  publishedAt: "2026-10-10",
  updatedAt: "2026-10-10",
  hero: {
    title: "AI History Video Generator",
    accent: "History",
    lead: "Pick a moment from history and get a narrated Short: a script that opens at the turning point, AI scenes in a period look, a storyteller voice and captions. You bring the topic and check the facts. CreatVid does the production.",
    points: [
      "Script that starts where things changed, not at the beginning",
      "AI scenes in Vintage Film, Cinematic or Digital Art style",
      "Storyteller voice, readable captions and a documentary score",
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "Which moment in history?",
    value:
      "The dancing plague of 1518: in Strasbourg, a woman started dancing in the street and within weeks dozens more had joined her. Start in the street, keep it factual, say that historians still argue about the cause, end on the open question.",
    ideas: [
      "The day Krakatoa was heard 3,000 miles away",
      "Why the Titanic's lookouts had no binoculars",
      "How Venice was built on wooden piles",
      "The Library of Alexandria didn't burn in one night",
    ],
  },
  studio: { voice: "George - Storyteller US", captions: "Subtitle box", music: "Soft Documentary" },
  samples: [
    {
      // 540px, muted, faststart web copy of sample-1.mp4 (1080p original kept in R2)
      video: contentAssetUrl("niche/history/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/history/sample-1.webp"),
      label: "History Short, made in CreatVid",
    },
  ],
  hooks: {
    title: "History hooks that start at the strange part",
    lead: "History Shorts lose people when they open with a date and a name. These open on the detail that makes the event worth hearing about. Every one is true and well documented.",
    items: [
      "In 1919, a wave of molasses moved through Boston faster than a person could run.",
      "Oxford University was already teaching students when the Aztec capital was founded.",
      "Cleopatra lived closer in time to the Moon landing than to the building of the Great Pyramid.",
      "The shortest war on record lasted less than an hour.",
      "In 1859, telegraph operators sent messages with their batteries disconnected.",
      "A Japanese soldier kept fighting World War Two in the jungle until 1974.",
      "The first photograph of a person happened because he stood still to get his boots shined.",
      "In 1816, it snowed in New England in June, and a volcano on the other side of the world was to blame.",
    ],
  },
  script: {
    title: "A 60-second history script, beat by beat",
    lead: "History Shorts work when they open at the moment things changed and go back only as far as the viewer needs. This is the shape CreatVid writes to when you give it an event: the turning point, the context, the push, the decision and a last line that reaches the present.",
    name: "The Great Stink",
    length: "60s · 9:16",
    beats: [
      {
        time: "0–4s",
        label: "Hook",
        line: "In 1858, London smelled so bad that its own Parliament talked about leaving the city.",
        visual: "Parliament's towers through a yellow haze, a low brown river in front.",
      },
      {
        time: "4–18s",
        label: "Context",
        line: "For decades, the city's sewage had drained straight into the Thames. That summer was hot and dry, the river dropped, and the waste cooked in the sun right outside the Houses of Parliament.",
        visual: "Outflow pipes emptying into a shallow river; mud banks drying in harsh light.",
      },
      {
        time: "18–35s",
        label: "Push",
        line: "Staff hung curtains soaked in chemicals over the windows to block the smell. It barely helped. The newspapers called it the Great Stink, and for once the people who had to fix it were the ones who couldn't escape it.",
        visual: "Men in frock coats hanging dripping curtains in a gaslit chamber.",
      },
      {
        time: "35–50s",
        label: "Decision",
        line: "So they moved fast. Within weeks, Parliament backed a plan from the engineer Joseph Bazalgette: miles of brick sewers to carry the waste east, away from the city.",
        visual: "Workers in a vast brick tunnel under construction, lanterns along the curve.",
      },
      {
        time: "50–60s",
        label: "Now",
        line: "They built it to stop a smell. It also helped end London's cholera outbreaks, a disease they wrongly blamed on the smell. Much of it still runs under London today.",
        visual: "A modern London street at night, then a slow tilt down to a manhole cover.",
      },
    ],
  },
  settings: {
    title: "Best settings for history videos",
    lead: "History asks more of the visuals than most niches, because there is no footage of most of it. These are the CreatVid settings that hold up, and why.",
    items: [
      {
        label: "Format",
        value: "Animated AI Scenes",
        why: `Film only goes back to the late 1800s, so stock can't show a 1600s harbor or a medieval street. Generated scenes can. For timelines and list videos, Moving image is enough and costs ${n(COST_60.movingLow)} credits for 60 seconds instead of ${n(COST_60.fullAiHigh)}.`,
      },
      {
        label: "Visual style",
        value: "Vintage Film, Cinematic or Digital Art",
        why: "Vintage Film's grain and faded color read as \"the past\" instantly and suit the 1900s onward, where they match the photos of the time. For earlier centuries, Cinematic or Digital Art avoids the odd effect of \"photos\" from before cameras existed.",
      },
      {
        label: "Voice",
        value: "George - Storyteller US or Matilda - Knowledgeable UK",
        why: "History needs a narrator who sounds sure without hurrying. George suits story episodes, Matilda suits explainers and timelines.",
      },
      {
        label: "Captions",
        value: "Subtitle box or Typewriter",
        why: "Subtitle box keeps dates and names readable over busy period scenes. Typewriter suits stories told through letters, diaries and telegrams.",
      },
      {
        label: "Music",
        value: "Soft Documentary or Slow Tension",
        why: "Soft Documentary sits under an explainer without pulling focus. Slow Tension suits disasters, wars and turning points.",
      },
      {
        label: "Length",
        value: "60s for one event, 90s with its aftermath",
        why: "One moment fits in 60 seconds. Use 90 when the payoff is what happened next. Anything longer works better as a series split by era.",
      },
    ],
  },
  subgenres: {
    title: "Six history formats that work on Shorts",
    lead: "Each of these has a hook built in. Pick one or two and keep to them, so viewers know what your channel is.",
    items: [
      {
        name: "One-day disasters",
        what: "An event that changed a city in a single day: floods, fires, collapses.",
        look: "Vintage Film, slow push-ins, calm narrator.",
        hook: "Just after noon on January 15, 1919, a steel tank on Boston's waterfront split open.",
      },
      {
        name: "Turning points",
        what: "A small decision or accident that changed what came after.",
        look: "Cinematic, a few scenes of the moment itself, then the consequence.",
        hook: "A wrong turn by a driver in Sarajevo put an archduke directly in front of his assassin.",
      },
      {
        name: "Time scale",
        what: "Comparisons that make dates feel real: who was alive at the same time, what already existed.",
        look: "Digital Art or Minimalist, with timeline visuals in the brief.",
        hook: "When the last woolly mammoths died out, the pyramids of Giza had already stood for centuries.",
      },
      {
        name: "Lost and found",
        what: "Ships, cities and documents that were missing for centuries.",
        look: "Cinematic, underwater and excavation scenes.",
        hook: "The Vasa sank less than a mile into its first voyage, then sat on the seabed for 333 years.",
      },
      {
        name: "Everyday origins",
        what: "Where ordinary words, foods and habits came from.",
        look: "Realistic close-ups of the object, then the period it came from.",
        hook: "The word quarantine comes from the forty days ships had to wait before landing in Venice.",
      },
      {
        name: "People history forgot",
        what: "The person behind a famous result who didn't get the credit.",
        look: "Show their work and their era, not an invented face.",
        hook: "The X-ray that revealed DNA's shape came from Rosalind Franklin's lab, and it was shown to her rivals without her knowing.",
      },
    ],
  },
  craft: {
    title: "What makes a history Short worth trusting",
    lead: "History comment sections are full of people who know the subject better than any AI. These habits keep a channel from being corrected into the ground.",
    items: [
      {
        title: "Check every date, name and number",
        body: "The script comes from an AI model, and history is where models are most confidently wrong: a year off, two people merged into one, a quote nobody said. Check each against an encyclopedia or a museum page before you render.",
      },
      {
        title: "Don't put invented faces on real people",
        body: "AI can't know what most historical figures looked like, and a made-up portrait presented as them misleads viewers. Show their work, their city or their era instead.",
      },
      {
        title: "Label realistic scenes of real events",
        body: "YouTube asks you to disclose realistic altered or synthetic content, which includes generated scenes of real events that could pass for real footage. A Vintage Film shot that looks like an archive photo needs the label; a clearly illustrated scene usually doesn't.",
      },
      {
        title: "Watch for anachronisms",
        body: "AI scenes mix eras: modern windows on a medieval street, the wrong flag, a uniform from the wrong war. Put the period in your brief (\"London, 1858, gas lamps, horse-drawn carts\") and look at every scene before you post.",
      },
      {
        title: "Say so when a story is disputed",
        body: "Many famous history stories are half legend. If historians disagree, give it one line (\"historians still argue about why\"). It costs nothing, and it's what keeps knowledgeable viewers watching.",
      },
      {
        title: "End in the present",
        body: "The last line should land today: the sewer that still runs, the word we still use, the rule that still exists. That connection is what makes someone share a story from 1858.",
      },
    ],
  },
  faqs: [
    {
      q: "Can AI make accurate history videos?",
      a: "The production, yes. The facts, only if you check them. CreatVid writes the script with an AI model, which can get dates, names and numbers wrong. Put the facts you want in the brief, read the script before rendering, and cut any line you can't verify.",
    },
    {
      q: "Do I need to label AI history videos on YouTube?",
      a: "If a scene could be mistaken for real footage or a real photo of a real event or person, yes: tick YouTube's altered or synthetic content box when you upload. Clearly stylized scenes, like Digital Art illustrations, usually don't need it.",
    },
    {
      q: "Can history channels be monetized?",
      a: "Yes, history is a common niche in the YouTube Partner Program. The two risks are graphic content (wars, executions, disasters), which limits ads, and channels that read encyclopedia entries over generic images, which can fall under YouTube's inauthentic content policy. Tell each story your own way and imply violence instead of showing it.",
    },
    {
      q: "Animated AI Scenes or moving images for history?",
      a: `Animated AI Scenes when the scene carries the story: a ship going down, a crowd, a street in 1518. Moving image for timelines, lists and explainers, where stills with slow camera moves are enough. A 60-second Moving image video uses ${n(COST_60.movingLow)} credits, an Animated AI Scenes one ${n(COST_60.fullAiHigh)}.`,
    },
    {
      q: "Which eras work best for Shorts?",
      a: "Eras viewers half know: Rome, the Middle Ages, the 1800s, the World Wars. Viewers bring enough context that you can skip the setup and go straight to the surprising part. Obscure periods need more explaining than 60 seconds allows.",
    },
  ],
  related: {
    blog: "history-video-ideas",
    tool: "youtube-shorts-script-generator",
    mode: "/faceless-videos",
    extra: { href: "/videos/ai-travel", kicker: "Video type", title: "AI travel video generator", body: "Present-day places on real stock footage: weekend guides, hidden gems and road trips." },
  },
};
