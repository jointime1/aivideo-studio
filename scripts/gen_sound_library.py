#!/usr/bin/env python3
"""Studio Sound Design Library Generator for IT Хозяева AI Video Pro Studio v4.

Generates 100% royalty-free, broadcast-grade 48kHz stereo WAV assets locally:
1) 4 distinct musical moods in studio/public/music/:
   - dark_tech.wav      (104 BPM, Dm9 -> Bbmaj7 -> C6 -> Am7 keynote pulse)
   - playful_groove.wav (114 BPM, bouncy marimba/kalimba plucks + soft shaker for funny stories)
   - tension_pulse.wav  (118 BPM, Cm cinematic dark ostinato + ticking sub for warnings/burn-rate)
   - lofi_chill.wav     (86 BPM, warm Rhodes electric piano chords + subtle air for insights)
2) 18 tactile Foley, UI & Transition SFX in studio/public/sfx/:
   - Transitions: whoosh.wav, whoosh_fast.wav, whoosh_deep.wav, whip.wav, riser_tension.wav, glitch_cut.wav
   - UI/Cartoon:  pop.wav, pop_high.wav, bubble_msg.wav, stamp_thud.wav, slash_strike.wav, type_click.wav
   - Drama/Money: ding.wav, cash_register.wav, coin_drop.wav, alarm_buzz.wav, boom_impact.wav, clock_tick.wav
"""

from __future__ import annotations

import argparse
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, filtfilt

SR = 48000


def _save_stereo(path: Path, left: np.ndarray, right: np.ndarray, peak_scale: float = 0.85, drive: float = 1.15) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    stereo = np.stack([left, right], axis=1)
    peak = float(np.max(np.abs(stereo))) or 1.0
    stereo = np.tanh((stereo / peak) * drive) * peak_scale
    wavfile.write(path, SR, (stereo * 32767).astype(np.int16))


def _bandpass(x: np.ndarray, lo: float, hi: float, order: int = 4) -> np.ndarray:
    b, a = butter(order, [max(20.0, lo) / (SR / 2), min(SR / 2 - 200.0, hi) / (SR / 2)], btype="band")
    return filtfilt(b, a, x)


def _lowpass(x: np.ndarray, cutoff: float, order: int = 4) -> np.ndarray:
    b, a = butter(order, min(SR / 2 - 200.0, cutoff) / (SR / 2), btype="low")
    return filtfilt(b, a, x)


