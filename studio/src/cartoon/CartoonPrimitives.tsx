import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "../theme";

export type RobotMood =
  | "happy"
  | "curious"
  | "shocked"
  | "sweating"
  | "rich"
  | "sleep"
  | "accountant";

export const RobotMascot: React.FC<{
  mood?: RobotMood;
  scale?: number;
  x?: number;
  y?: number;
  tilt?: number;
  enterFrame?: number;
  label?: string;
}> = ({
  mood = "happy",
  scale = 1,
  x = 0,
  y = 0,
  tilt = 0,
  enterFrame = 0,
  label,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const pop = spring({
    frame: Math.max(0, frame - enterFrame),
    fps,
    config: { damping: 12, stiffness: 150, mass: 0.85 },
  });

  // Alive floating & gentle breathing
  const bob = Math.sin(t * 3.1) * 10;
  const shakeX = mood === "shocked" || mood === "sweating" ? Math.sin(t * 28) * 3.5 : 0;
  const rot = tilt + Math.sin(t * 1.9) * 2.2;
  const blinkCycle = frame % 96;
  const isBlinking = mood !== "shocked" && mood !== "sleep" && blinkCycle >= 91 && blinkCycle <= 94;

  const accentGlow =
    mood === "shocked"
      ? "#FF3B30"
      : mood === "rich"
        ? "#FFB703"
        : mood === "sleep"
          ? "#2EC4B6"
          : COLORS.accent;

  const armAngleL = mood === "shocked" ? -38 : Math.sin(t * 3.8) * 10;
  const armAngleR =
    mood === "shocked"
      ? 38
      : mood === "curious"
        ? -25
        : -Math.sin(t * 3.8) * 10;

  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        transform: `translate(-50%, -50%) translate(${x + shakeX}px, ${y + bob}px) scale(${pop * scale}) rotate(${rot}deg)`,
        transformOrigin: "center center",
        pointerEvents: "none",
      }}
    >
      <svg width="340" height="390" viewBox="0 0 340 390" fill="none">
        <defs>
          <radialGradient id={`halo_${mood}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={accentGlow} stopOpacity="0.34" />
            <stop offset="100%" stopColor={accentGlow} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="bodyGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="60%" stopColor="#DCE3F0" />
            <stop offset="100%" stopColor="#B8C4DA" />
          </linearGradient>
          <linearGradient id="visorGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1B2234" />
            <stop offset="100%" stopColor="#0C101A" />
          </linearGradient>
        </defs>

        {/* Soft glow behind robot */}
        <circle cx="170" cy="195" r="158" fill={`url(#halo_${mood})`} />
        {/* Ground shadow */}
        <ellipse
          cx="170"
          cy="368"
          rx={72 - bob * 0.6}
          ry="13"
          fill="rgba(0,0,0,0.45)"
        />

        {/* Antenna */}
        <line
          x1="170"
          y1="74"
          x2="170"
          y2="34"
          stroke="#CBD5E1"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <circle
          cx="170"
          cy="28"
          r={14 + Math.sin(t * 6) * 2}
          fill={accentGlow}
          stroke="#FFF"
          strokeWidth="3"
        />

        {/* Left & right cartoon arms */}
        <g transform={`translate(76 238) rotate(${armAngleL})`}>
          <rect x="-26" y="-12" width="40" height="86" rx="20" fill="url(#bodyGrad)" stroke="#0B0C10" strokeWidth="6" />
          <circle cx="-6" cy="70" r="16" fill={accentGlow} stroke="#0B0C10" strokeWidth="5" />
        </g>
        <g transform={`translate(264 238) rotate(${armAngleR})`}>
          <rect x="-14" y="-12" width="40" height="86" rx="20" fill="url(#bodyGrad)" stroke="#0B0C10" strokeWidth="6" />
          <circle cx="6" cy="70" r="16" fill={accentGlow} stroke="#0B0C10" strokeWidth="5" />
        </g>

        {/* Torso */}
        <rect
          x="96"
          y="214"
          width="148"
          height="122"
          rx="36"
          fill="url(#bodyGrad)"
          stroke="#0B0C10"
          strokeWidth="7"
        />
        {/* Chest panel */}
        <rect x="124" y="242" width="92" height="58" rx="16" fill="#131826" stroke="#0B0C10" strokeWidth="4" />
        {/* Animated chest bars */}
        {[0, 1, 2, 3].map((idx) => {
          const barH = 14 + Math.abs(Math.sin(t * 4.5 + idx * 1.1)) * 22;
          return (
            <rect
              key={idx}
              x={138 + idx * 18}
              y={286 - barH}
              width="11"
              height={barH}
              rx="4"
              fill={idx === 2 ? accentGlow : "#38BDF8"}
            />
          );
        })}

        {/* Tie for Accountant Opus 5.5 mode */}
        {mood === "accountant" && (
          <g>
            <polygon
              points="158,214 182,214 176,232 164,232"
              fill="#E64002"
              stroke="#0B0C10"
              strokeWidth="4"
            />
            <polygon
              points="164,232 176,232 184,310 170,328 156,310"
              fill="#E64002"
              stroke="#0B0C10"
              strokeWidth="4"
            />
          </g>
        )}

        {/* Head */}
        <rect
          x="64"
          y="68"
          width="212"
          height="154"
          rx="48"
          fill="url(#bodyGrad)"
          stroke="#0B0C10"
          strokeWidth="7"
        />
        {/* Ear pods */}
        <rect x="46" y="114" width="20" height="58" rx="10" fill={accentGlow} stroke="#0B0C10" strokeWidth="5" />
        <rect x="274" y="114" width="20" height="58" rx="10" fill={accentGlow} stroke="#0B0C10" strokeWidth="5" />

        {/* Visor screen */}
        <rect
          x="86"
          y="92"
          width="168"
          height="106"
          rx="30"
          fill="url(#visorGrad)"
          stroke="#0B0C10"
          strokeWidth="5"
        />
        {/* Visor highlight reflection */}
        <path
          d="M 104 106 Q 170 98 232 106"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="6"
          strokeLinecap="round"
        />

        {/* Eyes + Mouth by Mood */}
        {mood === "happy" && (
          <g>
            {isBlinking ? (
              <>
                <line x1="122" y1="142" x2="152" y2="142" stroke="#38BDF8" strokeWidth="7" strokeLinecap="round" />
                <line x1="188" y1="142" x2="218" y2="142" stroke="#38BDF8" strokeWidth="7" strokeLinecap="round" />
              </>
            ) : (
              <>
                <path d="M 122 146 Q 137 126 152 146" stroke="#38BDF8" strokeWidth="8" strokeLinecap="round" fill="none" />
                <path d="M 188 146 Q 203 126 218 146" stroke="#38BDF8" strokeWidth="8" strokeLinecap="round" fill="none" />
              </>
            )}
            <path d="M 148 168 Q 170 186 192 168" stroke="#F8FAFC" strokeWidth="6" strokeLinecap="round" fill="none" />
          </g>
        )}

        {mood === "curious" && (
          <g>
            <circle cx="137" cy="142" r={isBlinking ? 3 : 14} fill="#38BDF8" />
            <circle cx="203" cy="142" r={isBlinking ? 3 : 17} fill="#38BDF8" />
            <line x1="122" y1="120" x2="152" y2="124" stroke="#94A3B8" strokeWidth="5" strokeLinecap="round" />
            <path d="M 186 118 Q 204 108 220 120" stroke="#94A3B8" strokeWidth="5" strokeLinecap="round" fill="none" />
            <circle cx="174" cy="174" r="7" fill="none" stroke="#F8FAFC" strokeWidth="5" />
          </g>
        )}

        {mood === "shocked" && (
          <g>
            <circle cx="136" cy="138" r="20" fill="#FFF" />
            <circle cx="136" cy="138" r="7" fill="#FF3B30" />
            <circle cx="204" cy="138" r="20" fill="#FFF" />
            <circle cx="204" cy="138" r="7" fill="#FF3B30" />
            <ellipse cx="170" cy="175" rx="16" ry="12" fill="#FF3B30" stroke="#FFF" strokeWidth="4" />
            {/* Sweat drop */}
            <path
              d={`M 260 ${90 + (frame % 30) * 1.6} C 260 ${90 + (frame % 30) * 1.6} 274 ${110 + (frame % 30) * 1.6} 260 ${118 + (frame % 30) * 1.6} C 246 ${110 + (frame % 30) * 1.6} 260 ${90 + (frame % 30) * 1.6} 260 ${90 + (frame % 30) * 1.6} Z`}
              fill="#38BDF8"
              stroke="#0B0C10"
              strokeWidth="3"
            />
          </g>
        )}

        {mood === "sweating" && (
          <g>
            <circle cx="136" cy="142" r="13" fill="#F8FAFC" />
            <circle cx="140" cy="142" r="6" fill="#0B0C10" />
            <circle cx="204" cy="142" r="13" fill="#F8FAFC" />
            <circle cx="208" cy="142" r="6" fill="#0B0C10" />
            <path d="M 142 174 Q 156 164 170 174 T 198 174" stroke="#FFB703" strokeWidth="6" strokeLinecap="round" fill="none" />
            <path
              d={`M 252 ${84 + (frame % 36) * 1.4} C 252 ${84 + (frame % 36) * 1.4} 268 ${108 + (frame % 36) * 1.4} 252 ${116 + (frame % 36) * 1.4} C 236 ${108 + (frame % 36) * 1.4} 252 ${84 + (frame % 36) * 1.4} 252 ${84 + (frame % 36) * 1.4} Z`}
              fill="#38BDF8"
              stroke="#0B0C10"
              strokeWidth="3"
            />
          </g>
        )}

        {mood === "rich" && (
          <g>
            <text x="136" y="154" textAnchor="middle" fill="#FFB703" fontSize="38" fontWeight="900" fontFamily={FONTS.mono}>
              $
            </text>
            <text x="204" y="154" textAnchor="middle" fill="#FFB703" fontSize="38" fontWeight="900" fontFamily={FONTS.mono}>
              $
            </text>
            <path d="M 144 168 Q 170 190 196 168" stroke="#FFB703" strokeWidth="7" strokeLinecap="round" fill="none" />
          </g>
        )}

        {mood === "sleep" && (
          <g>
            <path d="M 120 144 Q 136 156 152 144" stroke="#2EC4B6" strokeWidth="7" strokeLinecap="round" fill="none" />
            <path d="M 188 144 Q 204 156 220 144" stroke="#2EC4B6" strokeWidth="7" strokeLinecap="round" fill="none" />
            <circle cx="170" cy="172" r={6 + Math.sin(t * 2.5) * 2.5} fill="#2EC4B6" opacity="0.85" />
            <text
              x={248 + Math.sin(t * 2) * 8}
              y={74 - (frame % 50) * 0.9}
              fill="#2EC4B6"
              fontSize="32"
              fontWeight="800"
              fontFamily={FONTS.mono}
              opacity={1 - (frame % 50) / 50}
            >
              zZz
            </text>
          </g>
        )}

        {mood === "accountant" && (
          <g>
            <circle cx="136" cy="140" r={isBlinking ? 3 : 11} fill="#38BDF8" />
            <circle cx="204" cy="140" r={isBlinking ? 3 : 11} fill="#38BDF8" />
            {/* Round accountant glasses */}
            <circle cx="136" cy="140" r="24" stroke="#FFB703" strokeWidth="6" fill="rgba(255,183,3,0.08)" />
            <circle cx="204" cy="140" r="24" stroke="#FFB703" strokeWidth="6" fill="rgba(255,183,3,0.08)" />
            <line x1="160" y1="140" x2="180" y2="140" stroke="#FFB703" strokeWidth="6" />
            <path d="M 152 174 Q 170 166 188 174" stroke="#F8FAFC" strokeWidth="5" strokeLinecap="round" fill="none" />
          </g>
        )}
      </svg>

      {label && (
        <div
          style={{
            marginTop: -12,
            textAlign: "center",
            fontFamily: FONTS.mono,
            fontSize: 24,
            fontWeight: 800,
            color: COLORS.white,
            backgroundColor: "rgba(11,12,16,0.92)",
            border: `2px solid ${accentGlow}`,
            borderRadius: 12,
            padding: "8px 18px",
            boxShadow: "0 12px 28px rgba(0,0,0,0.55)",
          }}
        >
          {label}
        </div>
      )}
    </div>
  );
};

