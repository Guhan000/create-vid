import type { NicheEntry } from "../niches";
import { contentAssetUrl } from "../assets";
import { CREATVID, andList } from "../competitors";
import { AI_FILM_COST, COST_60, n } from "../video-costs";

// /videos/ai-documentary: the broad "AI documentary video generator" page for
// mini-documentaries about real events, places, inventions and legends. It
// owns the documentary *format* (cold open → context → turn → aftermath,
// sourcing, recreation honesty, series parts); N3 keeps history channels and
// its hooks (the Alexandria and Titanic ideas are N3's), N4 keeps true crime,
// N12 keeps unexplained mysteries. Every claim is product fact:
//  - Faceless reads ?brief= (the CTA); 30/60/90 s or Auto (no longer); no
//    media upload in Faceless; Documentary / Vintage Film / Oil Painting /
//    Dark Fantasy / Realistic styles (lib/video-styles/catalog.ts); History
//    genre rules "accurate dates and names only; no invented quotes"
//    (lib/video-genres/catalog.ts); Alex - Narration US, Heritage Frame,
//    Quiet Clue, Soft Documentary, Cinematic captions exist.
//  - AI Film characters speak their own lines (AI_FILM_COST).
//  - Auto-post platforms from CREATVID.publishTo; YouTube uploads carry
//    containsSyntheticMedia: true (lib/social/youtube.ts).
// Outside facts checked 2026-11-17 (Britannica, History.com, NPR, Mass Moments,
// boston.gov): Great Molasses Flood, Jan 15, 1919, 2.3 million gallons, 21
// killed, ~150 injured, wave 15–40 ft by source (the script uses 15), tank
// painted brown over its leaks, Boston then required engineers to sign plans.
// Hooks: Apollo 13's "Houston, we've had a problem"; Hoover Dam finished
// ahead of schedule in 1936; Hiroo Onoda surrendered in 1974; Galveston,
// September 8, 1900; Johnstown, May 31, 1889; the radium dial painters.
// Archival Producers Alliance, "Best Practices for Use of Generative AI in
// Documentaries" (September 2024). Tonlé Sap (Cambodia) reverses its flow each
// rainy season. YouTube altered-content disclosure:
// support.google.com/youtube/answer/14328491.
// Samples (render.sh nov-17): the hero Alexandria Moving Image clip (with its
// voice), the modes Atlantis AI Scenes clip and the 4:5 Trojan Horse card.

