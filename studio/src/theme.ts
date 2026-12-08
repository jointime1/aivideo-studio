import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadMontserrat } from "@remotion/google-fonts/Montserrat";

const inter = loadInter("normal", {
  weights: ["400", "500", "600", "700", "800"],
  subsets: ["cyrillic", "latin"],
});

const mono = loadMono("normal", {
  weights: ["400", "500", "600", "700"],
  subsets: ["cyrillic", "latin"],
});

const montserratItalic = loadMontserrat("italic", {
  weights: ["800"],
  subsets: ["cyrillic", "latin"],
});

export const FONTS = {
  sans: inter.fontFamily,
  mono: mono.fontFamily,
  caption: `"Gilroy", ${montserratItalic.fontFamily}, sans-serif`,
};

// Palette sampled directly from the presentation slides + Swiss dark editorial contrast
export const COLORS = {
  obsidian: "#0B0C10",
  surface: "#14161D",
  border: "rgba(255, 255, 255, 0.12)",
  white: "#F7F7F5",
  muted: "#9498A6",
  accent: "#E64002", // exact sampled brand orange-red
  accentGlow: "rgba(230, 64, 2, 0.32)",
  paper: "#FAFAFA",
  ink: "#111216",
};
