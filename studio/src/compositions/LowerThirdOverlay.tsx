import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { COLORS, FONTS } from "../theme";

export interface LowerThirdProps {
  kicker: string;
  headline: string;
  subline?: string;
}

/**
 * Transparent overlay composition (render as ProRes 4444 .mov or VP9 .webm)
 * to composite cleanly over live Zoom / slide footage via FFmpeg.
 */
export const LowerThirdOverlay: React.FC<LowerThirdProps> = ({
  kicker,
  headline,
  subline,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enter = spring({ frame: frame - 2, fps, config: { damping: 18, stiffness: 150 } });
  const exit = spring({
    frame: frame - (durationInFrames - 18),
    fps,
    config: { damping: 20, stiffness: 140 },
  });

  const progress = Math.max(0, Math.min(1, enter - exit));
  const translateX = interpolate(progress, [0, 1], [-80, 0]);

  return (
    <AbsoluteFill style={{ backgroundColor: "transparent", pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: 56,
          bottom: 52,
          opacity: progress,
          transform: `translateX(${translateX}px)`,
          display: "flex",
          alignItems: "stretch",
          borderRadius: 10,
          overflow: "hidden",
          boxShadow: "0 18px 48px rgba(0, 0, 0, 0.45)",
          border: "1px solid rgba(255, 255, 255, 0.14)",
        }}
      >
        {/* Signal orange vertical accent stripe */}
        <div style={{ width: 7, backgroundColor: COLORS.accent }} />

        <div
          style={{
            backgroundColor: "rgba(11, 12, 16, 0.90)",
            padding: "18px 28px",
            minWidth: 420,
            maxWidth: 780,
          }}
        >
          <div
            style={{
              fontFamily: FONTS.mono,
              fontSize: 15,
              fontWeight: 600,
              letterSpacing: "0.08em",
              color: COLORS.accent,
              marginBottom: 6,
            }}
          >
            {kicker}
          </div>
          <div
            style={{
              fontFamily: FONTS.sans,
              fontSize: 28,
              fontWeight: 700,
              color: COLORS.white,
              lineHeight: 1.2,
            }}
          >
            {headline}
          </div>
          {subline && (
            <div
              style={{
                fontFamily: FONTS.sans,
                fontSize: 18,
                fontWeight: 400,
                color: "#B8BECD",
                marginTop: 5,
              }}
            >
              {subline}
            </div>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};
