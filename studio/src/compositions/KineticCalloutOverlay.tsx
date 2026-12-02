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
import { COLORS, FONTS } from "../theme";

export interface KineticCalloutProps {
  kicker: string;
  bigNumber: string;
  caption: string;
  position?: "top-right" | "bottom-right" | "bottom-left";
  withSfx?: boolean;
}

/**
 * Transparent ProRes 4444 alpha pattern-interrupt stat/quote callout card.
 * Pops in cleanly over live slides/speech (L-cut style) to keep YouTube retention high.
 */
export const KineticCalloutOverlay: React.FC<KineticCalloutProps> = ({
  kicker,
  bigNumber,
  caption,
  position = "bottom-right",
  withSfx = true,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const enter = spring({ frame: frame - 2, fps, config: { damping: 14, stiffness: 155 } });
  const exit = spring({
    frame: frame - (durationInFrames - 18),
    fps,
    config: { damping: 18, stiffness: 140 },
  });
  const p = Math.max(0, Math.min(1, enter - exit));

  const posStyle: React.CSSProperties =
    position === "top-right"
      ? { top: 48, right: 52 }
      : position === "bottom-left"
        ? { bottom: 52, left: 52 }
        : { bottom: 52, right: 52 };

  return (
    <AbsoluteFill style={{ backgroundColor: "transparent", pointerEvents: "none" }}>
      {withSfx && <Audio src={staticFile("sfx/ding.wav")} volume={0.22} />}

      <div
        style={{
          position: "absolute",
          ...posStyle,
          opacity: p,
          transform: `translateY(${interpolate(p, [0, 1], [32, 0])}px) scale(${interpolate(p, [0, 1], [0.92, 1])})`,
          backgroundColor: "rgba(11, 12, 16, 0.94)",
          border: `1.5px solid rgba(230, 64, 2, 0.78)`,
          borderRadius: 14,
          padding: "22px 30px",
          minWidth: 380,
          maxWidth: 540,
          boxShadow: "0 22px 54px rgba(0, 0, 0, 0.52), 0 0 28px rgba(230, 64, 2, 0.24)",
          fontFamily: FONTS.sans,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontFamily: FONTS.mono,
            fontSize: 14,
            fontWeight: 600,
            letterSpacing: "0.08em",
            color: COLORS.accent,
            marginBottom: 8,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 99,
              backgroundColor: COLORS.accent,
              boxShadow: `0 0 10px ${COLORS.accent}`,
            }}
          />
          <span>{kicker}</span>
        </div>

        <div
          style={{
            fontSize: 48,
            fontWeight: 800,
            lineHeight: 1.05,
            letterSpacing: "-0.03em",
            color: COLORS.white,
          }}
        >
          {bigNumber}
        </div>

        <div
          style={{
            marginTop: 8,
            fontSize: 19,
            lineHeight: 1.35,
            color: "#C4CAD8",
            fontWeight: 400,
          }}
        >
          {caption}
        </div>
      </div>
    </AbsoluteFill>
  );
};
