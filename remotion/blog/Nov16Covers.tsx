// OG cards for the November 16 niche pages (render.sh nov-16):
// - AiVideoAdsOg: /videos/ai-video-ads, with the UGC ad samples the page shows.
// - AiPromoVideoOg: /videos/ai-promo-video, with its three promo samples.
// Same layout as the Nov 14/15 niche cards. The posters are the web-copy
// posters render.sh nov-16 cuts just before these stills, read through
// --public-dir (the tools-assets out folder). Relative imports only.
import { AbsoluteFill, staticFile } from "remotion";
import { Backdrop, OgCopy, PosterRow, type Nov14OgProps } from "./Nov14Covers";

const ADS_POSTERS = [
  { path: "niche/ai-video-ads/sneaker-ugc-ad.webp", label: "UGC + product" },
  { path: "niche/ai-video-ads/sneaker-3d-shot.webp", label: "3D product shot" },
];

const PROMO_POSTERS = [
  { path: "niche/ai-promo-video/bakery-brand-story.webp", label: "Brand story" },
  { path: "niche/ai-promo-video/street-food-teaser.webp", label: "Food teaser" },
  { path: "niche/ai-promo-video/sneaker-launch-shot.webp", label: "Launch teaser" },
];

function posters(list: { path: string; label: string }[]): { src: string; label: string }[] {
  return list.map((p) => ({ src: staticFile(p.path), label: p.label }));
}

export const AiVideoAdsOg: React.FC<Nov14OgProps> = (props) => (
  <AbsoluteFill>
    <Backdrop at="76% 50%" />
    <OgCopy {...props} width={500} />
    <PosterRow posters={posters(ADS_POSTERS)} />
  </AbsoluteFill>
);

export const AiPromoVideoOg: React.FC<Nov14OgProps> = (props) => (
  <AbsoluteFill>
    <Backdrop at="76% 50%" />
    <OgCopy {...props} width={500} />
    <PosterRow posters={posters(PROMO_POSTERS)} />
  </AbsoluteFill>
);
