import { LoginPopupProvider } from "../LoginPopupProvider";
import { LandingAutopilot } from "./LandingAutopilot";
import { LandingCaptions } from "./LandingCaptions";
import { LandingCompare } from "./LandingCompare";
import { LandingCTA } from "./LandingCTA";
import { LandingFAQ } from "./LandingFAQ";
import { LandingFeatures } from "./LandingFeatures";
import { LandingFooter } from "./LandingFooter";
import { LandingHeader } from "./LandingHeader";
import { LandingHero } from "./LandingHero";
import { LandingHowItWorks } from "./LandingHowItWorks";
import { LandingPipeline } from "./LandingPipeline";
import { LandingPricing } from "./LandingPricing";
import { LandingProductShot } from "./LandingProductShot";
import { LandingSound } from "./LandingSound";
import { LandingStyles } from "./LandingStyles";
import { LandingUseCases } from "./LandingUseCases";

/** Wraps a below-the-fold section so the browser skips it until it nears the viewport. */
function Deferred({ h, children }: { h: number; children: React.ReactNode }): React.ReactElement {
  return (
    <div className="cv-defer" style={{ "--cv-defer-h": `${h}px` } as React.CSSProperties}>
      {children}
    </div>
  );
}

export type LandingUser = {
  displayName: string;
  avatarUrl: string | null;
} | null;

export function CreatVidLanding({
  user,
}: {
  user?: LandingUser;
}): React.ReactElement {
  return (
    <LoginPopupProvider>
    <div className="min-h-screen bg-cv-bg-deep text-cv-text-primary antialiased">
      <a
        href="#main"
        className="sr-only focus:fixed focus:left-4 focus:top-4 focus:z-tooltip focus:inline-flex focus:h-auto focus:w-auto focus:overflow-visible focus:rounded-lg focus:bg-cv-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-cv-accent-ink focus:outline-none focus:ring-2 focus:ring-cv-gold-bright focus:ring-offset-2 focus:ring-offset-cv-bg-deep"
      >
        Skip to content
      </a>
      <LandingHeader user={user ?? null} />
      <main id="main">
        <LandingHero />
        <LandingProductShot />
        {/* Logo strip ("Trusted by 40,000+") and stats band ("40M+ videos") are off until
            the claims are real - see docs/redesign/REDESIGN_PLAN.md §7. */}
        <Deferred h={620}><LandingPipeline /></Deferred>
        <Deferred h={1100}><LandingFeatures /></Deferred>
        <Deferred h={720}><LandingStyles /></Deferred>
        <Deferred h={900}><LandingCaptions /></Deferred>
        <Deferred h={820}><LandingSound /></Deferred>
        <Deferred h={760}><LandingHowItWorks /></Deferred>
        <Deferred h={640}><LandingAutopilot /></Deferred>
        <Deferred h={760}><LandingUseCases /></Deferred>
        <Deferred h={620}><LandingCompare /></Deferred>
        <Deferred h={900}><LandingPricing signedIn={Boolean(user)} /></Deferred>
        <Deferred h={760}><LandingFAQ /></Deferred>
        <Deferred h={560}><LandingCTA /></Deferred>
      </main>
      <LandingFooter />
    </div>
    </LoginPopupProvider>
  );
}
