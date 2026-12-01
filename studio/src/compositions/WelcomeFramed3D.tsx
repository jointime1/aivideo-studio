import React from "react";
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Video, Audio } from "@remotion/media";
import { COLORS, FONTS } from "../theme";

export interface WordCue {
  word: string;
  start: number;
  end: number;
}

export interface WelcomeFramedProps {
  videoFile?: string;
  bgVideo?: string;
  musicFile?: string;
  brandTag?: string;
  topRightTag?: string;
  ctaText?: string;
  ctaSub?: string;
  words?: WordCue[];
}

// Default word-level cues aligned to welcome_clean_v2.mp4 (trimmed by 0.45s from raw)
const DEFAULT_WORDS: WordCue[] = [
  { word: "Всем", start: 0.0, end: 0.43 },
  { word: "привет!", start: 0.43, end: 0.75 },
  { word: "На", start: 1.03, end: 1.25 },
  { word: "связи", start: 1.25, end: 1.65 },
  { word: "создатели", start: 1.65, end: 2.21 },
  { word: "сообщества", start: 2.21, end: 2.77 },
  { word: "IT-Хозяева.", start: 2.77, end: 3.45 },
  { word: "У нас", start: 3.73, end: 4.37 },
  { word: "вот такие", start: 4.37, end: 4.85 },
  { word: "классные", start: 4.85, end: 5.39 },
  { word: "встречи", start: 5.39, end: 5.79 },
  { word: "проходят", start: 5.79, end: 6.33 },
  { word: "каждую", start: 6.33, end: 7.63 },
  { word: "неделю.", start: 7.63, end: 8.07 },
  { word: "Если тебе", start: 8.33, end: 8.71 },
  { word: "понравилось,", start: 8.71, end: 9.39 },
  { word: "присоединяйся,", start: 9.61, end: 10.59 },
  { word: "ссылочка", start: 10.71, end: 11.05 },
  { word: "внизу.", start: 11.05, end: 11.47 },
  { word: "А тебе", start: 12.09, end: 12.85 },
  { word: "приятного", start: 12.85, end: 13.29 },
  { word: "просмотра!", start: 13.29, end: 13.85 },
];

// Group words into 3-word kinetic caption phrases
function getActivePhrase(words: WordCue[], t: number): { items: WordCue[]; activeIdx: number } | null {
  const chunkSize = 3;
  for (let i = 0; i < words.length; i += chunkSize) {
    const chunk = words.slice(i, i + chunkSize);
    const s = chunk[0].start;
    const e = chunk[chunk.length - 1].end + 0.18;
    if (t >= s && t <= e) {
      let activeIdx = chunk.length - 1;
      for (let j = 0; j < chunk.length; j++) {
        if (t <= chunk[j].end + 0.04) {
          activeIdx = j;
          break;
        }
      }
      return { items: chunk, activeIdx };
    }
  }
  return null;
}

/**
 * Pro Studio v2 Welcome Scene:
 * - Blender 5.3 PBR 3D ambient backdrop (blurred + obsidian graded)
 * - Centered color-graded face frame (zero right black bar) with subtle zoom-in
 * - Real-time kinetic word-highlighted Russian captions
 * - Timed IT Хозяева badge + Telegram/site CTA pill + auto-ducked dark-tech synth bed
 */
