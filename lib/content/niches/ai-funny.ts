import type { NicheEntry } from "../niches";
import { contentAssetUrl } from "../assets";
import { NARRATOR_WPM } from "../speech-time";
import { AI_FILM_COST, COST_30, COST_60, n } from "../video-costs";

// /videos/ai-funny: the broad "AI funny video generator" page. Every setting
// named here exists in the product:
//  - Comedy genre (lib/video-genres/catalog.ts): set-up, escalation,
//    misdirection, punchline; short lines, punch words at sentence ends, no
//    punching down; playful delivery on Auto; suggests Comic Book, 3D
//    Animated, Claymotion, Pixel Art. Delivery can be set to Calm
//    (lib/elevenlabs/delivery-style.ts).
//  - AI Film (app/components/seo/content/ai-film.ts): Dialogue + sound, High
//    768p / Ultra 1080p, 30 or 60 s. Shots default to ~7 s and a 7 s shot
//    gets an 8-word line budget (lib/ai-film/timing.ts: 1.6 words/s after a
//    1.5 s margin). The AI Film form doesn't read a URL brief, so this page's
//    CTA opens Faceless with the narrated brief and the settings send skit
//    makers to AI Film.
//  - Voices "Callum - Steady UK" and "Will - Casual US", style "Documentary",
//    captions "Comic" and "Bubble", music "Tap Dance" (quirky-tap); 3D
//    Character for talking objects; Grok Imagine in AI Clip.
// Samples: three live AI Film showcase clips (noir parrot, cowboy selfie duel
// padded from 16:9, Halloween skeleton padded from 4:5) as 540px web copies
// (render.sh nov-15), plus the talking cat already published for
// /videos/ai-cartoon. The Thanksgiving script, hooks and formats are this
// page's own; /videos/ai-cartoon keeps cartoon comedy and the Biscuit script.

