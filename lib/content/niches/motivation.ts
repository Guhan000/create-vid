import { contentAssetUrl } from "../assets";
import type { NicheEntry } from "../niches";
import { COST_60, STARTER_PLAN, n, perMonth } from "../video-costs";

// /videos/motivation. Every setting named here exists in the product: modes
// (app/dashboard/components/faceless/constants.ts), styles
// (lib/video-styles/catalog.ts), captions (lib/captions/styles.ts), voices
// (VOICE_OPTIONS), music (lib/music/catalog.ts). Hooks and the script are
// original; none appear on any other CreatVid page.

export const MOTIVATION: NicheEntry = {
  slug: "motivation",
  // Live: a real sample made in CreatVid is in tools-assets/niche/motivation/.
  status: "live",
  name: "Motivation",
  summary: "Narrated motivation Shorts with real-world footage, a deep steady voice, punchy captions and a score that builds.",
  meta: {
    title: "Motivational Video Generator for Shorts & TikTok | CreatVid",
    description:
      "Turn one idea into a motivational Short: an original script, stock or AI footage, a deep narrator, captions that hit the key words and a rising score.",
    keywords: [
      "motivational video generator",
      "motivational shorts maker",
      "ai motivational video maker",
      "motivation video maker",
      "discipline motivation shorts",
    ],
  },
  ogImage: "niche-motivation.jpg",
  publishedAt: "2026-10-09",
  updatedAt: "2026-10-10",
  hero: {
    title: "Motivational Video Generator",
    accent: "Motivational",
    lead: "Type one idea you want viewers to act on and get a narrated motivation Short: an original script, footage that matches every line, a steady voice and captions that land on the words that matter.",
    points: [
      "Original script with a hook, a shift and one action",
      "Stock footage of real effort, or cinematic AI scenes",
      "Deep narrator, punch captions and a rising score",
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "What should viewers do differently after watching?",
    value:
      "Why waiting to feel motivated keeps you stuck. Motivation shows up after you start, not before. Use the example of the first five minutes of a workout you didn't want to do. End with one action: do five minutes of the thing today.",
    ideas: [
      "Your phone is not the reason you're tired, your evenings are",
      "Nobody is coming to make you start, and that's good news",
      "The day you quit is usually the day before it gets easier",
      "Being bad at something is the entry fee",
    ],
  },
  studio: { voice: "Casey - Deep US", captions: "Center punch", music: "Cinematic Rise" },
  samples: [
    {
      // 540px, muted, faststart web copy of the 1080p original (sample-web-1.mp4, kept in R2)
      video: contentAssetUrl("niche/motivation/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/motivation/sample-1.webp"),
      label: "Motivation Short, made in CreatVid",
    },
  ],
  hooks: {
    title: "Motivation hooks that don't sound like a poster",
    lead: "Most motivation Shorts open with a line viewers have heard a hundred times. These open on something specific the viewer is doing right now, so the advice that follows feels aimed at them.",
    items: [
      "You opened this app to avoid something. Let's talk about what it is.",
      "Your alarm went off. You negotiated. You lost. Every morning.",
      "You don't need a new plan. You need to finish day three of the old one.",
      "Nobody you admire felt ready. They just started tired.",
      "You've watched forty of these videos this week. Here's the one that's different.",
      "The version of you that gets it done isn't braver. They just decided earlier.",
      "You keep saying next Monday. It's been eleven Mondays.",
      "Stop waiting for the mood. The mood shows up five minutes after you do.",
    ],
  },
  script: {
    title: "A 60-second motivation script, beat by beat",
    lead: "Good motivation Shorts aren't speeches. They name one thing the viewer is doing, show why it's keeping them stuck and hand them one small action. CreatVid writes to this shape when you paste an idea.",
    name: "The Five-Minute Rule",
    length: "60s · 9:16",
    beats: [
      {
        time: "0–4s",
        label: "Hook",
        line: "You're not lazy. You're waiting for a feeling that only shows up after you start.",
        visual: "Close-up of running shoes by the door, laces untied, morning light.",
      },
      {
        time: "4–16s",
        label: "Problem",
        line: "You tell yourself you'll work out when you feel like it. Study when you're in the zone. Write when inspiration hits. And the feeling never comes, so neither does the work.",
        visual: "A person on a couch scrolling, a closed laptop, a gym bag that hasn't moved.",
      },
      {
        time: "16–32s",
        label: "Shift",
        line: "Here's what's actually happening. Motivation isn't the spark that starts you. It's the reward for moving. The first five minutes always feel bad. Minute six is where the feeling you were waiting for finally shows up.",
        visual: "Slow push-in on someone lacing up, then the first steps out the door.",
      },
      {
        time: "32–50s",
        label: "Proof",
        line: "Think about the last workout you almost skipped. You dragged yourself there. Ten minutes in, you were glad you came. That wasn't luck. That's how it works every single time.",
        visual: "Gym at dawn, a tired face, then the same person mid-set, focused.",
      },
      {
        time: "50–60s",
        label: "Action",
        line: "So don't wait to feel it. Set a timer for five minutes and start. You can quit when it rings. You won't.",
        visual: "A phone timer set to 5:00, a thumb pressing start. Cut to black.",
      },
    ],
  },
  settings: {
    title: "Best settings for motivation videos",
    lead: "Motivation lives or dies on the voice and the pacing. These are the CreatVid settings that make a script feel earned instead of preachy, and why.",
    items: [
      {
        label: "Format",
        value: "Stock",
        why: "Real footage of real effort (early runs, late study sessions, someone getting back up) is what this niche is built on. Use Animated AI Scenes with the Cinematic style when the idea is abstract or the stock search comes back thin.",
      },
      {
        label: "Visual style",
        value: "Cinematic (for Animated AI Scenes)",
        why: "Low-key light, composed frames and a sense of weight. Realistic works for everyday scenes. Avoid playful styles like Claymotion or Pixel Art: they undercut the tone.",
      },
      {
        label: "Voice",
        value: "Casey - Deep US or Jordan - Warm US",
        why: "A deep, unhurried read makes short sentences hit. For a gentler, self-compassion angle, Lily - Warm Story US sounds like encouragement instead of a drill sergeant.",
      },
      {
        label: "Captions",
        value: "Center punch or Hormozi punch",
        why: "Large centered words give each short line its own moment. Hormozi punch adds color on key words and suits faster, tougher scripts. Minimal pill fits calm, reflective ones.",
      },
      {
        label: "Music",
        value: "Cinematic Rise or Bright Future",
        why: "Cinematic Rise builds slowly under the problem and swells at the shift. Bright Future is brighter and faster, for upbeat habit and progress videos. Quiet Impact suits reflective scripts.",
      },
      {
        label: "Length",
        value: "30s for one line of advice, 60s for a full shift",
        why: "A single reframe fits in 30 seconds. If the script needs a problem, a shift and proof, use 60. Motivation rarely needs 90: the viewer wants to go do the thing.",
      },
    ],
  },
  subgenres: {
    title: "Six motivation formats that work on Shorts",
    lead: "\"Motivation\" is too broad to grow a channel on. Pick one of these angles and keep to it, so viewers know exactly what they get when they subscribe.",
    items: [
      {
        name: "Discipline talks",
        what: "Short, direct scripts about doing the work when you don't feel like it.",
        look: "Stock: dawn runs, cold mornings, gyms. Deep voice, Center punch captions.",
        hook: "Discipline is just remembering what you want when you'd rather forget.",
      },
      {
        name: "Study motivation",
        what: "Scripts for students in exam season: focus, procrastination, burnout.",
        look: "Desks at night, libraries, lamp light. Lo-fi Study or Quiet Impact underneath.",
        hook: "Your exam is in 21 days. That's 21 chances to be one day less behind.",
      },
      {
        name: "Second-person letters",
        what: "The script talks to the viewer directly, like a note from someone who gets it.",
        look: "Animated AI Scenes, Cinematic, slow scenes. Lily or Morgan voice, Minimal pill captions.",
        hook: "To the person who's been pretending they're fine all week: this one's for you.",
      },
      {
        name: "Reality checks",
        what: "Tough-love scripts that call out an excuse, then offer a way out.",
        look: "Fast cuts, Hormozi punch captions, Bright Future or Rush Hour.",
        hook: "You have time for three hours of scrolling. You have time for twenty minutes.",
      },
      {
        name: "Small wins",
        what: "One tiny habit and why it compounds, with a concrete first step.",
        look: "Stock close-ups of hands doing small things. Warm, bright music.",
        hook: "Make your bed. Not for the bed. For the first promise you keep today.",
      },
      {
        name: "Comeback stories",
        what: "A setback-to-recovery arc. Use fictional or composite characters unless the real story is well documented.",
        look: "Animated AI Scenes, Cinematic, a character across scenes. Cinematic Rise score.",
        hook: "She failed the bar exam twice. The third time she changed one thing.",
      },
    ],
  },
  craft: {
    title: "What makes a motivation Short worth rewatching",
    lead: "The niche is crowded with recycled speeches and the same five quotes. These habits are what separate a channel people subscribe to from one they scroll past.",
    items: [
      {
        title: "Write original scripts, don't rip speeches",
        body: "Re-uploading clips of famous speakers over stock footage is the fastest way to a reused-content rejection from the YouTube Partner Program and a copyright claim. An original script in your own channel voice avoids both.",
      },
      {
        title: "One idea per Short",
        body: "\"Wake up early, stop scrolling, go to the gym, read more\" is four videos. Pick one and give it a full minute. Viewers remember a single shift, not a list.",
      },
      {
        title: "Start with the viewer, not the lesson",
        body: "Name something they're doing right now: the snooze button, the open app, the Monday plan. Advice lands only after the viewer feels seen.",
      },
      {
        title: "End with an action, not an applause line",
        body: "\"You've got this\" is forgettable. \"Set a five-minute timer and start\" gets done, and people come back to channels that actually changed their day.",
      },
      {
        title: "Write lines a camera can film",
        body: "With Stock, CreatVid searches footage for each scene of the script. \"Running shoes by the door at 6am\" finds a real shot; \"unlock your potential\" finds another sunrise. Concrete lines get better footage, and they're better advice too.",
      },
      {
        title: "Same voice, same captions, every video",
        body: "Viewers recognize a motivation channel by its narrator long before they learn its name. Pick one voice and one caption look and keep them, even when a new voice sounds better on one script.",
      },
    ],
  },
  faqs: [
    {
      q: "Can motivation channels be monetized on YouTube?",
      a: "Yes, if the content is original. The problem in this niche is reused content: channels built on clips from other people's speeches, podcasts or films get rejected from the Partner Program or claimed. Original scripts with your own voice-over and licensed footage are monetizable like any other niche.",
    },
    {
      q: "Stock footage or AI scenes for motivation?",
      a: "Stock for most scripts. Real people training, studying and working are what the genre runs on, and stock footage of real effort reads as more honest than generated scenes. Switch to Animated AI Scenes with the Cinematic style when the idea is abstract or you want a recurring character for a comeback story.",
    },
    {
      q: "Which voice works best for motivational videos?",
      a: "A deep, steady voice like Casey or Jordan for discipline and tough-love scripts. A warmer one like Lily for gentle, self-compassion scripts. Whichever you pick, it becomes the sound of the channel.",
    },
    {
      q: "How do I stand out in such a crowded niche?",
      a: "Narrow the audience. \"Motivation\" competes with everyone; \"motivation for nurses on night shift\" or \"study motivation for med students\" competes with almost no one. Specific viewers also comment more, because the video is clearly about them.",
    },
    {
      q: "What does a motivation Short cost to make in CreatVid?",
      a: `With Stock footage, a 60-second motivation Short uses about ${n(COST_60.stock)} credits, so the $${STARTER_PLAN.monthlyPrice} plan covers about ${perMonth(COST_60.stock)} a month, and 30-second reframes cost less. Animated AI Scenes with the Cinematic style starts at ${n(COST_60.fullAiHigh)} credits for 60 seconds, so save it for abstract ideas or a recurring character.`,
    },
  ],
  related: { blog: "motivational-video-ideas", tool: "youtube-shorts-script-generator", mode: "/faceless-videos" },
};