export const WelcomeFramed3D: React.FC<WelcomeFramedProps> = ({
  videoFile = "welcome_clean_v2.mp4",
  bgVideo = "blender_hero_3d.mp4",
  musicFile = "ambient_bed.wav",
  brandTag = "// IT ХОЗЯЕВА · ITHOZYAEVA.RU",
  topRightTag = "TG: T.ME/STRDUB · ЕЖЕНЕДЕЛЬНЫЕ ВСТРЕЧИ",
  ctaText = "t.me/strdub · ithozyaeva.ru",
  ctaSub = "ССЫЛКИ В ОПИСАНИИ ↓",
  words = DEFAULT_WORDS,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  const frameIn = spring({ frame, fps, config: { damping: 18, stiffness: 120 } });
  const fadeOut = interpolate(
    frame,
    [durationInFrames - 10, durationInFrames - 1],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // Smooth studio push-in on face
  const videoZoom = interpolate(frame, [0, durationInFrames], [1.0, 1.06], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Badge 1: IT Хозяева (1.1s..4.3s)
  const b1In = spring({ frame: frame - Math.round(1.1 * fps), fps, config: { damping: 16, stiffness: 140 } });
  const b1Out = spring({ frame: frame - Math.round(4.3 * fps), fps, config: { damping: 20, stiffness: 130 } });
  const b1 = Math.max(0, Math.min(1, b1In - b1Out));

  // Badge 2: Telegram/Site CTA pill (8.3s..12.2s)
  const ctaIn = spring({ frame: frame - Math.round(8.3 * fps), fps, config: { damping: 14, stiffness: 135 } });
  const ctaOut = spring({ frame: frame - Math.round(12.2 * fps), fps, config: { damping: 20, stiffness: 130 } });
  const cta = Math.max(0, Math.min(1, ctaIn - ctaOut));

  const cardScale = interpolate(frameIn, [0, 1], [0.94, 1]);
  const phrase = getActivePhrase(words, t);

  // Subtle auto-ducked ambient synth volume: gentle -22dB under voice, slight swell into intro
  const musicVol = interpolate(
    frame,
    [0, 18, durationInFrames - 30, durationInFrames - 1],
    [0.0, 0.14, 0.16, 0.34],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.obsidian,
        fontFamily: FONTS.sans,
        color: COLORS.white,
        opacity: fadeOut,
        overflow: "hidden",
      }}
    >
      {/* Subtle auto-ducked dark-tech ambient synth bed */}
      {musicFile && <Audio src={staticFile(musicFile)} volume={musicVol} />}

      {/* Blender 5.3 PBR 3D Studio Backdrop (looped, softly defocused for cinema depth) */}
      <AbsoluteFill style={{ transform: "scale(1.12)", filter: "blur(10px) brightness(0.45)" }}>
        <Video
          src={staticFile(bgVideo)}
          muted
          loop
          objectFit="cover"
          style={{ width: "100%", height: "100%" }}
        />
      </AbsoluteFill>

      {/* Architectural grid + ambient brand glow */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 62% 66% at 50% 50%, rgba(230, 64, 2, 0.24) 0%, rgba(11, 12, 16, 0.72) 72%)",
        }}
      />

      {/* Top Swiss HUD bar */}
      <div
        style={{
          position: "absolute",
          top: 26,
          left: 64,
          right: 64,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontFamily: FONTS.mono,
          fontSize: 16,
          letterSpacing: "0.08em",
          color: COLORS.muted,
          opacity: frameIn,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 9,
              height: 9,
              borderRadius: 99,
              backgroundColor: COLORS.accent,
              boxShadow: `0 0 12px ${COLORS.accent}`,
            }}
          />
          <span style={{ color: COLORS.white, fontWeight: 700 }}>{brandTag}</span>
        </div>
        <span>{topRightTag}</span>
      </div>

      {/* Centered studio video card */}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingTop: 10 }}>
        <div
          style={{
            width: 1140,
            height: 892,
            borderRadius: 22,
            overflow: "hidden",
            position: "relative",
            transform: `scale(${cardScale})`,
            border: "2px solid rgba(230, 64, 2, 0.78)",
            boxShadow:
              "0 34px 96px rgba(0, 0, 0, 0.8), 0 0 54px rgba(230, 64, 2, 0.25)",
            backgroundColor: "#000",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "100%",
              transform: `scale(${videoZoom})`,
              transformOrigin: "50% 42%",
            }}
          >
            <Video
              src={staticFile(videoFile)}
              objectFit="cover"
              style={{ width: "100%", height: "100%" }}
            />
          </div>

          {/* Smooth bottom gradient for crisp kinetic captions */}
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 230,
              background:
                "linear-gradient(180deg, rgba(11,12,16,0) 0%, rgba(11,12,16,0.86) 100%)",
              pointerEvents: "none",
            }}
          />

          {/* Top-left REC badge */}
          <div
            style={{
              position: "absolute",
              top: 18,
              left: 22,
              fontFamily: FONTS.mono,
              fontSize: 13,
              letterSpacing: "0.1em",
              color: "rgba(255,255,255,0.78)",
              backgroundColor: "rgba(11,12,16,0.58)",
              padding: "6px 11px",
              borderRadius: 6,
              border: "1px solid rgba(255,255,255,0.14)",
            }}
          >
            REC ● HOST
          </div>

          {/* Timed Community Badge (top-right inside frame so captions at bottom stay completely clear!) */}
          {b1 > 0.01 && (
            <div
              style={{
                position: "absolute",
                right: 24,
                top: 20,
                opacity: b1,
                transform: `translateY(${interpolate(b1, [0, 1], [-16, 0])}px)`,
                display: "flex",
                alignItems: "stretch",
                borderRadius: 10,
                overflow: "hidden",
                border: "1px solid rgba(255,255,255,0.16)",
                boxShadow: "0 14px 36px rgba(0,0,0,0.55)",
              }}
            >
              <div style={{ width: 6, backgroundColor: COLORS.accent }} />
              <div style={{ backgroundColor: "rgba(11,12,16,0.90)", padding: "12px 20px" }}>
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 13,
                    color: COLORS.accent,
                    letterSpacing: "0.08em",
                    marginBottom: 2,
                  }}
                >
                  // СООБЩЕСТВО
                </div>
                <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.02em" }}>
                  IT Хозяева
                </div>
              </div>
            </div>
          )}

          {/* Timed Telegram + Site CTA Pill (top-right inside frame during 8.3s..12.2s) */}
          {cta > 0.01 && (
            <div
              style={{
                position: "absolute",
                right: 24,
                top: 20,
                opacity: cta,
                transform: `translateY(${interpolate(cta, [0, 1], [-18, 0])}px) scale(${interpolate(cta, [0, 1], [0.95, 1])})`,
                display: "flex",
                alignItems: "center",
                gap: 14,
                backgroundColor: "rgba(11, 12, 16, 0.94)",
                border: `2px solid ${COLORS.accent}`,
                borderRadius: 12,
                padding: "12px 20px",
                boxShadow: `0 16px 40px rgba(0,0,0,0.6), 0 0 24px rgba(230,64,2,0.35)`,
                whiteSpace: "nowrap",
              }}
            >
              <div
                style={{
                  backgroundColor: COLORS.accent,
                  color: COLORS.white,
                  fontFamily: FONTS.mono,
                  fontWeight: 700,
                  fontSize: 13,
                  padding: "6px 10px",
                  borderRadius: 6,
                  letterSpacing: "0.06em",
                }}
              >
                JOIN
              </div>
              <div>
                <div style={{ fontSize: 21, fontWeight: 800, color: COLORS.white, lineHeight: 1.15 }}>
                  {ctaText}
                </div>
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 12,
                    color: COLORS.accent,
                    marginTop: 2,
                    letterSpacing: "0.06em",
                  }}
                >
                  {ctaSub}
                </div>
              </div>
            </div>
          )}

          {/* Real-time Kinetic Word-Highlighted Russian Subtitles */}
          {phrase && (
            <div
              style={{
                position: "absolute",
                left: 36,
                right: 36,
                bottom: 34,
                display: "flex",
                justifyContent: "center",
                gap: 14,
                flexWrap: "wrap",
              }}
            >
              {phrase.items.map((w, idx) => {
                const isActive = idx === phrase.activeIdx;
                return (
                  <span
                    key={`${w.word}_${idx}`}
                    style={{
                      fontSize: 44,
                      fontWeight: 800,
                      letterSpacing: "-0.02em",
                      color: isActive ? COLORS.white : "rgba(247,247,245,0.82)",
                      backgroundColor: isActive ? COLORS.accent : "rgba(11,12,16,0.72)",
                      padding: "6px 16px",
                      borderRadius: 10,
                      transform: isActive ? "scale(1.06)" : "scale(1)",
                      boxShadow: isActive
                        ? "0 8px 24px rgba(230,64,2,0.45)"
                        : "0 6px 16px rgba(0,0,0,0.45)",
                    }}
                  >
                    {w.word}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </AbsoluteFill>

      <Sequence from={Math.round(8.3 * fps)}>
        <Audio src="https://remotion.media/ding.wav" volume={0.22} />
      </Sequence>
    </AbsoluteFill>
  );
};
