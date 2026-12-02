#!/usr/bin/env python3
"""Generate crisp, royalty-free local SFX pack (WAV 48kHz stereo) into studio/public/sfx/
so all Remotion compositions render 100% offline with zero external remotion.media dependencies.

Works with numpy/scipy when available, and gracefully falls back to pure Python stdlib
so SFX generation never fails even before setting up the Python venv.

Generates:
- ding.wav   : clean warm harmonic glass ping (callouts, metric cards, CTA pills)
- whoosh.wav : cinematic stereo filtered air sweep (intros, outros)
- whip.wav   : snappy tight transition whip-pan swish (chapter bumpers, transitions)
- pop.wav    : crisp modern UI pop (caption / badge reveal)
"""

from __future__ import annotations

import argparse
import math
import random
import struct
import wave
from pathlib import Path

SR = 48000


def _write_wav_stdlib(path: Path, left: list[float], right: list[float], peak_scale: float = 0.85) -> None:
    peak = max((max(abs(a), abs(b)) for a, b in zip(left, right)), default=1.0) or 1.0
    frames = bytearray()
    for l_val, r_val in zip(left, right):
        ls = int(max(-1.0, min(1.0, math.tanh((l_val / peak) * 1.15) * peak_scale)) * 32767)
        rs = int(max(-1.0, min(1.0, math.tanh((r_val / peak) * 1.15) * peak_scale)) * 32767)
        frames.extend(struct.pack("<hh", ls, rs))
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(bytes(frames))


def _one_pole_bandpass(samples: list[float], low_hz: float, high_hz: float) -> list[float]:
    rc_hi = 1.0 / (2.0 * math.pi * high_hz)
    dt = 1.0 / SR
    a_lp = dt / (rc_hi + dt)
    rc_lo = 1.0 / (2.0 * math.pi * low_hz)
    a_hp = rc_lo / (rc_lo + dt)
    lp = 0.0
    hp = 0.0
    prev = 0.0
    out: list[float] = []
    for x in samples:
        lp = lp + a_lp * (x - lp)
        hp = a_hp * (hp + lp - prev)
        prev = lp
        out.append(hp)
    return out


def generate_all_stdlib(out_dir: Path) -> None:
    # 1. ding.wav
    n = int(SR * 0.72)
    l_buf: list[float] = []
    r_buf: list[float] = []
    for i in range(n):
        t = i / SR
        e1 = math.exp(-t * 6.8) * (1.0 - math.exp(-t * 320.0))
        e2 = math.exp(-t * 11.5) * (1.0 - math.exp(-t * 400.0))
        l_buf.append(
            0.55 * math.sin(2 * math.pi * 880.0 * t) * e1
            + 0.30 * math.sin(2 * math.pi * 1318.5 * t) * e1
            + 0.14 * math.sin(2 * math.pi * 2217.5 * t) * e2
        )
        r_buf.append(
            0.55 * math.sin(2 * math.pi * 881.2 * t) * e1
            + 0.30 * math.sin(2 * math.pi * 1320.1 * t) * e1
            + 0.14 * math.sin(2 * math.pi * 2215.0 * t) * e2
        )
    _write_wav_stdlib(out_dir / "ding.wav", l_buf, r_buf)

    # 2. whoosh.wav
    dur = 0.85
    n = int(SR * dur)
    rng = random.Random(42)
    nl = _one_pole_bandpass([rng.gauss(0.0, 1.0) for _ in range(n)], 160.0, 2200.0)
    nr = _one_pole_bandpass([rng.gauss(0.0, 1.0) for _ in range(n)], 160.0, 2200.0)
    l_buf, r_buf = [], []
    for i in range(n):
        t = i / SR
        frac = t / dur
        env = math.sin(math.pi * frac) ** 2.2
        sub = math.sin(2 * math.pi * (95.0 - 45.0 * frac) * t) * env * 0.35
        l_buf.append(nl[i] * env * (0.95 - 0.4 * frac) + sub)
        r_buf.append(nr[i] * env * (0.55 + 0.4 * frac) + sub)
    _write_wav_stdlib(out_dir / "whoosh.wav", l_buf, r_buf)

    # 3. whip.wav
    dur = 0.34
    n = int(SR * dur)
    rng = random.Random(108)
    nl = _one_pole_bandpass([rng.gauss(0.0, 1.0) for _ in range(n)], 380.0, 4800.0)
    nr = _one_pole_bandpass([rng.gauss(0.0, 1.0) for _ in range(n)], 380.0, 4800.0)
    l_buf, r_buf = [], []
    phase = 0.0
    for i in range(n):
        t = i / SR
        frac = t / dur
        env = math.exp(-((t - 0.11) ** 2) / 0.0038)
        freq = 320.0 * math.exp(-t * 9.0) + 90.0
        phase += 2 * math.pi * freq / SR
        body = math.sin(phase) * math.exp(-t * 14.0) * 0.35
        l_buf.append(nl[i] * env * (1.0 - 0.65 * frac) + body)
        r_buf.append(nr[i] * env * (0.35 + 0.65 * frac) + body)
    _write_wav_stdlib(out_dir / "whip.wav", l_buf, r_buf)

    # 4. pop.wav
    dur = 0.14
    n = int(SR * dur)
    l_buf = []
    phase = 0.0
    for i in range(n):
        t = i / SR
        freq = 240.0 + 520.0 * math.exp(-t * 48.0)
        phase += 2 * math.pi * freq / SR
        env = math.exp(-t * 36.0) * (1.0 - math.exp(-t * 900.0))
        l_buf.append(math.sin(phase) * env)
    _write_wav_stdlib(out_dir / "pop.wav", l_buf, l_buf)


