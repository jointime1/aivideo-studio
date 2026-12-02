import React, { useMemo } from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "../theme";

/** Standard @remotion/captions Caption shape */
export interface RemotionCaption {
  text: string;
  startMs: number;
  endMs: number;
  timestampMs: number | null;
  confidence: number | null;
}

/** Legacy word cue shape used in v2 WelcomeFramed3D */
export interface WordCue {
  word: string;
  start: number;
  end: number;
}

export type CaptionVariant =
  | "pill"
  | "comic_pop"
  | "editorial_box"
  | "karaoke_underline";

interface NormalizedWord {
  word: string;
  startSec: number;
  endSec: number;
}

interface CaptionPage {
  words: NormalizedWord[];
  startSec: number;
  endSec: number;
}

export interface KineticCaptionsProps {
  captions?: RemotionCaption[];
  words?: WordCue[];
  variant?: CaptionVariant;
  accentColor?: string;
  maxWordsPerPage?: number;
  maxCharsPerPage?: number;
  pauseBreakSec?: number;
  fontSize?: number;
  bottom?: number;
  horizontalPadding?: number;
}

function normalizeInputs(captions?: RemotionCaption[], words?: WordCue[]): NormalizedWord[] {
  if (captions && captions.length > 0) {
    return captions
      .map((c) => ({
        word: c.text.trim(),
        startSec: c.startMs / 1000,
        endSec: c.endMs / 1000,
      }))
      .filter((w) => w.word.length > 0);
  }
  if (words && words.length > 0) {
    return words
      .map((w) => ({
        word: w.word.trim(),
        startSec: w.start,
        endSec: w.end,
      }))
      .filter((w) => w.word.length > 0);
  }
  return [];
}

function buildPages(
  items: NormalizedWord[],
  maxWords: number,
  maxChars: number,
  pauseBreakSec: number
): CaptionPage[] {
  const pages: CaptionPage[] = [];
  let current: NormalizedWord[] = [];
  let charCount = 0;

  const flush = () => {
    if (current.length === 0) return;
    pages.push({
      words: current,
      startSec: current[0].startSec,
      endSec: current[current.length - 1].endSec + 0.16,
    });
    current = [];
    charCount = 0;
  };

  for (const w of items) {
    const prev = current[current.length - 1];
    const gap = prev ? w.startSec - prev.endSec : 0;
    const wouldOverflow =
      current.length >= maxWords ||
      (current.length > 0 && charCount + w.word.length + 1 > maxChars) ||
      (current.length > 0 && gap >= pauseBreakSec);

    if (wouldOverflow) {
      flush();
    }

    current.push(w);
    charCount += w.word.length + 1;

    if (current.length >= 2 && /[.!?—…]$/.test(w.word)) {
      flush();
    }
  }
  flush();
  return pages;
}

