// Brand tokens + fonts shared by the blog motion graphics. Mirror of
// app/globals.css (Remotion has no CSS variables or Tailwind).
import { loadFont as loadBody } from "@remotion/google-fonts/HankenGrotesk";
import { loadFont as loadDisplay } from "@remotion/google-fonts/SpaceGrotesk";

export const DISPLAY = loadDisplay("normal", { weights: ["700"], subsets: ["latin"] }).fontFamily;
export const BODY = loadBody("normal", { weights: ["500", "600"], subsets: ["latin"] }).fontFamily;

export const C = {
  bg: "#06060A",
  surface: "#0D0D12",
  elevated: "#14141A",
  border: "rgba(255,255,255,0.09)",
  borderStrong: "rgba(255,255,255,0.18)",
  text: "#F0F1F3",
  text2: "#B7BBC2",
  text3: "#898E97",
  accent: "#E5B83A",
  accentInk: "#17130A",
  success: "#5FE27A",
  goldMuted: "rgba(201,162,39,0.38)",
  goldWash: "rgba(229,184,58,0.12)",
  grid: "rgba(201,162,39,0.05)",
};
