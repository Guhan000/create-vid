import { LoginPopupProvider } from "../LoginPopupProvider";
import type { LandingUser } from "../landing/CreatVidLanding";
import { LandingFooter } from "../landing/LandingFooter";
import { LandingHeader } from "../landing/LandingHeader";

/**
 * Page frame for the public content pages (/blog, /tools): the landing header
 * and footer, the shared login popup and the page's JSON-LD.
 */
export function ContentShell({
  user,
  jsonLd,
  children,
}: {
  user: LandingUser;
  /** Pre-serialized JSON-LD (see ./json-ld.ts). */
  jsonLd?: string;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <LoginPopupProvider>
      <div className="min-h-screen bg-cv-bg-deep text-cv-text-primary antialiased">
        {jsonLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} /> : null}
        <LandingHeader user={user} />
        <main id="main">{children}</main>
        <LandingFooter />
      </div>
    </LoginPopupProvider>
  );
}
