import { STYLE_IMAGES } from "../../landing/landing-samples";
import { SHOWCASE } from "../../landing/showcase-samples";
import type { ModePageContent } from "../mode-pages";
import { STARTER_PLAN, n } from "@/lib/content/video-costs";
import { AI_MAX_REFERENCES } from "@/lib/ai-media/images";
import { estimateAiClipCredits } from "@/lib/ai-clip/credits";
import { AI_CLIP_MODELS, getAiClipModel } from "@/lib/ai-clip/models";
import { AI_CLIP_MAX_SECONDS } from "@/lib/ai-clip/settings";

const style = (id: string): string => STYLE_IMAGES.find((s) => s.id === id)?.src ?? "";

/** Credits for a clip of `seconds` on a model at a resolution, from the live rate card. */
function clipCredits(modelId: string, resolution: string, seconds: number): number {
  const model = getAiClipModel(modelId);
  if (!model) throw new Error(`Unknown AI Clip model ${modelId}`);
  const billed = Math.max(model.minSeconds, seconds);
  return estimateAiClipCredits({ modelId, modelLabel: model.label, resolution, billedSeconds: billed, pickedSeconds: seconds }).total;
}

const COST = {
  cheapest5: clipCredits("prunaai/p-video-2", "720p", 5),
  seedance5: clipCredits("bytedance/seedance-2.0", "720p", 5),
  kling5: clipCredits("kwaivgi/kling-v4.0", "1080p", 5),
};

const MODEL_NAMES = AI_CLIP_MODELS.map((m) => m.label);

