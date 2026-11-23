import { SHOWCASE } from "../../landing/showcase-samples";
import type { ModePageContent } from "../mode-pages";
import { COST_60, STARTER_PLAN, n, perMonth } from "@/lib/content/video-costs";
import { NARRATION_LANGUAGE_COUNT_LABEL as LANGUAGES } from "@/lib/video-script/language-display";
import { CAPTION_LOOK_COUNT } from "@/lib/captions/styles";
import { PRUNA_VOICE_LANGUAGES } from "@/lib/replicate/pruna-v2";

/** Languages the CreatVid voice speaks natively (US and UK English count once). */
const CREATVID_VOICE_LANGUAGES = new Set(PRUNA_VOICE_LANGUAGES.map((l) => l.replace(/ \(.*\)$/, ""))).size;

// Generator family "talking_character", shown to users as 3D character videos (renamed 2026-10-21).
export const TALKING_CHARACTER_PAGE: ModePageContent = {
  path: "/3d-character-videos",
  updatedAt: "2026-11-13",
  dashboardHref: "/dashboard/create/3d-character",
  breadcrumb: "3D character videos",
  gradientClass: "bg-cv-mode-talking-character",
  ogImage: "3d-character.jpg",
  takeaways: [
    "CreatVid makes 3D talking character videos from a text description: an animal, mascot or everyday object speaks your script with lip-sync, captions and music.",
    "CreatVid has two 3D formats: Talking to camera, one continuous take of the character speaking to the viewer, and Story, an animated short with up to three characters, several scenes and camera motion.",
    "A CreatVid 3D character video can be 30, 60 or 90 seconds or Auto length, in 9:16, 16:9 or 1:1, at High (768p HD) or Ultra High (1080p).",
    `The CreatVid voice is spoken by the video model for the tightest lip-sync in ${CREATVID_VOICE_LANGUAGES} languages; an ElevenLabs voice works in all ${LANGUAGES} narration languages and stays identical across a series.`,
    `A 60-second CreatVid 3D character video uses ${n(COST_60.characterHigh)} credits at High and ${n(COST_60.characterUltra)} at Ultra High; plans start at $${STARTER_PLAN.monthlyPrice}/month for ${n(STARTER_PLAN.credits)} credits.`,
  ],
  meta: {
    title: "AI 3D Talking Character Video Generator | CreatVid",
    description:
      "Describe a 3D character, like a sarcastic cat or a tired coffee mug, and get a short where it talks and lip-syncs your script, with captions. 9:16, 16:9 or 1:1.",
    keywords: [
      "AI 3D character video generator",
      "3D talking character video",
      "AI talking character video",
      "talking character video generator",
      "AI talking animal video",
      "talking object video AI",
      "AI cartoon character video",
      "AI mascot video",
    ],
  },
  hero: {
    title: "3D talking character videos that stop the scroll",
    accent: "3D talking character",
    lead:
      "Describe any character, like a sarcastic cat, a capybara CEO or a grumpy coffee mug, and get a short where it comes to life in 3D, then talks, emotes and lip-syncs your script, with captions on top.",
    points: ["Any 3D character from a text prompt", "Voice generated with the video, or your pick", "Captions synced to every word"],
    facts: [
      { value: "2", label: "voice modes" },
      { value: String(CAPTION_LOOK_COUNT), label: "caption looks" },
      { value: "1080p", label: "max quality" },
      { value: "3", label: "formats" },
    ],
  },
  form: {
    heading: "New 3D character video",
    briefLabel: "Who's talking, and what do they say?",
    briefPlaceholder: "e.g. A chaotic 3D capybara CEO explains why Mondays should be illegal - fast meme energy, punchy ending",
    ideas: [
      "A sarcastic cat reviews its owner's cooking",
      "A tired coffee mug on Monday morning",
      "A banana explains potassium like a gym bro",
      "A wise old tree gives life advice",
    ],
    choices: [
      {
        id: "voiceSource",
        label: "Voice",
        display: "cards",
        defaultId: "video",
        options: [
          { id: "video", label: "CreatVid voice", hint: "Spoken by the video model" },
          { id: "manual", label: "ElevenLabs voice", hint: "Any voice, every language" },
        ],
      },
      {
        id: "quality",
        label: "Video quality",
        display: "cards",
        defaultId: "high",
        options: [
          { id: "high", label: "High", hint: "768p HD · fast" },
          { id: "ultra_high", label: "Ultra High", hint: "1080p · sharpest" },
        ],
      },
    ],
    aspects: ["9:16", "16:9", "1:1"],
    durations: ["Auto", "30s", "60s", "90s"],
    summary: { voice: "CreatVid voice", captions: "Hormozi punch", music: "Hook Loop" },
  },
  showcase: {
    title: "3D talking character video examples",
    lead: "Animals, mascots and everyday objects that talk, with expressive faces and lip-synced voices. Hover or tap to play.",
    items: [
      { sample: SHOWCASE.hero.character, shape: "9:16", caption: "Talking animal" },
      { sample: SHOWCASE.useCases.coaches, shape: "9:16", caption: "Talking object · Coaching tip" },
      { sample: SHOWCASE.modes.character, shape: "1:1", caption: "Talking food · Nutrition, 1:1" },
      { sample: SHOWCASE.results.kids, shape: "1:1", caption: "Explainer · 1:1" },
      { sample: SHOWCASE.home.character, shape: "9:14", caption: "Talking plant · Science" },
    ],
  },
  looks: {
    title: "Characters that stop the scroll",
    lead: "If you can describe it, it can talk. Two real renders, straight out of CreatVid.",
    items: [
      {
        id: "creature",
        label: "Talking animals & creatures",
        body: "Pets, wildlife and fantasy creatures with big personalities. The character gets away with jokes and hot takes a person couldn't.",
        media: { kind: "sample", sample: SHOWCASE.hero.character },
        specs: [
          { label: "Format", value: "9:16" },
          { label: "Voice", value: "From video" },
        ],
        bestFor: "Comedy, memes, kids & family, pet niches",
      },
      {
        id: "mascot",
        label: "Mascots & everyday objects",
        body: "Brand mascots, fruit, gadgets and household objects that explain, complain or sell - in character.",
        media: { kind: "sample", sample: SHOWCASE.useCases.coaches },
        specs: [
          { label: "Format", value: "9:16 / 1:1" },
          { label: "Voice", value: "Manual or video" },
        ],
        bestFor: "Brand content, education, product ads",
      },
    ],
  },
  features: {
    title: "Everything a character channel needs",
    lead: "Character, voice, lip-sync and captions generated together, so every short comes out ready to post.",
    scriptLines: [
      { tag: "HOOK", text: "Listen. Mondays should be illegal." },
      { tag: "BEAT 2", text: "I've had four coffees and zero meetings went well." },
      { tag: "PUNCH", text: "Anyway, I'm the CEO. Meeting adjourned." },
    ],
    voices: ["CreatVid voice", "Avery", "Jordan", "Riley", "Casey"],
    prompt: {
      text: "A chaotic 3D capybara CEO in a tiny suit, office background, expressive face, talking straight to camera",
      tags: ["3D animated", "Expressive", "Office", "Close-up"],
    },
    items: [
      { icon: "character", title: "Any character from a prompt", body: "Describe the look, personality and setting. CreatVid generates an image of the character, then animates it speaking." },
      { icon: "voice", title: "Two ways to voice it", body: `The CreatVid voice is spoken by the video model itself for the tightest lip-sync, in ${CREATVID_VOICE_LANGUAGES} languages. Or pick an ElevenLabs voice in any of ${LANGUAGES} languages and keep it across a series.` },
      { icon: "script", title: "Script that lands the joke", body: "Write it yourself or let AI draft a punchy, in-character script with a hook and payoff." },
      { icon: "captions", title: "Word-level captions", body: "Bold, synced captions that make the punchline land even with the sound off." },
      { icon: "lipsync", title: "Expressive lip-sync", body: "Mouth, eyes and body language animated to match the delivery." },
      { icon: "music", title: "Background music", body: "Pick a track or let CreatVid match the mood under the voice." },
      { icon: "format", title: "Every format", body: "9:16 for Shorts, TikTok and Reels; 16:9 and 1:1 when you need them." },
      { icon: "schedule", title: "Auto-post to 5 platforms", body: "Line up a week of character shorts and CreatVid posts them to YouTube, TikTok, Instagram, Facebook and Threads on time." },
    ],
  },
  steps: {
    title: "How to make a 3D talking character video",
    lead: "From an idea to a talking, lip-synced 3D character in three steps.",
    mock: { brief: "A sarcastic cat reviews its owner's cooking", picks: ["CreatVid voice", "Ultra High", "Hormozi punch", "30s"] },
    items: [
      { title: "Describe the character", body: "Who they are, how they look and what they say - or paste the exact script." },
      { title: "Choose format, voice and quality", body: "Talking to camera or Story, the CreatVid voice or an ElevenLabs voice, plus captions, music and length." },
      { title: "Generate and post", body: "Get a captioned character short, then download it or schedule it to YouTube, TikTok, Instagram, Facebook or Threads." },
    ],
  },
  niches: {
    title: "3D character video ideas, each with a first line",
    lead: "Characters get away with jokes, hot takes and lessons that people would scroll past.",
    items: [
      { title: "Talking pets", body: "What your cat or dog is really thinking, in their own voice.", hook: "I knocked it off the table because you looked at me." },
      { title: "Talking food & fruit", body: "Fruit, snacks and meals explain nutrition, roast diets or argue.", hook: "I'm a banana and I'm tired of being underrated." },
      { title: "Objects with feelings", body: "Phones, mugs and alarm clocks with something to say.", hook: "I'm your alarm clock. We need to talk." },
      { title: "Brand mascots", body: "A recurring character that sells, explains and builds a following.", hook: "Hi, I'm Pip - and I fixed your inbox." },
      { title: "Kids & education", body: "Friendly characters that make facts and lessons stick.", hook: "Did you know octopuses have three hearts?" },
      { title: "Satire & memes", body: "Absurd CEOs, dramatic animals and characters reacting to trends.", hook: "As CEO of this pond, I'm announcing layoffs." },
    ],
  },
  guides: {
    title: "Write the bit before you render it",
    lead: "A character video is a joke or a lesson with a face on it. The words decide whether it lands, and these free tools help you get them right.",
    links: [
      {
        href: "/blog/how-to-make-talking-object-videos",
        label: "How to make talking object videos",
        note: "Pick an object with a built-in complaint, write the bit in five beats, then design and voice the character. With a full 30-second script.",
      },
      {
        href: "/blog/ai-fruit-drama",
        label: "How to make AI fruit drama videos",
        note: "Fruit soap operas with a recurring cast: the cast sheet, three-beat episodes and 12 storylines, made in AI Film.",
      },
      {
        href: "/videos/brainrot",
        label: "AI brainrot video generator",
        note: "Invent a creature, give it a name and a theme song, then run it through reveals, lore, skits and talking rants with one recurring cast.",
      },
      {
        href: "/videos/ai-cartoon",
        label: "AI cartoon video generator",
        note: `When the story needs a narrator instead of a talking character: 3D animated, anime, claymation or comic-book scenes from ${n(COST_60.movingLow)} credits a minute.`,
      },
      {
        href: "/videos/ai-animal",
        label: "AI animal video generator",
        note: "When the animal doesn't need to talk: realistic pet and wildlife clips with sound, or narrated animal facts.",
      },
      {
        href: "/videos/ai-educational-video",
        label: "AI educational video generator",
        note: "When the character is the teacher: a volcano or a cell explains itself to the class. Plus narrated lessons, settings for each grade and accessibility rules.",
      },
      {
        href: "/tools/hook-generator",
        label: "Viral hook generator",
        note: "Eight first lines for your character's topic, one per pattern. The cold open and contrarian patterns suit characters best. Free.",
      },
      {
        href: "/tools/youtube-shorts-script-generator",
        label: "Shorts script generator",
        note: "Draft the full bit at 30, 60 or 90 seconds, then paste it as the character's lines. Free.",
      },
      {
        href: "/blog/viral-hooks-for-shorts",
        label: "Viral hooks for Shorts",
        note: "Eight hook patterns with examples, and how to fix an opening that isn't working.",
      },
    ],
  },
  faqLead: "What to know before you bring your first character to life. Still stuck? Email support@creatvid.com.",
  faqs: [
    {
      q: "What is a 3D talking character video?",
      a: "It's a short where a stylized 3D character - an animal, mascot, object or original creation - speaks to camera with matching lip movement and expressions. It's the format behind talking-animal, talking-fruit and talking-object videos on TikTok, Shorts and Reels.",
    },
    {
      q: "How do I make a 3D character video with AI?",
      a: "Describe the character and what it says, choose how it's voiced, the quality and format, then press Generate. CreatVid generates a 3D-style image of the character from your description, animates it speaking with lip-sync, then adds captions and music.",
    },
    {
      q: "How do I make talking fruit or talking object videos?",
      a: "Pick an object that has an opinion about the viewer, like an alarm clock, a piggy bank or an avocado, and write a 30-second bit in its voice: a hook, a complaint or fact, two beats and a punchline. Describe the object with a face and a setting, choose Talking to camera, and CreatVid animates it speaking your lines. Our talking object guide has a full example script.",
    },
    {
      q: "What's the difference between Story and Talking to camera?",
      a: "Story makes an animated short: a cast of up to three characters across several scenes with camera motion, where your main character speaks on camera with lip-sync. Talking to camera is one continuous take of your character speaking straight to the viewer, best for comedy bits, mascots and quick tips. Both cost the same for the same length and quality.",
    },
    {
      q: "What's the difference between the CreatVid voice and an ElevenLabs voice?",
      a: `The CreatVid voice is spoken by the video model while it animates the character, so lip-sync is the tightest, in ${CREATVID_VOICE_LANGUAGES} languages. An ElevenLabs voice comes from the full ElevenLabs library in any of ${LANGUAGES} languages and keeps the exact same voice across a series. Story videos always use one ElevenLabs voice for the main character.`,
    },
    {
      q: "Can I make a recurring character for my brand?",
      a: "Partly. Each video creates the character fresh from your description, so the same description gives a similar character, not an identical one: colors, proportions and outfit details can drift between videos. For a series, reuse one saved description with fixed details (species, colors, clothing, setting) and pick the same ElevenLabs voice every time, so at least the voice stays identical.",
    },
    {
      q: "Can I monetize 3D character videos?",
      a: "Videos made on a paid plan can be used commercially under our terms, including monetized channels and brand content. Two things to avoid: characters that copy an existing one (a famous cartoon or another brand's mascot), and a channel of near-identical videos that only swap the character. Both put monetization at risk.",
    },
    {
      q: "How much does it cost?",
      a: `Plans start at $${STARTER_PLAN.monthlyPrice}/month with ${n(STARTER_PLAN.credits)} credits. A 60-second character video uses about ${n(COST_60.characterHigh)} credits at High (768p HD) and ${n(COST_60.characterUltra)} at Ultra High (1080p), so about ${perMonth(COST_60.characterHigh)} a month at High. Most character bits land in 30 seconds, which costs roughly half.`,
    },
    {
      q: "Can my character speak other languages?",
      a: `Yes. The CreatVid voice speaks ${CREATVID_VOICE_LANGUAGES} languages natively (including Spanish, French, German, Japanese and Hindi), and an ElevenLabs voice covers all ${LANGUAGES} narration languages. The character is lip-synced to the voice and the captions follow the same language.`,
    },
  ],
  cta: {
    title: "Give your character a voice",
    lead: "Describe a character, press Generate, and post a talking short in minutes.",
    media: [
      { kind: "sample", sample: SHOWCASE.home.character },
      { kind: "sample", sample: SHOWCASE.hero.character },
    ],
  },
};
