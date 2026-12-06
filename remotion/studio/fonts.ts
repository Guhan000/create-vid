// Fonts for the Studio composition. loadFont waits for the files in renders
// (delayRender), so text never draws in a fallback font.
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadSpace } from "@remotion/google-fonts/SpaceGrotesk";

const inter = loadInter("normal", { weights: ["500", "600", "700", "900"], subsets: ["latin", "latin-ext"] });
const space = loadSpace("normal", { weights: ["500", "700"], subsets: ["latin", "latin-ext"] });

/** Body and captions; system sans for scripts Inter lacks. */
export const BODY_FONT = `${inter.fontFamily}, "Noto Sans", system-ui, sans-serif`;
/** Titles, cards and counters. */
export const DISPLAY_FONT = `${space.fontFamily}, ${inter.fontFamily}, system-ui, sans-serif`;