def _fade_edges(l: np.ndarray, r: np.ndarray, fade_in_s: float = 0.005, fade_out_s: float = 0.015) -> tuple[np.ndarray, np.ndarray]:
    n = len(l)
    fi = min(n // 4, int(fade_in_s * SR))
    fo = min(n // 4, int(fade_out_s * SR))
    if fi > 1:
        ramp = np.linspace(0.0, 1.0, fi)
        l[:fi] *= ramp
        r[:fi] *= ramp
    if fo > 1:
        ramp = np.linspace(1.0, 0.0, fo)
        l[-fo:] *= ramp
        r[-fo:] *= ramp
    return l, r


# ==============================================================================
# 18 STUDIO SFX GENERATORS
# ==============================================================================

def sfx_ding() -> tuple[np.ndarray, np.ndarray]:
    t = np.linspace(0.0, 0.72, int(SR * 0.72), endpoint=False)
    e1 = np.exp(-t * 6.8) * (1.0 - np.exp(-t * 320.0))
    e2 = np.exp(-t * 11.5) * (1.0 - np.exp(-t * 420.0))
    l = 0.55 * np.sin(2 * np.pi * 880.0 * t) * e1 + 0.30 * np.sin(2 * np.pi * 1318.5 * t) * e1 + 0.14 * np.sin(2 * np.pi * 2217.5 * t) * e2
    r = 0.55 * np.sin(2 * np.pi * 881.4 * t) * e1 + 0.30 * np.sin(2 * np.pi * 1320.2 * t) * e1 + 0.14 * np.sin(2 * np.pi * 2215.0 * t) * e2
    return _fade_edges(l, r)


def sfx_pop(base_hz: float = 240.0, peak_hz: float = 540.0) -> tuple[np.ndarray, np.ndarray]:
    dur = 0.14
    t = np.linspace(0.0, dur, int(SR * dur), endpoint=False)
    freq = base_hz + peak_hz * np.exp(-t * 50.0)
    env = np.exp(-t * 36.0) * (1.0 - np.exp(-t * 950.0))
    sig = np.sin(2 * np.pi * np.cumsum(freq) / SR) * env
    return _fade_edges(sig * 0.98, sig * 1.02, 0.002, 0.01)


def sfx_bubble_msg() -> tuple[np.ndarray, np.ndarray]:
    """Crisp modern Telegram/iMessage two-tone chat bubble pop."""
    dur = 0.22
    t = np.linspace(0.0, dur, int(SR * dur), endpoint=False)
    # Note 1 (0.00s): E5 -> B5 quick upward chirp
    e1 = np.exp(-t * 32.0) * (1.0 - np.exp(-t * 800.0))
    f1 = 620.0 + 260.0 * (1.0 - np.exp(-t * 60.0))
    n1 = np.sin(2 * np.pi * np.cumsum(f1) / SR) * e1 * 0.65
    # Note 2 (0.055s): bright glassy harmonic B5
    t2 = np.maximum(0.0, t - 0.055)
    mask2 = (t >= 0.055).astype(float)
    e2 = np.exp(-t2 * 22.0) * (1.0 - np.exp(-t2 * 700.0)) * mask2
    n2 = (np.sin(2 * np.pi * 987.77 * t2) + 0.25 * np.sin(2 * np.pi * 1975.5 * t2)) * e2 * 0.85
    l = n1 * 0.9 + n2 * 1.0
    r = n1 * 1.0 + n2 * 0.92
    return _fade_edges(l, r, 0.002, 0.015)


def sfx_whoosh(dur: float = 0.85, lo: float = 130.0, hi: float = 2400.0, seed: int = 42) -> tuple[np.ndarray, np.ndarray]:
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    rng = np.random.default_rng(seed)
    nl, nr = rng.standard_normal(n), rng.standard_normal(n)
    env = np.sin(np.pi * (t / dur)) ** 2.1
    hi_env = np.exp(-((t - dur * 0.44) ** 2) / (dur * dur * 0.025))
    sub = np.sin(2 * np.pi * (95.0 - 45.0 * (t / dur)) * t) * env * 0.42
    l = (_bandpass(nl, lo, hi) * env + 0.45 * _bandpass(nl, hi * 0.45, hi * 2.1, 3) * hi_env) * np.linspace(0.96, 0.52, n) + sub
    r = (_bandpass(nr, lo, hi) * env + 0.45 * _bandpass(nr, hi * 0.45, hi * 2.1, 3) * hi_env) * np.linspace(0.52, 0.96, n) + sub
    return _fade_edges(l, r, 0.01, 0.03)


def sfx_whip() -> tuple[np.ndarray, np.ndarray]:
    dur = 0.34
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    rng = np.random.default_rng(108)
    nl, nr = rng.standard_normal(n), rng.standard_normal(n)
    env = np.exp(-((t - 0.10) ** 2) / 0.0034)
    body = np.sin(2 * np.pi * np.cumsum(340.0 * np.exp(-t * 10.0) + 85.0) / SR) * np.exp(-t * 15.0) * 0.42
    l = _bandpass(nl, 360.0, 5600.0) * env * np.linspace(1.0, 0.3, n) + body
    r = _bandpass(nr, 360.0, 5600.0) * env * np.linspace(0.3, 1.0, n) + body
    return _fade_edges(l, r, 0.005, 0.02)


def sfx_stamp_thud() -> tuple[np.ndarray, np.ndarray]:
    """Heavy rubber stamp / comic sticker slam onto desk."""
    dur = 0.38
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    rng = np.random.default_rng(77)
    # Deep chest punch 145Hz -> 42Hz
    pitch = 42.0 + 115.0 * np.exp(-t * 42.0)
    thump = np.sin(2 * np.pi * np.cumsum(pitch) / SR) * np.exp(-t * 14.0)
    # Paper/wood slap transient
    slap_l = _bandpass(rng.standard_normal(n), 450.0, 3800.0, 3) * np.exp(-t * 45.0) * 0.7
    slap_r = _bandpass(rng.standard_normal(n), 450.0, 3800.0, 3) * np.exp(-t * 45.0) * 0.7
    return _fade_edges(thump + slap_l, thump + slap_r, 0.001, 0.02)


def sfx_slash_strike() -> tuple[np.ndarray, np.ndarray]:
    """Sharp marker / sword slash for crossing out old prices."""
    dur = 0.28
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    rng = np.random.default_rng(99)
    env = np.exp(-((t - 0.06) ** 2) / 0.0018)
    z_l = _bandpass(rng.standard_normal(n), 1400.0, 9500.0, 3) * env
    z_r = _bandpass(rng.standard_normal(n), 1400.0, 9500.0, 3) * env
    zing = np.sin(2 * np.pi * np.cumsum(2600.0 * np.exp(-t * 16.0) + 650.0) / SR) * np.exp(-t * 24.0) * 0.25
    return _fade_edges(z_l * np.linspace(1.0, 0.25, n) + zing, z_r * np.linspace(0.25, 1.0, n) + zing, 0.002, 0.02)


def sfx_cash_register() -> tuple[np.ndarray, np.ndarray]:
    """Bright metallic ka-ching shimmer for money/savings reveals."""
    dur = 0.85
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    rng = np.random.default_rng(314)
    # Mechanical drawer clack at 0.0s
    clack = _bandpass(rng.standard_normal(n), 900.0, 4800.0, 3) * np.exp(-t * 55.0) * 0.6
    # Bright twin bell ring at 0.08s
    tb = np.maximum(0.0, t - 0.08)
    mb = (t >= 0.08).astype(float)
    eb = np.exp(-tb * 5.2) * (1.0 - np.exp(-tb * 500.0)) * mb
    bell_l = (
        0.50 * np.sin(2 * np.pi * 2093.0 * tb)
        + 0.35 * np.sin(2 * np.pi * 2637.0 * tb)
        + 0.22 * np.sin(2 * np.pi * 4186.0 * tb)
        + 0.14 * np.sin(2 * np.pi * 5274.0 * tb)
    ) * eb
    bell_r = (
        0.50 * np.sin(2 * np.pi * 2096.0 * tb)
        + 0.35 * np.sin(2 * np.pi * 2641.0 * tb)
        + 0.22 * np.sin(2 * np.pi * 4181.0 * tb)
        + 0.14 * np.sin(2 * np.pi * 5282.0 * tb)
    ) * eb
    return _fade_edges(clack + bell_l, clack + bell_r, 0.002, 0.03)


def sfx_coin_drop() -> tuple[np.ndarray, np.ndarray]:
    dur = 0.45
    t = np.linspace(0.0, dur, int(SR * dur), endpoint=False)
    sig_l = np.zeros_like(t)
    sig_r = np.zeros_like(t)
    for delay, amp, f0 in [(0.0, 0.7, 3200.0), (0.09, 0.45, 3450.0), (0.16, 0.25, 3300.0)]:
        td = np.maximum(0.0, t - delay)
        m = (t >= delay).astype(float)
        e = np.exp(-td * 16.0) * m
        sig_l += amp * (np.sin(2 * np.pi * f0 * td) + 0.4 * np.sin(2 * np.pi * f0 * 1.49 * td)) * e
        sig_r += amp * (np.sin(2 * np.pi * (f0 + 9) * td) + 0.4 * np.sin(2 * np.pi * f0 * 1.51 * td)) * e
    return _fade_edges(sig_l, sig_r, 0.002, 0.02)


def sfx_alarm_buzz() -> tuple[np.ndarray, np.ndarray]:
    """Modern sleek double-pulse tech warning alert (not harsh)."""
    dur = 0.56
    t = np.linspace(0.0, dur, int(SR * dur), endpoint=False)
    sig = np.zeros_like(t)
    for start in (0.0, 0.22):
        td = np.maximum(0.0, t - start)
        m = ((t >= start) & (t <= start + 0.16)).astype(float)
        env = np.sin(np.pi * np.clip(td / 0.16, 0.0, 1.0)) * m
        tone = np.sin(2 * np.pi * 440.0 * td) + 0.45 * np.sin(2 * np.pi * 659.25 * td) + 0.2 * np.sin(2 * np.pi * 880.0 * td)
        sig += tone * env
    sig = _lowpass(sig, 2200.0)
    return _fade_edges(sig, sig, 0.003, 0.02)


def sfx_boom_impact() -> tuple[np.ndarray, np.ndarray]:
    """Cinematic sub-drop bass hit for big plot twists."""
    dur = 1.1
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    rng = np.random.default_rng(512)
    freq = 36.0 + 95.0 * np.exp(-t * 14.0)
    sub = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t * 3.4) * (1.0 - np.exp(-t * 450.0))
    crack_l = _bandpass(rng.standard_normal(n), 200.0, 2600.0, 3) * np.exp(-t * 28.0) * 0.45
    crack_r = _bandpass(rng.standard_normal(n), 200.0, 2600.0, 3) * np.exp(-t * 28.0) * 0.45
    return _fade_edges(sub + crack_l, sub + crack_r, 0.002, 0.05)


def sfx_riser_tension() -> tuple[np.ndarray, np.ndarray]:
    """1.2s upward tension synth + air swell into a reveal."""
    dur = 1.2
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    rng = np.random.default_rng(2026)
    frac = t / dur
    env = (frac ** 2.0) * np.exp(-np.maximum(0.0, frac - 0.94) * 45.0)
    freq = 110.0 * (2.0 ** (frac * 2.2))
    synth = (np.sin(2 * np.pi * np.cumsum(freq) / SR) + 0.35 * np.sin(4 * np.pi * np.cumsum(freq) / SR)) * env * 0.55
    air_l = _bandpass(rng.standard_normal(n), 400.0, 6200.0, 3) * env * 0.45
    air_r = _bandpass(rng.standard_normal(n), 400.0, 6200.0, 3) * env * 0.45
    return _fade_edges(synth + air_l, synth + air_r, 0.02, 0.02)


def sfx_clock_tick() -> tuple[np.ndarray, np.ndarray]:
    """Crisp mechanical stopwatch tick-tock (4 ticks over 1.0s)."""
    dur = 1.0
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    rng = np.random.default_rng(60)
    noise = _bandpass(rng.standard_normal(n), 1800.0, 7200.0, 3)
    sig = np.zeros(n)
    for idx, beat_t in enumerate([0.0, 0.25, 0.5, 0.75]):
        td = np.maximum(0.0, t - beat_t)
        m = (t >= beat_t).astype(float)
        f = 2400.0 if idx % 2 == 0 else 1950.0
        sig += (np.sin(2 * np.pi * f * td) * 0.45 + noise * 0.8) * np.exp(-td * 110.0) * m
    return _fade_edges(sig, sig, 0.001, 0.01)


def sfx_glitch_cut() -> tuple[np.ndarray, np.ndarray]:
    """Snappy digital data-glitch stutter (0.22s)."""
    dur = 0.22
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    rng = np.random.default_rng(404)
    chop = ((np.floor(t * 48.0).astype(int) % 2) == 0).astype(float)
    env = np.exp(-t * 14.0) * chop
    bit_l = _bandpass(rng.standard_normal(n), 800.0, 8800.0, 3) * env
    bit_r = _bandpass(rng.standard_normal(n), 800.0, 8800.0, 3) * env
    fm = np.sin(2 * np.pi * (420.0 + 380.0 * np.sin(2 * np.pi * 64.0 * t)) * t) * env * 0.45
    return _fade_edges(bit_l + fm, bit_r - fm, 0.002, 0.015)


def sfx_type_click() -> tuple[np.ndarray, np.ndarray]:
    dur = 0.06
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    rng = np.random.default_rng(13)
    click = _bandpass(rng.standard_normal(n), 1500.0, 7500.0, 3) * np.exp(-t * 150.0)
    return _fade_edges(click, click, 0.001, 0.005)


# ==============================================================================
# 4 ROYALTY-FREE MUSICAL MOOD BEDS (48kHz stereo, voice-friendly mid-scoop)
# ==============================================================================

def _build_chord_pad(t: np.ndarray, chords: list[list[float]], bar_sec: float) -> tuple[np.ndarray, np.ndarray]:
    n = len(t)
    bar_pos = (t / bar_sec) % len(chords)
    pad_l = np.zeros(n, dtype=np.float64)
    pad_r = np.zeros(n, dtype=np.float64)
    pans = [0.0, -0.25, 0.28, -0.35, 0.42]
    amps = [0.30, 0.16, 0.12, 0.10, 0.06]
    for c_idx, freqs in enumerate(chords):
        dist = np.abs(((bar_pos - c_idx + 2.0) % len(chords)) - 2.0)
        w = np.clip(1.0 - np.maximum(0.0, dist - 0.35) / 0.30, 0.0, 1.0)
        w = 0.5 - 0.5 * np.cos(np.pi * w)
        for freq, amp, pan in zip(freqs, amps, pans):
            lfo = 1.0 + 0.0016 * np.sin(2 * np.pi * 0.19 * t + freq)
            wl = np.sin(2 * np.pi * freq * lfo * t) + 0.22 * np.sin(4 * np.pi * freq * t)
            wr = np.sin(2 * np.pi * (freq * 1.0024) * t) + 0.22 * np.sin(4 * np.pi * freq * 1.0012 * t)
            pad_l += wl * w * amp * np.sqrt(0.5 * (1.0 - pan))
            pad_r += wr * w * amp * np.sqrt(0.5 * (1.0 + pan))
    return pad_l, pad_r


def music_dark_tech(dur: float = 48.0) -> tuple[np.ndarray, np.ndarray]:
    t = np.linspace(0.0, dur, int(SR * dur), endpoint=False)
    beat = 60.0 / 104.0
    chords = [
        [73.42, 146.83, 174.61, 220.00, 329.63],  # Dm9
        [58.27, 116.54, 174.61, 220.00, 293.66],  # Bbmaj7
        [65.41, 130.81, 164.81, 220.00, 261.63],  # C6
        [55.00, 110.00, 164.81, 196.00, 261.63],  # Am7
    ]
    pl, pr = _build_chord_pad(t, chords, beat * 4.0)
    eighth = beat / 2.0
    phase = (t % eighth) / eighth
    steps = np.array([146.83, 220.0, 174.61, 220.0, 146.83, 261.63, 220.0, 174.61])
    pulse = np.sin(2 * np.pi * np.cumsum(steps[(t / eighth).astype(int) % 8]) / SR) * np.exp(-phase * 6.8) * 0.09
    k_phase = (t % (beat * 2.0)) / (beat * 2.0)
    kick = np.sin(2 * np.pi * np.cumsum(54.0 + 42.0 * np.exp(-k_phase * 28.0)) / SR) * np.exp(-k_phase * 14.0) * 0.13
    l = _lowpass(pl + pulse * 0.92 + kick, 980.0)
    r = _lowpass(pr + pulse * 1.08 + kick, 980.0)
    return _fade_edges(l, r, 1.0, 1.0)


def music_playful_groove(dur: float = 48.0) -> tuple[np.ndarray, np.ndarray]:
    """Bouncy cartoon marimba/kalimba pluck + crisp bass groove for funny stories."""
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    beat = 60.0 / 114.0
    eighth = beat / 2.0
    # Warm upbeat F major / Dm7 / Gm7 / C9 progression
    chords = [
        [87.31, 174.61, 220.00, 261.63, 329.63],  # Fmaj7
        [73.42, 146.83, 174.61, 220.00, 261.63],  # Dm7
        [98.00, 196.00, 233.08, 293.66, 349.23],  # Gm7
        [65.41, 130.81, 196.00, 233.08, 293.66],  # C9
    ]
    pl, pr = _build_chord_pad(t, chords, beat * 4.0)
    # Playful marimba/kalimba melody pattern
    melody = np.array([349.23, 440.0, 523.25, 440.0, 392.0, 440.0, 349.23, 293.66,
                       349.23, 523.25, 587.33, 523.25, 440.0, 392.0, 349.23, 329.63])
    idx = (t / eighth).astype(int) % len(melody)
    ph = (t % eighth) / eighth
    env_m = np.exp(-ph * 9.5) * (1.0 - np.exp(-ph * 180.0))
    marimba = (np.sin(2 * np.pi * np.cumsum(melody[idx]) / SR) + 0.18 * np.sin(6 * np.pi * np.cumsum(melody[idx]) / SR)) * env_m * 0.16
    # Bouncy pizzicato bass on beats 1 & 3
    b_ph = (t % beat) / beat
    bass_notes = np.array([87.31, 130.81, 73.42, 110.0, 98.0, 146.83, 65.41, 98.0])
    bass = np.sin(2 * np.pi * np.cumsum(bass_notes[(t / beat).astype(int) % 8]) / SR) * np.exp(-b_ph * 7.5) * 0.18
    # Light stereo shaker on offbeats
    rng = np.random.default_rng(114)
    shaker = _bandpass(rng.standard_normal(n), 5500.0, 11000.0, 2) * np.exp(-ph * 20.0) * 0.025
    l = _lowpass(pl * 0.55 + marimba * 1.05 + bass, 1450.0) + shaker * 0.7
    r = _lowpass(pr * 0.55 + marimba * 0.92 + bass, 1450.0) + shaker * 1.1
    return _fade_edges(l, r, 0.8, 0.8)


def music_tension_pulse(dur: float = 48.0) -> tuple[np.ndarray, np.ndarray]:
    """Cinematic dark Cm ostinato + ticking pulse for warnings, high costs & plot twists."""
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    beat = 60.0 / 118.0
    sixteenth = beat / 4.0
    chords = [
        [65.41, 130.81, 155.56, 196.00, 233.08],  # Cm7
        [51.91, 103.83, 155.56, 196.00, 233.08],  # Abmaj7
        [58.27, 116.54, 155.56, 174.61, 233.08],  # Bb6
        [49.00, 98.00, 146.83, 196.00, 233.08],   # Gm7
    ]
    pl, pr = _build_chord_pad(t, chords, beat * 4.0)
    # Tight 16th-note ticking synth bass ostinato
    ph16 = (t % sixteenth) / sixteenth
    ost = np.array([130.81, 130.81, 155.56, 130.81, 196.0, 130.81, 155.56, 146.83])
    pulse = np.sin(2 * np.pi * np.cumsum(ost[(t / sixteenth).astype(int) % 8]) / SR) * np.exp(-ph16 * 8.5) * 0.14
    # Deep cinematic sub heartbeat
    b_ph = (t % (beat * 2.0)) / (beat * 2.0)
    sub = np.sin(2 * np.pi * np.cumsum(46.0 + 36.0 * np.exp(-b_ph * 25.0)) / SR) * np.exp(-b_ph * 10.0) * 0.22
    # Crisp rhythmic clock tick
    rng = np.random.default_rng(118)
    tick = _bandpass(rng.standard_normal(n), 3200.0, 7600.0, 3) * np.exp(-((t % beat) / beat) * 42.0) * 0.03
    l = _lowpass(pl * 0.75 + pulse * 0.95 + sub, 900.0) + tick
    r = _lowpass(pr * 0.75 + pulse * 1.05 + sub, 900.0) + tick
    return _fade_edges(l, r, 0.8, 0.8)


def music_lofi_chill(dur: float = 48.0) -> tuple[np.ndarray, np.ndarray]:
    """Warm Rhodes-style chords + gentle lofi atmosphere for insights & tips."""
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    beat = 60.0 / 86.0
    chords = [
        [110.00, 164.81, 196.00, 246.94, 329.63],  # Am9
        [87.31, 130.81, 164.81, 220.00, 261.63],   # Fmaj7
        [65.41, 130.81, 164.81, 196.00, 246.94],   # Cmaj7
        [98.00, 146.83, 196.00, 246.94, 293.66],   # G6
    ]
    pl, pr = _build_chord_pad(t, chords, beat * 4.0)
    # Soft Rhodes tremolo
    trem_l = 0.88 + 0.12 * np.sin(2 * np.pi * 2.8 * t)
    trem_r = 0.88 + 0.12 * np.cos(2 * np.pi * 2.8 * t)
    # Soft lofi thump
    b_ph = (t % (beat * 2.0)) / (beat * 2.0)
    thump = np.sin(2 * np.pi * np.cumsum(52.0 + 30.0 * np.exp(-b_ph * 22.0)) / SR) * np.exp(-b_ph * 12.0) * 0.11
    rng = np.random.default_rng(86)
    vinyl = _bandpass(rng.standard_normal(n), 2800.0, 8200.0, 2) * 0.007
    l = _lowpass(pl * trem_l + thump, 920.0) + vinyl
    r = _lowpass(pr * trem_r + thump, 920.0) + vinyl
    return _fade_edges(l, r, 1.0, 1.0)


def main() -> None:
    p = argparse.ArgumentParser(description="Generate v4 Studio Sound Library (4 Music Moods + 18 SFX)")
    p.add_argument("--public-dir", type=Path, default=Path("studio/public"))
    p.add_argument("--music-dur", type=float, default=48.0)
    args = p.parse_args()

    sfx_dir = args.public_dir / "sfx"
    music_dir = args.public_dir / "music"

    sfx_map = {
        "ding.wav": sfx_ding,
        "pop.wav": lambda: sfx_pop(240.0, 540.0),
        "pop_high.wav": lambda: sfx_pop(420.0, 780.0),
        "bubble_msg.wav": sfx_bubble_msg,
        "whoosh.wav": lambda: sfx_whoosh(0.85, 130.0, 2400.0, 42),
        "whoosh_fast.wav": lambda: sfx_whoosh(0.42, 260.0, 4200.0, 55),
        "whoosh_deep.wav": lambda: sfx_whoosh(0.95, 75.0, 1400.0, 68),
        "whip.wav": sfx_whip,
        "stamp_thud.wav": sfx_stamp_thud,
        "slash_strike.wav": sfx_slash_strike,
        "cash_register.wav": sfx_cash_register,
        "coin_drop.wav": sfx_coin_drop,
        "alarm_buzz.wav": sfx_alarm_buzz,
        "boom_impact.wav": sfx_boom_impact,
        "riser_tension.wav": sfx_riser_tension,
        "clock_tick.wav": sfx_clock_tick,
        "glitch_cut.wav": sfx_glitch_cut,
        "type_click.wav": sfx_type_click,
    }

    for fname, fn in sfx_map.items():
        l, r = fn()
        _save_stereo(sfx_dir / fname, l, r, peak_scale=0.86)
        print(f"[sfx]   Generated {sfx_dir / fname}")

    music_map = {
        "dark_tech.wav": music_dark_tech,
        "playful_groove.wav": music_playful_groove,
        "tension_pulse.wav": music_tension_pulse,
        "lofi_chill.wav": music_lofi_chill,
    }
    for fname, fn in music_map.items():
        l, r = fn(args.music_dur)
        _save_stereo(music_dir / fname, l, r, peak_scale=0.74, drive=1.22)
        print(f"[music] Generated {music_dir / fname}")

    # Also keep legacy studio/public/ambient_bed.wav synced to dark_tech
    l_dt, r_dt = music_dark_tech(args.music_dur)
    _save_stereo(args.public_dir / "ambient_bed.wav", l_dt, r_dt, peak_scale=0.74, drive=1.22)
    print(f"[ok] Studio v4 Sound Library ready: {len(sfx_map)} SFX + {len(music_map)} music moods!")


if __name__ == "__main__":
    main()
