import { LoginButton } from "../LoginButton";
import { ArrowRight } from "lucide-react";

export function LandingCTA(): React.ReactElement {
  return (
    <section
      id="cta"
      className="mx-auto max-w-[1180px] scroll-mt-24 px-4 pb-20 sm:px-6 sm:pb-24 lg:px-10"
      aria-labelledby="cta-heading"
    >
      <div className="relative overflow-hidden rounded-[22px] border border-cv-border-strong bg-cv-bg-elevated px-6 py-14 text-center sm:px-10 sm:py-16">
        <div
          className="pointer-events-none absolute -bottom-40 left-1/2 h-[420px] w-[760px] max-w-[120vw] -translate-x-1/2 opacity-70 blur-[24px]"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(201,162,39,0.30), transparent 66%)",
          }}
          aria-hidden
        />
        <div className="relative mx-auto max-w-2xl">
          <h2
            id="cta-heading"
            className="font-display text-[clamp(2rem,5vw,2.75rem)] font-bold leading-[1.08] tracking-tight text-cv-text-primary"
          >
            Your next post is one topic away
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[17px] leading-relaxed text-cv-text-secondary">
            Start with 120 free credits. No card, no watermark on your trial.
          </p>
          <div className="mt-8 flex justify-center">
            <LoginButton className="h-auto w-full gap-2 whitespace-nowrap rounded-[12px] border-0 bg-cv-accent px-[30px] py-[15px] text-base font-semibold text-cv-accent-ink hover:brightness-[1.08] sm:w-auto md:w-auto dark:border-0 dark:hover:brightness-[1.08]">
              Create your first video
              <ArrowRight className="h-4 w-4" aria-hidden />
            </LoginButton>
          </div>
        </div>
      </div>
    </section>
  );
}
