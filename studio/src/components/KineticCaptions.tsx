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
  | "karaoke_underline"
  | "gilroy_word";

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
  /** Vertical position from top in percent (used by gilroy_word, default 58) */
  topPercent?: number;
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

interface ViralWordCue {
  text: string;
  startFrame: number;
  endFrame: number;
}

/**
 * Clean punctuation while preserving internal word hyphens (e.g. КОД-РЕВЬЮ, ВСЕ-ТАКИ),
 * decimal points between digits (e.g. 5.2), and %/₽ symbols.
 */
function stripPunctuationKeepHyphen(raw: string): string {
  // Replace dots not between digits
  let s = raw.replace(/(?<!\d)\.(?!\d)/g, "");
  // Remove standard punctuation and quotes/ellipses/em-dashes
  s = s.replace(/[,!?:;«»"'()[\]…—–]/g, "");
  // Remove leading/trailing standalone hyphens (keep internal hyphens!)
  s = s.replace(/^-+|-+$/g, "");
  return s.trim().toUpperCase();
}

/**
 * Word-by-word cues following exact speech timing:
 * - Strips punctuation (keeps internal hyphens)
 * - Uppercase
 * - Single-letter words and words shorter than 4 frames are glued to the next word
 * - Closes tiny gaps (<= 0.45s) seamlessly so words never blink or leave blank frames
 */
function buildViralWordCues(items: NormalizedWord[], fps: number): ViralWordCue[] {
  const cleaned = items
    .map((w) => ({
      text: stripPunctuationKeepHyphen(w.word),
      startFrame: Math.max(0, Math.round(w.startSec * fps)),
      endFrame: Math.max(1, Math.round(w.endSec * fps)),
    }))
    .filter((w) => w.text.length > 0);

  if (cleaned.length === 0) return [];

  const merged: ViralWordCue[] = [];
  let pendingTexts: string[] = [];
  let pendingStart = -1;

  for (let i = 0; i < cleaned.length; i++) {
    const cur = cleaned[i];
    const nextStart = i + 1 < cleaned.length ? cleaned[i + 1].startFrame : cur.endFrame;
    // Effective frame duration before next word or own end
    const effDur = Math.max(cur.endFrame - cur.startFrame, Math.min(nextStart - cur.startFrame, cur.endFrame - cur.startFrame));
    const isShort = cur.text.length <= 1 || effDur < 4;

    if (pendingStart === -1) {
      pendingStart = cur.startFrame;
    }
    pendingTexts.push(cur.text);

    // If short/1-letter AND there is a following word close enough (< 0.8s gap), glue to next word
    const gapToNext = i + 1 < cleaned.length ? cleaned[i + 1].startFrame - cur.endFrame : 999;
    if (isShort && i + 1 < cleaned.length && gapToNext < Math.round(0.8 * fps)) {
      continue;
    }

    // If last token is 1-letter/short and we already have a previous cue, glue to previous cue
    if (isShort && i === cleaned.length - 1 && merged.length > 0 && pendingTexts.length === 1) {
      merged[merged.length - 1].text = `${merged[merged.length - 1].text} ${pendingTexts[0]}`;
      merged[merged.length - 1].endFrame = Math.max(merged[merged.length - 1].endFrame, cur.endFrame);
    } else {
      merged.push({
        text: pendingTexts.join(" "),
        startFrame: pendingStart,
        endFrame: Math.max(pendingStart + 4, cur.endFrame),
      });
    }
    pendingTexts = [];
    pendingStart = -1;
  }

  // Close short inter-word gaps (<= 0.45s) so adjacent words transition cleanly with zero blank frames
  const maxBridgeFrames = Math.round(0.45 * fps);
  for (let i = 0; i < merged.length; i++) {
    if (i + 1 < merged.length) {
      const nextS = merged[i + 1].startFrame;
      if (nextS <= merged[i].startFrame) {
        merged[i + 1].startFrame = merged[i].startFrame + 2;
      }
      const gap = merged[i + 1].startFrame - merged[i].endFrame;
      if (gap <= maxBridgeFrames) {
        merged[i].endFrame = merged[i + 1].startFrame;
      } else {
        merged[i].endFrame = merged[i].endFrame + 4;
      }
    } else {
      merged[i].endFrame = merged[i].endFrame + 5;
    }
  }

  return merged;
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
  topPercent = 68,
  horizontalPadding = 36,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const normalized = useMemo(() => normalizeInputs(captions, words), [captions, words]);

  const viralCues = useMemo(
    () => (variant === "gilroy_word" ? buildViralWordCues(normalized, fps) : []),
    [variant, normalized, fps]
  );

  const pages = useMemo(() => {
    if (variant === "gilroy_word") return [];
    return buildPages(normalized, maxWordsPerPage, maxCharsPerPage, pauseBreakSec);
  }, [variant, normalized, maxWordsPerPage, maxCharsPerPage, pauseBreakSec]);

  if (variant === "gilroy_word") {
    const activeCue = viralCues.find((c) => frame >= c.startFrame && frame < c.endFrame);
    if (!activeCue) {
      return null;
    }

    // Frame 0: scale 115%, opacity 55% -> Frame 2+: scale 100%, opacity 100% (NO clip fade!)
    const localFrame = Math.max(0, frame - activeCue.startFrame);
    const scale = interpolate(localFrame, [0, 2], [1.15, 1.0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const opacity = interpolate(localFrame, [0, 2], [0.55, 1.0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });

    // Size 0.075 equivalent on 1080x1920 (~114px for <=12 chars), scaling down by 12 / len for >12 chars
    const len = activeCue.text.length;
    const basePx = 114;
    const dynamicSize = len > 12 ? Math.round((basePx * 12) / len) : basePx;
    const strokePx = Math.max(3, Math.round(dynamicSize * 0.055));

    return (
      <div
        style={{
          position: "absolute",
          top: `${topPercent}%`,
          left: 24,
          right: 24,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          transform: `translateY(-50%) scale(${scale})`,
          opacity,
          pointerEvents: "none",
        }}
      >
        <span
          style={{
            fontFamily: FONTS.caption,
            fontSize: dynamicSize,
            fontWeight: 800,
            fontStyle: "normal",
            textTransform: "uppercase",
            letterSpacing: "-0.015em",
            lineHeight: 1.05,
            whiteSpace: "nowrap",
            color: "#FFFFFF",
            WebkitTextStroke: `${strokePx}px rgba(10, 12, 18, 0.85)`,
            paintOrder: "stroke fill",
            textShadow: "0 8px 26px rgba(0, 0, 0, 0.72), 0 2px 8px rgba(0, 0, 0, 0.82)",
            padding: "0 12px",
          }}
        >
          {activeCue.text}
        </span>
      </div>
    );
  }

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