export const AI_FUNNY: NicheEntry = {
  slug: "ai-funny",
  status: "live",
  name: "AI funny",
  noun: "funny",
  summary: "Comedy skits where AI characters say their own lines, deadpan mock documentaries and talking-object rants, written with a setup, a turn and a punchline.",
  meta: {
    title: "AI Funny Video Generator: Skits & Comedy Shorts | CreatVid",
    description:
      "Make funny videos with AI: skits where characters speak their own lines, deadpan mock documentaries and talking-object bits, timed for TikTok and Shorts.",
    keywords: [
      "ai funny video generator",
      "funny video maker",
      "ai comedy video generator",
      "funny ai video maker",
      "ai funny video maker",
      "comedy shorts maker",
    ],
  },
  ogImage: "niche-ai-funny.jpg",
  publishedAt: "2026-11-15",
  updatedAt: "2026-11-15",
  hero: {
    title: "AI Funny Video Generator",
    accent: "Funny",
    lead: "Give it a situation and a twist, and get a comedy short back: a script with a setup, an escalation and a punchline, read by a narrator with deadpan timing over matching scenes. Want the characters to say the lines themselves? AI Film turns the same idea into a skit with spoken dialogue and sound effects.",
    points: [
      "Skits with spoken dialogue and sound effects in AI Film",
      "Comedy genre timing: short lines, the punch word last",
      `Narrated comedy from ${n(COST_30.movingLow)} credits for 30 seconds`,
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "What's the bit?",
    value:
      "A 60-second comedy video told like a hushed nature documentary: the Thanksgiving carver, a suburban American dad who hasn't cooked since last November but claims the carving knife every Thanksgiving Day. The narrator observes him like rare wildlife. Beats: he announces the turkey must rest, then guards it for forty minutes; Uncle Rick approaches with carving tips from a video, and the carver turns his back without eye contact; forty-seven minutes later every slice is perfect. Punchline: he gives the very first slice to the dog, who has waited longest of all. Realistic, warm kitchen scenes, calm deadpan delivery, gentle jokes only.",
    ideas: [
      "A cat reviews every box in the house, one star at a time",
      "Your phone at 1% battery has some last words",
      "A robot vacuum's diary: day 400 under the couch",
      "A group chat plans a trip that will never happen",
    ],
  },
  studio: { voice: "Callum - Steady UK", captions: "Comic", music: "Tap Dance" },
  faqLead: "What creators ask before making funny videos with AI.",
  samples: [
    {
      video: contentAssetUrl("niche/ai-funny/noir-parrot-web.mp4"),
      poster: contentAssetUrl("niche/ai-funny/noir-parrot.webp"),
      label: "Detective questions a parrot · AI Film",
    },
    {
      video: contentAssetUrl("niche/ai-funny/cowboy-selfie-duel-web.mp4"),
      poster: contentAssetUrl("niche/ai-funny/cowboy-selfie-duel.webp"),
      label: "Cowboy duel turns into selfies · AI Film, 16:9",
    },
    {
      video: contentAssetUrl("niche/ai-funny/skeleton-guest-list-web.mp4"),
      poster: contentAssetUrl("niche/ai-funny/skeleton-guest-list.webp"),
      label: "Skeleton at the Halloween door · AI Film",
    },
    {
      video: contentAssetUrl("niche/ai-cartoon/3d-talking-cat-web.mp4"),
      poster: contentAssetUrl("niche/ai-cartoon/3d-talking-cat.webp"),
      label: "Cat defends knocking over glasses · 3D Character",
    },
  ],
  hooks: {
    title: "Funny hooks that earn the next three seconds",
    lead: "A comedy hook doesn't tell the joke. It sets up a situation the viewer has lived through, or one that's absurd on sight, and promises it's about to get worse. Each of these names who it's about and what's going wrong in one line.",
    items: [
      "Every family has one person who arrives at Thanksgiving with \"a quick question about the turkey.\"",
      "My smart fridge has started leaving me notes. They're getting personal.",
      "This is the face of a man who said \"I don't need the GPS.\"",
      "POV: you said \"let's just split it evenly\" and someone ordered the lobster.",
      "Your phone at 1% battery has some things to say before it goes.",
      "A robot vacuum has been stuck under the same couch for 400 days. This is his diary.",
      "Nobody has ever read the terms and conditions. Until today.",
      "Rate my dad's parallel parking. It's been eleven minutes.",
    ],
  },
  script: {
    title: "A 60-second comedy script, beat by beat",
    lead: `A calm narrator describing something ordinary as if it were rare wildlife is a comedy format that needs no one on camera and no dialogue. This is a one-minute Faceless script in that style, built on the Comedy genre's beats: setup, escalation, misdirection, punchline. It runs about 130 words, under the ${NARRATOR_WPM} CreatVid budgets for a minute, because jokes need room for pauses.`,
    name: "The Thanksgiving Carver",
    length: "60s · 9:16 · Faceless",
    beats: [
      {
        time: "0–6s",
        label: "Hook",
        line: "Once a year, in kitchens across America, a rare creature leaves the couch. The Thanksgiving carver.",
        visual: "A suburban dad in an apron framed through a gap in the pantry door, holding a carving knife up to the light like a nature photographer's subject.",
      },
      {
        time: "6–18s",
        label: "Setup",
        line: "He has not cooked since last November. But today he claims the carving knife, and no one in the family dares to challenge him.",
        visual: "Close-up of the dad sharpening the knife with slow, serious strokes while relatives quietly back out of the kitchen.",
      },
      {
        time: "18–30s",
        label: "Escalation 1",
        line: "First, the ritual. The bird must rest, he announces. No one knows why. No one asks. The bird rests for forty minutes, and so does he.",
        visual: "A golden turkey under foil on the counter; the dad stands guard beside it with folded arms, then dozes off in a kitchen chair.",
      },
      {
        time: "30–42s",
        label: "Escalation 2",
        line: "Then, danger. Uncle Rick has watched a video about carving. He approaches with advice. The carver does not make eye contact. He simply turns his back.",
        visual: "An uncle leaning in with a phone held up, the dad slowly rotating to shield the turkey with his whole body.",
      },
      {
        time: "42–52s",
        label: "Misdirection",
        line: "Forty-seven minutes later, the work is done. Every slice is perfect. The family leans in. He raises the very first piece…",
        visual: "A platter of perfectly sliced turkey; the dad lifts the first slice on a fork in triumph as the family leans toward it.",
      },
      {
        time: "52–60s",
        label: "Punchline",
        line: "…and offers it to the dog, who has waited longest of all. Truly, nature is beautiful.",
        visual: "A golden retriever in a paper pilgrim hat gently taking the slice, the dad nodding with deep respect.",
      },
    ],
  },
  settings: {
    title: "Best settings for funny videos",
    lead: "Funny videos come in two builds: a narrator telling the joke over scenes, made in Faceless, or characters acting it out in their own voices, made in AI Film. Pick by where the joke lives: in the words, or in the reactions.",
    items: [
      {
        label: "Narrated bits",
        value: "Faceless · Moving image · Comedy genre",
        why: `The Comedy genre writes a setup, an escalation, a misdirection and a punchline, with short lines and the punch word at the end of the sentence. Moving image costs ${n(COST_60.movingLow)} credits a minute, tied for the lowest price of any faceless engine, and a joke rarely needs more motion than a good reaction.`,
      },
      {
        label: "Skits with dialogue",
        value: "AI Film · Dialogue + sound · 30s",
        why: `AI Film plans the shots, and each character speaks their line inside the shot, lip-synced, with the sound effects that sell it. A 30-second skit at High (768p) costs ${n(AI_FILM_COST.high30)} credits. Thirty seconds suits a skit better than sixty: one setup, one turn, done.`,
      },
      {
        label: "Line length",
        value: "About 8 words a line in AI Film",
        why: "An AI Film shot runs about 7 seconds by default, and CreatVid fits each spoken line inside it with room to breathe: about eight words. A longer line gets trimmed, and a joke that loses its last word loses the joke. Make the punchline the shortest line in the scene.",
      },
      {
        label: "Voice",
        value: "Callum - Steady UK, delivery Calm",
        why: "Deadpan beats a voice that's trying to be funny. For a mock documentary, pick a steady narrator and set delivery to Calm, since the Comedy genre's Auto delivery is playful. For \"so this happened to me\" stories, Will - Casual US with Auto delivery fits better.",
      },
      {
        label: "Look",
        value: "Documentary, or Comic Book",
        why: "A mock documentary is funnier when it looks real, so pick the Documentary visual style. For broader sketches, the Comedy genre suggests Comic Book, 3D Animated, Claymotion or Pixel Art. The more serious the picture, the sillier the subject can be.",
      },
      {
        label: "Captions and music",
        value: "Comic captions · Tap Dance",
        why: "Comic captions pop each word in hard-shadowed caps, which helps the punch word land for anyone watching on mute. Tap Dance is pizzicato strings with playful percussion from the music library, made for comic beats.",
      },
    ],
  },
  subgenres: {
    title: "Six kinds of funny video that work without a face",
    lead: "Comedy is the one category every audience watches, so the formats compete hard. Each of these has its own engine in CreatVid and its own way to fall flat. Pick one, give it a recurring character, and post it as a series.",
    items: [
      {
        name: "Mock documentaries",
        what: "Something ordinary narrated like rare wildlife or a historic event: the dad at the grill, the office printer, the last slice of pizza.",
        look: "Faceless, Moving image, Documentary style, a calm narrator.",
        hook: "Here, in its natural habitat, the American dad approaches the grill.",
      },
      {
        name: "Character skits",
        what: "Two characters, one situation, and a line that flips it: a detective interrogating a parrot, a duel that turns into a selfie.",
        look: "AI Film, Dialogue + sound, 30 seconds, 9:16.",
        hook: "\"Where were you on the night of the robbery?\"",
      },
      {
        name: "Talking-object rants",
        what: "An object with a grudge talks to camera: the treadmill that became a clothes rack, the phone at 1%, the forgotten gym membership.",
        look: "3D Character mode, a playful voice, Bubble captions.",
        hook: "I'm a treadmill. I've been holding your laundry since January.",
      },
      {
        name: "Relatable POV stories",
        what: "A narrated \"so this happened\" story about a small pain everyone shares: splitting the bill, the self-checkout, the group chat.",
        look: "Faceless, Moving image, Comic Book style, Will - Casual US.",
        hook: "POV: the self-checkout found an unexpected item in the bagging area. It's you.",
      },
      {
        name: "Absurd what-ifs",
        what: "One impossible premise taken completely seriously: cats form a union, Mondays get sued, the moon files a noise complaint.",
        look: "Faceless, Animated AI Scenes, 3D Animated or Claymotion.",
        hook: "Breaking news: America's cats have unionized. Their first demand is the top shelf.",
      },
      {
        name: "Funny animal moments",
        what: "One animal doing one very animal thing, timed like a sitcom scene, with the sound effects that make it.",
        look: "AI Clip, Grok Imagine for playful clips with music and effects.",
        hook: "This dog has been told no four times. He's trying a new approach.",
      },
    ],
  },
  craft: {
    title: "What makes an AI video actually funny",
    lead: "AI can draw the scene and voice the line. The joke is still your job. These habits are the difference between comedy that gets sent to a friend and comedy that gets scrolled past.",
    items: [
      {
        title: "Put the punch word last",
        body: "The funniest word goes at the end of the sentence, right before a pause. \"He offers it to the dog\" lands; \"The dog gets the first slice he offers\" doesn't. The Comedy genre writes this way, so keep it that way when you edit the script.",
      },
      {
        title: "Two normal beats, then break the pattern",
        body: "Comedy runs on threes: two steps build an expectation and the third breaks it. The carver rests the bird, then ignores Uncle Rick, then gives the slice to the dog. In a 30-second skit, that pattern is the whole structure.",
      },
      {
        title: "Leave room for the pause",
        body: `Write a funny minute at about 130 words instead of the usual ${NARRATOR_WPM}. The beat of silence before a punchline is part of the joke, and a script that fills every second rushes it.`,
      },
      {
        title: "Punch up, never down",
        body: "Jokes about situations everyone has been in, like the group chat, the self-checkout or the dad at the grill, travel far. Jokes at the expense of a group or a private person get reported and lose the audience you were building. CreatVid's Comedy genre has the same rule built in.",
      },
      {
        title: "Invent your cast",
        body: "Putting a celebrity's face or a studio's cartoon character in a skit is how a funny video turns into a takedown. Make your own characters: an unnamed dad, a parrot with a record, two cowboys. Characters you own are also the ones you can build a series around.",
      },
      {
        title: "Make the last frame funny on mute",
        body: "Plenty of people watch with the sound off. End on a picture that's funny by itself, like the dog taking the slice, and keep the punch word in the captions, so the joke still works without sound.",
      },
    ],
  },
  faqs: [
    {
      q: "Can AI actually be funny?",
      a: "AI handles comedic timing well and jokes unevenly. CreatVid's Comedy genre gives every script a setup, escalation and punchline, with the punch word at the end of the line. Your part is the premise: a specific, relatable situation with a twist gives the AI something to work with, and \"make a funny video\" doesn't.",
    },
    {
      q: "How do I make a comedy skit where the characters talk?",
      a: "Use AI Film with Dialogue + sound. Describe who's in the scene, where it happens and the line it ends on, and CreatVid plans the shots and has each character speak inside the shot, lip-synced. Keep each line to about eight words, and pick 30 seconds for a single joke.",
    },
    {
      q: "Can I make a funny video about a celebrity or a famous cartoon character?",
      a: "Avoid it. A real person's face or voice, or a studio's character, invites takedowns, and YouTube and TikTok both restrict realistic AI content that uses someone's likeness in a misleading way. Parody a type instead, like the overconfident influencer or the tech CEO, with a character you invent.",
    },
    {
      q: "Do funny AI videos get monetized?",
      a: "Comedy with your own writing is original content, which is what YouTube's Partner Program pays for. What it won't pay for is mass-produced, repetitive videos that differ only slightly from each other. Give every video its own premise and punchline, and build a series around a recurring character instead of rewording the same joke.",
    },
    {
      q: "How much does a funny AI video cost?",
      a: `A 30-second narrated bit in Moving image costs ${n(COST_30.movingLow)} credits, and a 60-second one ${n(COST_60.movingLow)}. A 30-second AI Film skit with dialogue costs ${n(AI_FILM_COST.high30)} credits at High quality, and a 60-second talking-object rant in 3D Character ${n(COST_60.characterHigh)}.`,
    },
  ],
  related: {
    blog: "how-to-make-talking-object-videos",
    tool: "hook-generator",
    mode: "/ai-film",
    extra: { href: "/videos/ai-cartoon", kicker: "Video type", title: "AI cartoon video generator", body: "Want the joke drawn? Cartoon comedy in 3D animated, claymation or comic-book style." },
  },
};
