import type { NicheEntry } from "../niches";
import { CLIP_COST } from "../ai-clip-costs";
import { contentAssetUrl } from "../assets";
import { AI_FILM_COST, COST_60, UGC_PRODUCT_COST, n } from "../video-costs";

// /videos/ai-product-video: the broad "AI product video generator" page for
// sellers (Shopify, Amazon, Etsy, TikTok Shop). Every claim is product fact:
//  - AI Clip (lib/ai-clip/models.ts): six models; start frame on all six, end
//    frame on Seedance 2.0 / Fast, Kling 4.0 and P-Video 2; up to 3 reference
//    images on Seedance (frames OR references) and Kling (both); with a start
//    frame the clip keeps the photo's aspect ratio; every model makes its own
//    sound; 1-15 s. The form reads ?prompt= (app/dashboard/create/ai-clip).
//  - AI Film: up to 3 references, each tagged character / object / place.
//  - UGC: one of 19 library creators reads the script (AvatarVideoForm). Since
//    2026-11-16 (pipeline v2) the creator can hold, set down or stand beside
//    the seller's uploaded product; the ad angle lives on /videos/ai-video-ads.
// Costs come from the live rate cards (ai-clip-costs.ts, video-costs.ts).
// Samples: the landing product-ad clip (AI Clip) and two 3D Character clips,
// as 540px muted web copies (remotion/blog/render.sh nov-14b).
// /ugc-videos keeps "ai ugc ads"; this page covers every product-video route
// and sends creator-pitch readers there.

