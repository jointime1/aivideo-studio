import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Audio, Video } from "@remotion/media";
import { COLORS, FONTS } from "../theme";

export interface HeroIntroProps {
  eyebrow: string;
  titleLine1: string;
  titleAccent: string;
  subtitle: string;
  metaLeft: string;
  metaRight: string;
  footerText?: string;
  bgVideo?: string;
  musicFile?: string;
  withSfx?: boolean;
}

/**
 * Pro Studio v2 Hero Intro:
 * Full-bleed Blender 5.3 EEVEE Next PBR 3D render + editorial Swiss typography +
 * dark-tech ambient synth swell + whoosh SFX.
 */
export const HeroIntro3D: React.FC<HeroIntroProps> = ({
  eyebrow,
  titleLine1,
  titleAccent,
  subtitle,
  metaLeft,
  metaRight,
  footerText = "IT ХОЗЯЕВА // T.ME/STRDUB · ITHOZYAEVA.RU",
  bgVideo = "blender_hero_3d.mp4",
  musicFile = "ambient_bed.wav",
  withSfx = true,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const tagIn = spring({ frame: frame - 4, fps, config: { damping: 20, stiffness: 140 } });
  const line1In = spring({ frame: frame - 10, fps, config: { damping: 18, stiffness: 110 } });
  const accentIn = spring({ frame: frame - 18, fps, config: { damping: 18, stiffness: 115 } });
  const subIn = spring({ frame: frame - 28, fps, config: { damping: 20, stiffness: 100 } });

  const fadeOut = interpolate(
    frame,
    [durationInFrames - 16, durationInFrames - 1],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const bgScale = interpolate(frame, [0, durationInFrames], [1.02, 1.09], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const musicVol = interpolate(
    frame,
    [0, 12, durationInFrames - 24, durationInFrames - 1],
    [0.34, 0.42, 0.36, 0.0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const barWidth = interpolate(accentIn, [0, 1], [0, 100]);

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
      {withSfx && <Audio src="https://remotion.media/whoosh.wav" volume={0.35} />}
      {musicFile && <Audio src={staticFile(musicFile)} volume={musicVol} trimBefore={423} />}

      {/* Blender 5.3 PBR 3D Hero Loop shifted slightly right for editorial balance */}
      <AbsoluteFill style={{ transform: `scale(${bgScale}) translateX(8%)` }}>
        <Video
          src={staticFile(bgVideo)}
          muted
          loop
          objectFit="cover"
          style={{ width: "100%", height: "100%", opacity: 0.88 }}
        />
      </AbsoluteFill>

      {/* Directional obsidian editorial gradient so typography pops with 100% contrast */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(95deg, rgba(11,12,16,0.95) 0%, rgba(11,12,16,0.78) 48%, rgba(11,12,16,0.12) 100%)",
        }}
      />

      {/* Subtle architectural Swiss grid */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "96px 96px",
        }}
      />

      <AbsoluteFill
        style={{
          padding: "84px 96px",
          justifyContent: "space-between",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontFamily: FONTS.mono,
            fontSize: 18,
            letterSpacing: "0.08em",
            color: COLORS.muted,
            borderBottom: `1px solid ${COLORS.border}`,
            paddingBottom: 20,
            opacity: tagIn,
          }}
        >
          <span>{metaLeft}</span>
          <span style={{ color: COLORS.accent }}>{metaRight}</span>
        </div>

        <div style={{ maxWidth: 980, marginTop: -24 }}>
          <div
            style={{
              fontFamily: FONTS.mono,
              fontSize: 22,
              color: COLORS.accent,
              letterSpacing: "0.06em",
              marginBottom: 22,
              opacity: tagIn,
              transform: `translateY(${interpolate(tagIn, [0, 1], [18, 0])}px)`,
            }}
          >
            {eyebrow}
          </div>

          <div
            style={{
              fontSize: 78,
              fontWeight: 800,
              lineHeight: 1.06,
              letterSpacing: "-0.03em",
              opacity: line1In,
              transform: `translateY(${interpolate(line1In, [0, 1], [34, 0])}px)`,
            }}
          >
            {titleLine1}
          </div>

          <div
            style={{
              marginTop: 14,
              display: "inline-block",
              position: "relative",
              padding: "6px 20px 10px 20px",
              opacity: accentIn,
              transform: `translateY(${interpolate(accentIn, [0, 1], [28, 0])}px)`,
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                width: `${barWidth}%`,
                backgroundColor: COLORS.accent,
                borderRadius: 4,
              }}
            />
            <span
              style={{
                position: "relative",
                fontSize: 76,
                fontWeight: 800,
                lineHeight: 1.06,
                letterSpacing: "-0.03em",
                color: COLORS.white,
              }}
            >
              {titleAccent}
            </span>
          </div>

          <div
            style={{
              marginTop: 34,
              fontSize: 28,
              lineHeight: 1.42,
              color: "#D0D4E0",
              maxWidth: 760,
              fontWeight: 400,
              opacity: subIn,
              transform: `translateY(${interpolate(subIn, [0, 1], [20, 0])}px)`,
            }}
          >
            {subtitle}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            fontFamily: FONTS.mono,
            fontSize: 16,
            color: COLORS.muted,
          }}
        >
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: 99,
              backgroundColor: COLORS.accent,
              boxShadow: `0 0 14px ${COLORS.accent}`,
            }}
          />
          <span>{footerText}</span>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
