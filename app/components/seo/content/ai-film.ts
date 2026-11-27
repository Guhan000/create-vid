import { STYLE_IMAGES } from "../../landing/landing-samples";
import { SHOWCASE } from "../../landing/showcase-samples";
import type { ModePageContent } from "../mode-pages";
import { AI_FILM_COST, STARTER_PLAN, n } from "@/lib/content/video-costs";
import { NARRATION_LANGUAGE_COUNT_LABEL as LANGUAGES } from "@/lib/video-script/language-display";
import { CAPTION_LOOK_COUNT } from "@/lib/captions/styles";
import { AI_MAX_REFERENCES } from "@/lib/ai-media/images";
import { CREATVID, andList } from "@/lib/content/competitors";

const style = (id: string): string => STYLE_IMAGES.find((s) => s.id === id)?.src ?? "";

// Generator family "ai_film": a multi-shot short whose characters speak and
// whose sound comes from the video model (no TTS voiceover, no music bed).
export const AI_FILM_PAGE: ModePageContent = {
  path: "/ai-film",
  updatedAt: "2026-11-21",
  takeaways: [
    "CreatVid's AI Film turns one scene description into a 30 or 60 second short film: it plans the shots, and the characters speak their own lines inside each shot, with sound from the scene.",
    `CreatVid AI Film keeps a cast consistent by building every shot from the same character descriptions, plus up to ${AI_MAX_REFERENCES} reference images of a product, mascot or person.`,
    `AI Film offers ${STYLE_IMAGES.length} visual styles, including cinematic, 3D animated, claymotion, anime and film noir, or Auto to let the story pick the look.`,
    `AI Film dialogue can be written and spoken in ${LANGUAGES} languages, with optional captions in ${CAPTION_LOOK_COUNT} looks.`,
    `Next episode starts a new CreatVid film with the same cast and look, so one AI film becomes a series, and finished films can be scheduled to ${andList(CREATVID.publishTo)}.`,
  ],
  dashboardHref: "/dashboard/create/ai-film",
  breadcrumb: "AI Film",
  gradientClass: "bg-cv-mode-ai-film",
  ogImage: "default.jpg",
  meta: {
    title: "AI Film Generator: Short Films With Dialogue & Sound | CreatVid",
    description:
      "Describe a scene and get a multi-shot AI short film: characters speak their own lines, with sound effects and ambience. 768p or 1080p, captions optional.",
    keywords: [
      "AI film generator",
      "AI short film generator",
      "AI movie generator",
      "text to film AI",
      "AI video with dialogue",
      "AI cinematic video generator",
      "AI story video with sound",
      "AI skit generator",
    ],
  },
  hero: {
    title: "AI short films with real dialogue and sound",
    accent: "short films",
    lead:
      "Describe a scene and CreatVid plans the shots, keeps your characters consistent and generates every shot with its own dialogue and sound. No voiceover, no stock music: a short film, not a slideshow.",
    points: [
      "Characters speak their own lines, lip-synced in the shot",
      `Up to ${AI_MAX_REFERENCES} reference images for your cast or product`,
      "Turn any film into a series with Next episode",
    ],
    facts: [
      { value: "1080p", label: "max quality" },
      { value: String(AI_MAX_REFERENCES), label: "reference images" },
      { value: LANGUAGES, label: "dialogue languages" },
      { value: String(STYLE_IMAGES.length), label: "visual styles" },
    ],
  },
  form: {
    heading: "New AI Film",
    briefLabel: "What happens in your film?",
    briefPlaceholder:
      "e.g. Two astronauts find a ringing payphone on the Moon. One answers, goes pale, and hands it over: \"It's for you.\"",
    ideas: [
      "Skeleton explains what coffee does to your body",
      "Fruit drama inside a fridge at night",
      "A stickman chase across city rooftops",
      "10 skeletons march out of a foggy graveyard",
    ],
    choices: [
      {
        id: "sound",
        label: "Sound",
        display: "cards",
        defaultId: "dialogue",
        options: [
          { id: "dialogue", label: "Dialogue + sound", hint: "Characters speak" },
          { id: "sfx", label: "Sound effects only", hint: "No speech" },
        ],
      },
      {
        id: "quality",
        label: "Quality",
        display: "cards",
        defaultId: "high",
        options: [
          { id: "high", label: "High", hint: "768p HD" },
          { id: "ultra_high", label: "Ultra", hint: "1080p" },
        ],
      },
    ],
    aspects: ["9:16", "16:9", "1:1"],
    durations: ["30s", "60s"],
    styles: {},
    summary: { voice: "Characters' own voices", captions: "Off", music: "Model's own sound" },
  },
  showcase: {
    title: "AI Film examples",
    lead: "Short scenes where the characters speak their own lines, with sound from the video model. Hover or tap to play.",
    items: [
      { sample: SHOWCASE.hero.film, shape: "9:16", caption: "Comedy skit" },
      { sample: SHOWCASE.modes.film, shape: "16:9", caption: "Comedy scene · 16:9" },
      { sample: SHOWCASE.useCases.agencies, shape: "9:16", caption: "Brand story" },
      { sample: SHOWCASE.home.film, shape: "9:14", caption: "Fantasy action" },
      { sample: SHOWCASE.results.film, shape: "4:5", caption: "Halloween sketch · 4:5 crop" },
    ],
  },
  looks: {
    title: "What you can make with AI Film",
    lead: "Formats people post as a series: the same characters, a new scene every day.",
    items: [
      {
        id: "skits",
        label: "Character skits",
        body: "Talking skeletons, dramatic fruit, office plants with opinions. Short scenes where the characters talk to each other, with the timing and sound effects that make the punchline land.",
        media: { kind: "sample", sample: SHOWCASE.hero.film },
        specs: [
          { label: "Format", value: "9:16" },
          { label: "Length", value: "30s" },
        ],
        bestFor: "Comedy channels, recurring characters, TikTok series",
      },
      {
        id: "cinematic",
        label: "Cinematic moments",
        body: "A whale gliding through a flooded cathedral, a payphone ringing on the Moon. Atmosphere-first shorts with ambience and sound effects, and dialogue only where it lands.",
        media: { kind: "sample", sample: SHOWCASE.home.film },
        specs: [
          { label: "Format", value: "9:16 / 16:9" },
          { label: "Length", value: "30-60s" },
        ],
        bestFor: "Story channels, mood pieces, trailers",
      },
      {
        id: "brand",
        label: "Brand & product stories",
        body: `Upload up to ${AI_MAX_REFERENCES} references (a product, a mascot, a founder photo) and the film keeps them on screen across shots, in a scene you describe.`,
        media: { kind: "sample", sample: SHOWCASE.useCases.agencies },
        specs: [
          { label: "Format", value: "9:16 / 1:1" },
          { label: "Length", value: "30s" },
        ],
        bestFor: "Ads, launches, mascot content",
      },
    ],
  },
  features: {
    title: "Everything a short film needs",
    lead: "Shot planning, consistent characters, dialogue and sound in one flow.",
    scriptLines: [
      { tag: "SHOT 1", text: "Wide: two astronauts on grey dust, a payphone ringing." },
      { tag: "SHOT 2", text: "Close-up: \"Are you going to get that?\"" },
      { tag: "SHOT 3", text: "She answers, goes pale: \"It's for you.\"" },
    ],
    voices: [],
    prompt: {
      text: "A dramatic strawberry confronts a nervous banana inside a fridge at night",
      tags: ["Dialogue + sound", "3D Animated", "9:16", "30s"],
    },
    items: [
      { icon: "character", title: "Characters that stay themselves", body: "Describe your cast once. Every shot is built from the same character description, so faces, outfits and colors hold from the first shot to the last." },
      { icon: "script", title: "Shots planned for you", body: "CreatVid turns your idea into a shot list with framing, camera moves and the exact line each character says, timed to the length you pick." },
      { icon: "styles", title: `${STYLE_IMAGES.length} looks, or Auto`, body: "Cinematic, 3D animated, claymotion, anime, film noir and more. Leave it on Auto and the look follows the story." },
      { icon: "captions", title: "Optional captions", body: `Speech-to-text on the film's own dialogue, in ${CAPTION_LOOK_COUNT} caption looks, or none for a clean film.` },
      { icon: "lipsync", title: "Dialogue in the shot", body: "Lines are spoken by the characters inside the generated shot, lip-synced, in natural or expressive delivery." },
      { icon: "music", title: "Sound from the scene", body: "Footsteps, rain, crowds and impacts come from the video model, matched to what's on screen. Or pick sound effects only." },
      { icon: "presenters", title: `${AI_MAX_REFERENCES} reference images`, body: "Add a product, a mascot or a person and the film keeps them in the scene." },
      { icon: "format", title: "Series in one click", body: "Next episode reuses the same cast and look, so a film becomes a series." },
    ],
  },
  steps: {
    title: "How to make an AI short film",
    lead: "From an idea to a finished short with dialogue and sound in three steps.",
    mock: { brief: "Two astronauts find a ringing payphone on the Moon", picks: ["Dialogue + sound", "Cinematic", "High", "30s"] },
    items: [
      { title: "Describe the scene", body: "Who is in it, where it happens and the line it ends on. Add reference images if you have them." },
      { title: "Pick sound, look and length", body: "Dialogue or sound effects only, a visual style or Auto, 30 or 60 seconds, and the quality." },
      { title: "Generate, then continue", body: "Get a finished film, download it or schedule it, then press Next episode to keep the story going." },
    ],
  },
  niches: {
    title: "AI Film ideas, each with an opening line",
    lead: "Formats that work as a recurring series, where the same characters come back every episode.",
    items: [
      { title: "Talking skeletons", body: "A skeleton explains what happens inside your body, pointing at glowing organs.", hook: "Here's what your coffee is doing to you right now." },
      { title: "Food & fridge drama", body: "Soap-opera arguments between foods, with gasps and reaction shots.", hook: "You told the grapes my secret?" },
      { title: "Sci-fi micro stories", body: "One strange discovery, one twist line, under a minute.", hook: "Why is there a payphone on the Moon?" },
      { title: "Fables & bedtime stories", body: "Animals with small adventures and a gentle ending, in 3D animated or watercolor.", hook: "Lumi was the only firefly afraid of the dark." },
      { title: "Local life in any language", body: `Everyday scenes with dialogue in ${LANGUAGES} languages, from a Chennai tea stall to a Paris bakery.`, hook: "Same time tomorrow, paati?" },
      { title: "Horror & mystery", body: "Fog, footsteps and one line that changes everything.", hook: "Ten skeletons. One of them is breathing." },
    ],
  },
  guides: {
    title: "Write a film, not a prompt",
    lead: "A good AI film is one clear scene with a line worth waiting for. These free tools help with the line.",
    links: [
      {
        href: "/blog/how-to-make-an-ai-short-film",
        label: "How to make an AI short film",
        note: "One scene with a turn, a script written as shots, a cast that stays the same and lines sized to the shot, with a full 30-second example.",
      },
      {
        href: "/tools/short-film-script-generator",
        label: "Short film script generator",
        note: "One sentence in, a shot-by-shot script out: a fixed look for each character, the camera, a line sized to its shot and the sound. Opens in AI Film. Free.",
      },
      {
        href: "/blog/ai-fruit-drama",
        label: "How to make AI fruit drama videos",
        note: "A fixed fruit cast, the 30-second episode in three beats, 12 storylines and a full shot-by-shot script for AI Film.",
      },
      {
        href: "/tools/hook-generator",
        label: "Viral hook generator",
        note: "Eight opening lines for your idea. The best ones make a great first line of dialogue. Free.",
      },
      {
        href: "/tools/youtube-shorts-script-generator",
        label: "Shorts script generator",
        note: "Draft the story beat by beat, then paste it as your film idea. Free.",
      },
      {
        href: "/blog/viral-hooks-for-shorts",
        label: "Viral hooks for Shorts",
        note: "Hook patterns with examples. The curiosity and stakes patterns suit AI films best.",
      },
      {
        href: "/videos/ai-fantasy",
        label: "AI fantasy video generator",
        note: "Knights, dragons and dark-fantasy lore: references for the hero, the sword and the castle, and a 30-second scene that ends on a reveal.",
      },
      {
        href: "/blog/fantasy-story-ideas",
        label: "Fantasy story ideas",
        note: "40 original premises in eight lanes, each with an opening line and a Make this film button.",
      },
      {
        href: "/videos/ai-funny",
        label: "AI funny video generator",
        note: "Comedy skits that land: about eight words a line, the punch word last, and a 30-second structure built on three beats.",
      },
      {
        href: "/videos/ai-promo-video",
        label: "AI promo video generator",
        note: "Grand openings and brand stories set in your own shop: add your storefront as a Place reference. Plus narrated sale promos on stock footage.",
      },
      {
        href: "/videos/ai-documentary",
        label: "AI documentary video generator",
        note: "Dramatized reenactments with words only from the record, plus narrated mini-docs about real events in an archival or photojournalism look.",
      },
    ],
  },
  faqLead: "What to know before you make your first AI film. Still stuck? Email support@creatvid.com.",
  faqs: [
    {
      q: "What's the best AI tool to make a short film from a script?",
      a: "One that plans shots and keeps the cast consistent, not just a single-clip generator. CreatVid's AI Film takes a scene description with your lines in quotes, plans the shots with framing and camera moves, and has each character speak inside the shot with the scene's sound. For the craft behind it, from logline to shot list, see the step-by-step guide linked below.",
    },
    {
      q: "Can I post an AI film straight to TikTok and YouTube?",
      a: `Yes. Schedule a finished film to ${andList(CREATVID.publishTo)} from CreatVid's calendar. When CreatVid posts for you, it turns on TikTok's AI-generated content label, YouTube's altered or synthetic content setting and Instagram's AI info label.`,
    },
    {
      q: "What is an AI film on CreatVid?",
      a: "A short video of several AI-generated shots, planned from your idea, where the characters speak their own lines and the sound comes from the video model. Unlike a faceless video, there is no narrator and no music track laid over images: the dialogue, ambience and sound effects are part of each shot.",
    },
    {
      q: "How is AI Film different from AI Clip?",
      a: "AI Clip is a single shot from one model, up to 15 seconds, that you prompt directly. AI Film plans a whole scene: several shots, a consistent cast, timed dialogue and optional captions, edited into one 30 or 60 second video.",
    },
    {
      q: "Do the characters stay the same across shots?",
      a: `Yes. CreatVid builds every shot from the same character description and, if you add them, up to ${AI_MAX_REFERENCES} reference images. Small details can still vary between shots, as with any AI video, so describe colors and clothing precisely for a long series.`,
    },
    {
      q: "Can I make a series?",
      a: "Yes. On any finished film, Next episode starts a new film with the same cast and look, and you describe what happens next.",
    },
    {
      q: "Which languages can the characters speak?",
      a: `Dialogue can be written and spoken in ${LANGUAGES} languages. Pick the language on the form and the lines, delivery and optional captions all follow it.`,
    },
    {
      q: "How much does it cost?",
      a: `About ${n(AI_FILM_COST.high30)} credits for a 30-second film at High (768p HD) and ${n(AI_FILM_COST.high60)} for 60 seconds, or ${n(AI_FILM_COST.ultra60)} for 60 seconds at Ultra (1080p), captions included. Plans start at $${STARTER_PLAN.monthlyPrice}/month with ${n(STARTER_PLAN.credits)} credits. If a film fails, the credits go back to your balance.`,
    },
    {
      q: "Can I use AI films commercially?",
      a: "Videos made on a paid plan can be used commercially under our terms. Don't copy existing characters or real people you don't have rights to, and label realistic AI people where TikTok and YouTube ask you to.",
    },
  ],
  cta: {
    title: "Put your idea on screen",
    lead: "Describe one scene and get a short film with dialogue and sound in minutes.",
    media: [
      { kind: "sample", sample: SHOWCASE.results.film },
      { kind: "image", src: style("dark-fantasy") },
    ],
  },
};
