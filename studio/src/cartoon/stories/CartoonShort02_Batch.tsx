import React from "react";
import { Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CameraRig, ComicSpeedLines } from "../CartoonEffects";
import {
  BigCartoonSticker,
  RobotMascot,
  ServerRackProp,
} from "../CartoonPrimitives";
import { CartoonBackdrop, CartoonReelShell } from "../CartoonStage";
import { Sfx } from "../SoundKit";
import shortsData from "../data/shortsData.json";
import { COLORS, FONTS } from "../../theme";

const data = shortsData.short_02;

const BatchConveyorScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const envelopes = ["Чат #1", "Анализ #2", "Посты #3", "Отчёт #4", "Диалог #5"];

  return (
    <CameraRig>
      <CartoonBackdrop visualStyle="neon_cyber" />
      <Sfx name="whoosh_fast" at={0} volume={0.22} />
      {envelopes.map((_, idx) => (
        <Sfx key={`esfx_${idx}`} name="pop_high" at={idx * 14 + 4} volume={0.18} />
      ))}

      {envelopes.map((lbl, idx) => {
        const p = spring({
          frame: Math.max(0, frame - idx * 14),
          fps,
          config: { damping: 14, stiffness: 120 },
        });
        const startX = -380 + idx * 185;
        const x = interpolate(p, [0, 1], [startX, 0]);
        const y = interpolate(p, [0, 0.5, 1], [-360, -250, -60]);
        const op = interpolate(p, [0, 0.85, 1], [1, 1, 0.25]);
        return (
          <div
            key={lbl}
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              transform: `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${(idx - 2) * 8}deg)`,
              opacity: op,
              backgroundColor: "#F8FAFC",
              color: "#0B0C10",
              border: "4px solid #0B0C10",
              borderRadius: 14,
              padding: "12px 22px",
              fontFamily: FONTS.mono,
              fontSize: 22,
              fontWeight: 900,
              boxShadow: "0 8px 0 #0B0C10",
            }}
          >
            ✉ {lbl}
          </div>
        );
      })}

      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: "translate(-50%, -50%) translateY(60px)",
          width: 560,
          height: 290,
          backgroundColor: "#0F172A",
          border: "6px solid #00F5D4",
          borderRadius: 32,
          boxShadow: "0 18px 0 #050712, 0 0 48px rgba(0,245,212,0.22)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          gap: 12,
        }}
      >
        <div
          style={{
            backgroundColor: "#00D4B8",
            border: "4px solid #0B0C10",
            borderRadius: 12,
            padding: "8px 24px",
            fontFamily: FONTS.mono,
            fontSize: 32,
            fontWeight: 900,
            color: "#070917",
          }}
        >
          📦 BATCH-ПАКЕТ
        </div>
        <div style={{ fontSize: 30, fontWeight: 800, color: "#CBD5E1", fontFamily: FONTS.sans }}>
          100+ задач за 1 отправку · до 24ч
        </div>
      </div>

      <RobotMascot mood="happy" x={310} y={-280} scale={0.76} />
    </CameraRig>
  );
};

const DayNightServerScene: React.FC = () => {
  const frame = useCurrentFrame();
  const nightP = interpolate(frame, [165, 225], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const isNight = nightP > 0.5;
  const sunY = interpolate(nightP, [0, 1], [210, 560]);
  const moonY = interpolate(nightP, [0, 1], [540, 210]);

  return (
    <CameraRig shakeAtFrames={[6]}>
      <CartoonBackdrop theme={isNight ? "cyber_grid" : "warm_alert"} visualStyle="neon_cyber" />
      <Sfx name="alarm_buzz" at={6} volume={0.24} />
      <Sfx name="whoosh_deep" at={175} volume={0.26} />
      <Sfx name="ding" at={215} volume={0.2} />

      <div
        style={{
          position: "absolute",
          left: 160,
          top: sunY,
          width: 140,
          height: 140,
          borderRadius: 999,
          backgroundColor: "#FFB703",
          border: "6px solid #0B0C10",
          boxShadow: "0 0 60px rgba(255,183,3,0.7)",
          opacity: 1 - nightP,
        }}
      />

      <div style={{ opacity: nightP }}>
        <svg
          width="160"
          height="160"
          viewBox="0 0 160 160"
          style={{ position: "absolute", right: 140, top: moonY }}
        >
          <path
            d="M 96 20 A 60 60 0 1 0 140 112 A 48 48 0 1 1 96 20 Z"
            fill="#FDE68A"
            stroke="#0B0C10"
            strokeWidth="6"
          />
        </svg>
        {[
          [160, 210],
          [320, 260],
          [520, 190],
          [710, 280],
          [240, 360],
        ].map(([sx, sy], i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: sx,
              top: sy,
              width: 14,
              height: 14,
              borderRadius: 99,
              backgroundColor: "#00F5D4",
              opacity: 0.6 + Math.sin(frame * 0.15 + i) * 0.4,
            }}
          />
        ))}
      </div>

      <ServerRackProp mode={isNight ? "idle" : "hot"} x={-120} y={-50} scale={1.18} />
      <RobotMascot
        mood={isNight ? "sleep" : "sweating"}
        x={240}
        y={20}
        scale={0.95}
        label={isNight ? "ПРОСТОЙ GPU" : "ПИК НАГРУЗКИ"}
      />
    </CameraRig>
  );
};

