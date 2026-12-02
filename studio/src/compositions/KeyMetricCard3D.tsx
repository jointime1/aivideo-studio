import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Audio } from "@remotion/media";
import { Scene3D } from "../components/Scene3D";
import { COLORS, FONTS } from "../theme";

export interface KeyMetricProps {
  tag: string;
  metricValue: string;
  metricLabel: string;
  explanation: string;
  variant?: "glb" | "matrix" | "monolith" | "orbit";
  withSfx?: boolean;
}

export const KeyMetricCard3D: React.FC<KeyMetricProps> = ({
  tag,
  metricValue,
  metricLabel,
  explanation,
  variant = "glb",
  withSfx = true,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const pop = spring({ frame: frame - 4, fps, config: { damping: 14, stiffness: 120 } });
  const detail = spring({ frame: frame - 16, fps, config: { damping: 18, stiffness: 110 } });
  const out = interpolate(
    frame,
    [durationInFrames - 14, durationInFrames - 1],
    [1, 0],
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
      {withSfx && <Audio src={staticFile("sfx/ding.wav")} volume={0.28} />}
      <Scene3D variant={variant} accent={COLORS.accent} offsetX={2.15} />

      <AbsoluteFill
        style={{
          padding: "96px 104px",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            maxWidth: 960,
            background: "rgba(18, 20, 28, 0.78)",
            border: `1px solid ${COLORS.border}`,
            borderLeft: `6px solid ${COLORS.accent}`,
            backdropFilter: "blur(18px)",
            padding: "56px 64px",
            borderRadius: 12,
            transform: `scale(${interpolate(pop, [0, 1], [0.92, 1])})`,
            opacity: pop,
          }}
        >
          <div
            style={{
              fontFamily: FONTS.mono,
              fontSize: 20,
              color: COLORS.accent,
              letterSpacing: "0.08em",
              marginBottom: 20,
            }}
          >
            {tag}
          </div>

          <div
            style={{
              fontSize: 116,
              fontWeight: 800,
              lineHeight: 1.0,
              letterSpacing: "-0.04em",
              color: COLORS.white,
            }}
          >
            {metricValue}
          </div>

          <div
            style={{
              marginTop: 18,
              fontSize: 38,
              fontWeight: 700,
              color: COLORS.white,
              opacity: detail,
              transform: `translateY(${interpolate(detail, [0, 1], [16, 0])}px)`,
            }}
          >
            {metricLabel}
          </div>

          <div
            style={{
              marginTop: 16,
              fontSize: 25,
              lineHeight: 1.45,
              color: "#B4BAC8",
              opacity: detail,
              transform: `translateY(${interpolate(detail, [0, 1], [16, 0])}px)`,
            }}
          >
            {explanation}
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
