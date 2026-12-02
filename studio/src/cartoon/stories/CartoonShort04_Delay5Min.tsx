import React from "react";
import { Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CameraRig, ComicSpeedLines } from "../CartoonEffects";
import {
  BigCartoonSticker,
  CartoonPhone,
  CashBonfire,
  HumanCharacter,
  RobotMascot,
} from "../CartoonPrimitives";
import { CartoonBackdrop, CartoonReelShell } from "../CartoonStage";
import { Sfx } from "../SoundKit";
import shortsData from "../data/shortsData.json";
import { COLORS, FONTS } from "../../theme";

const data = shortsData.short_04;

const StopwatchScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 150 } });
  const angle = interpolate(frame, [0, 150], [0, 300]);

  return (
    <CameraRig>
      <CartoonBackdrop theme="obsidian" />
      <Sfx name="clock_tick" at={6} volume={0.30} />
      <Sfx name="clock_tick" at={36} volume={0.26} />
      <Sfx name="pop" at={20} volume={0.25} />
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: `translate(-50%, -50%) translateY(-130px) scale(${pop})`,
        }}
      >
        <svg width="380" height="420" viewBox="0 0 380 420" fill="none">
          <rect x="160" y="18" width="60" height="32" rx="10" fill="#CBD5E1" stroke="#0B0C10" strokeWidth="7" />
          <circle cx="190" cy="220" r="165" fill="#1B2234" stroke="#0B0C10" strokeWidth="10" />
          <circle cx="190" cy="220" r="138" fill="#0F1420" stroke={COLORS.accent} strokeWidth="6" />
          <g transform={`translate(190 220) rotate(${angle})`}>
            <line x1="0" y1="0" x2="0" y2="-104" stroke={COLORS.accent} strokeWidth="12" strokeLinecap="round" />
            <circle cx="0" cy="0" r="16" fill="#FFF" stroke="#0B0C10" strokeWidth="5" />
          </g>
        </svg>
      </div>
      <BigCartoonSticker value="05:00" topLabel="ПОЧЕМУ НЕ 10 СЕК?" color={COLORS.accent} x={0} y={170} rotate={-3} enterFrame={20} />
    </CameraRig>
  );
};

const DelayHackScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sandP = interpolate(frame, [0, 260], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const sliderX = spring({ frame: Math.max(0, frame - 24), fps, config: { damping: 14, stiffness: 120 } });

  return (
    <CameraRig>
      <CartoonBackdrop theme="emerald" />
      <Sfx name="whoosh_fast" at={0} volume={0.22} />
      <Sfx name="ding" at={28} volume={0.26} />

      <RobotMascot mood="happy" x={-220} y={-310} scale={0.9} label="ЗАДЕРЖКА 4–6 МИН" />
      <HumanCharacter role="vip" mood="happy" x={230} y={-300} scale={0.9} label="VIP ДОВОЛЕН ✓" />

      <div
        style={{
          position: "absolute",
          left: 95,
          right: 95,
          top: 920,
          backgroundColor: "#141824",
          border: "6px solid #0B0C10",
          borderRadius: 26,
          padding: "24px 32px",
          boxShadow: "0 14px 0 #0B0C10",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontFamily: FONTS.mono,
            fontSize: 28,
            fontWeight: 900,
            color: "#FFF",
            marginBottom: 18,
          }}
        >
          <span>⏱ ТАЙМЕР ОТВЕТА</span>
          <span style={{ color: "#2EC4B6" }}>
            {Math.round(interpolate(sliderX, [0, 1], [10, 300]))} сек (5 мин)
          </span>
        </div>
        <div style={{ height: 26, borderRadius: 99, backgroundColor: "#0B0C10", position: "relative" }}>
          <div
            style={{
              width: `${interpolate(sliderX, [0, 1], [12, 76])}%`,
              height: "100%",
              borderRadius: 99,
              backgroundColor: "#2EC4B6",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: `${interpolate(sliderX, [0, 1], [12, 76])}%`,
              top: "50%",
              transform: "translate(-50%, -50%)",
              width: 48,
              height: 48,
              borderRadius: 99,
              backgroundColor: "#FFF",
              border: "6px solid #0B0C10",
            }}
          />
        </div>
        <div style={{ marginTop: 14, fontFamily: FONTS.mono, fontSize: 20, color: "#94A3B8" }}>
          Прогресс симуляции «менеджер печатает...» {Math.round(sandP * 100)}%
        </div>
      </div>
    </CameraRig>
  );
};

