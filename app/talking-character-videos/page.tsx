import { getLandingUser } from "../components/seo/get-landing-user";
import { TALKING_CHARACTER_PAGE } from "../components/seo/mode-pages";
import { buildModeMetadata, ModePage } from "../components/seo/ModePage";
import type { Metadata } from "next";

export const metadata: Metadata = buildModeMetadata(TALKING_CHARACTER_PAGE);

export default async function TalkingCharacterVideosPage(): Promise<React.ReactElement> {
  return <ModePage content={TALKING_CHARACTER_PAGE} user={await getLandingUser()} />;
}
