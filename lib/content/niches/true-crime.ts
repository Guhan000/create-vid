import { contentAssetUrl } from "../assets";
import type { NicheEntry } from "../niches";
import { COST_30, COST_60, n, planFor } from "../video-costs";

// /videos/true-crime. Every setting named here exists in the product: modes
// (app/dashboard/components/faceless/constants.ts), styles
// (lib/video-styles/catalog.ts), captions (lib/captions/styles.ts), voices
// (VOICE_OPTIONS), music (lib/music/catalog.ts). Hooks, the script and the
// examples are original and every fact in them was checked; none appear on
// any other CreatVid page (the history ideas post has its own con-man and
// heist ideas). Policy lines are from YouTube's harassment policy and
// advertiser-friendly guidelines, checked 2026-10-12.

const WEEKLY = COST_60.movingLow * 13;
const WEEKLY_PLAN = planFor(WEEKLY);

export const TRUE_CRIME: NicheEntry = {
  slug: "true-crime",
  // Live: a real sample made in CreatVid is in tools-assets/niche/true-crime/.
  status: "live",
  name: "True crime",
  summary: "Case Shorts told from the record: a calm narrator, places and evidence instead of faces, and wording that keeps the channel safe.",
  meta: {
    title: "True Crime Video Generator for Shorts & TikTok | CreatVid",
    description:
      "Turn a documented case into a narrated true crime Short: a script built from the record, period visuals without fake faces, a calm narrator and captions.",
    keywords: [
      "true crime video generator",
      "true crime video maker",
      "ai true crime video maker",
      "true crime shorts maker",
      "faceless true crime videos",
    ],
  },
  ogImage: "niche-true-crime.jpg",
  publishedAt: "2026-10-12",
  updatedAt: "2026-10-12",
  hero: {
    title: "True Crime Video Generator",
    accent: "True Crime",
    lead: "Give CreatVid a case and the facts you've checked, and get a narrated Short: a script that opens on the detail that made the case famous, visuals of the places and evidence, a steady narrator and captions. No invented faces, no dramatized victims.",
    points: [
      "Script built around the record, not rumor",
      "Places, objects and timelines instead of AI faces",
      `Moving image from ${n(COST_60.movingLow)} credits a minute`,
    ],
  },
  createPath: "/dashboard/create/faceless",
  brief: {
    label: "Which case?",
    value:
      "The Great Train Robbery, England, 8 August 1963. Open on the gang faking a red signal to stop a mail train, cover the hideout at Leatherslade Farm and end on how fingerprints on a Monopoly set gave them away. Say the driver was badly hurt, keep it non-graphic, use \"convicted\" only for people who were.",
    ideas: [
      "The 1990 Gardner Museum heist in Boston",
      "How the Unabomber's brother recognized his writing",
      "Charles Ponzi's 50% in 45 days promise",
      "The 1962 Alcatraz escape with fake heads",
    ],
  },
  studio: { voice: "Alex - Narration US", captions: "Subtitle box", music: "Slow Tension" },
  samples: [
    {
      // 540px, muted, faststart web copy of sample-1.mp4 (1080p original kept in R2)
      video: contentAssetUrl("niche/true-crime/sample-1-web.mp4"),
      poster: contentAssetUrl("niche/true-crime/sample-1.webp"),
      label: "True crime Short, made in CreatVid",
    },
  ],
  hooks: {
    title: "True crime hooks that open on the detail, not the body",
    lead: "The strongest true crime openers lead with the clever, strange or impossible part of a case, which also keeps the first seconds ad-friendly. Every one of these is on the public record.",
    items: [
      "In 1971, a man in a business suit hijacked a plane, collected $200,000 and jumped out the back. He has never been identified.",
      "Two men dressed as police officers walked into a Boston museum in 1990 and left with 13 works of art. Not one has been found.",
      "In 1962, three men escaped Alcatraz and left behind fake heads made of soap, toilet paper and real hair.",
      "In 2003, thieves emptied a vault in Antwerp's diamond district that was said to have ten layers of security.",
      "A company valued at $9 billion was built on a blood test that never worked the way it claimed.",
      "In 2016, hackers tried to move almost a billion dollars out of Bangladesh's central bank. A spelling mistake helped stop them.",
      "A code the Zodiac Killer mailed to a newspaper in 1969 went unsolved for 51 years, until three amateurs cracked it.",
      "The Golden State Killer was caught decades after his crimes, through DNA a distant relative had uploaded to a family-tree website.",
    ],
  },
  script: {
    title: "A 60-second true crime script, beat by beat",
    lead: "A true crime Short doesn't retell the whole case. It opens on the move that made the case famous, gives just enough setup, follows the investigation and lands on the mistake or the open question. This is the shape CreatVid writes to when you give it a case.",
    name: "The Monopoly Board",
    length: "60s · 9:16",
    beats: [
      {
        time: "0–5s",
        label: "Hook",
        line: "In 1963, a gang stopped a mail train in the middle of the English countryside with a glove and a few batteries.",
        visual: "A railway signal glowing green in the dark, then a gloved hand covering the lamp.",
      },
      {
        time: "5–18s",
        label: "The plan",
        line: "They covered the green signal and wired up the red one. The night train from Glasgow slowed and stopped. Its carriages were carrying used banknotes to London.",
        visual: "A 1960s diesel train braking on an empty line, mail sacks stacked inside a carriage.",
      },
      {
        time: "18–32s",
        label: "The crime",
        line: "The gang took about two and a half million pounds. The driver, Jack Mills, was struck on the head and badly hurt. Within half an hour they were gone, to a farmhouse they'd rented nearby.",
        visual: "Sacks passed hand to hand by torchlight, then a lonely farmhouse at dawn.",
      },
      {
        time: "32–48s",
        label: "The mistake",
        line: "They planned to burn the farm before they left. They didn't. When police found it days later, there were fingerprints everywhere, including on a Monopoly set the gang had played with real money.",
        visual: "A Monopoly board on a farmhouse table, real banknotes mixed with the game money.",
      },
      {
        time: "48–60s",
        label: "Payoff",
        line: "Most of the gang were caught and given long sentences. Most of the money was never found. They'd planned the robbery down to a lamp, and lost it to a board game.",
        visual: "A courthouse in the rain, then the empty farm table, then the green signal again.",
      },
    ],
  },
  settings: {
    title: "Best settings for true crime videos",
    lead: "True crime needs visuals that set a scene without showing the crime or inventing anyone's face. These settings do that, and keep the tone on the right side of YouTube's ad rules.",
    items: [
      {
        label: "Format",
        value: "Moving image or Stock",
        why: `Moving image covers places, objects and documents in one consistent look for ${n(COST_60.movingLow)} credits a minute. Stock suits modern cases set in real places: highways, courthouses, city streets. Avoid Animated AI Scenes for crime scenes: realistic generated footage of a real crime is exactly what misleads viewers.`,
      },
      {
        label: "Visual style",
        value: "Vintage Film, Minimalist or Cinematic",
        why: "Vintage Film suits cases from the 1900s to the 1970s. Minimalist is made for timelines, maps and evidence boards. Cinematic works for places and objects. Leave Realistic for objects only, never for a real suspect or victim.",
      },
      {
        label: "Voice",
        value: "Alex - Narration US or Callum - Steady UK",
        why: "True crime viewers trust a narrator who sounds like a documentary, not a trailer. Alex has natural documentary emphasis; Callum's even pacing suits long, careful cases. Skip the dramatic, deep trailer voices: they make a real case sound like a movie.",
      },
      {
        label: "Captions",
        value: "Subtitle box or Minimal pill",
        why: "Names, dates and places need to be readable over dark scenes. Subtitle box gives them a solid backing. Hold off on punchy, all-caps styles: they read as sensational on a real case.",
      },
      {
        label: "Music",
        value: "Slow Tension or Glass Atmosphere",
        why: "Slow Tension's low strings were made for reveals and keep the pace without a jump-scare feel. Glass Atmosphere is quieter and suits cases where the victim's story is the focus.",
      },
      {
        label: "Length",
        value: "60s for one moment, 90s for a full case",
        why: "A heist, a mistake or an arrest fits in 60 seconds. Use 90 when the payoff needs the investigation. A case that needs more than that is a three-part series, and series are what bring viewers back.",
      },
    ],
  },
  subgenres: {
    title: "Six true crime formats that work on Shorts",
    lead: "The formats below run from lowest to highest risk. New channels do best starting at the top: no one was killed, the record is clear and every ad category is open.",
    items: [
      {
        name: "Heists",
        what: "How it was planned, how it went wrong and what was never recovered.",
        look: "Cinematic or Vintage Film; vaults, maps and getaway routes.",
        hook: "In 2019, thieves took a solid gold toilet from an English palace in about five minutes.",
      },
      {
        name: "Cons and frauds",
        what: "The promise, why people believed it and the moment it collapsed.",
        look: "Minimalist charts and documents; Stock for modern offices.",
        hook: "Charles Ponzi promised investors 50% in 45 days, and paid the early ones with the newer ones' money.",
      },
      {
        name: "How they got caught",
        what: "One clue, one mistake or one new technique that broke a case.",
        look: "Minimalist evidence close-ups and a timeline.",
        hook: "The Unabomber was identified after his brother recognized the writing in his published manifesto.",
      },
      {
        name: "Historic cases",
        what: "Cases from before living memory, where the record is complete and no family is reliving it.",
        look: "Vintage Film; newspapers, ships, streets of the era.",
        hook: "In 1910, a fleeing murder suspect was caught because a ship's captain recognized him and sent a wireless telegram.",
      },
      {
        name: "Unsolved",
        what: "What's known, what isn't and the leading theories, clearly labeled as theories.",
        look: "Moving image, Minimalist maps; no reconstructions of the person.",
        hook: "In 1948, a man was found dead on an Australian beach with a scrap of paper reading \"Tamám Shud\" sewn into his pocket.",
      },
      {
        name: "Verdict explainers",
        what: "Why a famous trial ended the way it did, from the evidence that decided it.",
        look: "Stock courthouses, Minimalist exhibit lists.",
        hook: "The jury in O.J. Simpson's criminal trial deliberated for less than four hours.",
      },
    ],
  },
  craft: {
    title: "The rules a true crime channel can't break",
    lead: "True crime is the faceless niche with the most ways to lose a channel. The cases are real, so the people in them can be hurt, and YouTube has rules written for exactly this genre.",
    items: [
      {
        title: "Never give a victim a voice",
        body: "YouTube's harassment policy bans content that realistically simulates dead or abused people describing their death or the violence they suffered. It was added after AI true crime videos narrated by \"victims\" spread. Narrate in the third person, always.",
      },
      {
        title: "Use the legal word for every person",
        body: "\"Killer\" is only for someone convicted. Before that it's \"suspect\", \"accused\" or \"charged\", and someone acquitted is innocent in law. Calling an uncharged person a murderer is how channels get sued for defamation.",
      },
      {
        title: "Imply violence, don't describe it",
        body: "YouTube's ad guidelines allow full ads on crime documentaries but limit them for descriptive language about how someone died. \"He was killed that night\" keeps the ads; the details move the video to limited ads.",
      },
      {
        title: "No AI faces of real people",
        body: "AI doesn't know what a suspect or victim looked like, and an invented face presented as them misleads viewers and can wrong a real person. Show the places, the evidence and the timeline instead.",
      },
      {
        title: "Wait on open cases",
        body: "Families of recent victims see these videos, and in the UK reporting on active court cases can be contempt of court. Closed, historic and non-violent cases carry far less risk while a channel finds its feet.",
      },
      {
        title: "Check famous stories, too",
        body: "Even well-known cases have myths attached. Much of Frank Abagnale's \"Catch Me If You Can\" story has been challenged by later research. Build each script from court records and reporting from the time, and check anything the AI adds.",
      },
    ],
  },
  faqs: [
    {
      q: "Is true crime allowed on YouTube with AI visuals?",
      a: "Yes. True crime is allowed, and YouTube's ad guidelines name crime documentaries as content that can earn full ads. What's banned is realistically simulating dead or abused people describing what happened to them. Stylized scenes of places and objects are fine; tick the altered or synthetic content box if a scene could pass for real footage.",
    },
    {
      q: "Can I make AI images of real criminals or victims?",
      a: "Don't. An AI model can't know what they looked like, so you'd be putting an invented face on a real person, and realistic simulations of victims can break YouTube's harassment policy. Use places, objects, documents and timelines. If you need the real person, use a photo you have the rights to.",
    },
    {
      q: "How do I avoid defamation in true crime videos?",
      a: "Say only what the record supports and use the exact legal status: suspect, charged, convicted, acquitted. Put theories in a separate beat and call them theories. Be most careful with living people who were never charged. This isn't legal advice; for a case near a courtroom, ask a lawyer.",
    },
    {
      q: "What's a good first true crime case for a new channel?",
      a: "A closed, well-documented case where nobody was killed: a famous heist, a fraud or a historic case. The research is easier, the ads aren't limited, and there's no grieving family watching. Move to harder cases once you have a process for sourcing.",
    },
    {
      q: "How much does it cost to post true crime Shorts?",
      a: `With Moving image, a 60-second Short uses ${n(COST_60.movingLow)} credits and a 30-second one ${n(COST_30.movingLow)}. Three 60-second cases a week is about ${n(WEEKLY)} credits a month${WEEKLY_PLAN ? `, which fits the ${WEEKLY_PLAN.name} plan ($${WEEKLY_PLAN.monthlyPrice}/month)` : ""}. True crime rewards research over volume, so a slower pace is normal.`,
    },
  ],
  related: { blog: "how-to-start-true-crime-channel", tool: "youtube-shorts-title-generator", mode: "/faceless-videos" },
};