export const CartoonShort04_Delay5Min: React.FC = () => {
  return (
    <CartoonReelShell
      audioFile={data.audioFile}
      captions={data.captions}
      hookTitle={data.title}
      visualStyle="swiss_dark"
      musicMood="tension_pulse"
    >
      <Sequence durationInFrames={153}>
        <StopwatchScene />
      </Sequence>

      <Sequence from={153} durationInFrames={291}>
        <CameraRig shakeAtFrames={[65]}>
          <CartoonBackdrop theme="bali_sunset" />
          <Sfx name="whoosh_deep" at={0} volume={0.22} />
          <Sfx name="stamp_thud" at={65} volume={0.32} />
          <HumanCharacter role="vip" mood="angry" x={-180} y={-200} scale={1.04} label="VIP-КЛИЕНТ" />
          <RobotMascot mood="sweating" x={220} y={-190} scale={0.86} label="AI-БОТ" />
          <BigCartoonSticker
            topLabel="ПРЕМИУМ-СЕГМЕНТ"
            value="НЕТ ИИ!"
            subLabel="не хотят общаться с ботом"
            color="#DC2626"
            x={0}
            y={210}
            rotate={-3}
            enterFrame={65}
          />
        </CameraRig>
      </Sequence>

      <Sequence from={444} durationInFrames={378}>
        <CameraRig shakeAtFrames={[240, 280]}>
          <CartoonBackdrop theme="warm_alert" />
          <Sfx name="whip" at={0} volume={0.24} />
          <Sfx name="bubble_msg" at={8} volume={0.25} />
          <Sfx name="bubble_msg" at={42} volume={0.26} />
          <Sfx name="alarm_buzz" at={240} volume={0.28} />
          <Sfx name="alarm_buzz" at={280} volume={0.28} />
          <CartoonPhone
            headerTitle="Виллы Бали VIP"
            headerStatus="⚡ ответ за 10 сек"
            x={-60}
            y={-120}
            scale={0.96}
            messages={[
              { from: "user", text: "Интересует вилла за $2M", atFrame: 8 },
              { from: "bot", text: "Здравствуйте! Вот 5 вариантов...", sub: "⚡ 00:10 — СПАЛИЛСЯ!", atFrame: 42 },
              { from: "alert", text: "ОПЕРАТОР!!", atFrame: 240 },
              { from: "alert", text: "ДАЙТЕ ЖИВОГО ОПЕРАТОРА!!", atFrame: 280 },
            ]}
          />
          <HumanCharacter role="vip" mood="angry" x={300} y={60} scale={0.9} enterFrame={180} />
        </CameraRig>
      </Sequence>

      <Sequence from={822} durationInFrames={330}>
        <DelayHackScene />
      </Sequence>

      <Sequence from={1152} durationInFrames={210}>
        <CameraRig shakeAtFrames={[138]}>
          <CartoonBackdrop theme="obsidian" />
          <Sfx name="pop" at={15} volume={0.24} />
          <Sfx name="slash_strike" at={138} volume={0.30} />
          <Sfx name="riser_tension" at={172} volume={0.26} />
          <RobotMascot mood="sweating" x={0} y={-160} scale={1.15} />
          <BigCartoonSticker
            topLabel="ЦЕНА ЗАЯВКИ"
            value="УПАЛА ↓"
            subLabel="...вроде как 👀"
            color="#D97706"
            strike
            strikeAtFrame={138}
            x={0}
            y={150}
            rotate={-2}
            enterFrame={15}
          />
        </CameraRig>
      </Sequence>

      <Sequence from={1362}>
        <CameraRig shakeAtFrames={[4, 78]} shakeIntensity={15}>
          <CartoonBackdrop theme="warm_alert" />
          <ComicSpeedLines color="#E64002" opacity={0.24} />
          <Sfx name="boom_impact" at={4} volume={0.38} />
          <Sfx name="stamp_thud" at={78} volume={0.30} />
          <CashBonfire amountLabel="$10 000 ЗА 3 МЕС" x={-60} y={-80} scale={1.12} />
          <RobotMascot mood="shocked" x={280} y={-240} scale={0.82} />
          <BigCartoonSticker
            value="ДОРОЖЕ ЛЮДЕЙ!"
            color="#DC2626"
            x={0}
            y={205}
            rotate={2}
            enterFrame={78}
          />
        </CameraRig>
      </Sequence>
    </CartoonReelShell>
  );
};
