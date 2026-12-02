import React from "react";
import { Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CameraRig, ComicSpeedLines } from "../CartoonEffects";
import { BigCartoonSticker, RobotMascot } from "../CartoonPrimitives";
import { CartoonBackdrop, CartoonReelShell } from "../CartoonStage";
import { Sfx } from "../SoundKit";
import shortsData from "../data/shortsData.json";
import { FONTS } from "../../theme";

const data = shortsData.short_03;

/** Vox Paper Editorial Style — crisp light craft-paper vault chart */
const VaultComparisonScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const bar6k = spring({ frame: Math.max(0, frame - 24), fps, config: { damping: 13, stiffness: 110 } });

  return (
    <CameraRig shakeAtFrames={[26]}>
      <CartoonBackdrop visualStyle="paper_editorial" />
      <ComicSpeedLines color="#F59E0B" opacity={0.14} />
      <Sfx name="coin_drop" at={4} volume={0.26} />
      <Sfx name="cash_register" at={24} volume={0.32} />

      <div
        style={{
          position: "absolute",
          left: 110,
          right: 110,
          top: 300,
          height: 620,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-around",
          borderBottom: "8px solid #14161D",
          paddingBottom: 14,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
          <div
            style={{
              fontFamily: FONTS.mono,
              fontSize: 40,
              fontWeight: 900,
              color: "#FFF",
              backgroundColor: "#334155",
              border: "5px solid #14161D",
              borderRadius: 14,
              padding: "6px 20px",
              boxShadow: "0 6px 0 #14161D",
            }}
          >
            $200
          </div>
          <div
            style={{
              width: 190,
              height: 82,
              backgroundColor: "#64748B",
              border: "6px solid #14161D",
              borderRadius: "20px 20px 6px 6px",
              boxShadow: "0 10px 0 #14161D",
            }}
          />
          <div style={{ fontFamily: FONTS.mono, fontSize: 24, fontWeight: 900, color: "#14161D" }}>
            ПЛАТИШЬ
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
          <div
            style={{
              fontFamily: FONTS.mono,
              fontSize: 56,
              fontWeight: 900,
              color: "#14161D",
              backgroundColor: "#FFB703",
              border: "5px solid #14161D",
              borderRadius: 18,
              padding: "10px 26px",
              boxShadow: "0 8px 0 #14161D",
              transform: `scale(${bar6k})`,
            }}
          >
            $6 000
          </div>
          <div
            style={{
              width: 240,
              height: Math.max(40, 450 * bar6k),
              background: "linear-gradient(180deg, #FFE66D 0%, #FFB703 45%, #E64002 100%)",
              border: "7px solid #14161D",
              borderRadius: "24px 24px 6px 6px",
              boxShadow: "0 12px 0 #14161D",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              fontFamily: FONTS.mono,
              fontSize: 52,
              fontWeight: 900,
              color: "#14161D",
            }}
          >
            30×
          </div>
          <div style={{ fontFamily: FONTS.mono, fontSize: 24, fontWeight: 900, color: "#E64002" }}>
            ПОЛУЧАЕШЬ ТОКЕНОВ
          </div>
        </div>
      </div>

      <RobotMascot mood="rich" x={-230} y={-405} scale={0.76} />
    </CameraRig>
  );
};

const LimitsClampScene: React.FC = () => {
  const frame = useCurrentFrame();
  const limitPct = interpolate(frame, [10, 180], [96, 28], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <CameraRig shakeAtFrames={[30]} shakeIntensity={13}>
      <CartoonBackdrop visualStyle="paper_editorial" />
      <Sfx name="alarm_buzz" at={4} volume={0.26} />
      <Sfx name="boom_impact" at={30} volume={0.32} />

      <RobotMascot mood="sweating" x={0} y={-340} scale={0.92} label="ХАЛЯВА КОНЧАЕТСЯ" />

      <div
        style={{
          position: "absolute",
          left: 90,
          right: 90,
          top: 865,
          backgroundColor: "#FFFDF8",
          border: "6px solid #14161D",
          borderRadius: 26,
          padding: 24,
          boxShadow: "0 14px 0 #14161D",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontFamily: FONTS.mono,
            fontSize: 28,
            fontWeight: 900,
            color: "#14161D",
            marginBottom: 14,
          }}
        >
          <span>ЛИМИТ ПОДПИСКИ</span>
          <span style={{ color: "#DC2626" }}>{Math.round(limitPct)}% ↓</span>
        </div>
        <div
          style={{
            height: 52,
            borderRadius: 16,
            backgroundColor: "#E5E0D5",
            overflow: "hidden",
            border: "4px solid #14161D",
          }}
        >
          <div
            style={{
              width: `${limitPct}%`,
              height: "100%",
              background: "linear-gradient(90deg, #DC2626 0%, #E64002 100%)",
            }}
          />
        </div>
      </div>

      <BigCartoonSticker
        value="РЕЖУТ ЛИМИТЫ"
        color="#DC2626"
        x={0}
        y={235}
        rotate={-2}
        enterFrame={30}
      />
    </CameraRig>
  );
};

export const CartoonShort03_Sub200: React.FC = () => {
  return (
    <CartoonReelShell
      audioFile={data.audioFile}
      captions={data.captions}
      hookTitle={data.title}
      visualStyle="paper_editorial"
      musicMood="dark_tech"
      outroTransition="fade"
    >
      <Sequence durationInFrames={411}>
        <CameraRig shakeAtFrames={[96]}>
          <CartoonBackdrop visualStyle="paper_editorial" />
          <Sfx name="pop" at={6} volume={0.24} />
          <Sfx name="stamp_thud" at={96} volume={0.32} />
          <RobotMascot mood="curious" x={0} y={-170} scale={1.16} />
          <BigCartoonSticker
            topLabel="СЕКРЕТ ЭКОНОМИИ"
            value="СУБСИДИЯ"
            subLabel="AI-гиганты доплачивают за тебя"
            color="#D97706"
            x={0}
            y={140}
            rotate={-3}
            enterFrame={96}
          />
        </CameraRig>
      </Sequence>

      <Sequence from={411} durationInFrames={318}>
        <VaultComparisonScene />
      </Sequence>

      <Sequence from={729} durationInFrames={405}>
        <CameraRig>
          <CartoonBackdrop visualStyle="paper_editorial" />
          <Sfx name="whoosh_fast" at={0} volume={0.22} />
          <Sfx name="pop_high" at={8} volume={0.24} />
          <Sfx name="cash_register" at={45} volume={0.26} />
          <RobotMascot mood="rich" x={0} y={-230} scale={1.06} label="С КЭШЕМ ЕЩЁ КРУЧЕ" />
          <BigCartoonSticker
            topLabel="БЕЗ КЭША"
            value="$6 000"
            color="#334155"
            x={-210}
            y={80}
            rotate={-5}
            enterFrame={8}
          />
          <BigCartoonSticker
            topLabel="ПОДПИСКА"
            value="$200"
            subLabel="в 30× выгоднее!"
            color="#0D9488"
            x={210}
            y={95}
            rotate={4}
            enterFrame={45}
          />
        </CameraRig>
      </Sequence>

      <Sequence from={1134}>
        <LimitsClampScene />
      </Sequence>
    </CartoonReelShell>
  );
};
