#!/usr/bin/env python3
"""Generates a royalty-free, dark-tech editorial ambient synth bed (WAV 48kHz stereo)
for IT Хозяева intros, welcome hooks, and outros — zero copyright claims ever.
Warm sub-bass drone + subtle fifth pad + gentle filtered pulse at 104 BPM.
"""

import argparse
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, filtfilt


def generate_bed(duration_sec: float, sr: int = 48000) -> np.ndarray:
    n = int(duration_sec * sr)
    t = np.linspace(0.0, duration_sec, n, endpoint=False)

    # Dark modern tech chord progression in D minor (D2 -> Bb1 -> C2 -> A1)
    # Slow 4-bar chord cycle (~9.23s per cycle at 104 BPM)
    bpm = 104.0
    beat = 60.0 / bpm
    bar = beat * 4.0

    # Smooth harmonic pad (D2=73.42, A2=110.0, F3=174.61, C4=261.63, E4=329.63)
    pad_l = np.zeros(n, dtype=np.float64)
    pad_r = np.zeros(n, dtype=np.float64)

    voices = [
        (73.42, 0.28, 0.0),    # D2 sub
        (110.00, 0.16, 0.25),  # A2 fifth
        (146.83, 0.14, -0.2),  # D3 octave
        (174.61, 0.10, 0.35),  # F3 minor 3rd
        (220.00, 0.08, -0.35), # A3
        (261.63, 0.05, 0.45),  # C4 minor 7th
    ]
    for freq, amp, pan in voices:
        # Slight warm stereo detune + slow LFO shimmer
        detune = 1.0 + 0.0018 * np.sin(2 * np.pi * 0.17 * t + freq)
        w_l = np.sin(2 * np.pi * freq * detune * t) + 0.25 * np.sin(4 * np.pi * freq * t)
        w_r = np.sin(2 * np.pi * (freq * 1.0022) * t) + 0.25 * np.sin(4 * np.pi * freq * 1.001 * t)
        gain_l = amp * np.sqrt(0.5 * (1.0 - pan))
        gain_r = amp * np.sqrt(0.5 * (1.0 + pan))
        pad_l += w_l * gain_l
        pad_r += w_r * gain_r

    # Gentle eighth-note filtered pulse (modern Stripe/Linear keynote feel)
    eighth = beat / 2.0
    phase = (t % eighth) / eighth
    env = np.exp(-phase * 6.5)
    # Subtle alternating root / fifth pluck
    step_idx = (t / eighth).astype(int) % 8
    step_freqs = np.array([146.83, 220.0, 174.61, 220.0, 146.83, 261.63, 220.0, 174.61])
    pulse_f = step_freqs[step_idx]
    pulse = np.sin(2 * np.pi * np.cumsum(pulse_f) / sr) * env * 0.10

    # Soft kick-like sub thump on beat 1 & 3 (very subtle)
    two_beats = beat * 2.0
    k_phase = (t % two_beats) / two_beats
    k_env = np.exp(-k_phase * 14.0)
    k_freq = 55.0 + 45.0 * np.exp(-k_phase * 28.0)
    kick = np.sin(2 * np.pi * np.cumsum(k_freq) / sr) * k_env * 0.14

    left = pad_l + pulse * 0.92 + kick
    right = pad_r + pulse * 1.08 + kick

    # Warm low-pass filter so it sits cleanly UNDER human speech without clashing with 1-4kHz vocal clarity
    b, a = butter(4, 950.0 / (sr * 0.5), btype="low")
    left = filtfilt(b, a, left)
    right = filtfilt(b, a, right)

    # Gentle fade-in and fade-out
    fade_n = int(min(1.2, duration_sec * 0.15) * sr)
    ramp = np.linspace(0.0, 1.0, fade_n)
    left[:fade_n] *= ramp
    right[:fade_n] *= ramp
    left[-fade_n:] *= ramp[::-1]
    right[-fade_n:] *= ramp[::-1]

    stereo = np.stack([left, right], axis=1)
    peak = np.max(np.abs(stereo)) or 1.0
    stereo = (stereo / peak) * 0.72
    return (stereo * 32767).astype(np.int16)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--duration", type=float, default=45.0)
    p.add_argument("--out", type=Path, default=Path("work/ambient_bed.wav"))
    args = p.parse_args()

    args.out.parent.mkdir(parents=True, exist_ok=True)
    audio = generate_bed(args.duration)
    wavfile.write(args.out, 48000, audio)
    print(f"[music] Generated {args.duration:.1f}s dark-tech ambient bed -> {args.out}")


if __name__ == "__main__":
    main()
