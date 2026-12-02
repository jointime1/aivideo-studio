import React from "react";
import { AbsoluteFill } from "remotion";
import type { CaptionVariant, RemotionCaption } from "../components/KineticCaptions";
import {
  AnimatedBarChart,
  AnimatedCounter,
  CameraRig,
  ComicSpeedLines,
  NotificationStack,
  SpeechBubble,
  TimelineRoadmap,
  type BarItem,
  type NotificationItem,
} from "./CartoonEffects";
import {
  BigCartoonSticker,
  CartoonPhone,
  CashBonfire,
  HumanCharacter,
  RobotMascot,
  ServerRackProp,
  type ChatBubbleItem,
  type RobotMood,
} from "./CartoonPrimitives";
import {
  CartoonBackdrop,
  CartoonReelShell,
  CartoonSceneDeck,
  type SceneDeckItem,
  type StageTheme,
} from "./CartoonStage";
import { Sfx, type MusicMood, type SfxName } from "./SoundKit";
import { STYLE_PRESETS, type VisualStyleId } from "./StylePresets";

export interface TemplateSceneSpec {
  type:
    | "robot_hook"
    | "chat_phone"
    | "big_reveal"
    | "bar_chart"
    | "notifications"
    | "roadmap"
    | "two_characters"
    | "bonfire_burn"
    | "server_load";
  durationSec: number;
  theme?: StageTheme;
  sceneTransition?: "slide" | "wipe" | "fade" | "none";
  transitionSfx?: SfxName;
  sfx?: SfxName;
  shakeAtSec?: number;
  speedLines?: boolean;
  // Scene-specific fields (all optional so JSON stays super clean!)
  robotMood?: RobotMood;
  robotLabel?: string;
  stickerTop?: string;
  stickerValue?: string;
  stickerSub?: string;
  stickerColor?: string;
  oldValue?: string;
  speechText?: string;
  phoneTitle?: string;
  phoneStatus?: string;
  messages?: ChatBubbleItem[];
  counterFrom?: number;
  counterTo?: number;
  counterPrefix?: string;
  counterSuffix?: string;
  bars?: BarItem[];
  notifications?: NotificationItem[];
  roadmapTitle?: string;
  roadmapSteps?: Array<{ num: string; text: string; atFrame: number }>;
  leftRole?: "client" | "entrepreneur" | "inspector" | "vip";
  leftMood?: "neutral" | "happy" | "angry" | "sweating";
  leftLabel?: string;
  rightRole?: "client" | "entrepreneur" | "inspector" | "vip";
  rightMood?: "neutral" | "happy" | "angry" | "sweating";
  rightLabel?: string;
  burnAmount?: string;
  serverMode?: "hot" | "idle";
}

export interface CartoonTemplateReelProps {
  durationInFrames?: number;
  visualStyle?: VisualStyleId;
  musicMood?: MusicMood;
  captionVariant?: CaptionVariant;
  outroTransition?: "slide" | "wipe" | "fade";
  audioFile: string;
  hookTitle: string;
  captions: RemotionCaption[];
  voiceActivityCurve?: number[];
  ctaTitle?: string;
  ctaUrl?: string;
  scenes: TemplateSceneSpec[];
}

