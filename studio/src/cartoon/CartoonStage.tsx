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
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import {
  KineticCaptions,
  type CaptionVariant,
  type RemotionCaption,
} from "../components/KineticCaptions";
import { COLORS, FONTS } from "../theme";
import {
  Sfx,
  SmartMusicBed,
  type MusicMood,
  type SfxName,
} from "./SoundKit";
import { STYLE_PRESETS, type VisualStyleId } from "./StylePresets";

export type StageTheme =
  | "obsidian"
  | "night_blue"
  | "warm_alert"
  | "emerald"
  | "bali_sunset"
  | "gold_vault"
  | "office_tax"
  | "paper_light"
  | "cyber_grid"
  | "comic_purple";

const THEME_GRADIENTS: Record<StageTheme, string> = {
  obsidian: "radial-gradient(circle at 50% 34%, #20263A 0%, #0E111A 56%, #07080D 100%)",
  night_blue: "radial-gradient(circle at 50% 28%, #18304C 0%, #0D1628 56%, #070A12 100%)",
  warm_alert: "radial-gradient(circle at 50% 36%, #4A1812 0%, #1B0D10 56%, #09080B 100%)",
  emerald: "radial-gradient(circle at 50% 34%, #103A38 0%, #0B191D 56%, #070A0E 100%)",
  bali_sunset: "radial-gradient(circle at 50% 26%, #592616 0%, #1F1528 54%, #0A0B12 100%)",
  gold_vault: "radial-gradient(circle at 50% 34%, #45310E 0%, #171410 56%, #09090B 100%)",
  office_tax: "radial-gradient(circle at 50% 32%, #242E42 0%, #121722 56%, #080A10 100%)",
  paper_light: "radial-gradient(circle at 50% 30%, #FAF7F0 0%, #EFE8D8 65%, #E3D9C3 100%)",
  cyber_grid: "radial-gradient(circle at 50% 28%, #162447 0%, #0A0F24 58%, #050712 100%)",
  comic_purple: "radial-gradient(circle at 50% 30%, #332259 0%, #1C1436 58%, #100B22 100%)",
};

export const CartoonBackdrop: React.FC<{
  theme?: StageTheme;
  visualStyle?: VisualStyleId;
}> = ({ theme, visualStyle }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const preset = visualStyle ? STYLE_PRESETS[visualStyle] : null;
  const isLight = theme === "paper_light" || Boolean(preset?.isLight);
  const bg = theme ? THEME_GRADIENTS[theme] : preset ? preset.bgGradient : THEME_GRADIENTS.obsidian;
  const patCss = preset
    ? preset.patternCss
    : isLight
      ? STYLE_PRESETS.paper_editorial.patternCss
      : STYLE_PRESETS.swiss_dark.patternCss;
  const patSize = preset ? preset.patternSize : isLight ? "48px 48px" : "44px 44px";
  const patOp = preset ? preset.patternOpacity : isLight ? 0.85 : 0.55;
  const vig = preset
    ? preset.vignetteCss
    : isLight
      ? STYLE_PRESETS.paper_editorial.vignetteCss
      : STYLE_PRESETS.swiss_dark.vignetteCss;

  return (
    <AbsoluteFill style={{ background: bg, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          backgroundImage: patCss,
          backgroundSize: patSize,
          opacity: patOp,
        }}
      />

      {/* Subtle scanlines for cyber style */}
      {(visualStyle === "neon_cyber" || theme === "cyber_grid") && (
        <AbsoluteFill
          style={{
            backgroundImage:
              "repeating-linear-gradient(0deg, rgba(0,245,212,0.03) 0px, rgba(0,245,212,0.03) 1px, transparent 1px, transparent 5px)",
            pointerEvents: "none",
          }}
        />
      )}

      {/* Drifting ambient cartoon bokeh orbs */}
      {[0, 1, 2, 3, 4].map((i) => {
        const cx = 140 + i * 210 + Math.sin(t * 0.7 + i * 1.3) * 45;
        const cy = 260 + ((i * 290) % 980) + Math.cos(t * 0.6 + i) * 38;
        const size = 95 + (i % 3) * 58;
        const orbColor = isLight
          ? i % 2 === 0
            ? "rgba(230,64,2,0.10)"
            : "rgba(13,148,136,0.09)"
          : i % 2 === 0
            ? "rgba(230,64,2,0.16)"
            : "rgba(56,189,248,0.13)";
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: cx,
              top: cy,
              width: size,
              height: size,
              borderRadius: 999,
              background: `radial-gradient(circle, ${orbColor} 0%, transparent 70%)`,
              pointerEvents: "none",
            }}
          />
        );
      })}

      {/* Safe-zone vignette so captions stay ultra-readable */}
      <AbsoluteFill style={{ background: vig, pointerEvents: "none" }} />
    </AbsoluteFill>
  );
};