export const HumanCharacter: React.FC<{
  role?: "client" | "entrepreneur" | "inspector" | "vip";
  mood?: "neutral" | "happy" | "angry" | "sweating";
  x?: number;
  y?: number;
  scale?: number;
  enterFrame?: number;
  label?: string;
}> = ({
  role = "client",
  mood = "neutral",
  x = 0,
  y = 0,
  scale = 1,
  enterFrame = 0,
  label,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const pop = spring({
    frame: Math.max(0, frame - enterFrame),
    fps,
    config: { damping: 13, stiffness: 150 },
  });
  const bob = Math.sin(t * 2.8 + 1.2) * 5;
  const shake = mood === "angry" ? Math.sin(t * 32) * 3 : 0;

  const shirtColor =
    role === "inspector"
      ? "#1E3A5F"
      : role === "vip"
        ? "#1C1917"
        : role === "entrepreneur"
          ? "#2B3245"
          : "#334155";
  const accentCol =
    role === "inspector"
      ? "#EF4444"
      : role === "vip"
        ? "#FFB703"
        : COLORS.accent;

  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        transform: `translate(-50%, -50%) translate(${x + shake}px, ${y + bob}px) scale(${pop * scale})`,
        pointerEvents: "none",
      }}
    >
      <svg width="280" height="330" viewBox="0 0 280 330" fill="none">
        {mood === "angry" && (
          <circle cx="140" cy="140" r="126" fill="rgba(239,68,68,0.22)" />
        )}
        <ellipse cx="140" cy="312" rx="76" ry="12" fill="rgba(0,0,0,0.45)" />

        {/* Shoulders / Torso */}
        <path
          d="M 52 308 C 52 224 88 198 140 198 C 192 198 228 224 228 308 Z"
          fill={shirtColor}
          stroke="#0B0C10"
          strokeWidth="7"
        />
        {/* Collar / Tie / Gold Chain */}
        {role === "inspector" && (
          <polygon points="128,198 152,198 146,272 140,286 134,272" fill="#DC2626" stroke="#0B0C10" strokeWidth="4" />
        )}
        {role === "vip" && (
          <path d="M 106 210 Q 140 250 174 210" stroke="#FFB703" strokeWidth="8" fill="none" strokeLinecap="round" />
        )}

        {/* Neck */}
        <rect x="122" y="166" width="36" height="40" rx="12" fill="#F2C29B" stroke="#0B0C10" strokeWidth="6" />

        {/* Head */}
        <circle cx="140" cy="120" r="64" fill="#F7CEAC" stroke="#0B0C10" strokeWidth="7" />

        {/* Hair */}
        {role === "inspector" ? (
          <>
            <circle cx="140" cy="48" r="24" fill="#3B2F2F" stroke="#0B0C10" strokeWidth="6" />
            <path d="M 78 106 C 84 56 196 56 202 106 C 178 86 102 86 78 106 Z" fill="#3B2F2F" stroke="#0B0C10" strokeWidth="6" />
          </>
        ) : (
          <path
            d="M 76 112 C 74 52 140 42 184 58 C 204 66 208 92 204 110 C 176 88 112 88 76 112 Z"
            fill="#1F2937"
            stroke="#0B0C10"
            strokeWidth="6"
          />
        )}

        {/* Eyes & Glasses */}
        {role === "vip" ? (
          <g>
            <rect x="94" y="104" width="40" height="24" rx="6" fill="#0B0C10" stroke="#FFB703" strokeWidth="4" />
            <rect x="146" y="104" width="40" height="24" rx="6" fill="#0B0C10" stroke="#FFB703" strokeWidth="4" />
            <line x1="134" y1="114" x2="146" y2="114" stroke="#FFB703" strokeWidth="4" />
          </g>
        ) : (
          <g>
            <circle cx="116" cy="122" r="7" fill="#0B0C10" />
            <circle cx="164" cy="122" r="7" fill="#0B0C10" />
            {role === "inspector" && (
              <>
                <rect x="98" y="108" width="36" height="26" rx="6" stroke="#0B0C10" strokeWidth="4" fill="rgba(255,255,255,0.25)" />
                <rect x="146" y="108" width="36" height="26" rx="6" stroke="#0B0C10" strokeWidth="4" fill="rgba(255,255,255,0.25)" />
                <line x1="134" y1="120" x2="146" y2="120" stroke="#0B0C10" strokeWidth="4" />
              </>
            )}
          </g>
        )}

        {/* Brows & Mouth */}
        {mood === "angry" && (
          <g>
            <line x1="100" y1="98" x2="132" y2="110" stroke="#0B0C10" strokeWidth="7" strokeLinecap="round" />
            <line x1="180" y1="98" x2="148" y2="110" stroke="#0B0C10" strokeWidth="7" strokeLinecap="round" />
            <path d="M 118 158 Q 140 142 162 158" stroke="#0B0C10" strokeWidth="7" strokeLinecap="round" fill="none" />
          </g>
        )}
        {mood === "happy" && (
          <path d="M 118 148 Q 140 168 162 148" stroke="#0B0C10" strokeWidth="6" strokeLinecap="round" fill="none" />
        )}
        {mood === "neutral" && (
          <line x1="124" y1="154" x2="156" y2="154" stroke="#0B0C10" strokeWidth="6" strokeLinecap="round" />
        )}
        {mood === "sweating" && (
          <g>
            <path d="M 120 156 Q 130 148 140 156 T 160 156" stroke="#0B0C10" strokeWidth="6" strokeLinecap="round" fill="none" />
            <path
              d={`M 196 ${86 + (frame % 32) * 1.4} C 196 ${86 + (frame % 32) * 1.4} 210 ${106 + (frame % 32) * 1.4} 196 ${114 + (frame % 32) * 1.4} C 182 ${106 + (frame % 32) * 1.4} 196 ${86 + (frame % 32) * 1.4} 196 ${86 + (frame % 32) * 1.4} Z`}
              fill="#38BDF8"
              stroke="#0B0C10"
              strokeWidth="3"
            />
          </g>
        )}
      </svg>

      {label && (
        <div
          style={{
            marginTop: -10,
            textAlign: "center",
            fontFamily: FONTS.mono,
            fontSize: 22,
            fontWeight: 800,
            color: COLORS.white,
            backgroundColor: "rgba(11,12,16,0.9)",
            border: `2px solid ${accentCol}`,
            borderRadius: 10,
            padding: "6px 16px",
          }}
        >
          {label}
        </div>
      )}
    </div>
  );
};

