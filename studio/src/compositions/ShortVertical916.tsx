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
import { Audio, Video } from "@remotion/media";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { slide } from "@remotion/transitions/slide";
import {
  KineticCaptions,
  type RemotionCaption,
  type WordCue,
} from "../components/KineticCaptions";
import { COLORS, FONTS } from "../theme";

export interface ShortVertical916Props {
  /** Exact total duration in frames (dynamically applied via calculateMetadata) */
  durationInFrames?: number;
  /** Primary video clip in studio/public (trimmed segment for this short) */
  videoFile: string;
  /** Optional second video stream for split-screen (e.g., cropped speaker face cam) */
  faceVideoFile?: string;
  /** Layout mode: split (slide top + face bottom), slide (focused slide), or face (full 9:16 face) */
  layout?: "split" | "slide" | "face";
  /** 3-second viral retention hook banner at the top */
  hookKicker?: string;
  hookTitle?: string;
  /** Brand HUD & CTA outro */
  brandTag?: string;
  ctaTitle?: string;
  ctaUrl?: string;
  bgVideo?: string;
  musicFile?: string;
  captions?: RemotionCaption[];
  words?: WordCue[];
  withSfx?: boolean;
}

const DEFAULT_SHORT_WORDS: WordCue[] = [
  { word: "Главный", start: 0.2, end: 0.6 },
  { word: "секрет", start: 0.6, end: 1.0 },
  { word: "экономии", start: 1.0, end: 1.5 },
  { word: "на", start: 1.5, end: 1.7 },
  { word: "AI-агентах", start: 1.7, end: 2.3 },
  { word: "в 23 раза.", start: 2.3, end: 3.1 },
];

const ShortMainBody: React.FC<ShortVertical916Props> = ({
  videoFile,
  faceVideoFile,
  layout = "slide",
  hookKicker = "// IT ХОЗЯЕВА · РАЗБОР",
  hookTitle = "Сколько реально стоит AI-агент?",
  brandTag = "IT ХОЗЯЕВА · T.ME/STRDUB",
  bgVideo = "blender_hero_3d.mp4",
  captions,
  words = DEFAULT_SHORT_WORDS,
  withSfx = true,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const hookIn = spring({ frame: frame - 2, fps, config: { damping: 15, stiffness: 170 } });
  const hookOut = spring({
    frame: frame - Math.round(3.4 * fps),
    fps,
    config: { damping: 20, stiffness: 140 },
  });
  const hookP = Math.max(0, Math.min(1, hookIn - hookOut));
  const progressPct = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const gentleZoom = interpolate(frame, [0, durationInFrames], [1.0, 1.04], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.obsidian,
        color: COLORS.white,
        fontFamily: FONTS.sans,
        overflow: "hidden",
      }}
    >
      {withSfx && (
        <Sequence from={2}>
          <Audio src={staticFile("sfx/pop.wav")} volume={0.28} />
        </Sequence>
      )}

      {/* Ambient Blender PBR dark backdrop */}
      <AbsoluteFill style={{ transform: "scale(1.16)", filter: "blur(16px) brightness(0.36)" }}>
        <Video
          src={staticFile(bgVideo)}
          muted
          loop
          objectFit="cover"
          style={{ width: "100%", height: "100%" }}
        />
      </AbsoluteFill>

      {/* Architectural Swiss grid */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
        }}
      />

      {/* Video Layout */}
      {layout === "face" && (
        <AbsoluteFill style={{ transform: `scale(${gentleZoom})` }}>
          <Video
            src={staticFile(videoFile)}
            objectFit="cover"
            style={{ width: "100%", height: "100%" }}
          />
          <AbsoluteFill
            style={{
              background:
                "linear-gradient(180deg, rgba(11,12,16,0.58) 0%, rgba(11,12,16,0) 24%, rgba(11,12,16,0.12) 60%, rgba(11,12,16,0.88) 100%)",
            }}
          />
        </AbsoluteFill>
      )}

      {layout === "split" && (
        <AbsoluteFill style={{ padding: "148px 32px 260px 32px", gap: 20 }}>
          {/* Top: crisp presentation / demo card */}
          <div
            style={{
              width: "100%",
              height: 620,
              borderRadius: 20,
              overflow: "hidden",
              border: `2px solid ${COLORS.accent}`,
              boxShadow: "0 24px 60px rgba(0,0,0,0.7)",
              backgroundColor: "#000",
            }}
          >
            <Video
              src={staticFile(videoFile)}
              objectFit="cover"
              style={{ width: "100%", height: "100%" }}
            />
          </div>
          {/* Bottom: active speaker face camera */}
          <div
            style={{
              width: "100%",
              flex: 1,
              borderRadius: 20,
              overflow: "hidden",
              border: "1.5px solid rgba(255,255,255,0.18)",
              boxShadow: "0 24px 60px rgba(0,0,0,0.7)",
              backgroundColor: "#000",
            }}
          >
            <Video
              src={staticFile(faceVideoFile || videoFile)}
              muted={Boolean(faceVideoFile)}
              objectFit="cover"
              style={{ width: "100%", height: "100%", transform: `scale(${gentleZoom})` }}
            />
          </div>
        </AbsoluteFill>
      )}

      {layout === "slide" && (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 28px" }}>
          <div
            style={{
              width: "100%",
              aspectRatio: "16 / 9",
              borderRadius: 20,
              overflow: "hidden",
              border: `2.5px solid ${COLORS.accent}`,
              boxShadow: "0 30px 80px rgba(0,0,0,0.78), 0 0 44px rgba(230,64,2,0.28)",
              backgroundColor: "#000",
              marginTop: -120,
            }}
          >
            <Video
              src={staticFile(videoFile)}
              objectFit="cover"
              style={{ width: "100%", height: "100%" }}
            />
          </div>
        </AbsoluteFill>
      )}

      {/* Top HUD & retention progress bar */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 6,
          backgroundColor: "rgba(255,255,255,0.12)",
        }}
      >
        <div style={{ width: `${progressPct}%`, height: "100%", backgroundColor: COLORS.accent }} />
      </div>

      <div
        style={{
          position: "absolute",
          top: 52,
          left: 40,
          right: 40,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontFamily: FONTS.mono,
          fontSize: 20,
          letterSpacing: "0.08em",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            backgroundColor: "rgba(11,12,16,0.78)",
            border: "1px solid rgba(255,255,255,0.16)",
            borderRadius: 10,
            padding: "8px 16px",
          }}
        >
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 99,
              backgroundColor: COLORS.accent,
              boxShadow: `0 0 12px ${COLORS.accent}`,
            }}
          />
          <span style={{ fontWeight: 700 }}>{brandTag}</span>
        </div>
      </div>

      {/* 3-second Viral Hook Banner */}
      {hookTitle && hookP > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 132,
            left: 38,
            right: 38,
            opacity: hookP,
            transform: `translateY(${interpolate(hookP, [0, 1], [-24, 0])}px) scale(${interpolate(hookP, [0, 1], [0.94, 1])})`,
            backgroundColor: "rgba(11,12,16,0.92)",
            borderLeft: `7px solid ${COLORS.accent}`,
            borderRadius: 14,
            padding: "20px 26px",
            boxShadow: "0 20px 54px rgba(0,0,0,0.68)",
          }}
        >
          <div
            style={{
              fontFamily: FONTS.mono,
              fontSize: 18,
              color: COLORS.accent,
              letterSpacing: "0.08em",
              marginBottom: 6,
            }}
          >
            {hookKicker}
          </div>
          <div style={{ fontSize: 42, fontWeight: 800, lineHeight: 1.1, letterSpacing: "-0.025em" }}>
            {hookTitle}
          </div>
        </div>
      )}

      {/* Safe-zone Kinetic Russian Captions (above Shorts/Reels UI buttons) */}
      <KineticCaptions
        captions={captions}
        words={words}
        maxWordsPerPage={3}
        maxCharsPerPage={22}
        fontSize={58}
        bottom={330}
        horizontalPadding={44}
      />
    </AbsoluteFill>
  );
};