// Generator family "ai_clip": one shot from a top video model, with its own sound.
export const AI_CLIP_PAGE: ModePageContent = {
  path: "/ai-clip",
  updatedAt: "2026-11-13",
  dashboardHref: "/dashboard/create/ai-clip",
  breadcrumb: "AI Clip",
  gradientClass: "bg-cv-mode-ai-clip",
  ogImage: "default.jpg",
  meta: {
    title: "AI Video Clip Generator: Seedance, Kling, Wan, Grok | CreatVid",
    description:
      `Generate one AI video clip with sound from ${MODEL_NAMES.length} top models, including Seedance 2.0, Kling 4.0, Wan 3 and Grok Imagine. Text or image to video, 1-${AI_CLIP_MAX_SECONDS} seconds, up to 1080p.`,
    keywords: [
      "AI video clip generator",
      "text to video AI",
      "image to video AI",
      "Seedance 2.0",
      "Kling AI video",
      "Wan video generator",
      "Grok Imagine video",
      "AI video with sound",
    ],
  },
  hero: {
    title: "AI video clips from Seedance, Kling, Wan & Grok",
    accent: "video clips",
    lead:
      "Pick a top video model, write a prompt and get one clip with its own sound. Animate a photo, set the first and last frame, or add references, all in one place with one credit balance.",
    points: [
      `${MODEL_NAMES.length} models: ${MODEL_NAMES.join(", ")}`,
      "Text to video or image to video, with start and end frames",
      `1-${AI_CLIP_MAX_SECONDS} seconds, up to 1080p, sound included`,
    ],
    facts: [
      { value: String(MODEL_NAMES.length), label: "video models" },
      { value: `${AI_CLIP_MAX_SECONDS}s`, label: "max length" },
      { value: "1080p", label: "max quality" },
      { value: String(AI_MAX_REFERENCES), label: "reference images" },
    ],
  },
  form: {
    heading: "New AI Clip",
    briefLabel: "Describe the shot",
    briefPlaceholder:
      "e.g. Slow push-in on a street vendor in a neon night market, steam rising from the grill, rain on the awning, she looks up and smiles",
    ideas: [
      "FPV drone dive through a red canyon at sunrise",
      "An astronaut dog floating in a space station",
      "Ink spreading into a galaxy in a glass of water",
      "Make this portrait smile and turn to camera",
    ],
    choices: [
      {
        id: "model",
        label: "Model",
        display: "chips",
        defaultId: "seedance",
        options: [
          { id: "seedance", label: "Seedance 2.0" },
          { id: "seedance-fast", label: "Seedance 2.0 Fast" },
          { id: "kling", label: "Kling 4.0" },
          { id: "wan", label: "Wan 3" },
          { id: "grok", label: "Grok Imagine" },
          { id: "pvideo", label: "P-Video 2" },
        ],
      },
      {
        id: "resolution",
        label: "Resolution",
        display: "cards",
        defaultId: "720p",
        options: [
          { id: "720p", label: "720p", hint: "Default" },
          { id: "1080p", label: "1080p", hint: "Sharpest" },
        ],
      },
    ],
    aspects: ["9:16", "16:9", "1:1"],
    durations: ["5s", "10s", "15s"],
    summary: { voice: "From the model", captions: "None", music: "Model's own sound" },
  },
  showcase: {
    title: "AI Clip examples",
    lead: "Single clips from the top video models, with their own sound: hooks, product shots and scroll-stopping moments. Hover or tap to play.",
    items: [
      { sample: SHOWCASE.hero.aiClip, shape: "9:16", caption: "Cinematic hook" },
      { sample: SHOWCASE.hero.productAd, shape: "9:16", caption: "Product commercial" },
      { sample: SHOWCASE.modes.aiClip, shape: "1:1", caption: "Nature shot · 1:1" },
      { sample: SHOWCASE.home.aiClip, shape: "9:14", caption: "Playful scene" },
      { sample: SHOWCASE.results.aiClip, shape: "1:1", caption: "Trend hook · 1:1" },
    ],
  },
  heroModels: true,
  looks: {
    title: "What you can make with AI Clip",
    lead: "One great shot: a hook, a b-roll moment, a product reveal or a photo brought to life.",
    items: [
      {
        id: "cinematic",
        label: "Cinematic shots",
        body: "Moody, film-like moments with camera moves and sound: rain, neon, crowds, footsteps. Use one as a hook or cut several into your own edit.",
        media: { kind: "sample", sample: SHOWCASE.hero.aiClip },
        specs: [
          { label: "Format", value: "9:16 / 16:9" },
          { label: "Length", value: "5-10s" },
        ],
        bestFor: "Hooks, b-roll, trailers, music videos",
      },
      {
        id: "image-to-video",
        label: "Photo to video",
        body: "Upload a photo as the first frame and describe the motion. Add a last frame and the model animates the move between them.",
        media: { kind: "sample", sample: SHOWCASE.hero.productAd },
        specs: [
          { label: "Input", value: "Start + end frame" },
          { label: "Length", value: "3-10s" },
        ],
        bestFor: "Product shots, portraits, before and after",
      },
      {
        id: "playful",
        label: "Playful & surreal",
        body: "Talking pets, impossible physics, tiny worlds. Grok Imagine and Seedance add expressive motion and sound effects.",
        media: { kind: "sample", sample: SHOWCASE.home.aiClip },
        specs: [
          { label: "Format", value: "9:16" },
          { label: "Length", value: "5s" },
        ],
        bestFor: "Memes, loops, social posts",
      },
    ],
  },
  features: {
    title: "Top video models, one place",
    lead: "Compare models on the same prompt without five subscriptions.",
    scriptLines: [
      { tag: "SHOT", text: "Slow push-in on a vendor in a neon night market." },
      { tag: "MOTION", text: "Steam rises, rain drips from the awning." },
      { tag: "SOUND", text: "Sizzling grill, distant chatter, rain." },
    ],
    voices: [],
    prompt: {
      text: "An astronaut dog floating through a space station, chasing a tennis ball",
      tags: ["Grok Imagine", "720p", "9:16", "5s"],
    },
    items: [
      { icon: "character", title: "Prompt to clip", body: "Describe the shot in plain words. Put dialogue in quotes and models like Seedance speak it in the clip." },
      { icon: "script", title: "Shot, motion and sound", body: "Write what the camera does, what moves and what we hear, and the model follows it." },
      { icon: "quality", title: `${MODEL_NAMES.length} models`, body: "Seedance 2.0 for cinematic motion, Kling 4.0 for realistic people, Wan 3 for value at 1080p, Grok Imagine for playful clips, P-Video 2 for fast drafts." },
      { icon: "presenters", title: "Start, end and references", body: `Animate a photo from its first frame, set a last frame, or add up to ${AI_MAX_REFERENCES} reference images, depending on the model.` },
      { icon: "music", title: "Sound included", body: "Each clip comes with sound from the model: ambience, effects and, on some models, speech." },
      { icon: "format", title: "Any length 1-15s", body: "Pick the exact length. If a model's minimum is longer, CreatVid trims the clip to your length." },
      { icon: "schedule", title: "Schedule or download", body: "Download the clip or schedule it to YouTube, TikTok, Instagram, Facebook or Threads from your calendar." },
    ],
  },
  steps: {
    title: "How to make an AI video clip",
    lead: "From a prompt or a photo to a clip with sound in three steps.",
    mock: { brief: "FPV drone dive through a red canyon at sunrise", picks: ["P-Video 2", "1080p", "16:9", "5s"] },
    items: [
      { title: "Pick a model", body: "Each model card says what it's best at and what it costs before you generate." },
      { title: "Write the shot or add a photo", body: "Describe the camera, the motion and the sound, or start from your own image." },
      { title: "Generate and use it", body: "Download the clip, cut it into an edit or schedule it to YouTube, TikTok, Instagram, Facebook or Threads." },
    ],
  },
  niches: {
    title: "AI Clip ideas, each with a prompt to start from",
    lead: "Short, striking shots that stop the scroll on their own.",
    items: [
      { title: "Hooks for your videos", body: "A three-second visual that opens a longer video.", hook: "Close-up of a hand flipping a coin that never lands." },
      { title: "Product reveals", body: "Your product photo as the first frame, with a camera move and light sweep.", hook: "Slow orbit around the bottle as morning light hits the glass." },
      { title: "Travel & nature b-roll", body: "Drone shots and landscapes without flying a drone.", hook: "FPV dive between canyon walls at sunrise, wind roaring." },
      { title: "Portraits brought to life", body: "Old photos and character art that blink, smile and turn.", hook: "She looks up from the letter and smiles at the camera." },
      { title: "Surreal loops", body: "Impossible physics and tiny worlds made for replays.", hook: "Ink drops into water and blooms into a spiral galaxy." },
      { title: "Model comparisons", body: "The same prompt on several models, posted side by side.", hook: "Same prompt, five AI video models. Which one wins?" },
    ],
  },
  guides: {
    title: "Pick the right model first",
    lead: "The model matters more than the prompt. Start cheap, then render the keeper on the best one.",
    links: [
      {
        href: "/blog/best-ai-video-models",
        label: "Best AI video models, ranked",
        note: "Seedance 2.0, Kling 4.0, Seedance 2.0 Fast, Wan 3, Grok Imagine and P-Video 2 compared, with real clips from each where we have them.",
      },
      {
        href: "/ai-film",
        label: "AI Film",
        note: "Need several shots with the same characters and dialogue? AI Film plans and edits the whole scene.",
      },
      {
        href: "/faceless-videos",
        label: "Faceless videos",
        note: "Narrated videos with Animated AI Scenes, captions and music, built from a topic.",
      },
      {
        href: "/videos/ai-product-video",
        label: "AI product video generator",
        note: "Your product photo as the start frame: hero shots, before-and-after clips and the settings that keep the label right.",
      },
      {
        href: "/videos/ai-animal",
        label: "AI animal video generator",
        note: "Pet and wildlife clips that look filmed: which model for fur and physics, eye-level camera, and animating your own pet.",
      },
      {
        href: "/tools/ai-video-prompt-generator",
        label: "AI video prompt generator",
        note: "Three prompts for your shot with camera, light and sound, tuned for each model here. Free.",
      },
    ],
  },
  faqLead: "What to know before you generate your first clip. Still stuck? Email support@creatvid.com.",
  faqs: [
    {
      q: "Which AI video models can I use?",
      a: `${MODEL_NAMES.join(", ")}. Each one shows what it's best at, the resolutions it offers and its credit cost before you generate.`,
    },
    {
      q: "Can I turn a photo into a video?",
      a: "Yes. Add an image as the first frame and describe the motion. Some models also take a last frame, so you control where the shot ends, or reference images to keep a product or character on screen.",
    },
    {
      q: "Do clips have sound?",
      a: "Yes. Clips come back with the model's own audio: ambience, sound effects and, on models that support it, speech for dialogue written in quotes. There is no voiceover or music track added on top.",
    },
    {
      q: "How long can a clip be?",
      a: `1 to ${AI_CLIP_MAX_SECONDS} seconds. If you pick a length below a model's minimum, the model generates its minimum and CreatVid trims it to your length for a small extra fee.`,
    },
    {
      q: "How much does a clip cost?",
      a: `It depends on the model, resolution and length. A 5-second clip starts at about ${n(COST.cheapest5)} credits on P-Video 2 at 720p, about ${n(COST.seedance5)} on Seedance 2.0 at 720p and ${n(COST.kling5)} on Kling 4.0 at 1080p. Plans start at $${STARTER_PLAN.monthlyPrice}/month with ${n(STARTER_PLAN.credits)} credits. If a clip fails, the credits go back to your balance.`,
    },
    {
      q: "AI Clip or AI Film?",
      a: "AI Clip for one shot you prompt directly, on the model you choose. AI Film when you want a scene: several shots, the same characters throughout, timed dialogue and optional captions, 30 or 60 seconds long.",
    },
  ],
  cta: {
    title: "Generate your first clip",
    lead: "Pick a model, describe the shot and get a clip with sound in minutes.",
    media: [
      { kind: "sample", sample: SHOWCASE.results.aiClip },
      { kind: "image", src: style("cyberpunk") },
    ],
  },
};