const renderTemplateScene = (
  scene: TemplateSceneSpec,
  visualStyle: VisualStyleId,
  fps: number
): React.ReactNode => {
  const preset = STYLE_PRESETS[visualStyle];
  const accent = scene.stickerColor ?? preset.accent;
  const shakeFrames = scene.shakeAtSec !== undefined ? [Math.round(scene.shakeAtSec * fps)] : [];

  const inner = (() => {
    switch (scene.type) {
      case "chat_phone":
        return (
          <>
            {(scene.messages ?? []).map((m, idx) => (
              <Sfx
                key={idx}
                name={m.from === "alert" ? "alarm_buzz" : "bubble_msg"}
                at={m.atFrame}
                volume={0.26}
              />
            ))}
            <CartoonPhone
              headerTitle={scene.phoneTitle ?? "AI-Агент"}
              headerStatus={scene.phoneStatus ?? "● online"}
              messages={scene.messages ?? []}
              x={-50}
              y={-110}
              scale={0.96}
            />
            <HumanCharacter
              role={scene.leftRole ?? "client"}
              mood={scene.leftMood ?? "happy"}
              x={310}
              y={80}
              scale={0.88}
              label={scene.leftLabel}
            />
          </>
        );

      case "big_reveal":
        return (
          <>
            <Sfx name={scene.sfx ?? "boom_impact"} at={8} volume={0.32} />
            {scene.oldValue && <Sfx name="slash_strike" at={14} volume={0.28} />}
            <RobotMascot mood={scene.robotMood ?? "shocked"} x={0} y={-285} scale={0.96} />
            {scene.oldValue && (
              <BigCartoonSticker
                topLabel="БЫЛО"
                value={scene.oldValue}
                color="#334155"
                strike
                strikeAtFrame={14}
                x={0}
                y={-5}
                rotate={-4}
                enterFrame={0}
              />
            )}
            {scene.counterTo !== undefined ? (
              <AnimatedCounter
                from={scene.counterFrom ?? 0}
                to={scene.counterTo}
                prefix={scene.counterPrefix}
                suffix={scene.counterSuffix}
                label={scene.stickerTop}
                color={accent}
                x={0}
                y={scene.oldValue ? 205 : 120}
              />
            ) : (
              <BigCartoonSticker
                topLabel={scene.stickerTop}
                value={scene.stickerValue ?? "×10"}
                subLabel={scene.stickerSub}
                color={accent}
                x={0}
                y={scene.oldValue ? 205 : 120}
                rotate={-2}
                enterFrame={18}
              />
            )}
          </>
        );

      case "bar_chart":
        return (
          <>
            <Sfx name={scene.sfx ?? "cash_register"} at={18} volume={0.26} />
            <RobotMascot mood={scene.robotMood ?? "rich"} x={-260} y={-350} scale={0.76} />
            <AnimatedBarChart
              bars={scene.bars ?? []}
              isLight={preset.isLight}
              top={310}
              height={580}
            />
          </>
        );

      case "notifications":
        return (
          <>
            <NotificationStack items={scene.notifications ?? []} top={230} />
            <RobotMascot mood={scene.robotMood ?? "sweating"} x={290} y={240} scale={0.75} />
          </>
        );

      case "roadmap":
        return (
          <TimelineRoadmap
            title={scene.roadmapTitle ?? "// ПОШАГОВЫЙ ПЛАН"}
            steps={scene.roadmapSteps ?? []}
            isLight={preset.isLight}
            accent={accent}
          />
        );

      case "two_characters":
        return (
          <>
            <Sfx name={scene.sfx ?? "stamp_thud"} at={22} volume={0.3} />
            <HumanCharacter
              role={scene.leftRole ?? "inspector"}
              mood={scene.leftMood ?? "angry"}
              x={-210}
              y={-200}
              scale={1.0}
              label={scene.leftLabel}
            />
            <HumanCharacter
              role={scene.rightRole ?? "entrepreneur"}
              mood={scene.rightMood ?? "sweating"}
              x={215}
              y={-190}
              scale={0.98}
              label={scene.rightLabel}
            />
            {scene.stickerValue && (
              <BigCartoonSticker
                topLabel={scene.stickerTop}
                value={scene.stickerValue}
                subLabel={scene.stickerSub}
                color={accent}
                x={0}
                y={210}
                rotate={-3}
                enterFrame={22}
              />
            )}
          </>
        );

      case "bonfire_burn":
        return (
          <>
            <Sfx name={scene.sfx ?? "boom_impact"} at={4} volume={0.32} />
            <CashBonfire amountLabel={scene.burnAmount ?? "$10 000"} x={-55} y={-85} scale={1.1} />
            <RobotMascot mood="shocked" x={285} y={-250} scale={0.8} />
            {scene.stickerValue && (
              <BigCartoonSticker
                value={scene.stickerValue}
                color="#DC2626"
                x={0}
                y={210}
                rotate={2}
                enterFrame={24}
              />
            )}
          </>
        );

      case "server_load":
        return (
          <>
            <Sfx name={scene.serverMode === "hot" ? "alarm_buzz" : "ding"} at={6} volume={0.24} />
            <ServerRackProp mode={scene.serverMode ?? "hot"} x={-125} y={-50} scale={1.15} />
            <RobotMascot
              mood={scene.serverMode === "hot" ? "sweating" : "sleep"}
              x={240}
              y={20}
              scale={0.92}
              label={scene.robotLabel ?? (scene.serverMode === "hot" ? "LOAD 99%" : "IDLE 12%")}
            />
          </>
        );

      case "robot_hook":
      default:
        return (
          <>
            <Sfx name={scene.sfx ?? "pop"} at={4} volume={0.26} />
            <RobotMascot
              mood={scene.robotMood ?? "curious"}
              x={0}
              y={scene.stickerValue ? -210 : -90}
              scale={scene.stickerValue ? 1.05 : 1.2}
              label={scene.robotLabel}
            />
            {scene.speechText && (
              <SpeechBubble text={scene.speechText} x={0} y={-440} enterFrame={10} />
            )}
            {scene.stickerValue && (
              <BigCartoonSticker
                topLabel={scene.stickerTop}
                value={scene.stickerValue}
                subLabel={scene.stickerSub}
                color={accent}
                x={0}
                y={175}
                rotate={-2}
                enterFrame={14}
              />
            )}
          </>
        );
    }
  })();

  return (
    <CameraRig shakeAtFrames={shakeFrames}>
      <CartoonBackdrop theme={scene.theme} visualStyle={visualStyle} />
      {scene.speedLines && <ComicSpeedLines color={preset.accentAlt} opacity={0.22} />}
      <AbsoluteFill>{inner}</AbsoluteFill>
    </CameraRig>
  );
};

