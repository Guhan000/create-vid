// A sample EDL for Remotion Studio previews (A5): every overlay kind, both
// cards, narration captions, dialogue captions, a fade and a flash, and a
// held last frame. With `media`, clips and audio come from the public folder
// ("static:studio-fixture/…"); without, beats draw placeholder cards.
import { buildEdl } from "../../lib/engine/edl";
import { EDL_SIZES, type Edl, type EdlAspect, type EdlCaptionStyle, type EdlFit } from "../../lib/engine/edl-types";
import type { EpisodePlan, PlanBeat } from "../../lib/engine/plan";
import { TEMPLATE_IDS, TEMPLATE_SAMPLES, TEMPLATES, type BoldColor, type PlanTemplate, type TemplateId, type TemplateTheme } from "../../lib/engine/templates";

const words = (text: string, start: number, perWord = 0.36) =>
  text.split(/\s+/).map((w, i) => ({ text: w, start: Math.round((start + i * perWord) * 1000) / 1000, end: Math.round((start + i * perWord + perWord * 0.9) * 1000) / 1000 }));

export function fixtureEdl(aspect: EdlAspect, opts: { media?: boolean; captions?: EdlCaptionStyle } = {}): Edl {
  const plan: EpisodePlan = {
    version: 1,
    title: "The Night Shift",
    format: "drama",
    look: "cinematic",
    aspect,
    language: "en",
    targetSeconds: 24,
    tier: "best",
    captionStyle: opts.captions ?? "auto",
    musicMood: "Suspense",
    endCard: { text: "To be continued…" },
    narration: { voice: "narrator", person: "third", pronoun: "she" },
    cast: [{ id: "mia", name: "Mia", look: "nurse in teal scrubs" }],
    places: [],
    beats: [
      {
        id: "b1",
        seconds: 8,
        source: "ai_video",
        prompt: "",
        summary: "Mia checks room 4 at 3 a.m.",
        castIds: ["mia"],
        dialogue: [],
        narration: "Every night at three, she checked on the man in room four.",
        overlays: [
          { kind: "lower_third", text: "Mia Torres — night nurse", at: 0.5, until: 4 },
          { kind: "phone", text: "Them: are you still on shift? | Me: yes, why | Them: room 4 has been empty for years", at: 4.2, until: 7.8 },
        ],
        transitionOut: "fade",
      },
      { id: "b2", seconds: 3, source: "template", prompt: "", castIds: [], dialogue: [], overlays: [{ kind: "title", text: "Day 47", at: 0, until: 3 }], transitionOut: "cut" },
      {
        id: "b3",
        seconds: 8,
        source: "ai_video",
        prompt: "",
        summary: "The chart says he died in 2009.",
        castIds: ["mia"],
        dialogue: [{ speaker: "mia", text: "Who were you talking to all week?" }],
        narration: "The chart was signed, dated, and very old.",
        overlays: [
          { kind: "counter", text: "Nights on shift: 47", at: 0.3, until: 3.5 },
          { kind: "caption_card", text: "Patient discharged: 2009", at: 4, until: 7.5 },
        ],
        transitionOut: "flash",
      },
      { id: "b4", seconds: 5, source: "ai_video", prompt: "", summary: "The call light in room 4 turns on.", castIds: [], dialogue: [], overlays: [{ kind: "chat", text: "Room 4 is calling", at: 1, until: 4 }] },
    ],
  };
  const m = Boolean(opts.media);
  const clip = (n: number) => (m ? `static:studio-fixture/clip${n}.mp4` : undefined);
  const clips = Object.fromEntries(
    [
      ["b1", clip(1)],
      ["b3", clip(2)],
      ["b4", clip(3)],
    ].filter((e): e is [string, string] => Boolean(e[1])),
  );
  const edl = buildEdl(plan, {
    clips,
    narration: {
      b1: { src: m ? "static:studio-fixture/voice.mp3" : "", seconds: 4.5, words: words("Every night at three, she checked on the man in room four.", 0.1) },
      // Runs past b4's end, so the last frame holds.
      b3: { src: m ? "static:studio-fixture/voice.mp3" : "", seconds: 3.2, words: words("The chart was signed, dated, and very old.", 0.1) },
      b4: { src: m ? "static:studio-fixture/voice.mp3" : "", seconds: 6.4, words: words("And then, from the empty room, the call light came on again.", 0.1, 0.52) },
    },
    voices: {},
    sfx: {},
    dialogue: { b3: words("Who were you talking to all week?", 4.4, 0.3) },
    ...(m ? { music: "static:studio-fixture/music.mp3" } : {}),
  });
  // Without media files there is nothing to play: keep the timing and captions, drop the audio.
  return m ? edl : { ...edl, audio: [] };
}

