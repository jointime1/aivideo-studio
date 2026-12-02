#!/usr/bin/env python3
"""Prepare a future-ready v4 Cartoon Reel bundle from any video + transcript.json.

Does 4 pro audio/video engineering steps automatically:
1. Snaps --start and --end to the exact quietest silence valleys in the WAV (zero clipped words!)
2. Masters voiceover with true 2-pass EBU R128 (-14 LUFS) + smooth edge fades + optional AI voice cleanup
3. Computes a real 10Hz voice-activity RMS envelope (voiceActivityCurve) for broadcast-grade sidechain music ducking
4. Emits a ready-to-render Remotion `CartoonTemplateReel` props JSON with your chosen visual style & music mood!

Usage:
  python scripts/prepare_cartoon_reel.py input/video.mp4 \
    --transcript work/transcript.json --start 120 --end 165 \
    --slug my_reel --hook-title "Почему AI экономит 10×" \
    --style paper_editorial --music playful_groove --render
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import tempfile
from pathlib import Path
import numpy as np
from scipy.io import wavfile

from clip_shorts import extract_window_words
from enhance_voice import process_voice, two_pass_loudnorm


def snap_to_silence(wav_16k: np.ndarray, sr: int, target_sec: float, search_radius: float = 0.22) -> float:
    i0 = max(0, int((target_sec - search_radius) * sr))
    i1 = min(len(wav_16k), int((target_sec + search_radius) * sr))
    win = int(0.02 * sr)
    if i1 - i0 <= win * 2:
        return round(target_sec, 3)
    seg = np.abs(wav_16k[i0:i1])
    rms = np.convolve(seg, np.ones(win) / win, mode="valid")
    best = i0 + int(np.argmin(rms)) + win // 2
    return round(best / sr, 3)


def compute_voice_activity_curve(wav_path: Path, hz: int = 10) -> list[float]:
    """Compute smooth 10Hz [0..1] voice presence envelope directly from mastered audio for sidechain ducking."""
    sr, raw = wavfile.read(str(wav_path))
    if raw.ndim > 1:
        raw = raw.mean(axis=1)
    audio = np.abs(raw.astype(np.float32) / 32768.0)
    step = max(1, sr // hz)
    n_bins = max(1, len(audio) // step)
    rms_vals = np.array([
        float(np.sqrt(np.mean(audio[i * step : (i + 1) * step] ** 2)))
        for i in range(n_bins)
    ])
    # Adaptive noise floor & speech threshold
    p90 = float(np.percentile(rms_vals, 90)) or 0.05
    thresh_lo = p90 * 0.14
    thresh_hi = p90 * 0.42
    raw_act = np.clip((rms_vals - thresh_lo) / max(1e-5, thresh_hi - thresh_lo), 0.0, 1.0)
    # Fast attack (100ms), smooth release (300ms)
    smoothed = np.zeros_like(raw_act)
    cur = 0.0
    for idx, val in enumerate(raw_act):
        if val > cur:
            cur = cur + 0.85 * (val - cur)  # fast attack
        else:
            cur = cur + 0.30 * (val - cur)  # smooth release
        smoothed[idx] = round(float(cur), 3)
    return smoothed.tolist()


def main() -> None:
    p = argparse.ArgumentParser(description="Prepare v4 multi-style Cartoon Reel with real sidechain ducking")
    p.add_argument("source", type=Path)
    p.add_argument("--transcript", type=Path, required=True)
    p.add_argument("--start", type=float, required=True)
    p.add_argument("--end", type=float, required=True)
    p.add_argument("--slug", required=True, help="Short identifier (e.g. promo_01)")
    p.add_argument("--hook-title", required=True)
    p.add_argument("--style", choices=["swiss_dark", "paper_editorial", "neon_cyber", "warm_comic"], default="paper_editorial")
    p.add_argument("--music", choices=["dark_tech", "playful_groove", "tension_pulse", "lofi_chill"], default=None)
    p.add_argument("--enhance-voice", choices=["none", "auto", "deepfilternet", "resemble", "ffmpeg"], default="none")
    p.add_argument("--no-snap", action="store_true", help="Disable automatic silence-valley snapping")
    p.add_argument("--out-props", type=Path, default=None)
    p.add_argument("--render", action="store_true", help="Render immediately via Remotion CartoonTemplateReel")
    p.add_argument("--out-mp4", type=Path, default=None)
    args = p.parse_args()

    repo_root = Path(__file__).resolve().parent.parent
    studio_dir = repo_root / "studio"
    audio_dir = studio_dir / "public" / "shorts_audio"
    audio_dir.mkdir(parents=True, exist_ok=True)

    s0, s1 = args.start, args.end
    with tempfile.TemporaryDirectory(prefix="prep_cartoon_") as tmp:
        tmp_dir = Path(tmp)
        if not args.no_snap:
            probe_wav = tmp_dir / "probe_16k.wav"
            pad_start = max(0.0, s0 - 1.0)
            pad_dur = (s1 - pad_start) + 1.0
            subprocess.run(
                [
                    "ffmpeg", "-y", "-ss", str(pad_start), "-t", str(pad_dur),
                    "-i", str(args.source), "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le",
                    str(probe_wav),
                ],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
            )
            sr16, raw16 = wavfile.read(str(probe_wav))
            f16 = raw16.astype(np.float32) / 32768.0
            s0 = round(pad_start + snap_to_silence(f16, sr16, s0 - pad_start, 0.18), 3)
            s1 = round(pad_start + snap_to_silence(f16, sr16, s1 - pad_start, 0.18), 3)
            print(f"[snap] Snapped to quietest silence valleys: {s0:.3f}s -> {s1:.3f}s")

        dur = round(s1 - s0, 3)
        raw_wav = tmp_dir / "cut_48k.wav"
        master_wav = tmp_dir / "master_48k.wav"
        out_m4a = audio_dir / f"{args.slug}.m4a"
        af = f"afade=t=in:st=0:d=0.03,afade=t=out:st={max(0.0, dur - 0.08):.3f}:d=0.08"
        subprocess.run(
            [
                "ffmpeg", "-y", "-ss", str(s0), "-t", str(dur), "-i", str(args.source),
                "-vn", "-af", af, "-ac", "1", "-ar", "48000", "-c:a", "pcm_s16le", str(raw_wav),
            ],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
        )
        if args.enhance_voice != "none":
            process_voice(raw_wav, master_wav, engine=args.enhance_voice, target_lufs=-14.0, target_lra=9.0)
        else:
            two_pass_loudnorm(raw_wav, master_wav, target_i=-14.0, target_tp=-1.5, target_lra=9.0, codec="pcm_s16le")

        voice_curve = compute_voice_activity_curve(master_wav, hz=10)
        subprocess.run(
            [
                "ffmpeg", "-y", "-i", str(master_wav),
                "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", str(out_m4a),
            ],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
        )

    words = [w for w in extract_window_words(args.transcript, s0, s1) if w["start"] < dur - 0.08]
    captions = [
        {
            "text": w["word"] if idx == 0 else f" {w['word']}",
            "startMs": int(round(w["start"] * 1000)),
            "endMs": int(round(w["end"] * 1000)),
            "timestampMs": int(round(((w["start"] + w["end"]) / 2) * 1000)),
            "confidence": None,
        }
        for idx, w in enumerate(words)
    ]

    # Auto-draft a 3-act starter storyboard (easy to customize in JSON before rendering!)
    act1 = round(dur * 0.28, 2)
    act2 = round(dur * 0.42, 2)
    act3 = round(dur - act1 - act2, 2)

    props = {
        "durationInFrames": int(round((dur + 2.7) * 30)),
        "visualStyle": args.style,
        **({"musicMood": args.music} if args.music else {}),
        "audioFile": f"shorts_audio/{args.slug}.m4a",
        "hookTitle": args.hook_title,
        "captions": captions,
        "voiceActivityCurve": voice_curve,
        "scenes": [
            {
                "type": "robot_hook",
                "durationSec": act1,
                "robotMood": "curious",
                "stickerTop": "РАЗБИРАЕМ",
                "stickerValue": "ФАКТ #1",
                "sfx": "pop",
                "sceneTransition": "slide",
            },
            {
                "type": "big_reveal",
                "durationSec": act2,
                "robotMood": "shocked",
                "speedLines": True,
                "shakeAtSec": 0.4,
                "oldValue": "ДОРОГО",
                "stickerTop": "НА САМОМ ДЕЛЕ",
                "stickerValue": "×10 ВЫГОДА",
                "sfx": "boom_impact",
                "sceneTransition": "wipe",
            },
            {
                "type": "roadmap",
                "durationSec": act3,
                "roadmapTitle": "// ГЛАВНЫЙ ВЫВОД",
                "roadmapSteps": [
                    {"num": "01", "text": "Считайте реальную экономику", "atFrame": 8},
                    {"num": "02", "text": "Тестируйте на практике", "atFrame": 34},
                    {"num": "03", "text": "Полный разбор — на канале", "atFrame": 60},
                ],
                "sceneTransition": "none",
            },
        ],
    }

    out_props = args.out_props or (repo_root / "work" / f"{args.slug}_cartoon_props.json")
    out_props.parent.mkdir(parents=True, exist_ok=True)
    out_props.write_text(json.dumps(props, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[ok] Wrote cartoon storyboard props ({len(voice_curve)} RMS samples) -> {out_props}")

    if args.render:
        out_mp4 = args.out_mp4 or (repo_root / "output" / f"{args.slug}_cartoon.mp4")
        out_mp4.parent.mkdir(parents=True, exist_ok=True)
        npx = shutil.which("npx.cmd") or shutil.which("npx") or "npx"
        subprocess.run(
            [
                npx, "remotion", "render", "CartoonTemplateReel",
                str(out_mp4.resolve()),
                f"--props={out_props.resolve()}",
                "--codec=h264", "--crf=17",
            ],
            cwd=str(studio_dir),
            check=True,
        )
        print(f"[ok] Rendered v4 Cartoon Reel -> {out_mp4}")


if __name__ == "__main__":
    main()
