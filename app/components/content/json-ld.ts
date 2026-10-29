import { SITE_NAME, SITE_URL } from "@/lib/seo/site";

// JSON-LD builders for the content pages. serialize() escapes "<" so the
// output is safe inside a <script> tag.

export type Crumb = { name: string; path: string };

export function serialize(graph: object[]): string {
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
}

export function breadcrumbLd(crumbs: Crumb[]): object {
  return {
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: `${SITE_URL}${c.path}`,
    })),
  };
}

export function faqLd(faqs: { q: string; a: string }[]): object {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

/** The brand entity. Same @id as the Organization on the home page, so every page points at one CreatVid. */
export function publisherLd(): object {
  return {
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: SITE_URL,
    logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png` },
  };
}
