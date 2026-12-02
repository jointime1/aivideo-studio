import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "../theme";
import { Sfx } from "./SoundKit";

/**
 * Wraps any cartoon scene to add subtle cinematic Ken Burns push-in
 * AND damped physical camera impact shake on key frames (stamps, explosions, twists!).
 */
export const CameraRig: React.FC<{
  zoomFrom?: number;
  zoomTo?: number;
  shakeAtFrames?: number[];
  shakeIntensity?: number;
  children: React.ReactNode;
}> = ({
  zoomFrom = 1.0,
  zoomTo = 1.035,
  shakeAtFrames = [],
  shakeIntensity = 12,
  children,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const zoom = interpolate(frame, [0, Math.max(1, durationInFrames)], [zoomFrom, zoomTo], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  let sx = 0;
  let sy = 0;
  let sRot = 0;
  for (const hitFrame of shakeAtFrames) {
    const dt = frame - hitFrame;
    if (dt >= 0 && dt < 16) {
      const decay = Math.exp(-dt * 0.28);
      sx += Math.sin(dt * 2.9) * shakeIntensity * decay;
      sy += Math.cos(dt * 3.7) * shakeIntensity * 0.75 * decay;
      sRot += Math.sin(dt * 2.4) * 1.4 * decay;
    }
  }

  return (
    <AbsoluteFill
      style={{
        transform: `translate(${sx}px, ${sy}px) scale(${zoom}) rotate(${sRot}deg)`,
        transformOrigin: "50% 45%",
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/**
 * Dynamic radial comic action speedlines for dramatic reveals & punchlines!
 */
export const ComicSpeedLines: React.FC<{
  color?: string;
  opacity?: number;
  rays?: number;
}> = ({ color = "#FFB703", opacity = 0.22, rays = 24 }) => {
  const frame = useCurrentFrame();
  const rot = frame * 0.65;

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        pointerEvents: "none",
        opacity,
        overflow: "hidden",
      }}
    >
      <svg
        width="1500"
        height="1500"
        viewBox="-750 -750 1500 1500"
        style={{ transform: `translateY(-110px) rotate(${rot}deg)` }}
      >
        {Array.from({ length: rays }).map((_, idx) => {
          const a = (idx / rays) * Math.PI * 2;
          const spread = (Math.PI / rays) * 0.42;
          const rIn = idx % 2 === 0 ? 220 : 280;
          const rOut = 740;
          const x1 = Math.cos(a - spread) * rOut;
          const y1 = Math.sin(a - spread) * rOut;
          const x2 = Math.cos(a + spread) * rOut;
          const y2 = Math.sin(a + spread) * rOut;
          const xm = Math.cos(a) * rIn;
          const ym = Math.sin(a) * rIn;
          return (
            <polygon
              key={idx}
              points={`${xm},${ym} ${x1},${y1} ${x2},${y2}`}
              fill={color}
            />
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

/**
 * Smooth rolling cartoon number counter (e.g., 0 -> $6 000, 10 -> 300).
 */
export const AnimatedCounter: React.FC<{
  from?: number;
  to: number;
  prefix?: string;
  suffix?: string;
  startFrame?: number;
  durationFrames?: number;
  label?: string;
  color?: string;
  x?: number;
  y?: number;
}> = ({
  from = 0,
  to,
  prefix = "",
  suffix = "",
  startFrame = 6,
  durationFrames = 36,
  label,
  color = COLORS.accent,
  x = 0,
  y = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({
    frame: Math.max(0, frame - startFrame),
    fps,
    config: { damping: 12, stiffness: 160 },
  });
  const progress = interpolate(
    frame,
    [startFrame, startFrame + Math.max(1, durationFrames)],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const eased = 1 - Math.pow(1 - progress, 3);
  const val = Math.round(from + (to - from) * eased);
  const formatted = val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");

  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        transform: `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${pop})`,
        backgroundColor: color,
        border: "6px solid #0B0C10",
        borderRadius: 28,
        padding: "22px 44px",
        boxShadow: "0 14px 0 #0B0C10, 0 28px 64px rgba(0,0,0,0.55)",
        textAlign: "center",
        color: "#FFF",
        fontFamily: FONTS.mono,
      }}
    >
      {label && (
        <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: "0.08em", marginBottom: 4, opacity: 0.92 }}>
          {label}
        </div>
      )}
      <div style={{ fontSize: 88, fontWeight: 900, fontVariantNumeric: "tabular-nums", lineHeight: 1.02 }}>
        {prefix}
        {formatted}
        {suffix}
      </div>
    </div>
  );
};

/**
 * Classic illustrated comic speech bubble with directional pointer tail.
 */
export const SpeechBubble: React.FC<{
  text: string;
  tailSide?: "left" | "right" | "bottom";
  bg?: string;
  color?: string;
  x?: number;
  y?: number;
  enterFrame?: number;
  withSfx?: boolean;
}> = ({
  text,
  tailSide = "bottom",
  bg = "#FFFDF7",
  color = "#111216",
  x = 0,
  y = 0,
  enterFrame = 6,
  withSfx = true,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < enterFrame) return null;

  const pop = spring({
    frame: frame - enterFrame,
    fps,
    config: { damping: 11, stiffness: 210, mass: 0.7 },
  });

  return (
    <>
      {withSfx && <Sfx name="pop_high" at={enterFrame} volume={0.22} />}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${pop})`,
          backgroundColor: bg,
          color,
          border: "5px solid #0B0C10",
          borderRadius: 26,
          padding: "18px 30px",
          maxWidth: 540,
          boxShadow: "0 10px 0 #0B0C10",
          fontFamily: FONTS.sans,
          fontSize: 32,
          fontWeight: 900,
          lineHeight: 1.18,
          textAlign: "center",
        }}
      >
        {text}
        <div
          style={{
            position: "absolute",
            width: 26,
            height: 26,
            backgroundColor: bg,
            borderRight: "5px solid #0B0C10",
            borderBottom: "5px solid #0B0C10",
            ...(tailSide === "bottom"
              ? { bottom: -16, left: "50%", transform: "translateX(-50%) rotate(45deg)" }
              : tailSide === "left"
                ? { left: -16, top: "50%", transform: "translateY(-50%) rotate(135deg)" }
                : { right: -16, top: "50%", transform: "translateY(-50%) rotate(-45deg)" }),
          }}
        />
      </div>
    </>
  );
};

export interface NotificationItem {
  app: string;
  title: string;
  body: string;
  atFrame: number;
  accent?: string;
}

/**
 * Stack of crisp iOS/Telegram-style animated push notifications with auto bubble SFX.
 */
export const NotificationStack: React.FC<{
  items: NotificationItem[];
  top?: number;
}> = ({ items, top = 260 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      {items.map((it, idx) => (
        <Sfx key={`sfx_${idx}`} name="bubble_msg" at={it.atFrame} volume={0.26} />
      ))}
      <div
        style={{
          position: "absolute",
          left: 72,
          right: 72,
          top,
          display: "flex",
          flexDirection: "column",
          gap: 18,
        }}
      >
        {items.map((it, idx) => {
          if (frame < it.atFrame) return null;
          const p = spring({
            frame: frame - it.atFrame,
            fps,
            config: { damping: 13, stiffness: 200 },
          });
          return (
            <div
              key={idx}
              style={{
                backgroundColor: "rgba(20, 24, 36, 0.96)",
                border: `4px solid ${it.accent ?? COLORS.accent}`,
                borderRadius: 24,
                padding: "20px 26px",
                boxShadow: "0 12px 0 #0B0C10, 0 22px 48px rgba(0,0,0,0.5)",
                transform: `translateY(${interpolate(p, [0, 1], [-30, 0])}px) scale(${interpolate(p, [0, 1], [0.9, 1])})`,
                opacity: p,
                fontFamily: FONTS.sans,
                color: "#FFF",
              }}
            >
              <div
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 18,
                  fontWeight: 800,
                  color: it.accent ?? COLORS.accent,
                  marginBottom: 4,
                  letterSpacing: "0.06em",
                }}
              >
                {it.app} · сейчас
              </div>
              <div style={{ fontSize: 30, fontWeight: 900, lineHeight: 1.15 }}>{it.title}</div>
              <div style={{ fontSize: 23, color: "#CBD5E1", marginTop: 4 }}>{it.body}</div>
            </div>
          );
        })}
      </div>
    </>
  );
};

export interface BarItem {
  label: string;
  valueText: string;
  heightPct: number;
  color: string;
}

/**
 * Reusable animated 2-4 bar cartoon comparison chart with spring growth.
 */
export const AnimatedBarChart: React.FC<{
  bars: BarItem[];
  top?: number;
  height?: number;
  startFrame?: number;
  isLight?: boolean;
}> = ({ bars, top = 300, height = 560, startFrame = 10, isLight = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <div
      style={{
        position: "absolute",
        left: 72,
        right: 72,
        top,
        height,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "space-around",
        gap: 22,
        borderBottom: `8px solid ${isLight ? "#14161D" : "#0B0C10"}`,
        paddingBottom: 14,
      }}
    >
      {bars.map((b, idx) => {
        const p = spring({
          frame: Math.max(0, frame - (startFrame + idx * 10)),
          fps,
          config: { damping: 13, stiffness: 120 },
        });
        const barH = Math.max(44, (height - 150) * (b.heightPct / 100) * p);
        return (
          <div
            key={b.label}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 12,
              flex: 1,
            }}
          >
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 32,
                fontWeight: 900,
                color: "#FFF",
                backgroundColor: b.color,
                border: "4px solid #0B0C10",
                borderRadius: 14,
                padding: "6px 16px",
                transform: `scale(${p})`,
                whiteSpace: "nowrap",
              }}
            >
              {b.valueText}
            </div>
            <div
              style={{
                width: "100%",
                maxWidth: 210,
                height: barH,
                backgroundColor: b.color,
                border: "6px solid #0B0C10",
                borderRadius: "20px 20px 6px 6px",
                boxShadow: "0 10px 0 #0B0C10",
              }}
            />
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 22,
                fontWeight: 800,
                color: isLight ? "#14161D" : "#E2E8F0",
                textAlign: "center",
              }}
            >
              {b.label}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/**
 * Reusable 3-step animated checklist / pipeline roadmap card.
 */
export const TimelineRoadmap: React.FC<{
  title: string;
  steps: Array<{ num: string; text: string; atFrame: number }>;
  top?: number;
  isLight?: boolean;
  accent?: string;
}> = ({ title, steps, top = 270, isLight = false, accent = COLORS.accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      {steps.map((s, idx) => (
        <Sfx key={`step_sfx_${idx}`} name="pop" at={s.atFrame} volume={0.22} />
      ))}
      <div
        style={{
          position: "absolute",
          left: 72,
          right: 72,
          top,
          backgroundColor: isLight ? "#FFFDF8" : "#141824",
          border: `6px solid ${isLight ? "#14161D" : "#0B0C10"}`,
          borderRadius: 28,
          padding: "32px 36px",
          boxShadow: "0 16px 0 #0B0C10",
          fontFamily: FONTS.sans,
          color: isLight ? "#14161D" : "#FFF",
        }}
      >
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 24,
            fontWeight: 900,
            color: accent,
            letterSpacing: "0.08em",
            marginBottom: 24,
          }}
        >
          {title}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          {steps.map((s, idx) => {
            const p = spring({
              frame: Math.max(0, frame - s.atFrame),
              fps,
              config: { damping: 14, stiffness: 170 },
            });
            return (
              <div
                key={idx}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 20,
                  opacity: p,
                  transform: `translateX(${interpolate(p, [0, 1], [-36, 0])}px)`,
                }}
              >
                <div
                  style={{
                    minWidth: 64,
                    height: 64,
                    borderRadius: 16,
                    backgroundColor: accent,
                    border: "4px solid #0B0C10",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: FONTS.mono,
                    fontSize: 28,
                    fontWeight: 900,
                    color: "#FFF",
                  }}
                >
                  {s.num}
                </div>
                <div style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.2 }}>{s.text}</div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
};