/**
 * Template previews (R2a · A1): one template with its sample props, or all
 * ten back to back, in a theme. Seen in `npm run remotion:studio`, no Lambda.
 */
export function templateEdl(ids: TemplateId[] | "all", aspect: EdlAspect = "9:16", theme: TemplateTheme = "dark", color: BoldColor = "blue"): Edl {
  const list = ids === "all" ? TEMPLATE_IDS : ids;
  const beats: PlanBeat[] = list.map((id) => ({
    id: `t-${id}`.replace(/_/g, "-"),
    seconds: Math.min(TEMPLATES[id].maxSeconds, Math.max(TEMPLATES[id].minSeconds, 5)),
    source: "template",
    prompt: "",
    castIds: [],
    dialogue: [],
    overlays: [],
    template: { id, props: TEMPLATE_SAMPLES[id] } as PlanTemplate,
  }));
  const plan: EpisodePlan = {
    version: 1,
    title: "Templates",
    format: "motion",
    look: "graphics",
    aspect,
    language: "en",
    targetSeconds: beats.reduce((a, b) => a + b.seconds, 0),
    tier: "good",
    captionStyle: "none",
    graphics: { theme, ...(theme === "bold" ? { color } : {}) },
    cast: [],
    places: [],
    beats,
  };
  return buildEdl(plan, { clips: {}, narration: {}, voices: {}, sfx: {}, dialogue: {} });
}

/** A drawn scene and its subject on transparency (SVG data URLs), so the still motions preview with no media files. */
function sampleStill(subjectOnly: boolean): string {
  const scene = subjectOnly
    ? ""
    : `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2a4a"/><stop offset="0.6" stop-color="#e58a3a"/><stop offset="1" stop-color="#2a1a12"/></linearGradient></defs>
       <rect width="1080" height="1920" fill="url(#s)"/><circle cx="760" cy="760" r="140" fill="#ffd27a"/>
       <path d="M0 1250 L260 980 L520 1220 L800 900 L1080 1180 L1080 1920 L0 1920 Z" fill="#3b2a3f"/>
       <rect y="1500" width="1080" height="420" fill="#1d1414"/>`;
  const subject = `<g fill="#0c0c10"><circle cx="540" cy="1050" r="95"/><path d="M400 1700 Q400 1180 540 1160 Q680 1180 680 1700 Z"/></g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">${scene}${subject}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/** Still motions (R2a · A2): every camera move, then parallax with its cut-out. */
export function stillsEdl(aspect: EdlAspect = "9:16"): Edl {
  const motions = ["push-in", "pull-out", "pan-left", "pan-right", "parallax"] as const;
  const beats: PlanBeat[] = motions.map((motion) => ({ id: `s-${motion}`, seconds: 4, source: "still", motion, prompt: "", summary: motion, castIds: [], dialogue: [], overlays: [{ kind: "lower_third", text: motion, at: 0.3, until: 3.6 }] }));
  const plan: EpisodePlan = { version: 1, title: "Stills", format: "narrated", look: "cinematic", aspect, language: "en", targetSeconds: 20, tier: "good", captionStyle: "none", cast: [], places: [], beats };
  const stills = Object.fromEntries(beats.map((b) => [b.id, { src: sampleStill(false), ...(b.motion === "parallax" ? { layer: sampleStill(true) } : {}) }]));
  return buildEdl(plan, { clips: {}, stills, narration: {}, voices: {}, sfx: {}, dialogue: {} });
}

/** R4 · E-D11: the 9:16 stills reshaped in the editor, cropped to fill or fitted over a blurred copy. */
export function reshapedEdl(to: EdlAspect, fit: EdlFit): Edl {
  const e = stillsEdl("9:16");
  const [width, height] = EDL_SIZES[to];
  return { ...e, source: { aspect: "9:16" }, aspect: to, width, height, fit };
}
