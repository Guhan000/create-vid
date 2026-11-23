import { AFFONSO_COOKIE_DAYS, AFFONSO_PROGRAM_ID } from "@/lib/affiliate/program";
import Script from "next/script";

/**
 * Affonso affiliate pixel. On a visit from an affiliate link (?atp=...) it
 * records the click and sets the `affonso_referral` cookie, which checkout
 * later passes to Dodo as metadata. The program ID is public by design.
 *
 * Loads after hydration, so it never blocks rendering; if an ad blocker
 * stops it, nothing else on the page depends on it.
 */
export function AffonsoPixel() {
  return (
    <Script
      id="affonso-pixel"
      src="https://cdn.affonso.io/js/pixel.min.js"
      strategy="afterInteractive"
      data-affonso={AFFONSO_PROGRAM_ID}
      data-cookie_duration={String(AFFONSO_COOKIE_DAYS)}
    />
  );
}
