import { getLandingUser } from "../components/seo/get-landing-user";
import { AVATAR_PAGE } from "../components/seo/mode-pages";
import { buildModeMetadata, ModePage } from "../components/seo/ModePage";
import type { Metadata } from "next";

export const metadata: Metadata = buildModeMetadata(AVATAR_PAGE);

export default async function AvatarVideosPage(): Promise<React.ReactElement> {
  return <ModePage content={AVATAR_PAGE} user={await getLandingUser()} />;
}
