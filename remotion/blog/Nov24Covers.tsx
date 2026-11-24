// Motion graphics for the 2026-11-24 set (render.sh nov-24):
//  - BestShortsCover / BestTiktokCover: cover loops for the ranked "best X"
//    posts, built on the shared BestListCover (Nov21Covers): the ranked list is
//    on screen from frame 0 and a highlight walks the rows back to #1, so the
//    loop never blinks. Names and tags come from lib/content/best-lists.ts.
//  - The /compare/creatvid-vs-invideo and /alternatives/invideo social cards
//    reuse VsOg and AlternativesOg (index.tsx).
// Relative imports only (this bundle has no "@/" alias).
import { BEST_SHORTS, BEST_TIKTOK } from "../../lib/content/best-lists";
import { BestListCover, bestListFrames } from "./Nov21Covers";

export const BEST_SHORTS_FRAMES = bestListFrames(BEST_SHORTS);
export const BestShortsCover: React.FC = () => (
  <BestListCover
    list={BEST_SHORTS}
    title="Best AI video generators for Shorts"
    accent="Shorts"
    blurb={`${BEST_SHORTS.picks.length} tools compared on formats, posting, AI labels and price.`}
  />
);

export const BEST_TIKTOK_FRAMES = bestListFrames(BEST_TIKTOK);
export const BestTiktokCover: React.FC = () => (
  <BestListCover
    list={BEST_TIKTOK}
    title="Best AI tools for TikTok creators"
    accent="TikTok"
    blurb={`${BEST_TIKTOK.picks.length} tools for making, editing, clipping and scheduling TikToks.`}
  />
);
