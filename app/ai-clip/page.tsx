import { AI_CLIP_PAGE } from "../components/seo/mode-pages";
import { buildModeMetadata, ModePage } from "../components/seo/ModePage";
import type { Metadata } from "next";

// Prerendered at build and served from the static assets cache
// (open-next.config.ts). The HTML is the same for every visitor: the header
// checks sign-in in the browser.
export const dynamic = "force-static";

export const metadata: Metadata = buildModeMetadata(AI_CLIP_PAGE);

export default function AiClipPage(): React.ReactElement {
  return <ModePage content={AI_CLIP_PAGE} />;
}