export interface ChatBubbleItem {
  from: "user" | "bot" | "alert";
  text: string;
  atFrame: number;
  sub?: string;
}

export const CartoonPhone: React.FC<{
  headerTitle: string;
  headerStatus?: string;
  messages: ChatBubbleItem[];
  x?: number;
  y?: number;
  scale?: number;
  enterFrame?: number;
}> = ({
  headerTitle,
  headerStatus = "● online",
  messages,
  x = 0,
  y = 0,
  scale = 1,
  enterFrame = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({
    frame: Math.max(0, frame - enterFrame),
    fps,
    config: { damping: 14, stiffness: 140 },
  });

  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        transform: `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${pop * scale})`,
        width: 490,
        minHeight: 620,
        borderRadius: 48,
        backgroundColor: "#141824",
        border: "8px solid #2C344A",
        boxShadow: "0 36px 90px rgba(0,0,0,0.75), 0 0 0 3px #0B0C10",
        padding: 22,
        display: "flex",
        flexDirection: "column",
        gap: 16,
        fontFamily: FONTS.sans,
        overflow: "hidden",
      }}
    >
      {/* Notch */}
      <div
        style={{
          width: 140,
          height: 24,
          borderRadius: 16,
          backgroundColor: "#0B0C10",
          alignSelf: "center",
          marginBottom: 4,
        }}
      />
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          paddingBottom: 14,
          borderBottom: "2px solid rgba(255,255,255,0.08)",
        }}
      >
        <div style={{ fontSize: 26, fontWeight: 800, color: COLORS.white }}>{headerTitle}</div>
        <div style={{ fontFamily: FONTS.mono, fontSize: 18, color: "#2EC4B6", fontWeight: 700 }}>
          {headerStatus}
        </div>
      </div>

      {/* Chat bubbles */}
      <div style={{ display: "flex", flexDirection: "column", gap: 14, flex: 1 }}>
        {messages.map((m, idx) => {
          if (frame < m.atFrame) return null;
          const mp = spring({
            frame: frame - m.atFrame,
            fps,
            config: { damping: 13, stiffness: 200 },
          });
          const isUser = m.from === "user";
          const isAlert = m.from === "alert";
          return (
            <div
              key={idx}
              style={{
                alignSelf: isAlert ? "stretch" : isUser ? "flex-end" : "flex-start",
                maxWidth: isAlert ? "100%" : "86%",
                backgroundColor: isAlert
                  ? "#DC2626"
                  : isUser
                    ? COLORS.accent
                    : "#232A3D",
                color: COLORS.white,
                padding: "16px 22px",
                borderRadius: 22,
                border: "3px solid rgba(0,0,0,0.35)",
                transform: `scale(${interpolate(mp, [0, 1], [0.75, 1])}) translateY(${interpolate(mp, [0, 1], [20, 0])}px)`,
                opacity: mp,
                boxShadow: "0 10px 24px rgba(0,0,0,0.35)",
              }}
            >
              <div style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.2 }}>{m.text}</div>
              {m.sub && (
                <div
                  style={{
                    marginTop: 6,
                    fontFamily: FONTS.mono,
                    fontSize: 18,
                    opacity: 0.9,
                  }}
                >
                  {m.sub}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const BigCartoonSticker: React.FC<{
  topLabel?: string;
  value: string;
  subLabel?: string;
  color?: string;
  strike?: boolean;
  strikeAtFrame?: number;
  x?: number;
  y?: number;
  rotate?: number;
  enterFrame?: number;
}> = ({
  topLabel,
  value,
  subLabel,
  color = COLORS.accent,
  strike = false,
  strikeAtFrame = 0,
  x = 0,
  y = 0,
  rotate = -2,
  enterFrame = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < enterFrame) return null;

  const pop = spring({
    frame: frame - enterFrame,
    fps,
    config: { damping: 11, stiffness: 190, mass: 0.8 },
  });
  const strikeP = strike
    ? spring({
        frame: Math.max(0, frame - strikeAtFrame),
        fps,
        config: { damping: 14, stiffness: 200 },
      })
    : 0;

  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        transform: `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${rotate}deg) scale(${pop})`,
        backgroundColor: color,
        color: COLORS.white,
        border: "6px solid #0B0C10",
        borderRadius: 26,
        padding: "20px 38px",
        boxShadow: "0 14px 0 #0B0C10, 0 28px 60px rgba(0,0,0,0.65)",
        textAlign: "center",
        fontFamily: FONTS.sans,
        whiteSpace: "nowrap",
      }}
    >
      {topLabel && (
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: "0.08em",
            opacity: 0.92,
            marginBottom: 4,
          }}
        >
          {topLabel}
        </div>
      )}
      <div style={{ position: "relative", display: "inline-block" }}>
        <span style={{ fontSize: 82, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.02 }}>
          {value}
        </span>
        {strike && strikeP > 0.01 && (
          <div
            style={{
              position: "absolute",
              left: "-6%",
              top: "48%",
              width: `${112 * strikeP}%`,
              height: 12,
              backgroundColor: "#FF2A2A",
              border: "3px solid #0B0C10",
              borderRadius: 8,
              transform: "rotate(-7deg)",
            }}
          />
        )}
      </div>
      {subLabel && (
        <div style={{ fontSize: 26, fontWeight: 700, marginTop: 6, opacity: 0.95 }}>
          {subLabel}
        </div>
      )}
    </div>
  );
};