export interface SceneDeckItem {
  durationInFrames: number;
  sceneTransition?: "slide" | "wipe" | "fade" | "none";
  transitionFrames?: number;
  transitionSfx?: SfxName;
  content: React.ReactNode;
}

/**
 * Composes multiple cartoon scenes with smooth @remotion/transitions + automatic transition SFX.
 */
export const CartoonSceneDeck: React.FC<{ scenes: SceneDeckItem[] }> = ({ scenes }) => {
  return (
    <TransitionSeries>
      {scenes.map((scene, idx) => {
        const tKind = scene.sceneTransition ?? "slide";
        const tDur = scene.transitionFrames ?? 10;
        const isLast = idx === scenes.length - 1;
        const sfxName: SfxName =
          scene.transitionSfx ??
          (tKind === "wipe" ? "whoosh_fast" : tKind === "fade" ? "whoosh_deep" : "whip");

        return (
          <React.Fragment key={idx}>
            <TransitionSeries.Sequence durationInFrames={scene.durationInFrames}>
              <AbsoluteFill>
                {idx > 0 && tKind !== "none" && <Sfx name={sfxName} at={0} volume={0.22} />}
                {scene.content}
              </AbsoluteFill>
            </TransitionSeries.Sequence>
            {!isLast && tKind === "wipe" && (
              <TransitionSeries.Transition
                presentation={wipe({ direction: "from-left" })}
                timing={linearTiming({ durationInFrames: tDur })}
              />
            )}
            {!isLast && tKind === "fade" && (
              <TransitionSeries.Transition
                presentation={fade()}
                timing={linearTiming({ durationInFrames: tDur })}
              />
            )}
            {!isLast && tKind === "slide" && (
              <TransitionSeries.Transition
                presentation={slide({ direction: "from-right" })}
                timing={linearTiming({ durationInFrames: tDur })}
              />
            )}
          </React.Fragment>
        );
      })}
    </TransitionSeries>
  );
};

