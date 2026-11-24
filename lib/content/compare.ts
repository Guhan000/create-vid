import type { Source } from "./competitors";
import { CRAYO_ALTERNATIVES } from "./compare/crayo-alternatives";
import { CREATVID_VS_CRAYO } from "./compare/creatvid-vs-crayo";
import { REVID_ALTERNATIVES } from "./compare/revid-alternatives";
import { ARCADS_ALTERNATIVES } from "./compare/arcads-alternatives";
import { CREATVID_VS_REVID } from "./compare/creatvid-vs-revid";
import { CREATVID_VS_INVIDEO } from "./compare/creatvid-vs-invideo";
import { INVIDEO_ALTERNATIVES } from "./compare/invideo-alternatives";

// Registry of comparison pages: "CreatVid vs X" (/compare/<slug>) and "X
// alternatives" (/alternatives/<slug>). The /compare hub, the sitemap and
// the footer read from here. Competitor facts live in ./competitors.ts.
//
// status "draft": renders at its URL for review, noindex, left out of the
// hub, sitemap and footer. Every page needs the user's approval before it
// goes "live" (docs/seo/PSEO_PLAYBOOK.md §9).

export type CompareStatus = "live" | "draft";

/** Which side a table row favors. "depends" when the honest answer is "it depends". */
export type Edge = "creatvid" | "them" | "tie" | "depends";

type PageBase = {
  slug: string;
  status: CompareStatus;
  /** Short label for nav lists (footer, hub). */
  shortTitle: string;
  /** One line for hub cards. */
  summary: string;
  meta: { title: string; description: string; keywords: string[] };
  /** File name in tools-assets/og/. */
  ogImage: string;
  publishedAt: string;
  updatedAt: string;
  /** Day this page's facts were checked on the competitors' sites. Defaults to COMPETITORS_CHECKED. */
  checkedAt?: string;
  /** Dashboard page the "Try CreatVid" buttons open. Defaults to the faceless form. */
  ctaHref?: string;
  /** Standalone, quotable sentences shown under the hero. */
  takeaways: string[];
  faqs: { q: string; a: string }[];
  sources: Source[];
  /** Pages to link at the end. */
  related: { href: string; kicker: string; title: string; body: string }[];
};

export type VsPage = PageBase & {
  kind: "vs";
  competitor: string;
  competitorUrl: string;
  hero: { title: string; lead: string };
  verdict: { creatvid: string; them: string };
  rows: { label: string; creatvid: string; them: string; edge: Edge; note?: string }[];
  /** "Pick X if…" lists. */
  pickThem: string[];
  pickCreatvid: string[];
  /** Short sections with an H2 each, in page order. */
  sections: { title: string; body: string[] }[];
};

export type AlternativesPage = PageBase & {
  kind: "alternatives";
  competitor: string;
  hero: { title: string; lead: string };
  /** Why CreatVid is the alternative to pick, shown in a gold card in the hero. */
  verdict: string;
  /** The CreatVid vs <competitor> page whose CreatVid-edge rows this page shows. Omit when no vs page exists yet. */
  vsSlug?: string;
  /** Reasons to look at another tool, each tied to a fact on the competitor's own site. */
  reasons: { title: string; body: string }[];
  /** Slugs in ./competitors.ts OTHER_TOOLS, in page order; CreatVid is listed first as the publisher's own pick. */
  picks: string[];
  /** Why CreatVid beats this competitor, shown on CreatVid's card. Each one a checkable fact. */
  creatvidHighlights: string[];
  /** Lead under "Where CreatVid beats X": name where the competitor is ahead. */
  edgeLead: string;
  /** CreatVid page linked from CreatVid's pick card. Defaults to /faceless-videos. */
  creatvidPath?: string;
  /** Page-specific wording for CreatVid's card and table row (e.g. a UGC page), in place of the general one. */
  creatvidCard?: { what?: string; bestFor?: string; priceNote?: string };
  howToChoose: { need: string; pick: string }[];
};

export const VS_PAGES: VsPage[] = [CREATVID_VS_REVID, CREATVID_VS_CRAYO, CREATVID_VS_INVIDEO];
export const ALTERNATIVES_PAGES: AlternativesPage[] = [REVID_ALTERNATIVES, CRAYO_ALTERNATIVES, ARCADS_ALTERNATIVES, INVIDEO_ALTERNATIVES];

/** Default create page for the "Try CreatVid" buttons. */
export const DEFAULT_COMPARE_CTA = "/dashboard/create/faceless";

export const LIVE_VS_PAGES = VS_PAGES.filter((p) => p.status === "live");
export const LIVE_ALTERNATIVES_PAGES = ALTERNATIVES_PAGES.filter((p) => p.status === "live");

export function getVsPage(slug: string): VsPage | undefined {
  return VS_PAGES.find((p) => p.slug === slug);
}

export function getAlternativesPage(slug: string): AlternativesPage | undefined {
  return ALTERNATIVES_PAGES.find((p) => p.slug === slug);
}

export function vsPath(slug: string): string {
  return `/compare/${slug}`;
}

export function alternativesPath(slug: string): string {
  return `/alternatives/${slug}`;
}

/** Every live comparison page, newest first, for the hub and the footer. */
export function liveComparePages(): { path: string; shortTitle: string; summary: string; updatedAt: string }[] {
  return [
    ...LIVE_VS_PAGES.map((p) => ({ path: vsPath(p.slug), shortTitle: p.shortTitle, summary: p.summary, updatedAt: p.updatedAt })),
    ...LIVE_ALTERNATIVES_PAGES.map((p) => ({ path: alternativesPath(p.slug), shortTitle: p.shortTitle, summary: p.summary, updatedAt: p.updatedAt })),
  ].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