export const KineticCaptions: React.FC<KineticCaptionsProps> = ({
  captions,
  words,
  variant = "pill",
  accentColor = COLORS.accent,
  maxWordsPerPage = 4,
  maxCharsPerPage = 28,
  pauseBreakSec = 0.55,
  fontSize = 44,
  bottom = 34,
  horizontalPadding = 36,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const pages = useMemo(() => {
    const normalized = normalizeInputs(captions, words);
    return buildPages(normalized, maxWordsPerPage, maxCharsPerPage, pauseBreakSec);
  }, [captions, words, maxWordsPerPage, maxCharsPerPage, pauseBreakSec]);

  const activePage = pages.find((p) => t >= p.startSec && t <= p.endSec);
  if (!activePage) {
    return null;
  }

  let activeIdx = activePage.words.length - 1;
  for (let i = 0; i < activePage.words.length; i++) {
    if (t <= activePage.words[i].endSec + 0.04) {
      activeIdx = i;
      break;
    }
  }

  const pageEnter = spring({
    frame: Math.max(0, Math.round((t - activePage.startSec) * fps)),
    fps,
    config: { damping: 16, stiffness: 210, mass: 0.7 },
  });

  const isEditorial = variant === "editorial_box";

  return (
    <div
      style={{
        position: "absolute",
        left: horizontalPadding,
        right: horizontalPadding,
        bottom,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        gap: Math.round(fontSize * 0.28),
        flexWrap: "wrap",
        fontFamily: FONTS.sans,
        transform: `translateY(${interpolate(pageEnter, [0, 1], [10, 0])}px)`,
        opacity: interpolate(pageEnter, [0, 1], [0.4, 1]),
        pointerEvents: "none",
        ...(isEditorial
          ? {
              backgroundColor: "rgba(255, 253, 248, 0.94)",
              border: "4px solid #14161D",
              borderRadius: 22,
              padding: "16px 26px",
              boxShadow: "0 10px 0 #14161D",
              left: horizontalPadding + 14,
              right: horizontalPadding + 14,
            }
          : {}),
      }}
    >
      {activePage.words.map((w, idx) => {
        const isActive = idx === activeIdx;
        const wordPop = isActive
          ? spring({
              frame: Math.max(0, Math.round((t - w.startSec) * fps)),
              fps,
              config: { damping: 13, stiffness: 260, mass: 0.6 },
            })
          : 0;
        const scale = isActive ? interpolate(wordPop, [0, 1], [1.0, 1.08]) : 1;

        if (variant === "comic_pop") {
          return (
            <span
              key={`${w.word}_${w.startSec}_${idx}`}
              style={{
                fontSize: fontSize + 4,
                fontWeight: 900,
                letterSpacing: "-0.02em",
                lineHeight: 1.08,
                color: isActive ? "#FFD166" : "#FFFDF7",
                transform: `scale(${scale}) rotate(${isActive ? -1.5 : 0}deg)`,
                WebkitTextStroke: "10px #0B0C10",
                paintOrder: "stroke fill",
                textShadow: isActive
                  ? `0 7px 0 #0B0C10, 0 12px 26px ${accentColor}88`
                  : "0 6px 0 #0B0C10",
                padding: "2px 6px",
              }}
            >
              {w.word}
            </span>
          );
        }

        if (variant === "editorial_box") {
          return (
            <span
              key={`${w.word}_${w.startSec}_${idx}`}
              style={{
                fontSize: fontSize - 4,
                fontWeight: 900,
                letterSpacing: "-0.02em",
                lineHeight: 1.15,
                color: isActive ? "#FFF" : "#14161D",
                backgroundColor: isActive ? accentColor : "transparent",
                padding: "4px 12px",
                borderRadius: 10,
                transform: `scale(${scale})`,
              }}
            >
              {w.word}
            </span>
          );
        }

        if (variant === "karaoke_underline") {
          return (
            <span
              key={`${w.word}_${w.startSec}_${idx}`}
              style={{
                fontSize,
                fontWeight: 900,
                letterSpacing: "-0.02em",
                lineHeight: 1.12,
                color: isActive ? "#FFF" : "rgba(248, 250, 252, 0.72)",
                backgroundColor: "rgba(7, 9, 23, 0.76)",
                padding: "6px 14px",
                borderRadius: 10,
                borderBottom: isActive ? `7px solid ${accentColor}` : "7px solid transparent",
                boxShadow: isActive ? `0 8px 24px ${accentColor}55` : "0 4px 14px rgba(0,0,0,0.4)",
                transform: `scale(${scale})`,
              }}
            >
              {w.word}
            </span>
          );
        }

        // Default: pill
        return (
          <span
            key={`${w.word}_${w.startSec}_${idx}`}
            style={{
              fontSize,
              fontWeight: 800,
              letterSpacing: "-0.02em",
              lineHeight: 1.12,
              color: isActive ? COLORS.white : "rgba(247, 247, 245, 0.86)",
              backgroundColor: isActive ? accentColor : "rgba(11, 12, 16, 0.78)",
              padding: `${Math.round(fontSize * 0.14)}px ${Math.round(fontSize * 0.36)}px`,
              borderRadius: Math.round(fontSize * 0.24),
              transform: `scale(${scale})`,
              boxShadow: isActive
                ? `0 10px 28px ${accentColor}77`
                : "0 6px 18px rgba(0, 0, 0, 0.5)",
              border: isActive
                ? "1px solid rgba(255, 255, 255, 0.24)"
                : "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            {w.word}
          </span>
        );
      })}
    </div>
  );
};
