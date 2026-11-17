// OG cards for the November 17 niche pages (render.sh nov-17):
// - AiEducationalVideoOg: /videos/ai-educational-video, with its three lesson samples.
// - AiDocumentaryOg: /videos/ai-documentary, with its three documentary samples.
// Same layout as the Nov 14–16 niche cards. The posters are the web-copy
// posters render.sh nov-17 cuts just before these stills, read through
// --public-dir (the tools-assets out folder). Relative imports only.
import { AbsoluteFill, staticFile } from "remotion";
import { Backdrop, OgCopy, PosterRow, type Nov14OgProps } from "./Nov14Covers";

const EDUCATIONAL_POSTERS = [
  { path: "niche/ai-educational-video/volcano-lesson.webp", label: "Science lesson" },
  { path: "niche/ai-educational-video/pompeii-opener.webp", label: "History opener" },
  { path: "niche/ai-educational-video/desert-climate.webp", label: "Geography" },
];

const DOCUMENTARY_POSTERS = [
  { path: "niche/ai-documentary/library-alexandria.webp", label: "Moving Image" },
  { path: "niche/ai-documentary/atlantis-legend.webp", label: "Legend doc" },
  { path: "niche/ai-documentary/trojan-horse.webp", label: "AI Scenes" },
];

function posters(list: { path: string; label: string }[]): { src: string; label: string }[] {
  return list.map((p) => ({ src: staticFile(p.path), label: p.label }));
}

export const AiEducationalVideoOg: React.FC<Nov14OgProps> = (props) => (
  <AbsoluteFill>
    <Backdrop at="76% 50%" />
    <OgCopy {...props} width={500} />
    <PosterRow posters={posters(EDUCATIONAL_POSTERS)} />
  </AbsoluteFill>
);

export const AiDocumentaryOg: React.FC<Nov14OgProps> = (props) => (
  <AbsoluteFill>
    <Backdrop at="76% 50%" />
    <OgCopy {...props} width={500} />
    <PosterRow posters={posters(DOCUMENTARY_POSTERS)} />
  </AbsoluteFill>
);