export const CartoonOutro: React.FC<{
  ctaTitle?: string;
  ctaUrl?: string;
  visualStyle?: VisualStyleId;
}> = ({
  ctaTitle = "Полный разбор уже на канале",
  ctaUrl = "t.me/strdub · ithozyaeva.ru",
  visualStyle = "swiss_dark",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame: frame - 2, fps, config: { damping: 12, stiffness: 160 } });
  const preset = STYLE_PRESETS[visualStyle];

  return (
    <AbsoluteFill
      style={{
        background: preset.outroBg,
        justifyContent: "center",
        alignItems: "center",
        padding: 64,
        fontFamily: FONTS.sans,
        color: preset.inkColor,
      }}
    >
      <Sfx name="ding" at={0} volume={0.26} />
      <div
        style={{
          textAlign: "center",
          transform: `scale(${interpolate(pop, [0, 1], [0.85, 1])})`,
          opacity: pop,
        }}
      >
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 28,
            fontWeight: 800,
            color: preset.accent,
            letterSpacing: "0.1em",
            marginBottom: 18,
          }}
        >
          // IT ХОЗЯЕВА
        </div>
        <div style={{ fontSize: 66, fontWeight: 900, lineHeight: 1.08, marginBottom: 38 }}>
          {ctaTitle}
        </div>
        <div
          style={{
            display: "inline-block",
            backgroundColor: preset.accent,
            border: "5px solid #0B0C10",
            boxShadow: `0 12px 0 #0B0C10, 0 24px 60px ${preset.accent}66`,
            borderRadius: 20,
            padding: "22px 42px",
            fontFamily: FONTS.mono,
            fontSize: 34,
            fontWeight: 800,
            color: "#FFF",
          }}
        >
          {ctaUrl}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const CartoonReelShell: React.FC<{
  audioFile: string;
  captions: RemotionCaption[];
  hookTitle: string;
  visualStyle?: VisualStyleId;
  musicMood?: MusicMood;
  captionVariant?: CaptionVariant;
  voiceActivityCurve?: number[];
  outroTransition?: "slide" | "wipe" | "fade";
  ctaTitle?: string;
  ctaUrl?: string;
  children: React.ReactNode;
}> = ({
  audioFile,
  captions,
  hookTitle,
  visualStyle = "swiss_dark",
  musicMood,
  captionVariant,
  voiceActivityCurve,
  outroTransition = "slide",
  ctaTitle,
  ctaUrl,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const preset = STYLE_PRESETS[visualStyle];
  const activeMood: MusicMood = musicMood ?? preset.defaultMusic;
  const activeCapVariant: CaptionVariant = captionVariant ?? preset.captionVariant;

  const outroFrames = 66; // 2.2s branded outro
  const transFrames = 12;
  const mainFrames = Math.max(60, durationInFrames - outroFrames + transFrames);

  const progressPct = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const hookIn = spring({ frame: frame - 2, fps, config: { damping: 14, stiffness: 180 } });
  const hookOut = spring({
    frame: frame - Math.round(3.6 * fps),
    fps,
    config: { damping: 18, stiffness: 150 },
  });
  const hookP = Math.max(0, Math.min(1, hookIn - hookOut));

  return (
    <AbsoluteFill style={{ backgroundColor: preset.bgBase, overflow: "hidden" }}>
      {/* Broadcast-grade sidechain voice-aware auto-ducking music bed */}
      <SmartMusicBed
        mood={activeMood}
        captions={captions}
        voiceActivityCurve={voiceActivityCurve}
        duckVol={0.065}
        swellVol={0.21}
      />

      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={mainFrames}>
          <AbsoluteFill>
            {/* Mastered speaker voiceover (-14 LUFS) */}
            <Audio src={staticFile(audioFile)} volume={1.0} />

            {/* Bespoke animated cartoon scenes */}
            {children}

            {/* Top retention progress bar */}
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 7,
                backgroundColor: preset.isLight ? "rgba(20,22,29,0.14)" : "rgba(255,255,255,0.14)",
              }}
            >
              <div style={{ width: `${progressPct}%`, height: "100%", backgroundColor: preset.accent }} />
            </div>

            {/* Minimal Brand HUD */}
            <div
              style={{
                position: "absolute",
                top: 46,
                left: 38,
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                backgroundColor: preset.hudBg,
                border: `2.5px solid ${preset.hudBorder}`,
                borderRadius: 12,
                padding: "8px 18px",
                fontFamily: FONTS.mono,
                fontSize: 20,
                fontWeight: 800,
                color: preset.hudText,
                boxShadow: preset.isLight ? "0 5px 0 #14161D" : "none",
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 99,
                  backgroundColor: preset.accent,
                  boxShadow: `0 0 12px ${preset.accent}`,
                }}
              />
              <span>IT ХОЗЯЕВА · T.ME/STRDUB</span>
            </div>

            {/* 3.6s Punchy Hook Banner */}
            {hookP > 0.01 && (
              <div
                style={{
                  position: "absolute",
                  top: 118,
                  left: 38,
                  right: 38,
                  opacity: hookP,
                  transform: `translateY(${interpolate(hookP, [0, 1], [-22, 0])}px) scale(${interpolate(hookP, [0, 1], [0.92, 1])})`,
                  backgroundColor: preset.accent,
                  border: "5px solid #0B0C10",
                  boxShadow: "0 10px 0 #0B0C10, 0 22px 48px rgba(0,0,0,0.45)",
                  borderRadius: 20,
                  padding: "16px 26px",
                  fontFamily: FONTS.sans,
                  fontSize: 40,
                  fontWeight: 900,
                  color: COLORS.white,
                  textAlign: "center",
                  lineHeight: 1.12,
                }}
              >
                {hookTitle}
              </div>
            )}

            {/* Safe-zone Kinetic Russian Captions (style-matched!) */}
            <KineticCaptions
              captions={captions}
              variant={activeCapVariant}
              accentColor={preset.accent}
              maxWordsPerPage={3}
              maxCharsPerPage={22}
              fontSize={58}
              bottom={260}
              horizontalPadding={44}
            />
          </AbsoluteFill>
        </TransitionSeries.Sequence>

        {outroTransition === "wipe" && (
          <TransitionSeries.Transition
            presentation={wipe({ direction: "from-bottom" })}
            timing={linearTiming({ durationInFrames: transFrames })}
          />
        )}
        {outroTransition === "fade" && (
          <TransitionSeries.Transition
            presentation={fade()}
            timing={linearTiming({ durationInFrames: transFrames })}
          />
        )}
        {outroTransition === "slide" && (
          <TransitionSeries.Transition
            presentation={slide({ direction: "from-bottom" })}
            timing={linearTiming({ durationInFrames: transFrames })}
          />
        )}

        <TransitionSeries.Sequence durationInFrames={outroFrames}>
          <CartoonOutro visualStyle={visualStyle} ctaTitle={ctaTitle} ctaUrl={ctaUrl} />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </AbsoluteFill>
  );
};
