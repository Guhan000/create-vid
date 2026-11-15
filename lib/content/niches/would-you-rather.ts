import type { NicheEntry } from "../niches";
import { contentAssetUrl } from "../assets";
import { COST_30, COST_60, n } from "../video-costs";

// /videos/would-you-rather. Every setting named here exists in the product:
// modes (app/dashboard/components/faceless/constants.ts), styles
// (lib/video-styles/catalog.ts), captions (lib/captions/styles.ts), voices
// (VOICE_OPTIONS), music (lib/music/catalog.ts). CreatVid renders one
// full-frame scene per line; it doesn't draw a split screen or an on-screen
// timer, and the page says so. The question lists live in
// lib/content/would-you-rather.ts (tool + post); the hooks, script and
// example questions here are different and appear on no other page.

export const WOULD_YOU_RATHER: NicheEntry = {
  slug: "would-you-rather",
  // Live: a real sample made in CreatVid is in tools-assets/niche/would-you-rather/.
  status: "live",
  name: "Would you rather",
  noun: "would you rather",
  summary: "Rapid-fire would you rather Shorts: a hook, four or five rounds that get harder, a scene for each option, a spoken countdown and a comment prompt at the end.",
  meta: {
    title: "Would You Rather Video Maker for Shorts & TikTok | CreatVid",
    description:
      "Turn a round of would you rather questions into a narrated Short: a scene for every option, a spoken countdown, punchy centered captions and upbeat music.",
    keywords: [
      "would you rather video maker",
      "would you rather video generator",
      "would you rather shorts",
      "ai would you rather video",
      "would you rather tiktok maker",
    ],
  },
  ogImage: "niche-would-you-rather.jpg",
  publishedAt: "2026-10-30",
  updatedAt: "2026-10-30",
  hero: {
    title: "Would You Rather Video Maker",
    accent: "Would You Rather",
    lead: "Give it a round of questions, or just a theme, and get a narrated Short: a hook that sets the rules, one scene for each option, a countdown between rounds and a comment prompt to close. CreatVid writes it, voices it and puts a picture behind every choice.",
    points: [
      "Rounds that build from easy to impossible",
      `Moving image from ${n(COST_30.movingLow)} credits for a 30-second round`,
      "Upbeat voice, big centered captions and countdown-ready music",
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "Which round?",
    value:
      "A 30-second \"would you rather\" Short called Superpowers With a Catch. Open by telling viewers to pick fast and keep track of their answers. Then four rounds, easiest first, each read as a question with one bright scene for each option and a spoken \"three, two, one\" before the next: fly but only two meters off the ground, or run as fast as a car but only backwards; be invisible but only when nobody is looking, or read minds but only the minds of dogs; breathe underwater but only in swimming pools, or control the weather but only inside your bedroom; teleport anywhere but always arrive in your pajamas, or never need sleep but yawn every time someone talks to you. End by asking viewers to comment their four letters, like A, B, B, A.",
    ideas: [
      "Five food choices nobody agrees on",
      "Would you rather: school edition",
      "Animal powers for one day",
      "Travel choices with a catch",
    ],
  },
  studio: { voice: "Riley - Upbeat US", captions: "Center punch", music: "Viral Stomp" },
  samples: [
    {
      // 540px, muted, faststart web copy of sample-1.mp4 (1080p original kept in R2)
      video: contentAssetUrl("niche/would-you-rather/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/would-you-rather/sample-1.webp"),
      label: "Superpowers With a Catch, made in CreatVid",
    },
  ],
  hooks: {
    title: "Would you rather hooks that set the rules",
    lead: "A would you rather video doesn't open on a question. It opens on a game: how to play, why it's hard, and a reason to stay until the last round. Each of these gives the viewer a job before round one.",
    items: [
      "Four choices. No skipping, no changing your answer in the comments.",
      "Pick in three seconds or the game picks for you.",
      "These get harder every round. The last one has no good answer.",
      "Keep count of your A's. Your total says if you're a planner or a risk-taker.",
      "Only answer out loud if you're sure. Round four will make you regret round one.",
      "Every option here sounds great until you hear the catch.",
      "Play this with whoever's next to you and see how many you match.",
      "Round one is easy. Round four ends friendships.",
    ],
  },
  script: {
    title: "A 60-second would you rather script, beat by beat",
    lead: "The format lives on rhythm: question, two pictures, a beat of silence, next. This is the shape CreatVid writes to when you give it a round: a hook that sets the rules, four rounds that escalate, and a close that turns answers into comments.",
    name: "Superpowers With a Catch",
    length: "60s · 9:16",
    beats: [
      {
        time: "0–4s",
        label: "Hook",
        line: "Four superpowers. Every one has a catch. Pick fast, and keep track of your answers.",
        visual: "A cartoon hero in a cape mid-pose against a bright sky, with a big question mark behind them.",
      },
      {
        time: "4–16s",
        label: "Round 1",
        line: "Would you rather fly, but only two meters off the ground, or run as fast as a car, but only backwards? Three, two, one.",
        visual: "A kid hovering just above a sidewalk next to a startled dog, then a runner speeding backwards down a highway lane.",
      },
      {
        time: "16–28s",
        label: "Round 2",
        line: "Would you rather be invisible, but only when nobody's looking, or read minds, but only the minds of dogs? Three, two, one.",
        visual: "An empty room with a faint shimmer where a person should be, then a golden retriever with a thought bubble full of tennis balls.",
      },
      {
        time: "28–40s",
        label: "Round 3",
        line: "Would you rather breathe underwater, but only in swimming pools, or control the weather, but only inside your bedroom? Three, two, one.",
        visual: "Someone sitting calmly at the bottom of a public pool, then a tiny rain cloud and a rainbow over an unmade bed.",
      },
      {
        time: "40–52s",
        label: "Round 4",
        line: "Would you rather teleport anywhere, but always arrive in your pajamas, or never need sleep, but yawn every time someone talks to you?",
        visual: "A person in striped pajamas appearing at a fancy party, then an office worker yawning hugely mid-meeting.",
      },
      {
        time: "52–60s",
        label: "Comments",
        line: "Four picks. Comment your letters, like A, B, B, A, and find someone who matched you.",
        visual: "Four big glowing letters, A B B A, dropping into a row, with confetti.",
      },
    ],
  },
  settings: {
    title: "Best settings for would you rather videos",
    lead: "The format asks a lot of the visuals: two clear pictures per round, back to back, at a fast pace. These settings keep every option instantly readable.",
    items: [
      {
        label: "Format",
        value: "Moving image",
        why: `Illustrated scenes with slow motion, for ${n(COST_60.movingLow)} credits a minute. Most options are impossible or silly, so they have to be drawn, not filmed. Use Stock, at the same price, for food and travel rounds, where real photos read faster. Animated AI Scenes (${n(COST_60.fullAiHigh)} credits) is worth it only for a round where the motion is the joke.`,
      },
      {
        label: "Visual style",
        value: "Digital Art, or Claymotion",
        why: "Digital Art gives bright, clean scenes that read in a second, which is all each option gets. Claymotion's soft, toy-like look suits kids' rounds and silly choices. Avoid Realistic for impossible options: a lifelike person floating over a sidewalk looks like a glitch, not a joke.",
      },
      {
        label: "Voice",
        value: "Riley - Upbeat US or Will - Casual US",
        why: "Riley's youthful energy is built for fast Shorts pacing and keeps a rapid-fire round moving. Will's relaxed, guy-next-door delivery suits funnier sets, where the voice should sound like it's in on the joke. For deep questions, slow down with Morgan - Calm UK.",
      },
      {
        label: "Captions",
        value: "Center punch, or TikTok bold",
        why: "Center punch puts large words in the middle of the screen, where would you rather viewers already look, and lands each option like a reveal. TikTok bold is the familiar short-form look if you'd rather captions sit lower.",
      },
      {
        label: "Music",
        value: "Viral Stomp, or Tap Dance",
        why: "Viral Stomp is punchy stomps and claps made for countdowns, so the \"three, two, one\" hits on the beat. Tap Dance's pizzicato strings suit silly sets. Keep the music low: viewers need to hear both options clearly.",
      },
      {
        label: "Length",
        value: "30s for a quick 4 rounds, 60s for a slower 4",
        why: "The sample above fits a hook, four rounds and the comment prompt into 30 seconds, about 6 seconds a round at a fast read. At 60 seconds the same four rounds get longer pauses, like the script above, which suits harder questions. Past five rounds a Short starts to rush, and a rushed option is one nobody had time to picture.",
      },
    ],
  },
  subgenres: {
    title: "Six would you rather formats that work on Shorts",
    lead: "\"Would you rather\" is a format, not a topic. Channels grow when each video has a theme viewers can recognize from the thumbnail and title.",
    items: [
      {
        name: "With a catch",
        what: "Two great options, each with a downside that changes everything.",
        look: "Moving image, Digital Art, Riley's voice.",
        hook: "Every option here sounds amazing. Wait for the catch.",
      },
      {
        name: "Impossible choices",
        what: "Rounds that get harder until the last one has no right answer.",
        look: "Moving image, Center punch, Viral Stomp.",
        hook: "Round one is a warm-up. Round four will keep you up tonight.",
      },
      {
        name: "Food fights",
        what: "Snacks, meals and food rules people defend to the death.",
        look: "Stock for real dishes, TikTok bold captions.",
        hook: "Five food choices. Your answers will start an argument in the comments.",
      },
      {
        name: "Kids' edition",
        what: "Gentle, imaginative choices for young viewers and their parents.",
        look: "Claymotion, Lily's warm voice, Tiny Bounce.",
        hook: "Would you rather have a pet dragon, or be a dragon for a day? Let's find out what kind of adventurer you are.",
      },
      {
        name: "Topic pack",
        what: "Every round about one thing your audience loves: a game, a sport, a subject.",
        look: "Digital Art with original scenes, never franchise characters.",
        hook: "If you've played a thousand hours of block-building games, these choices are going to hurt.",
      },
      {
        name: "Deep end",
        what: "Slower questions about time, memory and people, one per video.",
        look: "Cinematic, Morgan's calm voice, Soft Horizon.",
        hook: "One question. Take your time with this one.",
      },
    ],
  },
  craft: {
    title: "What makes people answer instead of scroll",
    lead: "Would you rather is one of the easiest formats to make and one of the easiest to scroll past. These habits are what separate the two.",
    items: [
      {
        title: "Make both sides pull",
        body: "If everyone picks the same option, the round is dead and so are the comments. Pair two good things or two bad things of the same size. When writing a catch, make each catch about as annoying as the other.",
      },
      {
        title: "Count the pause out loud",
        body: "CreatVid doesn't draw an on-screen timer, so write the countdown into the script: \"three, two, one\". Spoken, it does the same job, gives the viewer a moment to choose, and the caption style shows each number big on screen.",
      },
      {
        title: "Never fake the results",
        body: "Lines like \"78% of people picked A\" turn up in a lot of these videos, and usually nobody counted. Leave them out. If you want real numbers, run the question as a poll post on your channel first, and quote what your own viewers said.",
      },
      {
        title: "Every option needs a picture",
        body: "The scene is half the joke. \"Read the minds of dogs\" gives the visuals something to draw; \"have mild bad luck\" doesn't. If you can't describe the scene for an option in one sentence, rewrite the option.",
      },
      {
        title: "Want the split screen? Add it after",
        body: "CreatVid renders one full-frame scene per line, not the red-and-blue split card. If your channel's look is the split, download the cards from our free would you rather generator and lay them over the video in your editor for the question beats.",
      },
      {
        title: "Keep it kind",
        body: "Skip options about real people, bodies, illness or groups of people, and anything a viewer might try at home. Gross is fine in small doses for teen audiences; cruel isn't, and it's also what gets videos limited for advertisers.",
      },
    ],
  },
  faqs: [
    {
      q: "Can CreatVid make the red-and-blue split-screen look?",
      a: "Not inside the render. CreatVid shows one full-frame scene per line, so each option gets the whole screen, then the next. If you want the split card, our free would you rather generator downloads 1080 × 1920 cards with the text kept clear of each app's buttons, and you can lay them over the question beats in any editor.",
    },
    {
      q: "How many questions fit in one Short?",
      a: "Four at a fast pace in 30 seconds, as in the sample on this page: about 6 seconds a round for the question, a scene for each option and a quick countdown. In 60 seconds, four or five rounds with longer pauses. If you want ten questions, split them into two videos and link them rather than rushing one.",
    },
    {
      q: "Will YouTube monetize would you rather Shorts?",
      a: "It can, as long as the channel isn't the same template with only the words swapped. YouTube's rules against inauthentic and repetitive content are aimed at mass-produced videos that barely differ. Write your own rounds, vary the themes and formats, and give each video a reason to exist beyond the last one.",
    },
    {
      q: "Can I make would you rather videos for kids?",
      a: "Yes, and the format suits them: no reading needed, nothing scary, and every choice is a picture. If the video is aimed at children, set it as made for kids when you upload, which turns off comments, so end with \"tell a grown-up your answers\" instead of a comment prompt.",
    },
    {
      q: "How much does a would you rather channel cost to run on CreatVid?",
      a: `A 30-second video in Moving image costs ${n(COST_30.movingLow)} credits, and a 60-second one ${n(COST_60.movingLow)}. Stock costs the same and works well for food and travel themes. A 30-second video every day comes to about ${n(COST_30.movingLow * 30)} credits a month.`,
    },
  ],
  related: {
    blog: "would-you-rather-questions",
    tool: "would-you-rather-generator",
    mode: "/faceless-videos",
    extra: { href: "/videos/ai-funny", kicker: "Video type", title: "AI funny video generator", body: "Skits where characters speak their own lines, mock documentaries and talking-object rants." },
  },
};
