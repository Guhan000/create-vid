import { contentAssetUrl } from "../assets";
import type { NicheEntry } from "../niches";

// /video-generators/horror-story. Every setting named here exists in the
// product: modes (app/dashboard/components/faceless/constants.ts), styles
// (lib/video-styles/catalog.ts), captions (lib/captions/styles.ts), voices
// (VOICE_OPTIONS), music (lib/music/catalog.ts), gameplay (lib/gameplay).
// Hooks and stories are original; none appear on any other CreatVid page.

export const HORROR_STORY: NicheEntry = {
  slug: "horror-story",
  // Live: real samples made in CreatVid are in tools-assets/niche/horror-story/.
  status: "live",
  name: "Horror story",
  summary: "Narrated horror Shorts with dark AI scenes, a calm storyteller voice and a suspense score.",
  meta: {
    title: "AI Horror Story Video Generator for Shorts & TikTok | CreatVid",
    description:
      "Turn a creepy idea into a narrated horror Short: dark AI scenes, a calm storyteller voice, captions that land on the scare and suspense music. 9:16, ready to post.",
    keywords: [
      "ai horror story video generator",
      "horror story video maker",
      "scary story video generator",
      "creepypasta video maker",
      "horror shorts generator",
    ],
  },
  ogImage: "niche-horror-story.jpg",
  publishedAt: "2026-10-07",
  updatedAt: "2026-10-07", // went live with its first sample
  hero: {
    title: "AI Horror Story Video Generator",
    accent: "Horror Story",
    lead: "Type a creepy idea and get a narrated horror Short: dark AI scenes, a calm storyteller voice, captions that hit on the scare and a heartbeat score underneath.",
    points: [
      "Scene-by-scene horror script with a twist ending",
      "Dark cinematic AI scenes, or gameplay for story-time",
      "Voice, captions and suspense music matched to the story",
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "What's the horror story?",
    value:
      "A night-shift security guard keeps hearing his own voice on the radio, giving him instructions from a wing of the building that's been sealed for 20 years. Slow build, twist ending.",
    ideas: [
      "The house that grows a new room every night",
      "My neighbor's porch light blinks in Morse code at 3am",
      "Rules for the late shift at a rural gas station",
      "My twin swears she was home all night. The cameras disagree.",
    ],
  },
  studio: { voice: "George - Storyteller US", captions: "Typewriter", music: "Pulse In The Dark" },
  samples: [
    {
      // 540px, muted, faststart web copy of sample-1.mp4 (1080p original kept in R2)
      video: contentAssetUrl("niche/horror-story/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/horror-story/sample-1.webp"),
      label: "Horror story, made in CreatVid",
    },
  ],
  hooks: {
    title: "Horror hooks that stop the scroll",
    lead: "The first line decides whether anyone hears the rest. Each of these puts something wrong on screen in under three seconds. Copy one, or use it as a pattern.",
    items: [
      "There's a door in my basement that wasn't there when we moved in.",
      "My daughter says goodnight to someone in the corner of her room. Every night.",
      "I got a voicemail from my own number. It was recorded tomorrow.",
      "Rule one of the night shift: never answer the phone in room 4.",
      "Every photo I took last night has the same man standing behind me.",
      "The town sign said population 812 when I arrived. This morning it says 811.",
      "The babysitter texted: \"Which of your kids sleepwalks? There are three in the hallway.\" We have two.",
      "I've lived alone for six years. Someone keeps doing my dishes.",
    ],
  },
  script: {
    title: "A 60-second horror script, beat by beat",
    lead: "This is the shape CreatVid writes to: a normal world, one wrong detail, a fast climb and an ending that sends viewers back to the start. Paste your own idea and the script follows the same beats.",
    name: "The Thirteenth Floor",
    length: "60s · 9:16",
    beats: [
      {
        time: "0–3s",
        label: "Hook",
        line: "My building has twelve floors. Last night, the elevator stopped at thirteen.",
        visual: "Close-up of a dim elevator panel; one button glows above the top row.",
      },
      {
        time: "3–15s",
        label: "Setup",
        line: "I've lived here four years. I know every floor. The doors opened onto a hallway that looked like mine, except every door was painted black.",
        visual: "Long hallway, flickering ceiling light, rows of black doors.",
      },
      {
        time: "15–40s",
        label: "Escalation",
        line: "At the end of the hall was my apartment number. My welcome mat. My key fit. Inside, everything was mine, just older and covered in dust. On the table, a note in my handwriting: ‘Don't let it know you left.’",
        visual: "Identical apartment under dust sheets; slow push-in on a handwritten note.",
      },
      {
        time: "40–55s",
        label: "Twist",
        line: "I ran back and pressed twelve. When the doors opened, my neighbor was waiting. She looked at me and said, ‘You came back. The other one never does.’",
        visual: "Elevator doors part; a woman's face, half in shadow, smiling.",
      },
      {
        time: "55–60s",
        label: "Loop",
        line: "This morning I counted the buttons again. Thirteen.",
        visual: "The elevator panel, now with thirteen buttons. Cut to black.",
      },
    ],
  },
  settings: {
    title: "Best settings for horror videos",
    lead: "Horror depends on darkness, pacing and restraint more than any other niche. These are the CreatVid settings that hold up, and why.",
    items: [
      {
        label: "Format",
        value: "Full AI Video",
        why: "Generated scenes can show what stock footage can't: impossible hallways, a figure in a doorway, a room that shouldn't exist. Use Gameplay instead for Reddit-style story-time.",
      },
      {
        label: "Visual style",
        value: "Cinematic or Vintage Film",
        why: "Cinematic gives low-key lighting and deep shadows. Vintage Film adds grain that reads as \"this really happened\", which suits found-footage and urban legends. Surreal fits dream and liminal horror.",
      },
      {
        label: "Voice",
        value: "George - Storyteller US or Callum - Steady UK",
        why: "Horror lands harder when the narrator stays calm. A low, even voice makes the strange details sound like facts.",
      },
      {
        label: "Captions",
        value: "Typewriter or Subtitle box",
        why: "Typewriter reveals each word like a written account and builds dread. Skip bouncy styles like Hormozi punch: they fight the mood.",
      },
      {
        label: "Music",
        value: "Pulse In The Dark or Slow Tension",
        why: "A heartbeat sub at 92 BPM sits under the voice without covering it. Keep it quiet until the twist.",
      },
      {
        label: "Length",
        value: "60s, or 90s for multi-beat stories",
        why: "One scare fits in 60 seconds. Stories with a second turn need 90. Anything longer works better as Part 1 and Part 2.",
      },
    ],
  },
  subgenres: {
    title: "Six horror formats that work on Shorts",
    lead: "Every one of these has a built-in hook. Pick the one that fits your channel and keep to it, so viewers know what they subscribed for.",
    items: [
      {
        name: "Rules horror",
        what: "A list of strange rules for a job or place, and what happens when one is broken.",
        look: "Cinematic, one location, rules on screen as captions.",
        hook: "Rule four for the overnight ferry: if the captain asks for a head count, give him a lower number.",
      },
      {
        name: "Found footage",
        what: "The story told through a recording, a log or a camera roll someone left behind.",
        look: "Vintage Film style, timestamps in the script.",
        hook: "The dashcam kept recording after the crash. The driver got out at 2:13. The crash was at 2:11.",
      },
      {
        name: "Liminal spaces",
        what: "Ordinary places that are empty, endless or slightly wrong: malls, pools, stairwells.",
        look: "Surreal style, slow camera, almost no people.",
        hook: "The hotel pool is open all night. Nobody has ever seen the deep end.",
      },
      {
        name: "Folklore & the woods",
        what: "Old warnings, rural customs and things that live just past the tree line.",
        look: "Cinematic with fog, muted color.",
        hook: "My grandfather nailed a horseshoe above every window except one. I sleep in that room.",
      },
      {
        name: "Domestic horror",
        what: "Something is wrong inside the home: family, pets, the house itself.",
        look: "Realistic or Cinematic, warm light that turns cold.",
        hook: "Our cat stopped sleeping on my bed the night my husband came back from his trip.",
      },
      {
        name: "Tech horror",
        what: "Phones, smart homes and apps that know too much.",
        look: "Cinematic with screen glow, close-ups of devices.",
        hook: "My phone's screen time says I used it for four hours last night. I was asleep.",
      },
    ],
  },
  craft: {
    title: "What makes a horror Short hold to the end",
    lead: "Most horror Shorts lose viewers in the first five seconds or give the scare away too early. These six habits fix both.",
    items: [
      {
        title: "Scare in the first sentence, not the first minute",
        body: "Open on the wrong detail itself: the extra door, the voice, the missing person. Context can come after the viewer is hooked.",
      },
      {
        title: "Normal first, then one thing wrong",
        body: "Fear comes from contrast. Show a familiar place for a beat, then change a single detail. Too many monsters and nothing feels strange.",
      },
      {
        title: "Keep the narrator calm",
        body: "A panicked voice tells viewers how to feel. A steady one makes them feel it themselves. Save emphasis for the last line.",
      },
      {
        title: "Use captions as pacing",
        body: "Short caption chunks speed up the climb. Leave the key word of the twist on screen alone for a moment before the next line.",
      },
      {
        title: "End on an image, not an explanation",
        body: "Don't explain the monster. End on something the viewer can picture, ideally one that points back to the hook so the replay feels different.",
      },
      {
        title: "Imply, don't show",
        body: "YouTube limits ads on graphic violence and gore, and TikTok removes it. Shadows, sounds and aftermath scare more anyway, and they keep the video monetizable.",
      },
    ],
  },
  faqs: [
    {
      q: "Can AI make horror videos that don't look cheap?",
      a: "Yes, if you keep it dark and restrained. Use Full AI Video with the Cinematic or Vintage Film style, describe lighting in your idea (\"one flickering bulb\", \"fog\") and avoid asking for monsters in full view. Implied threats look better and scarier than detailed creatures.",
    },
    {
      q: "Can horror Shorts be monetized?",
      a: "Yes. Fictional horror is fine on YouTube, TikTok and Instagram. What gets limited is graphic violence, gore and content about real tragedies. Keep the scares implied and treat real events with care, and horror channels earn like any other niche.",
    },
    {
      q: "Should I use AI scenes or gameplay for horror?",
      a: "AI scenes for atmospheric stories where the visuals carry the fear. Gameplay (Minecraft or Subway Surfer) for story-time videos, where the narration carries everything and the gameplay keeps the eyes busy.",
    },
    {
      q: "How long should a horror Short be?",
      a: "60 seconds for a single scare, 90 for stories with a second twist. If the story needs more, end Part 1 just before the reveal and post Part 2 the next day.",
    },
    {
      q: "Can I post a story every day?",
      a: "Yes. Each video takes a short idea and a few minutes to generate. Keep one format (rules, found footage, tech) per channel so new viewers know what to expect.",
    },
  ],
  related: { blog: "horror-story-ideas", tool: "reddit-post-generator", mode: "/faceless-videos" },
};