const ShortOutroCard: React.FC<{ ctaTitle: string; ctaUrl: string; withSfx: boolean }> = ({
  ctaTitle,
  ctaUrl,
  withSfx,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame: frame - 3, fps, config: { damping: 14, stiffness: 150 } });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.obsidian,
        color: COLORS.white,
        fontFamily: FONTS.sans,
        justifyContent: "center",
        alignItems: "center",
        padding: 64,
        background:
          "radial-gradient(circle at 50% 42%, rgba(230,64,2,0.32) 0%, rgba(11,12,16,1) 66%)",
      }}
    >
      {withSfx && <Audio src={staticFile("sfx/ding.wav")} volume={0.28} />}
      <div
        style={{
          textAlign: "center",
          transform: `scale(${interpolate(pop, [0, 1], [0.9, 1])})`,
          opacity: pop,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 24,
            color: COLORS.accent,
            letterSpacing: "0.1em",
            marginBottom: 20,
          }}
        >
          // IT ХОЗЯЕВА
        </div>
        <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.08, marginBottom: 34 }}>
          {ctaTitle}
        </div>
        <div
          style={{
            display: "inline-block",
            backgroundColor: COLORS.accent,
            color: COLORS.white,
            fontFamily: FONTS.mono,
            fontSize: 34,
            fontWeight: 700,
            padding: "20px 36px",
            borderRadius: 14,
            boxShadow: "0 18px 48px rgba(230,64,2,0.45)",
          }}
        >
          {ctaUrl}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * Pro Studio v3 Vertical 9:16 Shorts / Reels / Telegram Video composition
 * powered by @remotion/transitions (slide + fade) and KineticCaptions.
 */
export const ShortVertical916: React.FC<ShortVertical916Props> = (props) => {
  const { durationInFrames, fps } = useVideoConfig();
  const outroFrames = Math.min(Math.round(2.4 * fps), Math.floor(durationInFrames * 0.25));
  const transitionFrames = 12;
  const mainFrames = Math.max(30, durationInFrames - outroFrames + transitionFrames);

  const musicFile = props.musicFile ?? "ambient_bed.wav";
  const withSfx = props.withSfx ?? true;

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.obsidian }}>
      {musicFile && <Audio src={staticFile(musicFile)} volume={0.1} loop />}
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={mainFrames}>
          <ShortMainBody {...props} withSfx={withSfx} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={slide({ direction: "from-bottom" })}
          timing={linearTiming({ durationInFrames: transitionFrames })}
        />
        <TransitionSeries.Sequence durationInFrames={outroFrames}>
          <ShortOutroCard
            ctaTitle={props.ctaTitle ?? "Полный разбор уже на канале"}
            ctaUrl={props.ctaUrl ?? "t.me/strdub · ithozyaeva.ru"}
            withSfx={withSfx}
          />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};
