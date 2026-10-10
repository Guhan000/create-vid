import { FACELESS_PAGE } from "../components/seo/mode-pages";
import { buildModeMetadata, ModePage } from "../components/seo/ModePage";
import type { Metadata } from "next";

// Rendered per request until page caching is set up. The HTML is the same for
// every visitor: the header checks sign-in in the browser.
export const dynamic = "force-dynamic";

export const metadata: Metadata = buildModeMetadata(FACELESS_PAGE);

export default function FacelessVideosPage(): React.ReactElement {
  return <ModePage content={FACELESS_PAGE} />;
}
