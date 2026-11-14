import type { NicheEntry } from "../niches";
import { CLIP_COST } from "../ai-clip-costs";
import { contentAssetUrl } from "../assets";
import { NARRATOR_WPM } from "../speech-time";
import { COST_60, n } from "../video-costs";

// /videos/ai-animal: the broad "AI animal video generator" page. Every
// setting named here exists in the product:
//  - AI Clip (lib/ai-clip/models.ts): Kling 4.0 "realistic people and
//    physics", Seedance 2.0 "cinematic motion, dialogue in quotes", Grok
//    Imagine "playful, expressive clips with music and effects", P-Video 2
//    "fastest and cheapest"; start frame on every model, up to 3 references on
//    Seedance and Kling; each model makes its own sound; 1-15 s. The form
//    reads ?prompt= (app/dashboard/create/ai-clip).
//  - 3D Character for talking animals (/3d-character-videos keeps "talking
//    animal" intent), Faceless with the "Facts / Did you know" genre for facts.
//  - YouTube disclosure is set on every CreatVid upload; TikTok posts carry
//    is_aigc (workers/social-scheduler.ts).
// Samples: the landing koi and fox AI Clip shots (540px web copies made by
// remotion/blog/render.sh nov-14b; the fox is a 1:1 clip padded to 9:16), the
// talking cat (already published for /videos/ai-cartoon) and the fun-facts
// octopus Short. The raccoon script and the hooks are this page's own (no
// facts reused from /videos/fun-facts or the facts ideas post).

