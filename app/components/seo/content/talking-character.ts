import { SAMPLES } from "../../landing/landing-samples";
import type { ModePageContent } from "../mode-pages";

export const TALKING_CHARACTER_PAGE: ModePageContent = {
  path: "/talking-character-videos",
  dashboardHref: "/dashboard/create/talking-character",
  breadcrumb: "Talking character videos",
  gradientClass: "bg-cv-mode-talking-character",
  ogImage: "talking-character.jpg",
  meta: {
    title: "AI Talking Character Video Generator - Talking Animals, Mascots & Objects | CreatVid",
    description:
      "Make AI talking character videos from a prompt. Bring talking animals, mascots, 3D characters and everyday objects to life with a voice, lip-sync and captions - ready for TikTok, Shorts and Reels.",
    keywords: [
      "AI talking character video",
      "talking character video generator",
      "AI talking animal video",
      "talking object video AI",
      "AI cartoon character video",
      "3D character talking video",
      "AI mascot video",
      "talking fruit videos",
    ],
  },
  hero: {
    title: "AI talking character video generator",
    accent: "talking character",
    lead:
      "Describe any character - a sarcastic cat, a 3D capybara CEO, a grumpy coffee mug - and get a short where it talks, emotes and lip-syncs your script. The scroll-stopping format behind viral talking-animal and talking-object videos.",
    points: ["Any character from a text prompt", "Voice generated with the video, or your pick", "Captions synced to every word"],
    facts: [
      { value: "2", label: "voice modes" },
      { value: "8", label: "caption looks" },
      { value: "1080p", label: "max quality" },
      { value: "3", label: "formats" },
    ],
  },
  form: {
    heading: "New talking character video",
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
          { id: "video", label: "Voice from video", hint: "Generated with the clip" },
          { id: "manual", label: "Manual voiceover", hint: "Pick an ElevenLabs voice" },
        ],
      },
      {
        id: "quality",
        label: "Video quality",
        display: "cards",
        defaultId: "high",
        options: [
          { id: "high", label: "High", hint: "720p · fast" },
          { id: "ultra_high", label: "Ultra High", hint: "1080p · sharpest" },
        ],
      },
    ],
    aspects: ["9:16", "16:9", "1:1"],
    durations: ["30s", "60s", "90s"],
    summary: { voice: "From video", captions: "Hormozi punch", music: "Hook Loop" },
  },
  looks: {
    title: "Characters that stop the scroll",
    lead: "If you can describe it, it can talk. Two real renders, straight out of CreatVid.",
    items: [
      {
        id: "creature",
        label: "Talking animals & creatures",
        body: "Pets, wildlife and fantasy creatures with big personalities - the format that keeps winning on TikTok and Shorts.",
        media: { kind: "sample", sample: SAMPLES.talking },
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
        media: { kind: "sample", sample: SAMPLES.talking2 },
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
    voices: ["From video", "Avery", "Jordan", "Riley", "Casey"],
    prompt: {
      text: "A chaotic 3D capybara CEO in a tiny suit, office background, expressive face, talking straight to camera",
      tags: ["3D animated", "Expressive", "Office", "Close-up"],
    },
    items: [
      { icon: "character", title: "Any character from a prompt", body: "Describe the look, personality and setting - animals, mascots, objects or originals." },
      { icon: "voice", title: "Two ways to voice it", body: "Let the video model generate the voice with the clip, or attach a chosen ElevenLabs voice." },
      { icon: "script", title: "Script that lands the joke", body: "Write it yourself or let AI draft a punchy, in-character script with a hook and payoff." },
      { icon: "captions", title: "Word-level captions", body: "Bold, synced captions that make the punchline land even with the sound off." },
      { icon: "lipsync", title: "Expressive lip-sync", body: "Mouth, eyes and body language animated to match the delivery." },
      { icon: "music", title: "Background music", body: "Pick a track or let CreatVid match the mood under the voice." },
      { icon: "format", title: "Every format", body: "9:16 for Shorts, TikTok and Reels; 16:9 and 1:1 when you need them." },
      { icon: "schedule", title: "Schedule & auto-post", body: "Line up a week of character shorts and let CreatVid publish them." },
    ],
  },
  steps: {
    title: "How to make a talking character video",
    lead: "From an idea to a talking, lip-synced character in three steps.",
    mock: { brief: "A sarcastic cat reviews its owner's cooking", picks: ["From video", "Ultra High", "Hormozi punch", "30s"] },
    items: [
      { title: "Describe the character", body: "Who they are, how they look and what they say - or paste the exact script." },
      { title: "Choose voice and quality", body: "Voice from the video or a picked voice, plus captions, music and format." },
      { title: "Generate and post", body: "Get a captioned character short in minutes, then download or schedule it." },
    ],
  },
  niches: {
    title: "Talking character ideas that go viral",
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
  faqLead: "What to know before you bring your first character to life. Still stuck? Email support@creatvid.com.",
  faqs: [
    {
      q: "What is a talking character video?",
      a: "It's a short where an animated character - an animal, mascot, object or original creation - speaks to camera with matching lip movement and expressions. It's the format behind talking-animal and talking-object videos on TikTok, Shorts and Reels.",
    },
    {
      q: "How do I make a talking character video with AI?",
      a: "Describe the character and what it says in CreatVid, choose how it's voiced, the quality and format, then press Generate. CreatVid generates the character video with lip-sync, adds captions and music, and gives you a ready-to-post short.",
    },
    {
      q: "What's the difference between 'voice from video' and 'manual voiceover'?",
      a: "Voice from video lets the video model generate the speech together with the clip for the most in-character delivery. Manual voiceover uses an ElevenLabs voice you pick and attaches it to the video for a consistent voice across a series.",
    },
    {
      q: "Can I make a recurring character for my brand?",
      a: "Yes. Describe the same character the same way in each brief to keep its look and personality consistent across a series of videos.",
    },
    {
      q: "Can I monetize talking character videos?",
      a: "Yes. Videos you generate on a paid plan can be used commercially, including monetized channels and brand content.",
    },
    {
      q: "Is there a free way to try it?",
      a: "Yes. New accounts get free credits on sign-up - enough to generate your first character videos before choosing a plan.",
    },
  ],
  cta: {
    title: "Give your idea a voice today",
    lead: "Describe a character, press Generate, and post a talking short in minutes. Your first videos are on us.",
    media: [
      { kind: "sample", sample: SAMPLES.talking },
      { kind: "sample", sample: SAMPLES.talking2 },
    ],
  },
};