export const CashBonfire: React.FC<{
  amountLabel?: string;
  x?: number;
  y?: number;
  scale?: number;
}> = ({ amountLabel = "$10 000", x = 0, y = 0, scale = 1 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const flicker1 = 1 + Math.sin(t * 14) * 0.08;
  const flicker2 = 1 + Math.cos(t * 18) * 0.1;

  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        transform: `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale})`,
        pointerEvents: "none",
      }}
    >
      <svg width="460" height="440" viewBox="0 0 460 440" fill="none">
        {/* Glow */}
        <circle cx="230" cy="240" r="190" fill="rgba(230,64,2,0.28)" />

        {/* Stacked cash bills */}
        {[
          { rx: 110, ry: 300, rot: -10 },
          { rx: 220, ry: 310, rot: 12 },
          { rx: 155, ry: 280, rot: -3 },
          { rx: 185, ry: 295, rot: 7 },
        ].map((b, i) => (
          <g key={i} transform={`translate(${b.rx} ${b.ry}) rotate(${b.rot})`}>
            <rect x="0" y="0" width="136" height="68" rx="10" fill="#22C55E" stroke="#0B0C10" strokeWidth="6" />
            <rect x="14" y="12" width="108" height="44" rx="6" stroke="#14532D" strokeWidth="3" fill="none" />
            <text x="68" y="45" textAnchor="middle" fill="#052E16" fontSize="30" fontWeight="900" fontFamily={FONTS.mono}>
              $$$
            </text>
          </g>
        ))}

        {/* Layered cartoon flames */}
        <g transform={`translate(230 310) scale(${flicker1} ${flicker2}) translate(-230 -310)`}>
          <path
            d="M 230 56 C 285 135 340 190 326 276 C 314 338 272 356 230 356 C 188 356 146 338 134 276 C 120 190 175 135 230 56 Z"
            fill="#E64002"
            stroke="#0B0C10"
            strokeWidth="7"
          />
          <path
            d="M 230 120 C 268 180 298 220 288 282 C 280 324 256 340 230 340 C 204 340 180 324 172 282 C 162 220 192 180 230 120 Z"
            fill="#FF9F1C"
          />
          <path
            d="M 230 192 C 254 228 266 258 260 296 C 254 322 242 330 230 330 C 218 330 206 322 200 296 C 194 258 206 228 230 192 Z"
            fill="#FFF3B0"
          />
        </g>

        {/* Rising sparks */}
        {[0, 1, 2, 3, 4].map((idx) => {
          const p = ((frame * 2.2 + idx * 19) % 100) / 100;
          const sx = 170 + idx * 30 + Math.sin(t * 5 + idx) * 18;
          const sy = 220 - p * 180;
          return (
            <circle
              key={idx}
              cx={sx}
              cy={sy}
              r={8 * (1 - p)}
              fill="#FFE66D"
              opacity={1 - p}
            />
          );
        })}
      </svg>

      {amountLabel && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: 12,
            transform: "translateX(-50%)",
            backgroundColor: "#DC2626",
            border: "5px solid #0B0C10",
            borderRadius: 18,
            padding: "10px 28px",
            fontSize: 48,
            fontWeight: 900,
            color: "#FFF",
            fontFamily: FONTS.mono,
            boxShadow: "0 10px 0 #0B0C10",
            whiteSpace: "nowrap",
          }}
        >
          🔥 {amountLabel}
        </div>
      )}
    </div>
  );
};