export const AI_ANIMAL: NicheEntry = {
  slug: "ai-animal",
  status: "live",
  name: "AI animal",
  noun: "animal",
  summary: "Funny pet clips, cinematic wildlife shots, talking animals and narrated animal facts, from a one-line description or a photo of your own pet.",
  meta: {
    title: "AI Animal Video Generator: Funny & Cute Clips | CreatVid",
    description:
      "Make animal videos with AI: funny pet clips and wildlife shots with sound, talking animals and narrated animal facts, in 9:16 for TikTok, Reels and Shorts.",
    keywords: [
      "ai animal video generator",
      "animal video maker",
      "ai animal videos",
      "ai pet video generator",
      "ai cat video generator",
      "funny animal video maker",
    ],
  },
  ogImage: "niche-ai-animal.jpg",
  publishedAt: "2026-11-14",
  updatedAt: "2026-11-14",
  hero: {
    title: "AI Animal Video Generator",
    accent: "Animal",
    lead: "Describe an animal doing one thing, like a puppy shaking off rain or a fox diving into snow, and get a clip that looks filmed, with the splashes, paws and barks you'd hear. Or animate a photo of your own pet, make an animal talk to camera, or narrate a minute of animal facts.",
    points: [
      "Realistic fur and motion with sound, from Kling 4.0 and Seedance 2.0",
      "Animate a photo of your own pet as the first frame",
      `Test clips from ${n(CLIP_COST.pvideo5)} credits for 5 seconds`,
    ],
  },
  createPath: "/dashboard/create/ai-clip",
  brief: {
    label: "Describe the animal shot",
    value:
      "A golden retriever puppy in a tiny yellow raincoat splashes through a puddle on a quiet Seattle sidewalk, then stops, shakes off the water in slow motion and looks straight into the camera with its tongue out. Low camera at puppy height, soft overcast light, shallow depth of field. Sound: rain patter, splashing paws, one happy bark.",
    ideas: [
      "A raccoon sneaks a slice of pizza off a picnic table at night",
      "A sea otter floats on its back, juggling a pebble",
      "A bald eagle lands on a frozen lake at sunrise",
      "A cat tries to fit into a box far too small for it",
    ],
  },
  studio: { voice: "Model's own sound", captions: "Off", music: "Model's own sound" },
  clip: { model: "Kling 4.0", quality: "720p · 8 seconds", sound: "Made with the shot", spec: "9:16 · 8s" },
  faqLead: "What creators ask before making animal videos with AI.",
  samples: [
    {
      video: contentAssetUrl("niche/ai-animal/fox-snow-web.mp4"),
      poster: contentAssetUrl("niche/ai-animal/fox-snow.webp"),
      label: "Red fox dives into snow · AI Clip, 1:1",
    },
    {
      video: contentAssetUrl("niche/ai-animal/koi-dragon-web.mp4"),
      poster: contentAssetUrl("niche/ai-animal/koi-dragon.webp"),
      label: "Koi turns into a dragon · AI Clip",
    },
    {
      video: contentAssetUrl("niche/ai-cartoon/3d-talking-cat-web.mp4"),
      poster: contentAssetUrl("niche/ai-cartoon/3d-talking-cat.webp"),
      label: "Talking cat · 3D Character",
    },
    {
      video: contentAssetUrl("niche/fun-facts/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/fun-facts/sample-1.webp"),
      label: "Octopus facts · Faceless",
    },
  ],
  hooks: {
    title: "Animal video hooks that stop a thumb",
    lead: "An animal video's first second is a picture, not a sentence: an animal already mid-action, or about to do something the viewer can't predict. These work as on-screen text over the first shot, or as the narrator's opening line.",
    items: [
      "This cat has been trying to fit into that box for eleven minutes.",
      "Nobody told the raccoon the picnic was over.",
      "Sea otters keep a pocket under each arm. Here's what's in it.",
      "The owl heard a mouse under the snow. Watch what it does next.",
      "This golden retriever has never once caught the frisbee. Today might be the day.",
      "POV: you're the goldfish, and the cat just got home.",
      "Some bald eagle nests weigh more than a ton.",
      "Rate this landing from one to ten. The duck is very confident.",
    ],
  },
  script: {
    title: "A 60-second animal facts script, beat by beat",
    lead: `Animal facts are the most reliable animal format: every fact is a reason to keep watching. This is a one-minute Faceless script, about ${NARRATOR_WPM} spoken words, with one animal, four facts in rising order of surprise, and a last line that turns the first one around.`,
    name: "Why Raccoons Wash Their Food",
    length: "60s · 9:16 · Faceless",
    beats: [
      {
        time: "0–5s",
        label: "Hook",
        line: "Raccoons dunk their food in water before they eat it. But they're not washing it.",
        visual: "A raccoon crouched at the edge of a creek at dusk, dipping a crayfish in the water and rubbing it between its front paws.",
      },
      {
        time: "5–15s",
        label: "Fact 1",
        line: "Even their Latin name, lotor, means washer. Scientists call the habit dousing, and raccoons do it with food that's already perfectly clean.",
        visual: "A raccoon on a suburban back porch dunking a clean grape into a dog's water bowl, very seriously.",
      },
      {
        time: "15–28s",
        label: "Fact 2",
        line: "The real reason is touch. Nearly two-thirds of the part of a raccoon's brain that handles the senses is devoted to touch, and most of that feeling lives in its front paws.",
        visual: "Close-up of a raccoon's small, five-fingered front paws turning a pebble over, every finger moving.",
      },
      {
        time: "28–40s",
        label: "Fact 3",
        line: "Scientists think water makes those paws even more sensitive. Dunking lets a raccoon feel every shell, seed and bone before the first bite. It's almost seeing with its hands.",
        visual: "A raccoon with its eyes half closed, paws underwater in a shallow stream, feeling along the rocks.",
      },
      {
        time: "40–52s",
        label: "Fact 4",
        line: "Those clever hands open jars, latches and trash can lids. In lab tests, raccoons remembered how to solve a puzzle for at least three years.",
        visual: "A raccoon at night calmly lifting the lid of a backyard trash can, a second raccoon watching from the fence.",
      },
      {
        time: "52–60s",
        label: "Last line",
        line: "So the next time a raccoon goes through your trash, it isn't being messy. It's taking very careful notes.",
        visual: "A raccoon sitting inside a tipped-over trash can, holding a banana peel up to the moonlight like it's studying it.",
      },
    ],
  },
  settings: {
    title: "Best settings for animal videos",
    lead: "Animal videos split into two kinds: a single shot that looks filmed, made in AI Clip, and a narrated video, made in Faceless or 3D Character. Start with the shot.",
    items: [
      {
        label: "Model",
        value: "Kling 4.0 for realism",
        why: "Kling 4.0 is the model for believable fur, paws and physics: a dog shaking off water, a cat landing a jump. Seedance 2.0 gives smoother, more cinematic camera moves for wildlife. Grok Imagine is playful and expressive, good for silly pet bits with music and effects.",
      },
      {
        label: "Length",
        value: "5 to 8 seconds",
        why: `Animal clips work as one action from start to finish: the leap, the splash, the stare. Five to eight seconds covers it, and loops cleanly in a feed. Kling 4.0 at 720p costs ${n(CLIP_COST.kling5)} credits for 5 seconds and ${n(CLIP_COST.kling8)} for 8.`,
      },
      {
        label: "Camera",
        value: "At the animal's eye level",
        why: "Wildlife and pet videos that feel real are shot low, at the animal's height, not looking down from a person's. Say it in the prompt (\"low camera at puppy height\"), and name one camera move at most: a slow follow, a push-in, or none.",
      },
      {
        label: "Your own pet",
        value: "Photo as the start frame",
        why: "Upload a clear photo of your pet in AI Clip and describe what it does next. The clip starts from that exact photo, so your dog keeps its markings. Crop the photo to 9:16 first, because the clip keeps the photo's shape.",
      },
      {
        label: "Sound",
        value: "Name the sounds",
        why: "Every AI Clip model makes sound with the picture. End the prompt with what we should hear (\"rain patter, splashing paws, one happy bark\"), and keep it to two or three sounds so they stay clear.",
      },
      {
        label: "Facts videos",
        value: "Faceless, Facts / Did you know genre",
        why: `For a narrated minute like the raccoon script, Faceless mode with the Facts / Did you know genre writes hook-first and draws a scene for every line, for ${n(COST_60.movingLow)} credits a minute in Moving image. For an animal that talks to camera, use 3D Character.`,
      },
    ],
  },
  subgenres: {
    title: "Six kinds of animal video that pull views",
    lead: "Animal content is one of the biggest categories on every short-video app, but each format has its own audience and its own way to fail. Pick one per channel.",
    items: [
      {
        name: "Funny pet moments",
        what: "One relatable pet behavior, slightly exaggerated: the box that's too small, the zoomies at 3 a.m., the dramatic sigh.",
        look: "AI Clip, Kling 4.0, low camera, household sound.",
        hook: "This cat has been trying to fit into that box for eleven minutes.",
      },
      {
        name: "Cinematic wildlife",
        what: "Nature-documentary shots of one animal doing one thing, with real-sounding wind, snow and water.",
        look: "AI Clip, Seedance 2.0 or Kling 4.0, 1080p for the keepers.",
        hook: "The owl heard a mouse under the snow. Watch what it does next.",
      },
      {
        name: "Impossible animals",
        what: "Clearly magical shots: a koi that becomes a dragon, a hummingbird made of glass. Nobody mistakes them for real, which is the point.",
        look: "AI Clip, Seedance 2.0, a start frame for the look you want.",
        hook: "Legend says a koi that swims upstream becomes a dragon. Here's that moment.",
      },
      {
        name: "Talking pets",
        what: "A pet that explains itself to camera, lip-synced: the cat's side of the story, the dog's review of the vet.",
        look: "3D Character mode, Talking to camera, a voice that suits the animal.",
        hook: "\"It's not rude. It's science. Every glass I push off the table is a gravity experiment.\"",
      },
      {
        name: "Animal facts",
        what: "Narrated facts with a scene for every line, built to be saved and shared. The most consistent animal format for growing a channel.",
        look: "Faceless, Moving image or Stock, Facts / Did you know genre.",
        hook: "Owls can't move their eyes. So they turn their whole head instead.",
      },
      {
        name: "Animal stories for kids",
        what: "A small animal, a small problem and a kind ending, told slowly for bedtime or classroom screens.",
        look: "Faceless, Moving image, Watercolor or 3D Animated, Bedtime / Fables genre.",
        hook: "At the bottom of the pond lived a frog who was afraid of jumping.",
      },
    ],
  },
  craft: {
    title: "What makes an AI animal video worth sharing",
    lead: "People share animal videos because they feel something: a laugh, an \"aww\", a \"wow\". They stop sharing the moment a video feels fake in a bad way. These habits keep you on the right side of that line.",
    items: [
      {
        title: "Real-looking or clearly magic, never in between",
        body: "A dog doing something a dog can do, filmed well, gets an \"aww\". A koi turning into a dragon gets a \"wow\". A realistic dog doing a backflip gets \"fake\" in the comments. Decide which one you're making before you write the prompt.",
      },
      {
        title: "Never fake a rescue or an animal in danger",
        body: "Staged rescues are one of the most reported kinds of animal content, and YouTube has banned staged rescue videos since 2021. An AI clip of an animal trapped, hurt or saved misleads viewers the same way. Keep your animals safe, comfortable and in charge of the joke.",
      },
      {
        title: "Label realistic clips as AI",
        body: "A realistic animal clip is easy to mistake for real footage, which is exactly what YouTube and TikTok ask creators to label. CreatVid turns the AI label on for every post it makes to both. Don't title a clip \"rare footage\" or \"caught on camera\".",
      },
      {
        title: "Count the legs",
        body: "Video models still slip on anatomy: an extra paw for a frame, a tail that merges into the couch, a bird with three wings mid-flap. Watch every clip at full size before you post. If something's off, render again; a test clip on P-Video 2 costs very little.",
      },
      {
        title: "Give your channel a recurring animal",
        body: "A named animal that comes back, like Waffles the corgi or Pepper the raccoon, turns one-off views into followers. Reuse the same start frame or reference photo each time so it keeps its markings, and the same voice if it talks.",
      },
      {
        title: "Use your own pet photos, or none",
        body: "Animate photos you took, or describe an animal from scratch. A viral pet photo from someone else's account isn't yours to animate, and its owner can claim the video. CreatVid asks you to upload only images you own or have permission to use.",
      },
    ],
  },
  faqs: [
    {
      q: "Can AI make realistic animal videos?",
      a: "Yes. Describe one animal doing one thing in AI Clip, and Kling 4.0 or Seedance 2.0 makes a clip with natural fur, motion and sound. Keep it to a single action, five to eight seconds long, and check paws and tails before posting, since models still slip on anatomy now and then.",
    },
    {
      q: "Can I make a video of my own pet?",
      a: "Yes. Upload a clear photo of your pet as the start frame in AI Clip and describe what happens next, like \"he spots the treat and spins in a circle\". The clip starts from your photo, so your pet keeps its markings. Crop the photo to 9:16 first for TikTok and Reels.",
    },
    {
      q: "Can the animal talk?",
      a: "Yes, two ways. 3D Character mode makes an animated animal speak your script to the camera with lip-sync, for 30 to 90 seconds. In AI Clip, Seedance 2.0 can make an animal say a short line you put in quotes in the prompt, inside a clip of up to 15 seconds.",
    },
    {
      q: "Do I have to label AI animal videos?",
      a: "If the clip looks real, yes: YouTube asks for its altered or synthetic content setting and TikTok for its AI-generated label. CreatVid sets both on every post it makes. Clearly magical or cartoon animals are lower risk, but labeling them costs you nothing.",
    },
    {
      q: "How much does an AI animal video cost?",
      a: `A 5-second test clip on P-Video 2 costs ${n(CLIP_COST.pvideo5)} credits, and an 8-second Kling 4.0 clip at 720p ${n(CLIP_COST.kling8)}. A 60-second narrated animal facts video in Moving image costs ${n(COST_60.movingLow)} credits, and a 60-second talking animal ${n(COST_60.characterHigh)}.`,
    },
  ],
  related: {
    blog: "fun-facts-video-ideas",
    tool: "ai-video-prompt-generator",
    mode: "/ai-clip",
    extra: { href: "/videos/ai-product-video", kicker: "Video type", title: "AI product video generator", body: "Selling pet products? Turn a product photo into a commercial-style clip with sound." },
  },
};
