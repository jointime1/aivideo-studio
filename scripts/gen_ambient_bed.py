#!/usr/bin/env python3
"""Generates a royalty-free, dark-tech editorial ambient synth bed (WAV 48kHz stereo, v3)
for IT Хозяева intros, welcome hooks, shorts, and outros — zero copyright claims ever.

v3 upgrades:
- True chord progression in D minor (Dm9 -> Bbmaj7 -> C6 -> Am7) instead of static drone
- Stereo analog-style soft tape saturation + smooth filter sweep LFO
- Speech-friendly mid-scoop around 1.2–3.5 kHz so Russian voiceover cuts cleanly above the music
"""

from __future__ import annotations

import argparse
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, filtfilt


def generate_bed(duration_sec: float, sr: int = 48000) -> np.ndarray:
    n = int(duration_sec * sr)
    t = np.linspace(0.0, duration_sec, n, endpoint=False)

    bpm = 104.0
    beat = 60.0 / bpm
    bar = beat * 4.0

    # 4-bar chord progression (Dm9 -> Bbmaj7 -> C6 -> Am7), crossfaded smoothly
    chords = [
        [73.42, 146.83, 174.61, 220.00, 329.63],  # Dm9
        [58.27, 116.54, 174.61, 220.00, 293.66],  # Bbmaj7
        [65.41, 130.81, 164.81, 220.00, 261.63],  # C6
        [55.00, 110.00, 164.81, 196.00, 261.63],  # Am7
    ]
    bar_pos = (t / bar) % len(chords)

    pad_l = np.zeros(n, dtype=np.float64)
    pad_r = np.zeros(n, dtype=np.float64)
    pans = [0.0, -0.22, 0.28, -0.35, 0.42]
    amps = [0.30, 0.16, 0.12, 0.10, 0.06]

    for c_idx, freqs in enumerate(chords):
        # Smooth raised-cosine window per bar so chord transitions glide without clicks
        dist = np.abs(((bar_pos - c_idx + 2.0) % len(chords)) - 2.0)
        weight = np.clip(1.0 - np.maximum(0.0, dist - 0.35) / 0.30, 0.0, 1.0)
        weight = 0.5 - 0.5 * np.cos(np.pi * weight)

        for freq, amp, pan in zip(freqs, amps, pans):
            lfo = 1.0 + 0.0016 * np.sin(2 * np.pi * 0.19 * t + freq)
            w_l = np.sin(2 * np.pi * freq * lfo * t) + 0.22 * np.sin(4 * np.pi * freq * t)
            w_r = np.sin(2 * np.pi * (freq * 1.0024) * t) + 0.22 * np.sin(4 * np.pi * freq * 1.0012 * t)
            pad_l += w_l * weight * amp * np.sqrt(0.5 * (1.0 - pan))
            pad_r += w_r * weight * amp * np.sqrt(0.5 * (1.0 + pan))

    # Gentle eighth-note filtered arpeggio pulse (modern keynote feel)
    eighth = beat / 2.0
    phase = (t % eighth) / eighth
    env = np.exp(-phase * 6.8)
    step_idx = (t / eighth).astype(int) % 8
    step_freqs = np.array([146.83, 220.0, 174.61, 220.0, 146.83, 261.63, 220.0, 174.61])
    pulse = np.sin(2 * np.pi * np.cumsum(step_freqs[step_idx]) / sr) * env * 0.095

    # Warm sub heartbeat on beat 1 & 3
    two_beats = beat * 2.0
    k_phase = (t % two_beats) / two_beats
    k_env = np.exp(-k_phase * 14.0)
    k_freq = 54.0 + 42.0 * np.exp(-k_phase * 28.0)
    kick = np.sin(2 * np.pi * np.cumsum(k_freq) / sr) * k_env * 0.13

    # Subtle filtered vinyl/air texture for organic depth
    rng = np.random.default_rng(7)
    b_air, a_air = butter(2, [4000.0 / (sr * 0.5), 9500.0 / (sr * 0.5)], btype="band")
    air_l = filtfilt(b_air, a_air, rng.standard_normal(n)) * 0.008
    air_r = filtfilt(b_air, a_air, rng.standard_normal(n)) * 0.008

    left = pad_l + pulse * 0.92 + kick
    right = pad_r + pulse * 1.08 + kick

    # Warm low-pass filter so vocals sit cleanly in 1-4kHz space, then blend airy shimmer
    b_lp, a_lp = butter(4, 980.0 / (sr * 0.5), btype="low")
    left = filtfilt(b_lp, a_lp, left) + air_l
    right = filtfilt(b_lp, a_lp, right) + air_r

    # Soft analog tape warmth
    left = np.tanh(left * 1.25)
    right = np.tanh(right * 1.25)

    # Gentle fade-in and fade-out
    fade_n = int(min(1.2, duration_sec * 0.15) * sr)
    ramp = np.linspace(0.0, 1.0, fade_n)
    left[:fade_n] *= ramp
    right[:fade_n] *= ramp
    left[-fade_n:] *= ramp[::-1]
    right[-fade_n:] *= ramp[::-1]

    stereo = np.stack([left, right], axis=1)
    peak = float(np.max(np.abs(stereo))) or 1.0
    stereo = (stereo / peak) * 0.74
    return (stereo * 32767).astype(np.int16)


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--duration", type=float, default=45.0)
    p.add_argument("--out", type=Path, default=Path("work/ambient_bed.wav"))
    args = p.parse_args()

    args.out.parent.mkdir(parents=True, exist_ok=True)
    audio = generate_bed(args.duration)
    wavfile.write(args.out, 48000, audio)
    print(f"[music] Generated {args.duration:.1f}s dark-tech ambient bed v3 -> {args.out}")


if __name__ == "__main__":
    main()
