import React from "react";
import { Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CameraRig, ComicSpeedLines } from "../CartoonEffects";
import {
  BigCartoonSticker,
  CartoonPhone,
  HumanCharacter,
  RobotMascot,
} from "../CartoonPrimitives";
import { CartoonBackdrop, CartoonReelShell } from "../CartoonStage";
import { Sfx } from "../SoundKit";
import shortsData from "../data/shortsData.json";
import { COLORS, FONTS } from "../../theme";

const data = shortsData.short_01;

const ContextTowerScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const blocks = [
    { label: "SYSTEM PROMPT", sub: "6 000 токенов", col: "#334155", h: 98 },
    { label: "CRM + ОБЪЕКТЫ", sub: "8 500 токенов", col: "#1E3A5F", h: 112 },
    { label: "ИСТОРИЯ ЧАТА", sub: "8 500 токенов", col: "#312E81", h: 112 },
    { label: "«СПАСИБО!»", sub: "+10 токенов", col: COLORS.accent, h: 74 },
  ];

  const scanProgress = (frame % 54) / 54;
  const scanY = interpolate(scanProgress, [0, 1], [0, 440]);

  return (
    <CameraRig shakeAtFrames={[45]}>
      <CartoonBackdrop theme="warm_alert" />
      <Sfx name="whoosh_deep" at={0} volume={0.24} />
      <Sfx name="type_click" at={6} volume={0.22} />
      <Sfx name="type_click" at={12} volume={0.22} />
      <Sfx name="type_click" at={18} volume={0.22} />
      <Sfx name="stamp_thud" at={45} volume={0.3} />

      <div
        style={{
          position: "absolute",
          top: 170,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: FONTS.mono,
          fontSize: 30,
          fontWeight: 900,
          color: "#FFB703",
          letterSpacing: "0.06em",
        }}
      >
        ПЕРЕЧИТЫВАЕТ ВСЁ ЗАНОВО!
      </div>

      <div
        style={{
          position: "absolute",
          left: 95,
          top: 260,
          width: 580,
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        {blocks.map((b, i) => {
          const p = spring({ frame: Math.max(0, frame - i * 6), fps, config: { damping: 13, stiffness: 180 } });
          return (
            <div
              key={b.label}
              style={{
                height: b.h,
                backgroundColor: b.col,
                border: "5px solid #0B0C10",
                borderRadius: 20,
                padding: "0 28px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                boxShadow: "0 10px 0 #0B0C10",
                transform: `scale(${p}) translateX(${interpolate(p, [0, 1], [-40, 0])}px)`,
                fontFamily: FONTS.sans,
                color: COLORS.white,
              }}
            >
              <span style={{ fontSize: 28, fontWeight: 900 }}>{b.label}</span>
              <span style={{ fontFamily: FONTS.mono, fontSize: 22, fontWeight: 700, opacity: 0.92 }}>
                {b.sub}
              </span>
            </div>
          );
        })}

        <div
          style={{
            position: "absolute",
            left: -24,
            right: -24,
            top: scanY,
            height: 12,
            borderRadius: 99,
            backgroundColor: "#FFE66D",
            boxShadow: "0 0 28px 10px rgba(230,64,2,0.85)",
          }}
        />
      </div>

      <RobotMascot mood="sweating" x={320} y={-80} scale={0.82} label="23 000 токен." />

      <BigCartoonSticker
        topLabel="КАЖДЫЙ ШАГ"
        value="×100%"
        subLabel="оплачивается целиком"
        color="#DC2626"
        x={0}
        y={155}
        rotate={-2}
        enterFrame={45}
      />
    </CameraRig>
  );
};

export const CartoonShort01_Spasibo: React.FC = () => {
  return (
    <CartoonReelShell
      audioFile={data.audioFile}
      captions={data.captions}
      hookTitle={data.title}
      visualStyle="swiss_dark"
      musicMood="dark_tech"
    >
      <Sequence durationInFrames={171}>
        <CameraRig>
          <CartoonBackdrop theme="obsidian" />
          <Sfx name="pop" at={4} volume={0.26} />
          <Sfx name="pop_high" at={18} volume={0.24} />
          <RobotMascot mood="curious" x={0} y={-90} scale={1.22} label="СКРЫТАЯ ЛОВУШКА" />
          <BigCartoonSticker
            topLabel="МНОГИЕ НЕ ЗНАЮТ"
            value="?!?"
            color="#2563EB"
            x={260}
            y={-320}
            rotate={10}
            enterFrame={18}
          />
        </CameraRig>
      </Sequence>

      <Sequence from={171} durationInFrames={219}>
        <CameraRig>
          <CartoonBackdrop theme="night_blue" />
          <Sfx name="whoosh_fast" at={0} volume={0.22} />
          <Sfx name="bubble_msg" at={4} volume={0.25} />
          <Sfx name="bubble_msg" at={32} volume={0.30} />
          <Sfx name="pop_high" at={78} volume={0.24} />
          <Sfx name="bubble_msg" at={120} volume={0.25} />
          <CartoonPhone
            headerTitle="AI-Риэлтор"
            headerStatus="23 000 токенов"
            x={-70}
            y={-120}
            scale={0.96}
            messages={[
              { from: "bot", text: "Забронировал показ на субботу в 11:00!", atFrame: 4 },
              { from: "user", text: "Спасибо! 😊", sub: "+10 токенов всего", atFrame: 32 },
              { from: "bot", text: "Всегда рад помочь!", atFrame: 120 },
            ]}
          />
          <HumanCharacter role="client" mood="happy" x={300} y={70} scale={0.92} enterFrame={12} label="КЛИЕНТ" />
          <BigCartoonSticker
            topLabel="ВСЕГО ЛИШЬ"
            value="+10"
            subLabel="токенов"
            color="#0D9488"
            x={250}
            y={-280}
            rotate={7}
            enterFrame={78}
          />
        </CameraRig>
      </Sequence>

      <Sequence from={390} durationInFrames={180}>
        <CameraRig>
          <CartoonBackdrop theme="emerald" />
          <Sfx name="whoosh_fast" at={0} volume={0.2} />
          <Sfx name="coin_drop" at={10} volume={0.28} />
          <RobotMascot mood="happy" x={0} y={-230} scale={1.08} />
          <BigCartoonSticker
            topLabel="ОЖИДАНИЕ (SONNET)"
            value="2 коп."
            subLabel="ну это же 1 слово!"
            color="#0D9488"
            x={0}
            y={90}
            rotate={-3}
            enterFrame={10}
          />
        </CameraRig>
      </Sequence>

      <Sequence from={570} durationInFrames={204}>
        <CameraRig shakeAtFrames={[16, 105]} shakeIntensity={14}>
          <CartoonBackdrop theme="warm_alert" />
          <ComicSpeedLines color="#E64002" opacity={0.22} />
          <Sfx name="whip" at={0} volume={0.28} />
          <Sfx name="slash_strike" at={16} volume={0.32} />
          <Sfx name="stamp_thud" at={45} volume={0.28} />
          <Sfx name="boom_impact" at={105} volume={0.36} />
          <Sfx name="cash_register" at={108} volume={0.24} />
          <RobotMascot mood="shocked" x={0} y={-270} scale={1.05} />
          <BigCartoonSticker
            topLabel="ОЖИДАНИЕ"
            value="2 коп."
            color="#334155"
            strike
            strikeAtFrame={16}
            x={-210}
            y={10}
            rotate={-6}
            enterFrame={0}
          />
          <BigCartoonSticker
            topLabel="РЕАЛЬНОСТЬ SONNET"
            value="4 ₽"
            color="#D97706"
            x={210}
            y={20}
            rotate={5}
            enterFrame={45}
          />
          <BigCartoonSticker
            topLabel="РЕАЛЬНОСТЬ FABLE"
            value="20 ₽"
            subLabel="ЗА ОДНО «СПАСИБО»!"
            color={COLORS.accent}
            x={0}
            y={210}
            rotate={-2}
            enterFrame={105}
          />
        </CameraRig>
      </Sequence>

      <Sequence from={774}>
        <ContextTowerScene />
      </Sequence>
    </CartoonReelShell>
  );
};