export const AI_DOCUMENTARY: NicheEntry = {
  slug: "ai-documentary",
  status: "live",
  name: "AI documentary",
  noun: "documentary",
  summary: "Real events, told like a documentary: a cold open, the turn and the aftermath, in an archival, painted or photojournalism look.",
  meta: {
    title: "AI Documentary Video Generator for Mini-Docs | CreatVid",
    description:
      "Turn a real event into a narrated mini-documentary: a cold open, the turn and the aftermath, in an archival or painted look. Up to 90 seconds a part.",
    keywords: [
      "ai documentary video generator",
      "ai documentary maker",
      "documentary video maker",
      "mini documentary maker",
      "documentary style video generator",
      "ai documentary generator",
    ],
  },
  ogImage: "niche-ai-documentary.jpg",
  publishedAt: "2026-11-17",
  updatedAt: "2026-11-17",
  hero: {
    title: "AI Documentary Video Generator",
    accent: "Documentary",
    lead: "Give it a real event and the facts you trust, and get a narrated mini-documentary: a cold open, the context, the turn and what came after. Scenes come in an archival, painted or photojournalism look, read by a narrator who sounds like one. Each part runs up to 90 seconds, so a big story becomes a series.",
    points: [
      `A 60-second episode from ${n(COST_60.movingLow)} credits`,
      "Archival, painted or photojournalism scenes",
      `Series parts scheduled to ${andList([...CREATVID.publishTo])}`,
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "What's the story?",
    value:
      "60-second mini-documentary: the Great Molasses Flood, Boston, January 15, 1919. A storage tank painted brown to hide its leaks burst and sent 2.3 million gallons of molasses through the North End; 21 people died and about 150 were hurt. Open on the wave, then the tank, the warnings, the day, the cost and the rule it changed. Vintage Film look, serious tone, no invented quotes.",
    ideas: [
      "The Apollo 13 rescue, part 1 of 3",
      "How Hoover Dam was built during the Great Depression",
      "The Galveston hurricane of 1900",
      "The radium girls and the case that changed workplace safety",
    ],
  },
  studio: { voice: "Alex - Narration US", captions: "Cinematic", music: "Heritage Frame", spec: "9:16 · 60s" },
  faqLead: "What creators ask before starting a documentary channel with AI.",
  samples: [
    {
      video: contentAssetUrl("niche/ai-documentary/library-alexandria-web.mp4"),
      poster: contentAssetUrl("niche/ai-documentary/library-alexandria.webp"),
      label: "Library of Alexandria · Moving Image",
      sound: true,
    },
    {
      video: contentAssetUrl("niche/ai-documentary/atlantis-legend-web.mp4"),
      poster: contentAssetUrl("niche/ai-documentary/atlantis-legend.webp"),
      label: "Atlantis, as Plato told it · Animated AI Scenes",
    },
    {
      video: contentAssetUrl("niche/ai-documentary/trojan-horse-web.mp4"),
      poster: contentAssetUrl("niche/ai-documentary/trojan-horse.webp"),
      label: "The Trojan Horse · Animated AI Scenes",
    },
  ],
  hooks: {
    title: "Cold opens for documentary videos",
    lead: "A documentary doesn't start at the beginning. It starts at the moment that makes the beginning worth hearing, then rewinds. Each of these opens mid-event or on the question the film answers, and every detail in them is on the record.",
    items: [
      "In 1919, Boston had a flood with no water in it.",
      "Everyone quotes \"Houston, we have a problem.\" That's not what the astronaut said.",
      "Hoover Dam was finished ahead of schedule, in the middle of the Great Depression.",
      "For almost 30 years, a Japanese soldier kept fighting a war that had already ended.",
      "The deadliest natural disaster in US history came ashore in Galveston, Texas, on September 8, 1900.",
      "In 1889, a dam owned by a private fishing club gave way above Johnstown, Pennsylvania.",
      "In the 1920s, factory workers were taught to point their paintbrushes with their lips. The paint glowed because it contained radium.",
      "This is the moment the plan stopped working. Now let's go back to how it started.",
    ],
  },
  script: {
    title: "A 60-second mini-documentary script, beat by beat",
    lead: "This is the brief from the box above, written out in the shape most mini-docs use: cold open, context, warning, the day, the cost, the aftermath. Facts were checked against Britannica, History.com, NPR and Mass Moments. Where sources disagree, like the height of the wave (15 to 40 feet), the script uses the lowest figure.",
    name: "The Great Molasses Flood, 1919",
    length: "60s · 9:16 · Moving Image, Vintage Film",
    beats: [
      {
        time: "0–7s",
        label: "Cold open",
        line: "On January 15, 1919, a wave of molasses at least 15 feet high came down a street in Boston.",
        visual: "A sepia street in Boston's North End, a dark wave rolling between brick buildings.",
      },
      {
        time: "7–17s",
        label: "Context",
        line: "It came from a storage tank holding 2.3 million gallons, built in a hurry for a company that turned molasses into industrial alcohol.",
        visual: "A huge steel tank beside the harbor, rail cars and dockworkers below it.",
      },
      {
        time: "17–27s",
        label: "Warning",
        line: "The tank leaked from the start. People living nearby could see it dripping. The company's answer was to paint the tank brown.",
        visual: "Close-up of rivets streaked with dark drips, then a painter on a ladder.",
      },
      {
        time: "27–39s",
        label: "The day",
        line: "Just after noon, the tank split open. The wave crushed buildings, bent the girders of an elevated railway and trapped people and horses in the street.",
        visual: "Splintered wooden buildings and a bent steel railway support, molasses everywhere.",
      },
      {
        time: "39–49s",
        label: "The cost",
        line: "Twenty-one people were killed and about 150 were hurt. Rescuers waded in for days, through molasses that thickened in the winter cold.",
        visual: "Rescuers in heavy coats wading waist-deep through a dark, sticky street.",
      },
      {
        time: "49–60s",
        label: "Aftermath",
        line: "After years in court, the company was held responsible. And Boston began requiring engineers to sign the plans for structures like that tank before anyone could build them.",
        visual: "A 1920s courtroom, then an engineer's signature on a blueprint.",
      },
    ],
  },
  settings: {
    title: "Best settings for documentary videos",
    lead: "A documentary asks the viewer to trust it. These settings make it look and sound like something that earned that trust.",
    items: [
      {
        label: "Format",
        value: "Moving Image, High quality",
        why: `Documentaries hold each picture longer than other Shorts, so detail shows. Moving Image at High is ${n(COST_60.movingHigh)} credits for 60 seconds (${n(COST_60.movingLow)} at Low). Use Animated AI Scenes (${n(COST_60.fullAiHigh)}) when the key moment has to move, like the wave, and Stock footage for anything that exists today: real places, real animals, real machines.`,
      },
      {
        label: "Look",
        value: "Match the era",
        why: "Vintage Film for events from about 1900 to the 1960s. Oil Painting for the ancient world, where no photos exist, like the Alexandria sample. Documentary, a natural photojournalism look, for modern events. One look per series, so the parts feel like one film.",
      },
      {
        label: "Genre",
        value: "History",
        why: "It writes from the turning point and is told to use accurate dates and names only, with no invented quotes. For a legend or an unexplained event, use Mystery. The Genre row shows for Moving Image and Animated AI Scenes.",
      },
      {
        label: "Voice",
        value: "Alex - Narration US",
        why: "A clear documentary read with natural emphasis, steady enough for hard facts. For a warmer, campfire telling, use George - Storyteller US. Keep one narrator for a whole series: viewers follow a voice from part to part.",
      },
      {
        label: "Music",
        value: "Heritage Frame",
        why: "Organic percussion and warm strings, written for documentary storytelling. For an investigation, Quiet Clue's sparse plucks; for a gentle portrait of a person or a place, Soft Documentary.",
      },
      {
        label: "Length",
        value: "90 seconds a part",
        why: "CreatVid makes videos of up to 90 seconds, so a documentary is a series. Ninety seconds covers one act: the background, the day, the aftermath. End each part on the question the next part answers.",
      },
    ],
  },
  subgenres: {
    title: "Six documentary formats, and the setup for each",
    lead: "\"Documentary\" covers an engineering disaster, a nature portrait and a famous legend. Each one has its own honesty rules, and a CreatVid setup that fits it.",
    items: [
      {
        name: "The disaster doc",
        what: "Floods, fires, storms and engineering failures: what went wrong, who was warned and what changed after. The molasses script above is one.",
        look: `Moving Image with Vintage Film, ${n(COST_60.movingLow)} credits at Low for 60 seconds.`,
        hook: "In 1889, a dam owned by a private fishing club gave way above Johnstown, Pennsylvania.",
      },
      {
        name: "The how-it-was-built doc",
        what: "Dams, bridges, tunnels and towers, from the first plan to the last rivet. Stock footage shows the structure as it stands today; AI scenes show it going up.",
        look: `Stock for today's footage, Animated AI Scenes (${n(COST_60.fullAiHigh)} credits) for construction in motion.`,
        hook: "Hoover Dam was finished ahead of schedule, in the middle of the Great Depression.",
      },
      {
        name: "The legend doc",
        what: "Atlantis, Troy, El Dorado: stories told as stories. Name the source in the narration (\"Plato wrote…\") and say what's known and what isn't, like the Atlantis sample.",
        look: `Animated AI Scenes with Dark Fantasy, ${n(COST_60.fullAiHigh)} credits for 60 seconds.`,
        hook: "Plato is the only ancient source for Atlantis. Here's what he actually wrote.",
      },
      {
        name: "The person portrait",
        what: "One life in 90 seconds: the moment that defined it, the road there and what's left of it. Works for inventors, explorers and people history overlooked.",
        look: `Moving Image with Documentary or Oil Painting, ${n(COST_60.movingLow)} credits at Low.`,
        hook: "For almost 30 years, a Japanese soldier kept fighting a war that had already ended.",
      },
      {
        name: "The nature doc",
        what: "Real animals and real places, narrated. Use Stock footage, not AI pictures: viewers of nature docs notice a wrong animal or an invented behavior.",
        look: `Faceless with Stock footage, ${n(COST_60.stock)} credits for 60 seconds.`,
        hook: "This river runs backward for half the year.",
      },
      {
        name: "The dramatized reenactment",
        what: "People from the story speak in the scene. Write only words from the record (letters, transcripts, testimony) into the brief, keep each line to about eight words, check every line in the result and say on screen that it's a reenactment.",
        look: `AI Film, ${n(AI_FILM_COST.high60)} credits for 60 seconds at High; characters speak their lines.`,
        hook: "These are the exact words read out in court that morning.",
      },
    ],
  },
  craft: {
    title: "What separates a documentary from a list of facts",
    lead: "A facts video tells you things. A documentary makes you understand why they happened. These are the details that make the difference, and keep a documentary channel trusted.",
    items: [
      {
        title: "Start at the turn, then rewind",
        body: "Open on the most vivid moment you can verify: the wave, the explosion, the verdict. Then go back and explain how it got there. The viewer stays to find out how it came to that.",
      },
      {
        title: "Bring your own sources",
        body: "CreatVid writes the script with an AI model, and models can mix up dates, names and numbers. Check every fact against two independent sources, put them in the brief, and use the lower figure when sources disagree. List your sources in the video description.",
      },
      {
        title: "Never pass a recreation off as archive",
        body: "AI scenes are illustrations of what happened, not footage of it. Never caption them \"real photo\" or \"rare footage\". The Archival Producers Alliance's 2024 best practices for generative AI in documentaries ask filmmakers to tell viewers when a scene was made with AI.",
      },
      {
        title: "Disclose realistic recreations",
        body: "YouTube requires creators to disclose realistic altered or synthetic content that viewers could mistake for a real event, and a lifelike recreation of a real disaster is exactly that. When CreatVid posts to YouTube or TikTok, the AI label is switched on for every video.",
      },
      {
        title: "No invented quotes",
        body: "A made-up quote is the fastest way to lose a history audience. The History genre is told never to invent one. If a real person speaks, in a reenactment or a narrated line, use their documented words and say where they come from.",
      },
      {
        title: "Plan the series, not the video",
        body: `Split the story into acts before the first render, and end each part on the question the next one answers. Schedule part two for the next day: CreatVid posts each part at the time you pick to ${andList([...CREATVID.publishTo])}.`,
      },
    ],
  },
  faqs: [
    {
      q: "Can AI make a documentary?",
      a: "AI can make short documentaries. CreatVid writes the script from your brief, records the narration, makes a scene for every beat and adds captions and music, up to 90 seconds per video. It doesn't make feature-length films; a longer story becomes a series of parts with one narrator and one look.",
    },
    {
      q: "How do I make a documentary-style video with AI?",
      a: "Pick a real event, check the key facts in two independent sources, and write them into the brief with the look you want (Vintage Film for the early 1900s, for example). Choose a documentary voice like Alex - Narration US, render, then watch the result against your sources before you post it.",
    },
    {
      q: "Can I use real archival photos or footage?",
      a: "Not in Faceless: it makes the scenes itself, from AI pictures or stock footage. Public archives like the Library of Congress and the National Archives are still worth using to check what places and people looked like, so you can describe them accurately in the brief.",
    },
    {
      q: "Can AI documentary channels make money on YouTube?",
      a: "They can, if each video is original. YouTube pays for AI-assisted videos; what it demonetizes is mass-produced, repetitive content. A documentary channel that researches its stories, writes its own angle and builds real narratives is the opposite of that, but YouTube decides channel by channel.",
    },
    {
      q: "Do I have to label AI documentaries?",
      a: "On YouTube, yes for realistic recreations: viewers could mistake them for real footage of a real event. CreatVid turns the AI label on when it posts to YouTube or TikTok. A short on-screen note that scenes are recreated is good practice too.",
    },
    {
      q: "How long can an AI documentary be?",
      a: `Up to 90 seconds per video, or Auto, which picks 30, 60 or 90 seconds for your brief. A 60-second Moving Image episode costs ${n(COST_60.movingLow)} credits at Low and ${n(COST_60.movingHigh)} at High, so a three-part series costs three times that.`,
    },
  ],
  related: {
    blog: "can-you-monetize-ai-videos-on-youtube",
    tool: "youtube-description-generator",
    mode: "/faceless-videos",
    extra: {
      href: "/videos/ai-educational-video",
      kicker: "Video type",
      title: "AI educational video generator",
      body: "Lessons and explainers for any grade, with captions on every word, in 16:9 for class or 9:16 for Shorts.",
    },
  },
};