export const CartoonShort02_Batch: React.FC = () => {
  return (
    <CartoonReelShell
      audioFile={data.audioFile}
      captions={data.captions}
      hookTitle={data.title}
      visualStyle="neon_cyber"
      musicMood="lofi_chill"
      outroTransition="wipe"
    >
      <Sequence durationInFrames={174}>
        <CameraRig>
          <CartoonBackdrop visualStyle="neon_cyber" />
          <Sfx name="glitch_cut" at={2} volume={0.22} />
          <Sfx name="pop" at={14} volume={0.26} />
          <RobotMascot mood="curious" x={0} y={-140} scale={1.15} />
          <BigCartoonSticker
            topLabel="О НЁМ ЕДИНИЦЫ ЗНАЮТ"
            value="BATCH"
            subLabel="отложенный режим API"
            color="#00D4B8"
            x={0}
            y={150}
            rotate={-3}
            enterFrame={14}
          />
        </CameraRig>
      </Sequence>

      <Sequence from={174} durationInFrames={240}>
        <CameraRig>
          <CartoonBackdrop visualStyle="neon_cyber" />
          <Sfx name="whoosh_fast" at={0} volume={0.22} />
          <Sfx name="pop_high" at={12} volume={0.24} />
          <Sfx name="pop_high" at={34} volume={0.24} />
          <Sfx name="pop_high" at={54} volume={0.24} />
          <BigCartoonSticker value="Anthropic" color="#D97706" x={-200} y={-240} rotate={-5} enterFrame={12} />
          <BigCartoonSticker value="OpenAI" color="#0D9488" x={200} y={-120} rotate={4} enterFrame={34} />
          <BigCartoonSticker value="Google" color="#2563EB" x={-140} y={40} rotate={-3} enterFrame={54} />
          <RobotMascot mood="happy" x={250} y={140} scale={0.85} label="ЕСТЬ У ВСЕХ!" />
        </CameraRig>
      </Sequence>

      <Sequence from={414} durationInFrames={318}>
        <BatchConveyorScene />
      </Sequence>

      <Sequence from={732} durationInFrames={201}>
        <CameraRig shakeAtFrames={[22]}>
          <CartoonBackdrop theme="emerald" visualStyle="neon_cyber" />
          <ComicSpeedLines color="#00F5D4" opacity={0.18} />
          <Sfx name="slash_strike" at={18} volume={0.32} />
          <Sfx name="cash_register" at={22} volume={0.30} />
          <BigCartoonSticker
            topLabel="ОБЫЧНЫЙ API"
            value="100%"
            color="#334155"
            strike
            strikeAtFrame={18}
            x={0}
            y={-220}
            rotate={-4}
            enterFrame={0}
          />
          <BigCartoonSticker
            topLabel="BATCH-РЕЖИМ"
            value="÷2 ДЕШЕВЛЕ"
            subLabel="−50% НА КАЖДЫЙ ЗАПРОС"
            color="#10B981"
            x={0}
            y={40}
            rotate={3}
            enterFrame={22}
          />
          <RobotMascot mood="rich" x={300} y={-320} scale={0.74} />
        </CameraRig>
      </Sequence>

      <Sequence from={933} durationInFrames={453}>
        <DayNightServerScene />
      </Sequence>

      <Sequence from={1386}>
        <CameraRig>
          <CartoonBackdrop theme="emerald" visualStyle="neon_cyber" />
          <Sfx name="ding" at={16} volume={0.26} />
          <RobotMascot mood="happy" x={0} y={-270} scale={1.02} label="УТИЛИЗАЦИЯ GPU" />
          <BigCartoonSticker
            topLabel="СРОК ОТВЕТА"
            value="ДО 24 Ч"
            subLabel="в 2 раза дешевле"
            color={COLORS.accent}
            x={0}
            y={180}
            rotate={-2}
            enterFrame={16}
          />
        </CameraRig>
      </Sequence>
    </CartoonReelShell>
  );
};