def generate_all_scipy(out_dir: Path) -> None:
    import numpy as np
    from scipy.io import wavfile
    from scipy.signal import butter, filtfilt

    def save_stereo(path: Path, left: np.ndarray, right: np.ndarray, peak_scale: float = 0.85) -> None:
        stereo = np.stack([left, right], axis=1)
        peak = float(np.max(np.abs(stereo))) or 1.0
        stereo = np.tanh((stereo / peak) * 1.15) * peak_scale
        wavfile.write(path, SR, (stereo * 32767).astype(np.int16))

    # ding
    t = np.linspace(0.0, 0.72, int(SR * 0.72), endpoint=False)
    e1 = np.exp(-t * 6.8) * (1.0 - np.exp(-t * 320.0))
    e2 = np.exp(-t * 11.5) * (1.0 - np.exp(-t * 400.0))
    save_stereo(
        out_dir / "ding.wav",
        0.55 * np.sin(2 * np.pi * 880.0 * t) * e1 + 0.30 * np.sin(2 * np.pi * 1318.5 * t) * e1 + 0.14 * np.sin(2 * np.pi * 2217.5 * t) * e2,
        0.55 * np.sin(2 * np.pi * 881.2 * t) * e1 + 0.30 * np.sin(2 * np.pi * 1320.1 * t) * e1 + 0.14 * np.sin(2 * np.pi * 2215.0 * t) * e2,
    )

    # whoosh
    dur = 0.85
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    rng = np.random.default_rng(42)
    nl, nr = rng.standard_normal(n), rng.standard_normal(n)
    b_lo, a_lo = butter(4, [120 / (SR / 2), 1800 / (SR / 2)], btype="band")
    b_hi, a_hi = butter(3, [900 / (SR / 2), 4500 / (SR / 2)], btype="band")
    env = np.sin(np.pi * (t / dur)) ** 2.2
    hi_env = np.exp(-((t - 0.36) ** 2) / 0.018)
    sub = np.sin(2 * np.pi * (95.0 - 45.0 * (t / dur)) * t) * env * 0.45
    save_stereo(
        out_dir / "whoosh.wav",
        (filtfilt(b_lo, a_lo, nl) * env + 0.45 * filtfilt(b_hi, a_hi, nl) * hi_env) * np.linspace(0.95, 0.55, n) + sub,
        (filtfilt(b_lo, a_lo, nr) * env + 0.45 * filtfilt(b_hi, a_hi, nr) * hi_env) * np.linspace(0.55, 0.95, n) + sub,
    )

    # whip
    dur = 0.34
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    rng = np.random.default_rng(108)
    nl, nr = rng.standard_normal(n), rng.standard_normal(n)
    b, a = butter(4, [350 / (SR / 2), 5200 / (SR / 2)], btype="band")
    env = np.exp(-((t - 0.11) ** 2) / 0.0038)
    body = np.sin(2 * np.pi * np.cumsum(320.0 * np.exp(-t * 9.0) + 90.0) / SR) * np.exp(-t * 14.0) * 0.4
    save_stereo(
        out_dir / "whip.wav",
        filtfilt(b, a, nl) * env * np.linspace(1.0, 0.35, n) + body,
        filtfilt(b, a, nr) * env * np.linspace(0.35, 1.0, n) + body,
    )

    # pop
    dur = 0.14
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    sig = np.sin(2 * np.pi * np.cumsum(240.0 + 520.0 * np.exp(-t * 48.0)) / SR) * np.exp(-t * 36.0) * (1.0 - np.exp(-t * 900.0))
    save_stereo(out_dir / "pop.wav", sig, sig)


def main() -> None:
    p = argparse.ArgumentParser(description="Generate local offline SFX WAV pack for Remotion")
    p.add_argument("--out-dir", type=Path, default=Path("studio/public/sfx"))
    args = p.parse_args()
    args.out_dir.mkdir(parents=True, exist_ok=True)

    try:
        generate_all_scipy(args.out_dir)
        backend = "numpy/scipy"
    except ImportError:
        generate_all_stdlib(args.out_dir)
        backend = "pure-stdlib"

    for fname in ("ding.wav", "whoosh.wav", "whip.wav", "pop.wav"):
        print(f"[sfx/{backend}] Generated {args.out_dir / fname}")


if __name__ == "__main__":
    main()