export const ServerRackProp: React.FC<{
  mode: "hot" | "idle";
  x?: number;
  y?: number;
  scale?: number;
}> = ({ mode, x = 0, y = 0, scale = 1 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const isHot = mode === "hot";
  const ledMain = isHot ? "#FF3B30" : "#2EC4B6";
  const shake = isHot ? Math.sin(t * 36) * 2.5 : 0;

  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        transform: `translate(-50%, -50%) translate(${x + shake}px, ${y}px) scale(${scale})`,
        pointerEvents: "none",
      }}
    >
      <svg width="310" height="420" viewBox="0 0 310 420" fill="none">
        <ellipse cx="155" cy="400" rx="115" ry="14" fill="rgba(0,0,0,0.48)" />
        {/* Steam puffs when hot */}
        {isHot &&
          [0, 1, 2].map((i) => {
            const p = ((frame * 2 + i * 24) % 72) / 72;
            return (
              <circle
                key={i}
                cx={90 + i * 65 + Math.sin(t * 4 + i) * 14}
                cy={72 - p * 60}
                r={14 + p * 16}
                fill="rgba(255,100,60,0.45)"
                opacity={1 - p}
              />
            );
          })}

        {/* Main cabinet */}
        <rect
          x="45"
          y="74"
          width="220"
          height="314"
          rx="22"
          fill="#1B2234"
          stroke="#0B0C10"
          strokeWidth="7"
        />
        {/* 4 Server blades */}
        {[0, 1, 2, 3].map((row) => {
          const ry = 98 + row * 68;
          return (
            <g key={row}>
              <rect x="66" y={ry} width="178" height="50" rx="10" fill="#2A334B" stroke="#0B0C10" strokeWidth="4" />
              <rect x="82" y={ry + 16} width="78" height="16" rx="6" fill="#0F1420" />
              {[0, 1, 2].map((led) => {
                const on = ((Math.floor(frame / (isHot ? 4 : 18)) + row + led) % 2) === 0;
                return (
                  <circle
                    key={led}
                    cx={182 + led * 20}
                    cy={ry + 24}
                    r="6"
                    fill={on ? ledMain : "#334155"}
                  />
                );
              })}
            </g>
          );
        })}

        {/* Status badge on top */}
        <rect
          x="74"
          y="24"
          width="162"
          height="42"
          rx="12"
          fill={isHot ? "#DC2626" : "#0D9488"}
          stroke="#0B0C10"
          strokeWidth="5"
        />
        <text
          x="155"
          y="53"
          textAnchor="middle"
          fill="#FFF"
          fontSize="22"
          fontWeight="900"
          fontFamily={FONTS.mono}
        >
          {isHot ? "LOAD 99%" : "IDLE 12%"}
        </text>
      </svg>
    </div>
  );
};
