import React from "react";
import {
  AbsoluteFill,
  Img,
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
  /** Show on-screen captions (default true; set false for clean video while keeping captions for music sidechain ducking) */
  showCaptions?: boolean;
  /** Vertical offset from bottom for captions on single-speaker shots (default 475) */
  captionsBottom?: number;
  /** Vertical offset from bottom for captions on 2-speaker vertical split shots (default 920 — right on the seam) */
  splitCaptionsBottom?: number;
  /** Time intervals [startSec, endSec] where the video is a 2-speaker vertical split-screen */
  splitIntervals?: Array<[number, number]>;
  withSfx?: boolean;
  /** Optional frame-accurate real CC0 SFX cues (e.g. for blitz questions / punchlines) */
  sfxCues?: Array<{ atSec: number; name: string; volume?: number }>;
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
  bgVideo = "blender_hero_3d.mp4",
  captions,
  words = DEFAULT_SHORT_WORDS,
  showCaptions = true,
  captionsBottom = 475,
  splitCaptionsBottom = 920,
  splitIntervals = [],
  withSfx = true,
  sfxCues = [],
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const tSec = frame / fps;
  const isSplitFrame = splitIntervals.some(([a, b]) => tSec >= a - 0.04 && tSec <= b + 0.04);
  const activeCaptionsBottom = isSplitFrame ? splitCaptionsBottom : captionsBottom;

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
          <Audio src={staticFile("sfx/pop.wav")} volume={0.24} />
        </Sequence>
      )}
      {withSfx &&
        sfxCues.map((cue, idx) => (
          <Sequence key={idx} from={Math.max(0, Math.round(cue.atSec * fps))}>
            <Audio src={staticFile(`sfx/${cue.name}.wav`)} volume={cue.volume ?? 0.22} />
          </Sequence>
        ))}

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

      {/* Top retention progress bar */}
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

      {/* 3-second Viral Hook Banner */}
      {hookTitle && hookP > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 72,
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

      {/* Safe-zone Kinetic Russian Captions (upright ExtraBold uppercase word-by-word; 68% single / 50% seam on splits) */}
      {showCaptions && (
        <KineticCaptions
          captions={captions}
          words={words}
          variant="gilroy_word"
          topPercent={isSplitFrame ? 50 : 68}
          bottom={activeCaptionsBottom}
          horizontalPadding={44}
        />
      )}
    </AbsoluteFill>
  );
};

const ShortOutroCard: React.FC<{ withSfx: boolean }> = ({ withSfx }) => {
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
          "radial-gradient(circle at 50% 45%, rgba(230,64,2,0.28) 0%, rgba(11,12,16,1) 68%)",
      }}
    >
      {withSfx && <Audio src={staticFile("sfx/ding.wav")} volume={0.26} />}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 44,
          transform: `scale(${interpolate(pop, [0, 1], [0.9, 1])})`,
          opacity: pop,
        }}
      >
        <div
          style={{
            backgroundColor: "#FFFFFF",
            padding: 28,
            borderRadius: 34,
            boxShadow: "0 28px 80px rgba(0,0,0,0.72), 0 0 0 2px rgba(255,255,255,0.12)",
          }}
        >
          <Img
            src={staticFile("qr_tg_strdub.png")}
            style={{
              width: 460,
              height: 460,
              display: "block",
              imageRendering: "pixelated",
            }}
          />
        </div>
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 64,
            fontWeight: 800,
            letterSpacing: "0.02em",
            color: COLORS.white,
          }}
        >
          tg strdub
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

  const musicFile = props.musicFile ?? "music/dark_tech.wav";
  const withSfx = props.withSfx ?? true;
  const captions = props.captions ?? [];

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.obsidian }}>
      {musicFile && (
        <Audio
          src={staticFile(musicFile)}
          volume={(f) => {
            const edgeEnv = interpolate(
              f,
              [0, Math.round(0.35 * fps), Math.max(1, durationInFrames - Math.round(0.7 * fps)), Math.max(2, durationInFrames - 1)],
              [0, 1, 1, 0],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
            );
            // Smooth sidechain auto-ducking: quiet under voice, lively swell on pauses & QR outro
            let speech = 0;
            if (f < mainFrames - transitionFrames && captions.length > 0) {
              const tMs = (f / fps) * 1000;
              const attackMs = 120;
              const releaseMs = 280;
              for (let i = 0; i < captions.length; i++) {
                const c = captions[i];
                if (tMs >= c.startMs - attackMs && tMs <= c.endMs + releaseMs) {
                  if (tMs >= c.startMs && tMs <= c.endMs) {
                    speech = 1;
                    break;
                  }
                  const p = tMs < c.startMs ? 1 - (c.startMs - tMs) / attackMs : 1 - (tMs - c.endMs) / releaseMs;
                  speech = Math.max(speech, p);
                }
              }
            }
            const baseVol = 0.16 - speech * (0.16 - 0.07);
            return Math.max(0, baseVol * edgeEnv);
          }}
          loop
        />
      )}
      {withSfx && mainFrames > transitionFrames && (
        <Sequence from={Math.max(0, mainFrames - transitionFrames)}>
          <Audio src={staticFile("sfx/whoosh.wav")} volume={0.22} />
        </Sequence>
      )}
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={mainFrames}>
          <ShortMainBody {...props} withSfx={withSfx} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={slide({ direction: "from-bottom" })}
          timing={linearTiming({ durationInFrames: transitionFrames })}
        />
        <TransitionSeries.Sequence durationInFrames={outroFrames}>
          <ShortOutroCard withSfx={withSfx} />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};