/**
 * Universal JSON-driven Cartoon Reel Engine (v4):
 * Pass any storyboard JSON (generated by scripts/prepare_cartoon_reel.py or hand-tuned)
 * to create fresh multi-style, sidechain-ducked animated Reels without writing new TSX!
 */
export const CartoonTemplateReel: React.FC<CartoonTemplateReelProps> = ({
  visualStyle = "paper_editorial",
  musicMood,
  captionVariant,
  outroTransition = "wipe",
  audioFile,
  hookTitle,
  captions,
  voiceActivityCurve,
  ctaTitle,
  ctaUrl,
  scenes,
}) => {
  const fps = 30;
  const deckItems: SceneDeckItem[] = scenes.map((s, idx) => ({
    durationInFrames: Math.max(30, Math.round(s.durationSec * fps)) + (idx === scenes.length - 1 ? 45 : 10),
    sceneTransition: s.sceneTransition ?? (idx % 2 === 0 ? "slide" : "wipe"),
    transitionFrames: 10,
    transitionSfx: s.transitionSfx,
    content: renderTemplateScene(s, visualStyle, fps),
  }));

  return (
    <CartoonReelShell
      audioFile={audioFile}
      captions={captions}
      hookTitle={hookTitle}
      visualStyle={visualStyle}
      musicMood={musicMood}
      captionVariant={captionVariant}
      voiceActivityCurve={voiceActivityCurve}
      outroTransition={outroTransition}
      ctaTitle={ctaTitle}
      ctaUrl={ctaUrl}
    >
      <CartoonSceneDeck scenes={deckItems} />
    </CartoonReelShell>
  );
};
