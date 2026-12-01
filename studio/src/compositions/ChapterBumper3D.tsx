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

export interface ChapterBumperProps {
  chapterNum: string;
  tag: string;
  title: string;
  subtitle: string;
  bgVideo?: string;
  withSfx?: boolean;
}

/**
 * Pro Studio v2 Chapter Bumper:
 * Uses Blender 5.3 PBR 3D Corridor fly-through + kinetic Swiss typography + light sweep + whip SFX.
 */
export const ChapterBumper3D: React.FC<ChapterBumperProps> = ({
  chapterNum,
  tag,
  title,
  subtitle,
  bgVideo = "blender_corridor_3d.mp4",
  withSfx = true,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enter = spring({ frame: frame - 3, fps, config: { damping: 18, stiffness: 130 } });
  const textIn = spring({ frame: frame - 10, fps, config: { damping: 20, stiffness: 120 } });
  const subIn = spring({ frame: frame - 18, fps, config: { damping: 20, stiffness: 110 } });

  const out = interpolate(
    frame,
    [durationInFrames - 14, durationInFrames - 1],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const sweepX = interpolate(frame, [0, 32], [-120, 140], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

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
      {withSfx && <Audio src="https://remotion.media/whip.wav" volume={0.30} />}

      {/* Blender 5.3 PBR Architectural Corridor */}
      <AbsoluteFill>
        <Video
          src={staticFile(bgVideo)}
          muted
          loop
          objectFit="cover"
          style={{ width: "100%", height: "100%", opacity: 0.85 }}
        />
      </AbsoluteFill>

      {/* Editorial readability gradient */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(92deg, rgba(11,12,16,0.92) 0%, rgba(11,12,16,0.72) 52%, rgba(11,12,16,0.15) 100%)",
        }}
      />

      {/* Orange light sweep */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(110deg, transparent ${sweepX - 25}%, rgba(230,64,2,0.18) ${sweepX}%, transparent ${sweepX + 25}%)`,
        }}
      />

      <AbsoluteFill style={{ padding: "96px 104px", justifyContent: "center" }}>
        <div
          style={{
            position: "absolute",
            top: 64,
            left: 96,
            fontFamily: FONTS.mono,
            fontSize: 190,
            fontWeight: 700,
            color: "rgba(255,255,255,0.06)",
            lineHeight: 1,
            transform: `translateX(${interpolate(enter, [0, 1], [-40, 0])}px)`,
          }}
        >
          {chapterNum}
        </div>

        <div style={{ maxWidth: 960, position: "relative" }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 14,
              fontFamily: FONTS.mono,
              fontSize: 22,
              color: COLORS.accent,
              letterSpacing: "0.08em",
              marginBottom: 24,
              opacity: enter,
              transform: `translateY(${interpolate(enter, [0, 1], [16, 0])}px)`,
            }}
          >
            <span
              style={{
                backgroundColor: COLORS.accent,
                color: COLORS.white,
                padding: "4px 12px",
                borderRadius: 4,
                fontWeight: 700,
              }}
            >
              {chapterNum}
            </span>
            <span>{tag}</span>
          </div>

          <div
            style={{
              fontSize: 76,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              opacity: textIn,
              transform: `translateY(${interpolate(textIn, [0, 1], [32, 0])}px)`,
            }}
          >
            {title}
          </div>

          <div
            style={{
              marginTop: 26,
              width: `${interpolate(subIn, [0, 1], [0, 120])}px`,
              height: 4,
              backgroundColor: COLORS.accent,
              borderRadius: 2,
            }}
          />

          <div
            style={{
              marginTop: 24,
              fontSize: 28,
              color: "#D0D4E0",
              lineHeight: 1.4,
              maxWidth: 740,
              opacity: subIn,
              transform: `translateY(${interpolate(subIn, [0, 1], [18, 0])}px)`,
            }}
          >
            {subtitle}
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
