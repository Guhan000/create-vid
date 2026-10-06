import { dashboardAssetUrl } from "@/app/dashboard/components/create/dashboard-assets";
import { OG_IMAGE_SIZE } from "@/lib/seo/site";

// Media for the blog and free tools lives in R2 under assets/tools-assets/
// (served from media.creatvid.com, same origin as the landing samples), not
// in public/:
//
//   tools-assets/blog/<post-slug>/...   covers, posters, figures
//   tools-assets/og/<file>.jpg          1200x630 social previews
//
// Files are never overwritten in place; upload a new name (cover-v2.mp4) and
// update the reference, so they can be cached for a long time.

const ROOT = "tools-assets";

/** Absolute URL for a file under tools-assets/, e.g. "blog/my-post/cover.mp4". */
export function contentAssetUrl(path: string): string {
  return dashboardAssetUrl(`${ROOT}/${path.replace(/^\/+/, "")}`);
}

/** Open Graph / Twitter image entry for a file in tools-assets/og/. */
export function contentOgImage(file: string, alt: string): { url: string; width: number; height: number; alt: string } {
  return { url: contentAssetUrl(`og/${file}`), ...OG_IMAGE_SIZE, alt };
}
