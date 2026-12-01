import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Video, Audio } from "@remotion/media";
import { COLORS, FONTS } from "../theme";

export interface BlenderOutroProps {
  tag: string;
  headline: string;
  bullets: string[];
  cta: string;
  videoFile?: string;
  withSfx?: boolean;
}

/**
 * Composites a headless Blender 5.3 EEVEE Next 3D render as a full-bleed
 * background plate with Swiss editorial kinetic typography.
 */
export const BlenderHeroOutro: React.FC<BlenderOutroProps> = ({
  tag,
  headline,
  bullets,
  cta,
  videoFile = "blender_hero_3d.mp4",
  withSfx = true,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const cardIn = spring({ frame: frame - 6, fps, config: { damping: 18, stiffness: 110 } });
  const out = interpolate(
    frame,
    [durationInFrames - 18, durationInFrames - 1],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const musicVol = interpolate(
    frame,
    [0, 16, durationInFrames - 22, durationInFrames - 1],
    [0.0, 0.38, 0.36, 0.0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.obsidian,
        color: COLORS.white,
        fontFamily: FONTS.sans,
        opacity: out,
        overflow: "hidden",
      }}
    >
      {withSfx && <Audio src="https://remotion.media/whoosh.wav" volume={0.28} />}
      <Audio src={staticFile("ambient_bed.wav")} volume={musicVol} />

      {/* Blender 5.3 EEVEE Next 3D PBR Render */}
      <AbsoluteFill style={{ transform: "scale(1.04)" }}>
        <Video
          src={staticFile(videoFile)}
          muted
          objectFit="cover"
          style={{ width: "100%", height: "100%", opacity: 0.72 }}
        />
      </AbsoluteFill>

      {/* Left-to-right editorial vignette for crisp legibility */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(90deg, rgba(11,12,16,0.92) 0%, rgba(11,12,16,0.72) 52%, rgba(11,12,16,0.22) 100%)",
        }}
      />

      <AbsoluteFill style={{ padding: "88px 100px", justifyContent: "space-between" }}>
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 20,
            color: COLORS.accent,
            letterSpacing: "0.08em",
            opacity: cardIn,
          }}
        >
          {tag}
        </div>

        <div style={{ maxWidth: 920 }}>
          <div
            style={{
              fontSize: 68,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              marginBottom: 38,
              opacity: cardIn,
              transform: `translateY(${interpolate(cardIn, [0, 1], [28, 0])}px)`,
            }}
          >
            {headline}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {bullets.map((b, i) => {
              const itemIn = spring({
                frame: frame - (14 + i * 8),
                fps,
                config: { damping: 18, stiffness: 120 },
              });
              return (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 18,
                    fontSize: 28,
                    color: "#E4E7F0",
                    opacity: itemIn,
                    transform: `translateX(${interpolate(itemIn, [0, 1], [-24, 0])}px)`,
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 18,
                      fontWeight: 700,
                      color: COLORS.accent,
                      minWidth: 36,
                    }}
                  >
                    0{i + 1}
                  </span>
                  <span>{b}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 16,
            padding: "16px 26px",
            backgroundColor: COLORS.accent,
            borderRadius: 6,
            alignSelf: "flex-start",
            fontFamily: FONTS.mono,
            fontSize: 20,
            fontWeight: 700,
            letterSpacing: "0.04em",
            opacity: cardIn,
          }}
        >
          <span>{cta}</span>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
