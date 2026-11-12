import { SHOWCASE } from "../landing/showcase-samples";
import { VideoLoop } from "./VideoLoop";
import { estimateAiClipCredits } from "@/lib/ai-clip/credits";
import { getAiClipModel } from "@/lib/ai-clip/models";
import { AI_FILM_COST, COST_60, STARTER_PLAN, n } from "@/lib/content/video-costs";
import Link from "next/link";

// Blocks for "How to Make AI Videos" (/blog/how-to-make-ai-videos). The clips
// are real CreatVid renders (the showcase set, a different selection from
// the talking-object post), and every credit figure is computed from the
// billing rate card, so the post can't drift from the product.

/** Credits for a 5-second AI Clip on a model at a resolution, from the live rate card. */
function clipCredits(modelId: string, resolution: string): number {
  const model = getAiClipModel(modelId);
  if (!model) throw new Error(`Unknown AI Clip model ${modelId}`);
  return estimateAiClipCredits({ modelId, modelLabel: model.label, resolution, billedSeconds: Math.max(model.minSeconds, 5), pickedSeconds: 5 }).total;
}

const KINDS = [
  { sample: SHOWCASE.hero.aiScenes, name: "Narrated faceless", what: "A voiceover with a scene for every line", href: "/faceless-videos" },
  { sample: SHOWCASE.hero.ugc, name: "AI presenter", what: "A lifelike creator talking to camera", href: "/ugc-videos" },
  { sample: SHOWCASE.hero.character, name: "3D character", what: "Any character that talks, lip-synced", href: "/3d-character-videos" },
  { sample: SHOWCASE.home.gameplay, name: "Story + gameplay", what: "A narrated story over game footage", href: "/gameplay-videos" },
  { sample: SHOWCASE.hero.film, name: "AI film", what: "Shots with their own dialogue and sound", href: "/ai-film" },
  { sample: SHOWCASE.hero.aiClip, name: "AI clip", what: "One shot from a top video model", href: "/ai-clip" },
] as const;

/** The six kinds of AI video, each as a real CreatVid render. */
export function AiVideoKinds({ caption }: { caption?: string }): React.ReactElement {
  return (
    <figure>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4" style={{ listStyle: "none", padding: 0 }}>
        {KINDS.map((k) => (
          <li key={k.name} style={{ margin: 0, padding: 0 }}>
            <VideoLoop src={k.sample.video} poster={k.sample.poster} label={`${k.name} video made in CreatVid: ${k.what.toLowerCase()}`} aspect="9/16" className="rounded-lg border-cv-border-strong" />
            <Link href={k.href} data-plain className="mt-2 block text-body font-semibold text-cv-text-primary hover:underline">
              {k.name}
            </Link>
            <span className="mt-0.5 block text-caption leading-snug text-cv-text-secondary">{k.what}</span>
          </li>
        ))}
      </ul>
      {caption ? <figcaption className="mt-3 text-center text-caption text-cv-text-tertiary">{caption}</figcaption> : null}
    </figure>
  );
}

const ROWS = [
  { kind: "Narrated faceless, Stock or Moving image", length: "60s", credits: COST_60.movingLow, makes: "Voice, a scene per line, captions, music" },
  { kind: "Narrated faceless, Animated AI Scenes", length: "60s", credits: COST_60.fullAiHigh, makes: "Same, with generated motion in every scene" },
  { kind: "Story + gameplay", length: "60s", credits: COST_60.gameplay, makes: "Voice and captions over licensed game footage" },
  { kind: "AI presenter (UGC)", length: "60s", credits: COST_60.avatarHigh, makes: "A lip-synced creator, captions" },
  { kind: "3D character", length: "60s", credits: COST_60.characterHigh, makes: "A lip-synced 3D character, captions, music" },
  { kind: "AI film", length: "60s", credits: AI_FILM_COST.high60, makes: "Planned shots with dialogue and sound, captions" },
  { kind: "AI clip, P-Video 2 at 720p", length: "5s", credits: clipCredits("prunaai/p-video-2", "720p"), makes: "One shot with its own sound" },
  { kind: "AI clip, Seedance 2.0 at 720p", length: "5s", credits: clipCredits("bytedance/seedance-2.0", "720p"), makes: "One shot with its own sound" },
];

/** Credits per kind of video, from the billing rate card. */
export function AiVideoCosts(): React.ReactElement {
  return (
    <figure>
      <div className="cv-scroll-fade-x rounded-lg border border-cv-border">
        <table>
          <thead>
            <tr>
              <th scope="col">Kind of video</th>
              <th scope="col">Length</th>
              <th scope="col" style={{ textAlign: "right" }}>
                Credits
              </th>
              <th scope="col">What you get</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.kind}>
                <td>{r.kind}</td>
                <td className="font-mono">{r.length}</td>
                <td className="font-mono" style={{ textAlign: "right" }}>
                  {n(r.credits)}
                </td>
                <td>{r.makes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="mt-3 text-caption text-cv-text-tertiary">
        {`CreatVid credits for a 9:16 video at the quality each mode page quotes; higher quality settings cost more. For scale, the ${STARTER_PLAN.name} plan includes ${n(STARTER_PLAN.credits)} credits a month: about ${Math.floor(STARTER_PLAN.credits / COST_60.movingLow)} one-minute narrated faceless videos, or ${Math.floor(STARTER_PLAN.credits / AI_FILM_COST.high60)} one-minute AI films.`}
      </figcaption>
    </figure>
  );
}