export const AI_PRODUCT_VIDEO: NicheEntry = {
  slug: "ai-product-video",
  status: "live",
  name: "AI product video",
  noun: "product",
  summary: "Your product photo turned into a commercial-style clip with sound, a 30-second ad with dialogue, a talking mascot or a narrated gift guide.",
  meta: {
    title: "AI Product Video Generator: Photo to Product Ad | CreatVid",
    description:
      "Turn a product photo into a video ad: a cinematic clip of your real product with sound, a 30-second ad with dialogue or a talking mascot, in 9:16 or 1:1.",
    keywords: [
      "ai product video generator",
      "product video maker",
      "ai product ad generator",
      "product photo to video ai",
      "ai commercial generator",
      "ecommerce video maker",
    ],
  },
  ogImage: "niche-ai-product-video.jpg",
  publishedAt: "2026-11-14",
  updatedAt: "2026-11-16",
  hero: {
    title: "AI Product Video Generator",
    accent: "Product",
    lead: "Upload a photo of your product and get a commercial-style clip of it, with sound: a slow orbit, a splash, a reveal. Need more than one shot? Turn the same photo into a 30-second ad where people talk, or give your brand a 3D mascot that pitches it to camera.",
    points: [
      "Your real product photo as the first frame or a reference",
      `Test clips from ${n(CLIP_COST.pvideo5)} credits for 5 seconds`,
      "9:16 for TikTok and Reels, 1:1 for feeds, 16:9 for your site",
    ],
  },
  createPath: "/dashboard/create/ai-clip",
  brief: {
    label: "Describe the shot",
    value:
      "My product from the start frame stands on wet black stone. The camera slowly orbits it as a burst of water splashes up in slow motion and a sweep of warm golden light glides across the label, droplets glittering in the air. Luxury commercial, macro lens, shallow depth of field. Sound: a deep whoosh and a soft splash.",
    ideas: [
      "A sneaker drops onto a glossy floor in a burst of neon dust",
      "A coffee bag on a diner counter, steam rising, morning light sweeps across it",
      "One drop of serum falls onto a skincare jar on white marble, slow motion",
      "A phone case spins in mid-air, then snaps onto a phone",
    ],
  },
  studio: { voice: "Model's own sound", captions: "Off", music: "Model's own sound" },
  clip: { model: "Seedance 2.0", quality: "720p · 8 seconds", sound: "Made with the shot", spec: "9:16 · 8s" },
  faqLead: "What sellers ask before making product videos with AI.",
  samples: [
    {
      video: contentAssetUrl("niche/ai-product-video/perfume-commercial-web.mp4"),
      poster: contentAssetUrl("niche/ai-product-video/perfume-commercial.webp"),
      label: "Perfume commercial · AI Clip",
    },
    {
      video: contentAssetUrl("niche/ai-product-video/3d-avocado-mascot-web.mp4"),
      poster: contentAssetUrl("niche/ai-product-video/3d-avocado-mascot.webp"),
      label: "Food brand mascot · 3D Character, 1:1",
    },
    {
      video: contentAssetUrl("for/tiktok/3d-piggy-bank-web.mp4"),
      poster: contentAssetUrl("for/tiktok/3d-piggy-bank.webp"),
      label: "Savings app mascot · 3D Character",
    },
  ],
  hooks: {
    title: "Product video openers that earn the next three seconds",
    lead: "Shoppers decide in the first second whether a product video is about their problem. The best openers name the problem or show the product doing something, never the brand name first. Each of these works as the spoken line or the on-screen text.",
    items: [
      "If your coffee is cold by 9 a.m., watch this.",
      "Here's what $40 gets you, unboxed in 20 seconds.",
      "You've been loading the dishwasher wrong. This tray fixes it.",
      "Two people make these in a garage in Ohio. This is the whole process.",
      "Three things this backpack does that mine never did.",
      "We poured hot coffee on it on purpose. Here's what happened.",
      "This is the only kitchen gadget I didn't return.",
      "Gift idea for the person who says they don't need anything.",
    ],
  },
  script: {
    title: "A 30-second product ad, shot by shot",
    lead: "AI Clip makes one shot; AI Film plans several shots and lets people in them speak. This is a 30-second AI Film ad for a made-up tumbler brand. Paste the scene as your idea, add your product photo as an Object reference named after the product, and AI Film keeps it looking the same in every shot.",
    name: "The Trailhead Tumbler",
    length: "30s · 9:16 · AI Film",
    beats: [
      {
        time: "0–5s",
        label: "Hook",
        line: "Woman, to camera: \"Poured this at five a.m. Watch.\"",
        visual: "Sunrise on a frosty pickup tailgate in the Colorado foothills. A woman in a canvas work jacket twists open the Trailhead tumbler and steam curls up.",
      },
      {
        time: "5–12s",
        label: "Problem",
        line: "Coworker, holding a paper cup: \"Mine went cold before we left the gas station.\"",
        visual: "Her coworker frowns at a crumpled paper cup, frost on the truck windshield behind him.",
      },
      {
        time: "12–20s",
        label: "Demo",
        line: "Woman: \"Double wall, locking lid, and it fits the cup holder.\"",
        visual: "Close-up of the tumbler: the lid clicks shut and it slides into a truck cup holder.",
      },
      {
        time: "20–26s",
        label: "Proof",
        line: "Woman: \"Box says twelve hours hot. Ours made it to lunch.\"",
        visual: "Midday at a job site, she pours steaming coffee into the lid; her coworker leans in, impressed.",
      },
      {
        time: "26–30s",
        label: "Call to action",
        line: "Coworker: \"Okay. Where'd you get it?\"",
        visual: "The tumbler alone on the tailgate in bright sun, mountains behind it, camera slowly pushing in.",
      },
    ],
  },
  settings: {
    title: "Best settings for product videos",
    lead: "Most product videos come down to one good photo and one clear motion. These are the settings to start with, and the reasons to change them.",
    items: [
      {
        label: "Your photo",
        value: "Start frame, or a reference",
        why: "As the start frame, the clip opens on your exact photo and then moves. As a reference, the product appears in a scene that starts somewhere else. Seedance 2.0 takes frames or up to three references; Kling 4.0 takes both at once. Use a sharp photo on a plain background with the label facing the camera.",
      },
      {
        label: "Model",
        value: "Seedance 2.0, or Kling 4.0",
        why: `Seedance 2.0 gives the smoothest cinematic camera moves, the luxury-commercial look. Kling 4.0 handles real-world physics best: pours, splashes, fabric, hands. Try ideas first on P-Video 2, the cheapest model, at ${n(CLIP_COST.pvideo5)} credits for 5 seconds.`,
      },
      {
        label: "Length",
        value: "5 to 8 seconds per shot",
        why: `A product shot says what it needs to in five to eight seconds, and clips are priced by the second: Seedance 2.0 at 720p costs ${n(CLIP_COST.seedance5)} credits for 5 seconds and ${n(CLIP_COST.seedance8)} for 8. Clips can run up to 15 seconds when the motion needs it.`,
      },
      {
        label: "Shape",
        value: "Crop your photo first",
        why: "With a start frame, the clip keeps the shape of your photo. Crop it to 9:16 for TikTok, Reels and Shorts, or 1:1 for feed ads, before you upload it, and leave space around the product so the camera has room to move.",
      },
      {
        label: "Sound",
        value: "Describe it in the prompt",
        why: "Every AI Clip model makes the sound with the picture. End your prompt with what should be heard (\"a lid click, a soft pour, a café murmur\"), or it may pick music you didn't want under a voiceover you add later.",
      },
      {
        label: "Resolution",
        value: "720p to test, 1080p to run",
        why: `Find the shot at 720p, then render the keeper at 1080p for ads. Kling 4.0 at 1080p costs ${n(CLIP_COST.kling8hd)} credits for 8 seconds, against ${n(CLIP_COST.kling8)} at 720p.`,
      },
    ],
  },
  subgenres: {
    title: "Six kinds of product video, and the format for each",
    lead: "\"Product video\" means different things on a product page, in a TikTok feed and in a paid ad. Each of these has a job, and each is made in a different CreatVid format.",
    items: [
      {
        name: "The hero shot",
        what: "Five to eight seconds of your product looking its best: an orbit, a splash, a reveal. For product pages, ads and the first shot of a longer video.",
        look: `AI Clip with your photo as the start frame, Seedance 2.0 or Kling 4.0, from ${n(CLIP_COST.kling5)} credits.`,
        hook: "A perfume bottle on wet stone, a splash of water, a sweep of gold light.",
      },
      {
        name: "The mini-commercial",
        what: "A 30-second scene where people use the product and talk about it, like the tumbler ad above.",
        look: `AI Film, product as an Object reference, Dialogue + sound, ${n(AI_FILM_COST.high30)} credits for 30 seconds.`,
        hook: "\"Poured this at five a.m. Watch.\"",
      },
      {
        name: "Before and after",
        what: "The problem in the first frame, the fixed version in the last, and the product making the change in between.",
        look: "AI Clip with a start and an end frame, on Kling 4.0, Seedance 2.0 or P-Video 2.",
        hook: "A tangled drawer of cables becomes a neat organizer tray in six seconds.",
      },
      {
        name: "The brand mascot",
        what: "A talking version of your product or a brand animal that explains, jokes and comes back every week.",
        look: `3D Character mode, ${n(COST_60.characterHigh)} credits a minute at High, lip-synced to your script.`,
        hook: "\"I'm your water bottle, and I've watched you skip me since Tuesday.\"",
      },
      {
        name: "The creator-style pitch",
        what: "An AI creator holds your real product, from your photo, and talks to camera about what it does, with 3D shots of the product cut in.",
        look: `UGC mode with a product photo, ${n(UGC_PRODUCT_COST.high30)} credits for 30 seconds at High.`,
        hook: "\"Three reasons I'd buy this again.\"",
      },
      {
        name: "Gift guides and roundups",
        what: "\"5 kitchen gadgets under $25\" narrated over stock footage, the format affiliates and Amazon storefronts post daily.",
        look: `Faceless mode with Stock footage, ${n(COST_60.stock)} credits a minute.`,
        hook: "Five things under $25 that people actually use after Christmas.",
      },
    ],
  },
  craft: {
    title: "What makes an AI product video sell",
    lead: "A product video is an ad, so it has two jobs: make someone want the product, and stay honest about it. Both decide whether it works for long.",
    items: [
      {
        title: "Shoot the photo for the clip",
        body: "The clip starts from your photo, so its flaws become the video's flaws. Use daylight or a softbox, a plain background, the label turned to the camera and no hands in the frame. A phone photo is enough if it's sharp.",
      },
      {
        title: "Describe the motion, not the product",
        body: "The photo already shows what the product looks like. Spend the prompt on what happens: what moves, where the camera goes, how the light changes and what we hear. \"The camera slowly orbits it as water splashes up\" beats a paragraph about the bottle.",
      },
      {
        title: "Check every frame for your label",
        body: "Video models can redraw small text and logos as they move, so a label can come out misspelled halfway through. Watch the clip at full size before you post. If the label drifts, add the photo as a reference too, keep the label out of extreme close-ups, or render again.",
      },
      {
        title: "Only claim what you can prove",
        body: "In the US, the FTC's rule on fake reviews has applied since October 21, 2024, and it covers testimonials written by AI or attributed to people who don't exist. An AI creator saying \"I used this for 30 days\" is exactly that. Write AI creators as presenters (\"here's what it does\"), and keep every number to one you've tested.",
      },
      {
        title: "Mark it as an ad",
        body: "When you post your own product, say so. CreatVid's TikTok posting asks whether the video promotes your brand or a paid partner and sets TikTok's disclosure for you, and it labels every post as AI-generated on TikTok and YouTube.",
      },
      {
        title: "Test openers, not edits",
        body: `Make three versions of the first shot with different motion, post them on different days and keep the one people watch past three seconds. At ${n(CLIP_COST.seedance5)} credits per 5-second Seedance 2.0 clip, testing three openers costs less than one reshoot.`,
      },
    ],
  },
  faqs: [
    {
      q: "Can AI make a video from a photo of my product?",
      a: "Yes. In AI Clip, upload your product photo as the start frame, describe the motion and the sound, and pick a model. The clip opens on your photo and then moves: an orbit, a splash, a reveal. Seedance 2.0 and Kling 4.0 can also take it as a reference and place it in a new scene.",
    },
    {
      q: "Will the AI change how my product looks?",
      a: "It can, slightly. Shapes and colors usually hold, but small text and logos can blur or change as the camera moves. Use a sharp photo, add it as a reference as well as the start frame where the model allows it, and check the clip at full size before posting. Render again if the label drifts.",
    },
    {
      q: "Can an AI creator hold my product?",
      a: "Yes. Upload your product photo in UGC mode and the creator holds it, sets it on a table or stands beside it if it's large, then pitches it to camera while 3D shots of your product cut in. The ad side, hooks and settings, is covered on the AI video ad generator page.",
    },
    {
      q: "Is it legal to use AI people in product ads?",
      a: "In the US, yes, as presenters. What the FTC's fake-reviews rule forbids is presenting them as real customers: AI-written testimonials, invented experiences or reviews from people who don't exist. Keep claims to ones you've tested, label paid promotion, and leave the AI label on.",
    },
    {
      q: "How much does an AI product video cost?",
      a: `A 5-second test clip on P-Video 2 costs ${n(CLIP_COST.pvideo5)} credits. A 5-second Seedance 2.0 clip at 720p costs ${n(CLIP_COST.seedance5)}, and Kling 4.0 at 1080p costs ${n(CLIP_COST.kling8hd)} for 8 seconds. A 30-second AI Film ad costs ${n(AI_FILM_COST.high30)} credits, and a 60-second 3D mascot video ${n(COST_60.characterHigh)}.`,
    },
  ],
  related: {
    blog: "how-to-make-ai-videos",
    tool: "ai-video-prompt-generator",
    mode: "/ai-clip",
    extra: { href: "/videos/ai-animal", kicker: "Video type", title: "AI animal video generator", body: "Pet brands: funny pet clips, wildlife shots and talking animals from one line." },
  },
};
