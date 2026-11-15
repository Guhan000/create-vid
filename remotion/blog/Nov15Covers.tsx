// OG cards for the November 15 niche pages (render.sh nov-15):
// - AiTravelOg: /videos/ai-travel, with the two travel samples the page shows.
// - AiFunnyOg: /videos/ai-funny, with its three AI Film skits.
// Same layout as the Nov 14 niche cards. The posters are the web-copy posters
// render.sh nov-15 cuts just before these stills, read through --public-dir
// (the tools-assets out folder), so the card shows exactly the frames the page
// shows: the travel clip's live poster carries a caption slip that the web
// copy skips. Relative imports only.
import { AbsoluteFill, staticFile } from "remotion";
import { Backdrop, OgCopy, PosterRow, type Nov14OgProps } from "./Nov14Covers";

const TRAVEL_POSTERS = [
  { path: "niche/ai-travel/swiss-alps-train.webp", label: "Stock footage" },
  { path: "niche/ai-travel/great-pyramid.webp", label: "Places with a past" },
];

const FUNNY_POSTERS = [
  { path: "niche/ai-funny/noir-parrot.webp", label: "Skit" },
  { path: "niche/ai-funny/cowboy-selfie-duel.webp", label: "Twist" },
  { path: "niche/ai-funny/skeleton-guest-list.webp", label: "Holiday bit" },
];

function posters(list: { path: string; label: string }[]): { src: string; label: string }[] {
  return list.map((p) => ({ src: staticFile(p.path), label: p.label }));
}

export const AiTravelOg: React.FC<Nov14OgProps> = (props) => (
  <AbsoluteFill>
    <Backdrop at="78% 50%" />
    <OgCopy {...props} width={560} />
    <PosterRow posters={posters(TRAVEL_POSTERS)} />
  </AbsoluteFill>
);

export const AiFunnyOg: React.FC<Nov14OgProps> = (props) => (
  <AbsoluteFill>
    <Backdrop at="76% 50%" />
    <OgCopy {...props} width={500} />
    <PosterRow posters={posters(FUNNY_POSTERS)} />
  </AbsoluteFill>
);
