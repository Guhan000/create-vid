import { contentAssetUrl } from "../assets";
import type { NicheEntry } from "../niches";
import { COST_30, COST_60, n } from "../video-costs";

// /videos/mystery. Every setting named here exists in the product: modes
// (app/dashboard/components/faceless/constants.ts), styles
// (lib/video-styles/catalog.ts), captions (lib/captions/styles.ts), voices
// (VOICE_OPTIONS), music (lib/music/catalog.ts). This page stays on
// unexplained events, objects and signals; crimes belong to /videos/true-crime
// and invented scares to /videos/horror-story. Hooks, the script and the
// examples are original; every case was checked against NOAA, the
// published study or contemporary records, and none appear on another
// CreatVid page.

export const MYSTERY: NicheEntry = {
  slug: "mystery",
  // Live: a real sample made in CreatVid is in tools-assets/niche/mystery/.
  status: "live",
  name: "Unsolved mystery",
  summary: "Mystery Shorts that hold to the last second: what was actually found, what's missing, the best explanation so far and the question that's still open.",
  meta: {
    title: "Unsolved Mysteries Video Generator for Shorts | CreatVid",
    description:
      "Turn one real unexplained case into a narrated Short: a script that keeps fact and theory apart, period scenes, a low storyteller voice and suspense music.",
    keywords: [
      "unsolved mysteries video generator",
      "mystery video maker",
      "mystery shorts maker",
      "ai mystery video generator",
      "unexplained mysteries shorts",
    ],
  },
  ogImage: "niche-mystery.jpg",
  publishedAt: "2026-10-18",
  updatedAt: "2026-10-18",
  hero: {
    title: "Unsolved Mysteries Video Generator",
    accent: "Mysteries",
    lead: "Give it one real case and get a narrated Short: the strange discovery first, the facts that were actually recorded, the theory that fits best and the one question nobody has answered. You bring a case you've read up on. CreatVid writes it, scores it and puts a scene behind every line.",
    points: [
      "Scripts that say what's recorded and what's only a theory",
      `Moving image from ${n(COST_30.movingLow)} credits for a 30-second case`,
      "Low storyteller voice, suspense music and document-style captions",
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "Which mystery?",
    value:
      "The Mary Celeste, found drifting in the Atlantic in December 1872 with no one aboard. Open on the empty ship under sail. Then the facts: 10 people aboard including the captain's wife and two-year-old daughter, food and belongings left behind, the lifeboat gone. Give the alcohol-fumes theory as a theory, and end on the open question.",
    ideas: [
      "The three lighthouse keepers of Eilean Mòr, 1900",
      "The Voynich manuscript nobody can read",
      "The Wow! signal of 1977",
      "Flight 19 and the plane sent to find it",
    ],
  },
  studio: { voice: "George - Storyteller US", captions: "Subtitle box", music: "Pulse In The Dark" },
  samples: [
    {
      // 540px, muted, faststart web copy of sample-1.mp4 (1080p original kept in R2)
      video: contentAssetUrl("niche/mystery/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/mystery/sample-1.webp"),
      label: "The Mary Celeste, made in CreatVid",
    },
  ],
  hooks: {
    title: "Mystery hooks that open on what was found",
    lead: "A mystery hook works when it puts the strange detail first and makes the viewer ask the question for you. Each of these is a real, documented case, so the video can pay off the hook with facts instead of spooky filler.",
    items: [
      "In December 1900, three lighthouse keepers vanished from an island off Scotland. One of them left his coat behind.",
      "There's a book about 600 years old, full of plants that don't exist, written in an alphabet nobody can read.",
      "In 1977, a radio telescope in Ohio caught a signal so strong the astronomer wrote one word next to it: Wow!",
      "Some people in Taos, New Mexico, hear a low hum that never stops. Their neighbors hear nothing.",
      "In 1908, something flattened about 80 million trees in Siberia and didn't leave a crater.",
      "In 1590, a governor came back to his colony and found it empty, with one word carved into a post.",
      "Since the early 1980s, lights have been seen floating over one valley in Norway. Scientists have been photographing them for decades.",
      "In 1997, ocean microphones picked up a sound across thousands of kilometers. People thought it was a sea monster. It was ice.",
    ],
  },
  script: {
    title: "A 60-second mystery script, beat by beat",
    lead: "Mystery viewers stay for one reason: they want to know if the video has an answer. This is the shape CreatVid writes to when you give it a case: the strange scene, what was recorded, what's missing, the best explanation so far, and the question that's still open.",
    name: "The Ship With No One Aboard",
    length: "60s · 9:16",
    beats: [
      {
        time: "0–6s",
        label: "Hook",
        line: "In December 1872, sailors found a ship drifting in the Atlantic. Sails up. Cargo aboard. Not a single person.",
        visual: "A two-masted ship drifting on a grey sea, some sails torn, the deck empty. Vintage film grain.",
      },
      {
        time: "6–20s",
        label: "What we know",
        line: "She was the Mary Celeste, out of New York, carrying more than 1,700 barrels of industrial alcohol to Genoa. Ten people had sailed on her, including the captain's wife and their two-year-old daughter.",
        visual: "An 1870s New York dock, barrels rolled up a gangway; a woman and a small child at the ship's rail.",
      },
      {
        time: "20–34s",
        label: "What's missing",
        line: "There was plenty of food and fresh water. Their clothes and belongings were still in the cabins. Only the small lifeboat was gone, and the last log entry was written about ten days earlier.",
        visual: "An empty cabin in lamplight, a logbook open on the table, a sea chest of clothes left untouched.",
      },
      {
        time: "34–50s",
        label: "Best theory",
        line: "The best guess starts in the hold. When the cargo was unloaded, nine barrels were empty. If fumes were building up below deck, a careful captain might order everyone into the lifeboat, tied to the ship by a line, to wait it out.",
        visual: "A dark hold of barrels lit by one lantern, then a small boat trailing behind the ship on a long rope.",
      },
      {
        time: "50–60s",
        label: "Open question",
        line: "If that line broke, the ship sailed on without them. But not one of the ten was ever found. So it's still only a guess.",
        visual: "A tiny lifeboat alone on a flat ocean while the ship's sails fade into fog.",
      },
    ],
  },
  settings: {
    title: "Best settings for mystery videos",
    lead: "Most mysteries happened before anyone could film them, so the visuals have to suggest without pretending to be evidence. These settings give a case atmosphere while keeping it clear what's real.",
    items: [
      {
        label: "Format",
        value: "Moving image",
        why: `Illustrated scenes with slow pushes and pans, for ${n(COST_60.movingLow)} credits a minute: the right look for cases from the 1800s and early 1900s. Use Animated AI Scenes (${n(COST_60.fullAiHigh)} credits) for the one scene that sells the story, like a ship drifting in fog. Stock works for real places that still exist: lighthouses, deserts, forests, radio telescopes.`,
      },
      {
        label: "Visual style",
        value: "Vintage Film, or Cinematic",
        why: "Vintage Film's grain and faded color put a 19th-century case in its own time, and it reads as a reconstruction, not a photo. Cinematic suits modern cases and big landscapes. Minimalist works for codes and signals, where a clean diagram explains more than atmosphere.",
      },
      {
        label: "Voice",
        value: "George - Storyteller US or Casey - Deep US",
        why: "George tells it like a story by the fire, which suits vanishings and old legends. Casey's low, cinematic read suits signals, codes and big unexplained events. Either way, a voice that sounds curious beats one that sounds scared.",
      },
      {
        label: "Captions",
        value: "Subtitle box, or Typewriter",
        why: "Subtitle box keeps captions readable over dark, foggy scenes. Typewriter looks like a case file and suits mysteries built around documents, logbooks, letters and codes.",
      },
      {
        label: "Music",
        value: "Pulse In The Dark or Slow Tension",
        why: "Pulse In The Dark has a heartbeat-like low pulse and sparse percussion, made for mystery. Slow Tension's low strings suit the reveal of the best theory. Keep both low, so the facts carry the suspense.",
      },
      {
        label: "Length",
        value: "60s for one case, 90s for theories",
        why: "One mystery with one leading explanation fits in 60 seconds. If you want to weigh two or three theories against the evidence, use 90 seconds so each one gets a real sentence instead of a name-check.",
      },
    ],
  },
  subgenres: {
    title: "Six mystery formats that work on Shorts",
    lead: "\"Unsolved mysteries\" is a whole library. A channel grows faster when viewers can tell what kind of mystery the next video will be.",
    items: [
      {
        name: "Vanished",
        what: "People, ships or planes that disappeared, and what was left behind.",
        look: "Moving image, Vintage Film, George's voice.",
        hook: "In 1945, five Navy bombers flew out on a training flight off Florida and never came back. Neither did a plane sent to find them.",
      },
      {
        name: "Codes nobody can read",
        what: "Scripts, ciphers and manuscripts that have never been decoded.",
        look: "Minimalist or Vintage Film, Typewriter captions.",
        hook: "On Easter Island there's a script nobody alive can read, and only about two dozen objects carry it.",
      },
      {
        name: "Sounds and signals",
        what: "Recordings nobody can fully explain, from the ocean or the sky.",
        look: "Stock and Minimalist diagrams, Pulse In The Dark.",
        hook: "Since 1991, underwater microphones in the Pacific have picked up a sound that rises in pitch, over and over. Scientists still aren't sure what makes it.",
      },
      {
        name: "Lights in the sky",
        what: "Glows and lights that people keep reporting, and what science has found.",
        look: "Cinematic, Casey's voice, night scenes.",
        hook: "People have described glowing balls floating through rooms in thunderstorms for centuries. In 2012, scientists in China filmed one by accident.",
      },
      {
        name: "Solved at last",
        what: "Old mysteries that finally got an answer, and how.",
        look: "Stock for the place, Minimalist for the explanation.",
        hook: "For decades, rocks slid across a dry lakebed in Death Valley with nobody touching them. In 2014, scientists showed how.",
      },
      {
        name: "What we actually know",
        what: "A famous legend, stripped back to the facts on record.",
        look: "Moving image, Subtitle box, facts on screen.",
        hook: "For more than 200 years, people have dug for treasure on one small island in Nova Scotia. Here's what they've actually found.",
      },
    ],
  },
  craft: {
    title: "What makes viewers trust a mystery channel",
    lead: "Mystery comments sections are full of people who've read the case files. These habits keep them watching instead of correcting you.",
    items: [
      {
        title: "Keep the record and the theory in different sentences",
        body: "\"Nine barrels were empty\" is on record. \"Fumes scared the crew off\" is a theory. Say \"the best guess is\" or \"some researchers think\" every time you move from one to the other. It keeps the video honest, and it keeps the mystery alive.",
      },
      {
        title: "Strip out the details that were added later",
        body: "Famous mysteries pick up extra detail with every retelling. Much of what people \"know\" about the Mary Celeste, like a half-eaten meal on the table, comes from later fiction, including an 1884 story by Arthur Conan Doyle. Check a case against the earliest reports you can find, and say when a well-known detail is a myth. Viewers love that part.",
      },
      {
        title: "Never invent the creepy detail",
        body: "If the real case has no scratching sound, no figure in the window and no final message, don't add one. The strange part of a real mystery is strange enough, and a made-up detail turns a mystery video into misinformation.",
      },
      {
        title: "Say when a mystery has been solved",
        body: "The Bloop was ice. The sailing stones are pushed by thin sheets of ice and wind. Leaving that out to keep it spooky gets called out in the comments within an hour. \"Solved at last\" is a format of its own, and it does well.",
      },
      {
        title: "Don't let a scene pass as evidence",
        body: "An AI image of the Mary Celeste is an illustration, not a photo, and a generated \"UFO over Hessdalen\" is not footage. Keep a reconstructed look like Vintage Film or Digital Art, and if a scene could pass for a real photo, label it as an illustration.",
      },
      {
        title: "Leave the people out of the guessing",
        body: "Many mysteries involve real people who have families today. Speculating that a named sailor or keeper did something wrong is how a mystery video turns into a true crime video, with all the care that needs. Theorize about events, not about whether someone was guilty.",
      },
    ],
  },
  faqs: [
    {
      q: "What's the difference between a mystery channel and a true crime channel?",
      a: "Mystery is about events nobody can explain: vanishings with no sign of a crime, codes, signals, lights, sounds. True crime is about crimes with victims and suspects. The difference matters for advertisers, who are more careful with violent crime, and for how you talk about real people. A mystery channel that drifts into murder cases needs true crime's rules.",
    },
    {
      q: "Can I make videos about conspiracy theories?",
      a: "You can talk about famous theories as theories: what people claim, why they believe it and what the evidence actually shows. What gets channels into trouble is presenting a false claim as fact, especially one that targets real people or could cause harm. Ending a video with the evidence, not the rumor, keeps you on the right side of that.",
    },
    {
      q: "Where should I research mysteries?",
      a: "Start wide, then go to the source. Encyclopedias are fine for a timeline, but check the details against the earliest records you can find: contemporary newspapers, official reports, agencies like NOAA for ocean sounds, and published studies for anything scientific. CreatVid writes from the case you give it and doesn't look things up, so read the script for any detail it added.",
    },
    {
      q: "Can I call my channel \"Unsolved Mysteries\"?",
      a: "Better not. Unsolved Mysteries is the name of a long-running TV series, so a channel with that name, its logo style or its theme music invites a trademark or copyright claim. \"Unsolved mysteries\" is fine as a phrase in titles and descriptions; just give the channel a name of its own.",
    },
    {
      q: "How many mysteries are there to cover?",
      a: `More than you'll get through. Each case also splits into several videos: the discovery, a theory, a myth about it, and "what we know now". At ${n(COST_30.movingLow)} credits for a 30-second Moving image video, one case a day is realistic. Plan series by type, like a week of vanishings, so viewers who liked one have a reason to watch the next.`,
    },
  ],
  related: { blog: "horror-story-ideas", tool: "hook-generator", mode: "/faceless-videos" },
};
