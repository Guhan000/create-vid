import { LoginPopupProvider } from "../LoginPopupProvider";
import { LandingCTA } from "./LandingCTA";
import { LandingFAQ } from "./LandingFAQ";
import { LandingFeatures } from "./LandingFeatures";
import { LandingFooter } from "./LandingFooter";
import { LandingHeader } from "./LandingHeader";
import { LandingHero, LandingProductShot } from "./LandingHero";
import { LandingHowItWorks } from "./LandingHowItWorks";
import { LandingMarqueeSection } from "./LandingMarqueeSection";
import { LandingPricing } from "./LandingPricing";
import { LandingUseCases } from "./LandingUseCases";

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
        <LandingMarqueeSection />
        <LandingProductShot />
        {/* Logo strip ("Trusted by 40,000+") and stats band ("40M+ videos") are off until
            the claims are real — see docs/redesign/REDESIGN_PLAN.md §7. */}
        <LandingFeatures />
        <LandingHowItWorks />
        <LandingUseCases />
        <LandingPricing signedIn={Boolean(user)} />
        <LandingFAQ />
        <LandingCTA />
      </main>
      <LandingFooter />
    </div>
    </LoginPopupProvider>
  );
}
