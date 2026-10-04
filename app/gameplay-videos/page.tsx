import { getLandingUser } from "../components/seo/get-landing-user";
import { GAMEPLAY_PAGE } from "../components/seo/mode-pages";
import { buildModeMetadata, ModePage } from "../components/seo/ModePage";
import type { Metadata } from "next";

export const metadata: Metadata = buildModeMetadata(GAMEPLAY_PAGE);

export default async function GameplayVideosPage(): Promise<React.ReactElement> {
  return <ModePage content={GAMEPLAY_PAGE} user={await getLandingUser()} />;
}
