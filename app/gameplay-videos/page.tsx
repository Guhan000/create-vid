import { getLandingUser } from "../components/seo/get-landing-user";
import { GAMEPLAY_PAGE } from "../components/seo/mode-pages";
import { ModePage, SITE_URL } from "../components/seo/ModePage";
import type { Metadata } from "next";

const content = GAMEPLAY_PAGE;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: content.meta.title,
  description: content.meta.description,
  keywords: content.meta.keywords,
  alternates: { canonical: content.path },
  openGraph: {
    type: "website",
    url: content.path,
    siteName: "CreatVid",
    title: content.meta.title,
    description: content.meta.description,
  },
  twitter: {
    card: "summary_large_image",
    title: content.meta.title,
    description: content.meta.description,
  },
};

export default async function GameplayVideosPage(): Promise<React.ReactElement> {
  return <ModePage content={content} user={await getLandingUser()} />;
}
