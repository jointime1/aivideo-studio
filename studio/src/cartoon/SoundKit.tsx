import React, { useCallback } from "react";
import { Sequence, interpolate, staticFile, useVideoConfig } from "remotion";
import { Audio } from "@remotion/media";
import type { RemotionCaption } from "../components/KineticCaptions";

export type SfxName =
  | "ding"
  | "pop"
  | "pop_high"
  | "bubble_msg"
  | "whoosh"
  | "whoosh_fast"
  | "whoosh_deep"
  | "whip"
  | "stamp_thud"
  | "slash_strike"
  | "cash_register"
  | "coin_drop"
  | "alarm_buzz"
  | "boom_impact"
  | "riser_tension"
  | "clock_tick"
  | "glitch_cut"
  | "type_click";

export type MusicMood =
  | "dark_tech"
  | "playful_groove"
  | "tension_pulse"
  | "lofi_chill";

/**
 * Declarative Foley / UI SFX cue — drops a studio WAV at an exact local frame.
 * Zero external URLs; drop custom WAVs into studio/public/sfx/ to override any sound!
 */
export const Sfx: React.FC<{
  name: SfxName;
  at?: number;
  volume?: number;
}> = ({ name, at = 0, volume = 0.28 }) => {
  const audio = <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} />;
  if (at <= 0) {
    return audio;
  }
  return <Sequence from={Math.round(at)}>{audio}</Sequence>;
};

/**
 * Broadcast-grade sidechain-style Auto-Ducking Music Bed:
 * - Automatically ducks down under active speech (computed from word captions or RMS curve)
 * - Smoothly swells up during natural pauses, scene beats, and branded outro
 * - Smooth intro fade-in & outro fade-out (never cuts abruptly!)
 */
export const SmartMusicBed: React.FC<{
  mood: MusicMood;
  captions?: RemotionCaption[];
  /** Optional 10Hz voice activity curve [0..1] computed directly from WAV RMS */
  voiceActivityCurve?: number[];
  /** Volume during speech (default 0.065) */
  duckVol?: number;
  /** Volume during pauses & outro swell (default 0.22) */
  swellVol?: number;
}> = ({
  mood,
  captions = [],
  voiceActivityCurve,
  duckVol = 0.065,
  swellVol = 0.22,
}) => {
  const { fps, durationInFrames } = useVideoConfig();

  const volumeFn = useCallback(
    (f: number) => {
      const tSec = f / fps;
      // Global fade-in (0.4s) and fade-out (0.75s)
      const edgeEnv = interpolate(
        f,
        [0, Math.round(0.4 * fps), Math.max(1, durationInFrames - Math.round(0.75 * fps)), Math.max(2, durationInFrames - 1)],
        [0.0, 1.0, 1.0, 0.0],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
      );

      let speechPresence = 0;

      if (voiceActivityCurve && voiceActivityCurve.length > 0) {
        const idx = Math.floor(tSec * 10);
        if (idx >= 0 && idx < voiceActivityCurve.length) {
          speechPresence = Math.max(0, Math.min(1, voiceActivityCurve[idx]));
        }
      } else if (captions.length > 0) {
        const tMs = tSec * 1000;
        // Look ahead 120ms (sidechain attack) and hold 280ms (smooth release)
        const attackMs = 120;
        const releaseMs = 280;
        for (let i = 0; i < captions.length; i++) {
          const c = captions[i];
          if (tMs >= c.startMs - attackMs && tMs <= c.endMs + releaseMs) {
            if (tMs >= c.startMs && tMs <= c.endMs) {
              speechPresence = 1;
              break;
            }
            if (tMs < c.startMs) {
              const p = 1 - (c.startMs - tMs) / attackMs;
              speechPresence = Math.max(speechPresence, p);
            } else {
              const p = 1 - (tMs - c.endMs) / releaseMs;
              speechPresence = Math.max(speechPresence, p);
            }
          }
        }
      }

      const targetVol = swellVol - speechPresence * (swellVol - duckVol);
      return Math.max(0, targetVol * edgeEnv);
    },
    [captions, duckVol, durationInFrames, fps, swellVol, voiceActivityCurve]
  );

  return <Audio src={staticFile(`music/${mood}.wav`)} volume={volumeFn} loop />;
};
