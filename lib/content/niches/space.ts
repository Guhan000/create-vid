import { contentAssetUrl } from "../assets";
import type { NicheEntry } from "../niches";
import { COST_30, COST_60, n } from "../video-costs";

// /videos/space. Every setting named here exists in the product: modes
// (app/dashboard/components/faceless/constants.ts), styles
// (lib/video-styles/catalog.ts), captions (lib/captions/styles.ts), voices
// (VOICE_OPTIONS), music (lib/music/catalog.ts). Hooks, the script and the
// examples are original and every fact in them was checked against NASA, ESA
// or the published study; none appear on any other CreatVid page (the facts
// page and the facts ideas post use different space facts).

export const SPACE: NicheEntry = {
  slug: "space",
  // Live: a real sample made in CreatVid is in tools-assets/niche/space/.
  status: "live",
  name: "Space facts",
  summary: "Space Shorts that make the solar system feel close: one checked fact, a scene you could stand in, a calm narrator and numbers people can picture.",
  meta: {
    title: "Space Facts Video Generator for Shorts | CreatVid",
    description:
      "Turn one space fact into a narrated Short: a script with honest numbers, planets and missions on screen, a documentary voice and clean captions.",
    keywords: [
      "space facts video generator",
      "space video maker",
      "ai space video generator",
      "universe facts shorts",
      "astronomy video maker",
    ],
  },
  ogImage: "niche-space.jpg",
  publishedAt: "2026-10-16",
  updatedAt: "2026-10-16",
  hero: {
    title: "Space Facts Video Generator",
    accent: "Space",
    lead: "Type a space fact and get a narrated Short: a script that turns huge numbers into something you can picture, a scene for every line, a documentary voice and captions that hold the number. You bring a fact you've checked. CreatVid does the production.",
    points: [
      "Scripts that say what's measured and what's still a theory",
      `Moving image from ${n(COST_30.movingLow)} credits, Animated AI Scenes for the big scenes`,
      "Calm narrator, airy music, captions that stay readable over stars",
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "What's the space fact?",
    value:
      "Uranus rolls around the Sun on its side, tilted about 98 degrees. Open on the tilt, then explain what it does to the seasons: each pole gets about 42 years of sunlight, then 42 years of darkness. End on the leading explanation, a giant collision long ago, and say it's a theory.",
    ideas: [
      "Olympus Mons is two and a half Everests tall",
      "Mercury is closest to the Sun, but Venus is hotter",
      "Moon footprints could last millions of years",
      "Jupiter's Great Red Spot is wider than Earth",
    ],
  },
  studio: { voice: "Alex - Narration US", captions: "Minimal pill", music: "Glass Atmosphere" },
  samples: [
    {
      // 540px, muted, faststart web copy of sample-1.mp4 (1080p original kept in R2)
      video: contentAssetUrl("niche/space/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/space/sample-1.webp"),
      label: "Blue sunsets on Mars, made in CreatVid",
    },
  ],
  hooks: {
    title: "Space hooks that open on the strange part",
    lead: "\"Space is huge\" is true and makes nobody stop scrolling. These open on one specific thing that sounds wrong. Every one is on a NASA or ESA page, so you can check it before you post.",
    items: [
      "On Venus, the Sun rises in the west.",
      "Saturn is less dense than water. In a big enough bathtub, it would float.",
      "From one sunrise to the next on Mercury takes 176 Earth days. That's two of its years.",
      "Neptune finished its first lap around the Sun since we discovered it in 2011.",
      "Astronauts on the space station see about 16 sunrises every day.",
      "Jupiter is the biggest planet, and it has the shortest day: about 10 hours.",
      "Apollo astronauts said Moon dust smelled like spent gunpowder.",
      "The Moon moves about 3.8 centimeters farther away from Earth every year.",
    ],
  },
  script: {
    title: "A 60-second space script, beat by beat",
    lead: "A space Short works when it puts the viewer somewhere: standing on the surface, looking at the sky, and seeing something that only makes sense once it's explained. This is the shape CreatVid writes to when you give it one fact: the strange sight, the expectation it breaks, the why, the proof and a last image.",
    name: "Blue Sunsets on Mars",
    length: "60s · 9:16",
    beats: [
      {
        time: "0–6s",
        label: "Hook",
        line: "Mars is the red planet. Its sunsets are blue.",
        visual: "A rust-red desert under a butterscotch sky, the small Sun setting in a cold blue glow.",
      },
      {
        time: "6–18s",
        label: "The surprise",
        line: "On Earth it's the other way around. Our sky is blue all day and turns orange at sunset. On Mars, the daytime sky is a dusty orange, and the blue only shows up around the setting Sun.",
        visual: "Split screen: an orange sunset over an Earth ocean, then the blue-ringed Sun over Martian hills.",
      },
      {
        time: "18–36s",
        label: "The why",
        line: "It's the dust. Mars's air is thin and full of fine dust, and dust that size lets blue light through more easily than red, closer to the direction of the Sun. At sunset the light crosses the most dust, so the glow around the Sun turns blue.",
        visual: "A slow push-in on drifting dust in low sunlight, then the blue halo forming around the Sun.",
      },
      {
        time: "36–50s",
        label: "The proof",
        line: "We don't have to imagine it. In 2015, NASA's Curiosity rover photographed a sunset from inside Gale Crater, and the glow around the Sun was blue.",
        visual: "A six-wheeled rover on a crater floor, its mast camera turned toward the horizon.",
      },
      {
        time: "50–60s",
        label: "Last image",
        line: "So if you ever watch the Sun go down on Mars, it will be the coldest-looking sunset you've ever seen, on the warmest-looking planet in the sky.",
        visual: "A lone figure in a spacesuit, seen from behind, watching the blue light fade over red dunes.",
      },
    ],
  },
  settings: {
    title: "Best settings for space videos",
    lead: "Space footage barely exists for most of what you'll talk about, and what does exist is easy to fake by accident. These settings keep space Shorts clear, honest about what's illustrated and cheap enough to post often.",
    items: [
      {
        label: "Format",
        value: "Moving image",
        why: `Planets, moons and diagrams look clean as slow-moving illustrations, for ${n(COST_60.movingLow)} credits a minute. Use Animated AI Scenes (${n(COST_60.fullAiHigh)} credits) when the video is a place you stand in, like a Martian sunset or a storm on Jupiter. Stock suits the few things a camera has really filmed: rocket launches, the night sky and Earth from orbit.`,
      },
      {
        label: "Visual style",
        value: "Digital Art, or Cinematic for scenes",
        why: "Digital Art reads as illustration, so nobody mistakes a generated Jupiter for a telescope photo. Cinematic gives surface scenes the scale they need. Minimalist works for size and distance comparisons, where simple shapes say more than detail.",
      },
      {
        label: "Voice",
        value: "Alex - Narration US or Matilda - Knowledgeable UK",
        why: "Space facts are big enough on their own, so the voice doesn't need to oversell them. Alex has a documentary read with natural emphasis. Matilda sounds like a good teacher, which suits myth-busting and \"how do we know\" videos.",
      },
      {
        label: "Captions",
        value: "Minimal pill or Subtitle box",
        why: "Space scenes are mostly black with one very bright object, and bold white captions disappear when they cross a planet. Minimal pill puts the text on a soft dark backing that stays readable over both. Subtitle box does the same with a firmer edge.",
      },
      {
        label: "Music",
        value: "Glass Atmosphere or Cinematic Rise",
        why: "Glass Atmosphere's airy pads give the calm, weightless feel most space videos want. Cinematic Rise suits launches and scale reveals, where the music should build.",
      },
      {
        label: "Length",
        value: "30s for one fact, 60s to stand somewhere",
        why: "A single fact with one line of why fits in 30 seconds. A video that puts the viewer on another world needs 60: the scene, the surprise, the explanation and the proof.",
      },
    ],
  },
  subgenres: {
    title: "Six space formats that work on Shorts",
    lead: "\"Space facts\" is a topic, not a format. Pick one or two of these and post them as a series, so viewers know what the next video will be.",
    items: [
      {
        name: "Stand on it",
        what: "What you would see, feel and hear on another world.",
        look: "Animated AI Scenes, Cinematic, the viewer's eye level on the surface.",
        hook: "On Titan it rains, but the rain is liquid methane.",
      },
      {
        name: "Scale you can feel",
        what: "One distance or size, turned into a trip or an object people know.",
        look: "Moving image, Minimalist, two objects side by side.",
        hook: "Driving to the Sun at 100 km/h, without stopping, would take about 170 years.",
      },
      {
        name: "Space myths",
        what: "Something most people believe about space, and what's actually true.",
        look: "Moving image, Digital Art: the myth first, then the correction.",
        hook: "The far side of the Moon gets just as much sunlight as the side we see.",
      },
      {
        name: "Missions and machines",
        what: "One spacecraft, what it did and the detail nobody expects.",
        look: "Stock for launches, Digital Art for the craft in space.",
        hook: "A message to Voyager 1 now takes about a full day to get there.",
      },
      {
        name: "Look up this month",
        what: "A meteor shower, eclipse or planet you can see soon, and why it happens.",
        look: "Stock night sky, Glass Atmosphere, the date in the caption.",
        hook: "The Perseids come back every August, when Earth passes through the dust of a comet.",
      },
      {
        name: "Life in orbit",
        what: "What space does to the people who go there.",
        look: "Stock of the station, Digital Art for the body.",
        hook: "Astronauts can come home from space up to 3% taller.",
      },
    ],
  },
  craft: {
    title: "What makes a space channel people trust",
    lead: "Space viewers include amateur astronomers, engineers and students who know the numbers. These habits keep the comments on your side.",
    items: [
      {
        title: "Say what's measured and what's a theory",
        body: "Uranus's tilt is measured. The collision that may have caused it is a theory. \"Diamond rain\" inside Neptune comes from lab experiments and models, not from anything we've seen. Put \"scientists think\" in front of anything that hasn't been observed, and the video gets more interesting, not less.",
      },
      {
        title: "Put a year on numbers that move",
        body: "Space facts change. Saturn's count of known moons jumped to 274 in March 2025. The same year, a study put the odds of the Milky Way colliding with Andromeda within 10 billion years at about 50-50; it used to be called certain. Say \"as of 2025\" in the script, and check the number again before you repost an old video.",
      },
      {
        title: "Don't let an illustration pass as a photo",
        body: "AI renders of planets and black holes look a lot like real telescope images. Use Digital Art for most scenes, and when a scene is realistic, say it's an illustration. If it could pass for real footage, YouTube's altered or synthetic content setting applies.",
      },
      {
        title: "Round honestly, and say \"on average\"",
        body: "Sunlight takes about 8 minutes and 20 seconds to reach us, so \"about 8 minutes\" is fine. Distances between planets aren't fixed: Mars ranges from about 55 to 400 million kilometers from Earth. Say \"at its closest\" or \"on average\" instead of quoting one distance as if it never changes.",
      },
      {
        title: "Give big numbers one comparison",
        body: "\"Jupiter is 778 million kilometers from the Sun\" means nothing to anyone. \"A passenger jet would take about 100 years to fly that far\" does. Pick one comparison people can feel, like a car, a plane or a lifetime, and give it its own sentence and its own caption.",
      },
      {
        title: "Check sky events for where viewers live",
        body: "Meteor showers peak on known nights, but eclipses are only visible from part of the world, and the best viewing time depends on the time zone. Say where an event can be seen, and post a few days before the date so viewers have time to plan.",
      },
    ],
  },
  faqs: [
    {
      q: "Can a space channel use NASA images and footage?",
      a: "Mostly, yes. NASA's own images and video are generally not copyrighted, so they can be used for education and commentary, as long as you don't use NASA's logos or imply NASA endorses your channel. Some images on NASA sites belong to partners and carry their own credit, and ESA images usually need an attribution line. Check the credit under each image.",
    },
    {
      q: "Animated AI Scenes, moving image or stock for space videos?",
      a: `Moving image for most facts: illustrated planets and diagrams for ${n(COST_60.movingLow)} credits a minute. Animated AI Scenes (${n(COST_60.fullAiHigh)} credits) when the viewer should feel they're standing somewhere. Stock for real things cameras have filmed, like launches, the night sky and Earth from orbit. Many channels mix Moving image for daily facts with one Animated AI Scenes video a week.`,
    },
    {
      q: "Where should I check space facts?",
      a: "NASA's science.nasa.gov planet pages and JPL for numbers, ESA for European missions, and the published paper for anything new (news stories often round or exaggerate). CreatVid writes the script from the fact you give it and doesn't look anything up, so check the fact first, then read the script for any extra number the AI added.",
    },
    {
      q: "Do space facts channels get monetized?",
      a: "They can, but a channel that only reposts NASA clips with music or a reading of Wikipedia risks being turned down as reused content. YouTube wants something you added: your own script, your own explanation and visuals made for that video. A clear format, like one \"stand on it\" video a week, also makes the channel easier to recommend.",
    },
    {
      q: "Is it okay to cover theories like Planet Nine?",
      a: "Yes, and they do well, as long as the video says what they are. Planet Nine was proposed in 2016 to explain the orbits of some distant objects, and no one has observed it. Say \"some astronomers think\", explain the evidence, and end on what would settle it. Viewers trust a channel more when it doesn't overclaim.",
    },
  ],
  related: { blog: "fun-facts-video-ideas", tool: "hook-generator", mode: "/faceless-videos" },
};
