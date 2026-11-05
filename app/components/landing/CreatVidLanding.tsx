import { LoginPopupProvider } from "../LoginPopupProvider";
import { LandingAutopilot } from "./LandingAutopilot";
import { LandingCTA } from "./LandingCTA";
import { LandingFAQ } from "./LandingFAQ";
import { LandingFeatures } from "./LandingFeatures";
import { LandingFooter } from "./LandingFooter";
import { LandingHeader } from "./LandingHeader";
import { LandingHero } from "./LandingHero";
import { LandingLanguages } from "./LandingLanguages";
import { LandingLooks } from "./LandingLooks";
import { LandingPricing } from "./LandingPricing";
import { LandingResults, LandingResultsStrip } from "./LandingResults";
import { LandingUseCases } from "./LandingUseCases";

/** Wraps a below-the-fold section so the browser skips it until it nears the viewport. */
function Deferred({ h, children }: { h: number; children: React.ReactNode }): React.ReactElement {
  return (
    <div className="cv-defer" style={{ "--cv-defer-h": `${h}px` } as React.CSSProperties}>
      {children}
    </div>
  );
}

export function CreatVidLanding(): React.ReactElement {
  return (
    <LoginPopupProvider>
    <div className="min-h-screen bg-cv-bg-deep text-cv-text-primary antialiased">
      <a
        href="#main"
        className="sr-only focus:fixed focus:left-4 focus:top-4 focus:z-tooltip focus:inline-flex focus:h-auto focus:w-auto focus:overflow-visible focus:rounded-lg focus:bg-cv-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-cv-accent-ink focus:outline-none focus:ring-2 focus:ring-cv-gold-bright focus:ring-offset-2 focus:ring-offset-cv-bg-deep"
      >
        Skip to content
      </a>
      <LandingHeader />
      <main id="main">
        {/* Order: dream (hero + results) → how (modes) → habit (autopilot) →
            quality (looks, languages) → fit (use cases) → price. */}
        <LandingHero />
        {/* Outcome proof. Sample entries render in development only; see results-data.ts. */}
        <LandingResults />
        {/* Logo strip ("Trusted by 40,000+") and stats band ("40M+ videos") are off until
            the claims are real - see docs/redesign/REDESIGN_PLAN.md §7. */}
        <Deferred h={1500}><LandingFeatures /></Deferred>
        <Deferred h={640}><LandingAutopilot /></Deferred>
        <Deferred h={760}><LandingLooks /></Deferred>
        <Deferred h={1000}><LandingLanguages /></Deferred>
        <Deferred h={980}><LandingUseCases /></Deferred>
        <LandingResultsStrip />
        <Deferred h={1450}><LandingPricing /></Deferred>
        <Deferred h={760}><LandingFAQ /></Deferred>
        <Deferred h={560}><LandingCTA /></Deferred>
      </main>
      <LandingFooter />
    </div>
    </LoginPopupProvider>
  );
}
