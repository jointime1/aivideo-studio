import type { CaptionVariant } from "../components/KineticCaptions";
import type { MusicMood } from "./SoundKit";

export type VisualStyleId =
  | "swiss_dark"
  | "paper_editorial"
  | "neon_cyber"
  | "warm_comic";

export interface VisualStylePreset {
  id: VisualStyleId;
  name: string;
  isLight: boolean;
  bgBase: string;
  bgGradient: string;
  patternCss: string;
  patternSize: string;
  patternOpacity: number;
  inkColor: string;
  mutedColor: string;
  cardBg: string;
  cardBorder: string;
  accent: string;
  accentAlt: string;
  accentCool: string;
  hudBg: string;
  hudBorder: string;
  hudText: string;
  vignetteCss: string;
  captionVariant: CaptionVariant;
  defaultMusic: MusicMood;
  outroBg: string;
}

export const STYLE_PRESETS: Record<VisualStyleId, VisualStylePreset> = {
  swiss_dark: {
    id: "swiss_dark",
    name: "Swiss Dark Editorial",
    isLight: false,
    bgBase: "#0B0C10",
    bgGradient: "radial-gradient(circle at 50% 34%, #20263A 0%, #0E111A 56%, #07080D 100%)",
    patternCss: "radial-gradient(rgba(255,255,255,0.065) 2px, transparent 2px)",
    patternSize: "44px 44px",
    patternOpacity: 0.6,
    inkColor: "#F7F7F5",
    mutedColor: "#9AA2B5",
    cardBg: "#141824",
    cardBorder: "#0B0C10",
    accent: "#E64002",
    accentAlt: "#FFB703",
    accentCool: "#2EC4B6",
    hudBg: "rgba(11,12,16,0.82)",
    hudBorder: "rgba(255,255,255,0.16)",
    hudText: "#F7F7F5",
    vignetteCss:
      "linear-gradient(180deg, rgba(8,9,14,0.45) 0%, rgba(8,9,14,0) 14%, rgba(8,9,14,0) 64%, rgba(8,9,14,0.92) 100%)",
    captionVariant: "pill",
    defaultMusic: "dark_tech",
    outroBg: "radial-gradient(circle at 50% 42%, rgba(230,64,2,0.38) 0%, #0D0F16 64%)",
  },

  paper_editorial: {
    id: "paper_editorial",
    name: "Vox Paper Editorial",
    isLight: true,
    bgBase: "#F4EFE4",
    bgGradient: "radial-gradient(circle at 50% 30%, #FAF7F0 0%, #EFE8D8 65%, #E3D9C3 100%)",
    patternCss:
      "linear-gradient(rgba(20,22,29,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(20,22,29,0.055) 1px, transparent 1px)",
    patternSize: "48px 48px",
    patternOpacity: 0.85,
    inkColor: "#14161D",
    mutedColor: "#525866",
    cardBg: "#FFFDF8",
    cardBorder: "#14161D",
    accent: "#E64002",
    accentAlt: "#F59E0B",
    accentCool: "#0D9488",
    hudBg: "rgba(255,253,248,0.92)",
    hudBorder: "#14161D",
    hudText: "#14161D",
    vignetteCss:
      "linear-gradient(180deg, rgba(227,217,195,0.45) 0%, rgba(244,239,228,0) 14%, rgba(244,239,228,0) 68%, rgba(220,208,184,0.88) 100%)",
    captionVariant: "editorial_box",
    defaultMusic: "lofi_chill",
    outroBg: "radial-gradient(circle at 50% 42%, rgba(230,64,2,0.20) 0%, #F4EFE4 66%)",
  },

  neon_cyber: {
    id: "neon_cyber",
    name: "Neon Cyber Tech",
    isLight: false,
    bgBase: "#070917",
    bgGradient: "radial-gradient(circle at 50% 28%, #162447 0%, #0A0F24 58%, #050712 100%)",
    patternCss:
      "linear-gradient(rgba(0,245,212,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(0,245,212,0.06) 1px, transparent 1px)",
    patternSize: "56px 56px",
    patternOpacity: 0.8,
    inkColor: "#F8FAFC",
    mutedColor: "#94A3B8",
    cardBg: "#0F172A",
    cardBorder: "#00F5D4",
    accent: "#00D4B8",
    accentAlt: "#FF2A85",
    accentCool: "#38BDF8",
    hudBg: "rgba(7,9,23,0.86)",
    hudBorder: "rgba(0,245,212,0.45)",
    hudText: "#F8FAFC",
    vignetteCss:
      "linear-gradient(180deg, rgba(5,7,18,0.5) 0%, rgba(5,7,18,0) 15%, rgba(5,7,18,0) 64%, rgba(5,7,18,0.95) 100%)",
    captionVariant: "karaoke_underline",
    defaultMusic: "tension_pulse",
    outroBg: "radial-gradient(circle at 50% 42%, rgba(0,212,184,0.28) 0%, #070917 65%)",
  },

  warm_comic: {
    id: "warm_comic",
    name: "Warm Kurzgesagt Comic",
    isLight: false,
    bgBase: "#191330",
    bgGradient: "radial-gradient(circle at 50% 30%, #332259 0%, #1C1436 58%, #100B22 100%)",
    patternCss: "radial-gradient(rgba(255,209,102,0.09) 2.5px, transparent 2.5px)",
    patternSize: "38px 38px",
    patternOpacity: 0.75,
    inkColor: "#FFFDF7",
    mutedColor: "#C4B5FD",
    cardBg: "#261B47",
    cardBorder: "#0B0C10",
    accent: "#FF595E",
    accentAlt: "#FFD166",
    accentCool: "#06D6A0",
    hudBg: "rgba(25,19,48,0.88)",
    hudBorder: "#FFD166",
    hudText: "#FFFDF7",
    vignetteCss:
      "linear-gradient(180deg, rgba(16,11,34,0.45) 0%, rgba(16,11,34,0) 14%, rgba(16,11,34,0) 64%, rgba(16,11,34,0.92) 100%)",
    captionVariant: "comic_pop",
    defaultMusic: "playful_groove",
    outroBg: "radial-gradient(circle at 50% 42%, rgba(255,89,94,0.34) 0%, #191330 65%)",
  },
};
