import React from "react";
import { Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CameraRig, ComicSpeedLines } from "../CartoonEffects";
import {
  BigCartoonSticker,
  HumanCharacter,
  RobotMascot,
} from "../CartoonPrimitives";
import { CartoonBackdrop, CartoonReelShell } from "../CartoonStage";
import { Sfx } from "../SoundKit";
import shortsData from "../data/shortsData.json";
import { COLORS, FONTS } from "../../theme";

const data = shortsData.short_05;

const TaxLetterScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const envPop = spring({ frame: frame - 6, fps, config: { damping: 12, stiffness: 150 } });
  const stampPop = spring({ frame: Math.max(0, frame - 32), fps, config: { damping: 10, stiffness: 240 } });

  return (
    <CameraRig shakeAtFrames={[32]} shakeIntensity={14}>
      <CartoonBackdrop visualStyle="warm_comic" />
      <Sfx name="whoosh_fast" at={4} volume={0.25} />
      <Sfx name="stamp_thud" at={32} volume={0.36} />

      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: `translate(-50%, -50%) translateY(-130px) scale(${envPop}) rotate(-4deg)`,
        }}
      >
        <svg width="560" height="370" viewBox="0 0 560 370" fill="none">
          <rect x="16" y="16" width="528" height="338" rx="26" fill="#F8FAFC" stroke="#0B0C10" strokeWidth="10" />
          <path d="M 22 30 L 280 210 L 538 30" stroke="#0B0C10" strokeWidth="9" fill="#E2E8F0" />
          <text x="280" y="295" textAnchor="middle" fill="#0B0C10" fontSize="34" fontWeight="900" fontFamily={FONTS.mono}>
            НАЛОГОВАЯ (ФНС)
          </text>
        </svg>
        <div
          style={{
            position: "absolute",
            right: -20,
            top: -16,
            transform: `scale(${stampPop}) rotate(14deg)`,
            backgroundColor: "#DC2626",
            border: "6px solid #0B0C10",
            borderRadius: 18,
            padding: "12px 26px",
            fontFamily: FONTS.mono,
            fontSize: 34,
            fontWeight: 900,
            color: "#FFF",
            boxShadow: "0 10px 0 #0B0C10",
          }}
        >
          ПИСЬМО СЧАСТЬЯ!
        </div>
      </div>

      <HumanCharacter role="entrepreneur" mood="sweating" x={0} y={180} scale={0.95} enterFrame={20} />
    </CameraRig>
  );
};

const WestAlibiScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 13, stiffness: 150 } });
  const rot = interpolate(frame, [0, 220], [0, -28]);

  return (
    <CameraRig>
      <CartoonBackdrop visualStyle="warm_comic" />
      <Sfx name="whoosh_deep" at={0} volume={0.24} />
      <Sfx name="pop_high" at={18} volume={0.26} />

      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: `translate(-50%, -50%) translateY(-190px) scale(${pop})`,
        }}
      >
        <svg width="360" height="360" viewBox="0 0 360 360" fill="none">
          <circle cx="180" cy="180" r="154" fill="#1D4ED8" stroke="#0B0C10" strokeWidth="10" />
          <g transform={`translate(180 180) rotate(${rot}) translate(-180 -180)`}>
            <ellipse cx="180" cy="180" rx="76" ry="154" stroke="rgba(255,255,255,0.28)" strokeWidth="5" />
            <line x1="26" y1="180" x2="334" y2="180" stroke="rgba(255,255,255,0.28)" strokeWidth="5" />
            <path d="M 86 110 C 120 90 156 116 144 166 C 132 214 96 226 78 190 Z" fill="#22C55E" stroke="#0B0C10" strokeWidth="5" />
            <path d="M 210 124 C 254 106 286 144 270 198 C 254 240 218 232 204 190 Z" fill="#22C55E" stroke="#0B0C10" strokeWidth="5" />
          </g>
          <path d="M 260 180 L 82 180 M 126 140 L 80 180 L 126 220" stroke="#FFB703" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      <BigCartoonSticker
        topLabel="ОТМАЗКА В ФНС"
        value="«АУТСОРС»"
        subLabel="живёт где-то на Западе 👀"
        color="#2563EB"
        x={0}
        y={135}
        rotate={-2}
        enterFrame={18}
      />
    </CameraRig>
  );
};

export const CartoonShort05_TaxOpus: React.FC = () => {
  return (
    <CartoonReelShell
      audioFile={data.audioFile}
      captions={data.captions}
      hookTitle={data.title}
      visualStyle="warm_comic"
      musicMood="playful_groove"
      outroTransition="wipe"
    >
      <Sequence durationInFrames={195}>
        <TaxLetterScene />
      </Sequence>

      <Sequence from={195} durationInFrames={261}>
        <CameraRig shakeAtFrames={[90]} shakeIntensity={13}>
          <CartoonBackdrop theme="warm_alert" visualStyle="warm_comic" />
          <Sfx name="whip" at={0} volume={0.24} />
          <Sfx name="stamp_thud" at={90} volume={0.34} />
          <HumanCharacter role="inspector" mood="angry" x={-210} y={-200} scale={1.02} label="ИНСПЕКТОР ФНС" />
          <HumanCharacter role="entrepreneur" mood="sweating" x={220} y={-190} scale={0.98} label="Я В НАЛОГОВОЙ" />
          <BigCartoonSticker
            topLabel="ВОПРОС В ЛОБ"
            value="КТО БУХГАЛТЕР?!"
            color="#DC2626"
            x={0}
            y={210}
            rotate={-3}
            enterFrame={90}
          />
        </CameraRig>
      </Sequence>

      <Sequence from={456} durationInFrames={219}>
        <WestAlibiScene />
      </Sequence>

      <Sequence from={675} durationInFrames={132}>
        <CameraRig>
          <CartoonBackdrop theme="emerald" visualStyle="warm_comic" />
          <Sfx name="pop" at={8} volume={0.24} />
          <HumanCharacter role="entrepreneur" mood="sweating" x={0} y={-160} scale={1.1} />
          <BigCartoonSticker
            topLabel="ОБЕЩАНИЕ"
            value="ИЗВИНИТЕ!"
            subLabel="Берём живого бухгалтера ✓"
            color="#0D9488"
            x={0}
            y={150}
            rotate={2}
            enterFrame={8}
          />
        </CameraRig>
      </Sequence>

      <Sequence from={807}>
        <CameraRig shakeAtFrames={[96]} shakeIntensity={12}>
          <CartoonBackdrop visualStyle="warm_comic" />
          <ComicSpeedLines color="#FFD166" opacity={0.26} />
          <Sfx name="riser_tension" at={58} volume={0.22} />
          <Sfx name="boom_impact" at={96} volume={0.30} />
          <Sfx name="cash_register" at={98} volume={0.28} />
          <RobotMascot
            mood="accountant"
            x={0}
            y={-255}
            scale={1.08}
            label="АУТСОРС НА ЗАПАДЕ"
          />
          <BigCartoonSticker
            topLabel="НАСТОЯЩИЙ БУХГАЛТЕР"
            value="OPUS 5.5"
            subLabel="слава богу, контакт не спросили 😂"
            color={COLORS.accent}
            x={0}
            y={215}
            rotate={-3}
            enterFrame={96}
          />
        </CameraRig>
      </Sequence>
    </CartoonReelShell>
  );
};
