import { dashboardAssetUrl } from "@/app/dashboard/components/create/dashboard-assets";
import type { Sample } from "./landing-samples";

/*
 * The unique showcase clips (scripts/generate-showcase-clips.mjs, slot list in
 * scripts/showcase/slots.mjs). One clip per slot: nothing here is reused
 * across the landing page and the dashboard. Files live in R2 under
 * assets/showcase/<landing|dashboard>/<group>/<slot>.mp4 + .webp (poster).
 */

/**
 * Cache-buster for every showcase clip. Bump it after re-uploading any of
 * them: browsers and the CDN edge can keep an old copy under the same URL.
 */
export const SHOWCASE_VERSION = 1;

function clip(path: string, label: string): Sample {
  return {
    video: `${dashboardAssetUrl(`showcase/${path}.mp4`)}?v=${SHOWCASE_VERSION}`,
    poster: `${dashboardAssetUrl(`showcase/${path}.webp`)}?v=${SHOWCASE_VERSION}`,
    label,
  };
}

export const SHOWCASE = {
  /** Landing hero phone carousel · 9:16 · ~7 s with sound. */
  hero: {
    aiScenes: clip("landing/hero/hero-ai-scenes", "AI Scenes sample: a cinematic history story"),
    ugc: clip("landing/hero/hero-ugc", "UGC sample: a creator reviews a product to camera"),
    character: clip("landing/hero/hero-3d", "3D Character sample: an animated character explains something"),
    film: clip("landing/hero/hero-ai-film", "AI Film sample: a short comedy scene with dialogue"),
    aiClip: clip("landing/hero/hero-ai-clip", "AI Clip sample: a cinematic hook shot"),
    productAd: clip("landing/hero/hero-product-ad", "AI Clip sample: a luxury product commercial"),
    stock: clip("landing/hero/hero-stock", "Stock footage sample: a narrated travel short"),
    moving: clip("landing/hero/hero-moving", "Moving Image sample: painted history scenes in motion"),
  },
  /** Landing "There's a mode for it" gallery · silent loops in each tile's shape. */
  modes: {
    aiScenes: clip("landing/modes/modes-ai-scenes", "AI Scenes sample: a mystery story"),
    film: clip("landing/modes/modes-ai-film", "AI Film sample: a comedy scene"),
    ugc: clip("landing/modes/modes-ugc", "UGC sample: a creator shows a product"),
    aiClip: clip("landing/modes/modes-ai-clip", "AI Clip sample: a cinematic nature shot"),
    character: clip("landing/modes/modes-3d", "3D Character sample: a talking character"),
    stock: clip("landing/modes/modes-stock", "Stock footage sample: a narrated facts video"),
    moving: clip("landing/modes/modes-moving", "Moving Image sample: painted scenes in motion"),
    movingPortrait: clip("landing/modes/modes-moving-portrait", "Moving Image sample: painted scenes in motion"),
    gameplay: clip("landing/modes/modes-gameplay", "Gameplay sample: a story over gameplay footage"),
  },
  /** Landing use cases · 9:16 · ~10 s with sound. */
  useCases: {
    creators: clip("landing/use-cases/uc-creators", "Faceless sample: a motivation short"),
    stores: clip("landing/use-cases/uc-stores", "UGC sample: a product ad"),
    agencies: clip("landing/use-cases/uc-agencies", "AI Film sample: a small-business brand story"),
    coaches: clip("landing/use-cases/uc-coaches", "3D Character sample: a coaching tip"),
  },
  /** Landing "Posted. Watched. Paid." cards · silent 6 s · 4:5 or 1:1 (stand-ins until real posts replace them). */
  results: {
    history: clip("landing/results/res-history", "AI Scenes result: a history story"),
    skincare: clip("landing/results/res-skincare", "UGC result: a skincare ad"),
    gameplay: clip("landing/results/res-gameplay", "Gameplay result: a Reddit story"),
    kids: clip("landing/results/res-kids", "3D Character result: an explainer video"),
    film: clip("landing/results/res-film", "AI Film result: a Halloween sketch"),
    aiClip: clip("landing/results/res-clip", "AI Clip result: a trend hook"),
  },
  /** Dashboard home mode cards · 9:14 · silent 5 s. */
  home: {
    faceless: clip("dashboard/home/home-faceless", "Faceless sample"),
    film: clip("dashboard/home/home-ai-film", "AI Film sample"),
    aiClip: clip("dashboard/home/home-ai-clip", "AI Clip sample"),
    ugc: clip("dashboard/home/home-ugc", "UGC sample"),
    character: clip("dashboard/home/home-3d", "3D Character sample"),
    gameplay: clip("dashboard/home/home-gameplay", "Gameplay sample"),
  },
} as const satisfies Record<string, Record<string, Sample>>;
