import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { COLORS, FONTS } from "../theme";

/**
 * Pixel-perfect 1920x1080 YouTube Thumbnail (Variant B — Swiss Editorial + Blender 5.3 PBR).
 * Guaranteed 100% crisp Cyrillic typography + massive mobile-readable CTR contrast.
 */
export const ThumbnailSwissPBR: React.FC = () => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.obsidian,
        fontFamily: FONTS.sans,
        color: COLORS.white,
        overflow: "hidden",
      }}
    >
      {/* Blender 5.3 PBR Hero Still shifted right */}
      <AbsoluteFill style={{ transform: "scale(1.14) translateX(14%)" }}>
        <Img
          src={staticFile("blender_thumb_bg.png")}
          style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.92 }}
        />
      </AbsoluteFill>

      {/* Deep obsidian directional vignette for massive text contrast */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(95deg, rgba(8,9,13,0.97) 0%, rgba(8,9,13,0.88) 48%, rgba(8,9,13,0.18) 100%)",
        }}
      />

      {/* Subtle architectural Swiss grid */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)",
          backgroundSize: "80px 80px",
        }}
      />

      {/* Orange ambient glow bottom-left */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 22% 78%, rgba(230, 64, 2, 0.25) 0%, rgba(8,9,13,0) 52%)",
        }}
      />

      {/* Main High-CTR Layout */}
      <AbsoluteFill style={{ padding: "76px 88px", justifyContent: "space-between" }}>
        {/* Top brand pill */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 14,
              backgroundColor: "rgba(255,255,255,0.07)",
              border: "1.5px solid rgba(255,255,255,0.16)",
              borderRadius: 10,
              padding: "12px 24px",
              fontFamily: FONTS.mono,
              fontSize: 28,
              fontWeight: 700,
              letterSpacing: "0.08em",
            }}
          >
            <span
              style={{
                width: 14,
                height: 14,
                borderRadius: 99,
                backgroundColor: COLORS.accent,
                boxShadow: `0 0 18px ${COLORS.accent}`,
              }}
            />
            <span>IT ХОЗЯЕВА</span>
          </div>

          <div
            style={{
              backgroundColor: "rgba(11,12,16,0.82)",
              border: `2px solid ${COLORS.accent}`,
              borderRadius: 12,
              padding: "12px 26px",
              fontFamily: FONTS.mono,
              fontSize: 28,
              fontWeight: 700,
              color: COLORS.white,
              boxShadow: "0 12px 36px rgba(0,0,0,0.6)",
            }}
          >
            53 МИН · РЕАЛЬНЫЕ ЦИФРЫ
          </div>
        </div>

        {/* Center massive punchy headline */}
        <div style={{ maxWidth: 1180 }}>
          <div
            style={{
              fontSize: 132,
              fontWeight: 800,
              lineHeight: 0.98,
              letterSpacing: "-0.04em",
              color: COLORS.white,
              textShadow: "0 12px 40px rgba(0,0,0,0.65)",
            }}
          >
            СКОЛЬКО СТОИТ
          </div>

          <div
            style={{
              marginTop: 18,
              display: "inline-block",
              backgroundColor: COLORS.accent,
              padding: "10px 30px 18px 30px",
              borderRadius: 12,
              boxShadow: "0 20px 60px rgba(230, 64, 2, 0.48)",
            }}
          >
            <span
              style={{
                fontSize: 132,
                fontWeight: 800,
                lineHeight: 0.98,
                letterSpacing: "-0.04em",
                color: COLORS.white,
              }}
            >
              AI-АГЕНТ?
            </span>
          </div>

          {/* High-contrast cost collapse bar */}
          <div
            style={{
              marginTop: 44,
              display: "flex",
              alignItems: "center",
              gap: 28,
            }}
          >
            <div
              style={{
                backgroundColor: "rgba(255,255,255,0.08)",
                border: "1.5px solid rgba(255,255,255,0.16)",
                borderRadius: 14,
                padding: "18px 30px",
                display: "flex",
                alignItems: "baseline",
                gap: 18,
              }}
            >
              <span
                style={{
                  fontSize: 54,
                  fontWeight: 800,
                  color: "#9AA0B2",
                  textDecoration: "line-through",
                  textDecorationColor: COLORS.accent,
                  textDecorationThickness: 6,
                }}
              >
                1,5 МЛН ₽
              </span>
              <span style={{ fontSize: 52, fontWeight: 800, color: COLORS.accent }}>→</span>
              <span style={{ fontSize: 64, fontWeight: 800, color: COLORS.white }}>
                70 ТЫС ₽
              </span>
            </div>

            <div
              style={{
                backgroundColor: "#F7F7F5",
                color: "#0B0C10",
                borderRadius: 14,
                padding: "20px 32px",
                fontSize: 58,
                fontWeight: 800,
                letterSpacing: "-0.03em",
                boxShadow: "0 16px 42px rgba(0,0,0,0.55)",
              }}
            >
              −23×
            </div>
          </div>
        </div>

        {/* Bottom hook teaser */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 20,
            fontFamily: FONTS.mono,
            fontSize: 28,
            color: "#D4D8E4",
            fontWeight: 600,
          }}
        >
          <span style={{ color: COLORS.accent }}>//</span>
          <span>ТОКЕНЫ · КЕШ · МАРШРУТИЗАЦИЯ · СВОЁ ЖЕЛЕЗО · КЕЙСЫ</span>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
