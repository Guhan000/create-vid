import { getLandingUser } from "../components/seo/get-landing-user";
import { FACELESS_PAGE } from "../components/seo/mode-pages";
import { buildModeMetadata, ModePage } from "../components/seo/ModePage";
import type { Metadata } from "next";

export const metadata: Metadata = buildModeMetadata(FACELESS_PAGE);

export default async function FacelessVideosPage(): Promise<React.ReactElement> {
  return <ModePage content={FACELESS_PAGE} user={await getLandingUser()} />;
}
