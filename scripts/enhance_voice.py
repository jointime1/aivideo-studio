#!/usr/bin/env python3
"""AI Voice Enhancement & 2-Pass EBU R128 Audio Mastering for IT Хозяева AI Video Pro Studio v3.

Restores Zoom/Meet/laptop microphone recordings to studio podcast quality locally:
- DeepFilterNet 3 (fast, runs cleanly on CPU or GPU, 48kHz native speech denoise + dereverb)
- Resemble Enhance (generative 44.1kHz bandwidth restoration on CUDA/MPS)
- FFmpeg Pro Chain fallback (highpass + spectral denoise + de-esser + broadcast compressor)
Plus true 2-pass EBU R128 loudness normalization (zero chunk-to-chunk loudness drift!).
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path


def _run(cmd: list[str], label: str = "") -> subprocess.CompletedProcess[str]:
    if label:
        print(f"[voice] {label}", flush=True)
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        print(f"[ERROR] Command failed: {' '.join(cmd)}", file=sys.stderr)
        print(proc.stderr[-2000:], file=sys.stderr)
        raise RuntimeError(f"Command failed during: {label}")
    return proc


def detect_best_engine() -> str:
    """Pick the best locally installed voice enhancement backend."""
    if shutil.which("deepFilter"):
        return "deepfilternet"
    try:
        import df  # noqa: F401
        return "deepfilternet"
    except Exception:
        pass
    try:
        import resemble_enhance  # noqa: F401
        import torch

        if torch.cuda.is_available() or getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
            return "resemble"
    except Exception:
        pass
    return "ffmpeg"


def extract_pcm_wav(input_path: Path, wav_path: Path, sample_rate: int = 48000, channels: int = 1) -> None:
    _run(
        [
            "ffmpeg", "-y", "-i", str(input_path),
            "-vn", "-ac", str(channels), "-ar", str(sample_rate),
            "-c:a", "pcm_s16le", str(wav_path),
        ],
        f"extracting {sample_rate}Hz WAV from {input_path.name}",
    )


def enhance_deepfilternet(in_wav: Path, out_wav: Path) -> None:
    """Run DeepFilterNet 3 speech denoising/dereverberation (48kHz native)."""
    cli = shutil.which("deepFilter")
    if cli:
        with tempfile.TemporaryDirectory() as tmp:
            _run([cli, str(in_wav), "-o", tmp], "running DeepFilterNet 3 CLI")
            candidates = list(Path(tmp).glob("*.wav"))
            if not candidates:
                raise RuntimeError("deepFilter did not produce an output WAV")
            shutil.copy2(candidates[0], out_wav)
        return

    # Python API fallback
    print("[voice] Running DeepFilterNet 3 Python API...", flush=True)
    from df.enhance import enhance, init_df, load_audio, save_audio

    model, df_state, _ = init_df()
    audio, _ = load_audio(str(in_wav), sr=df_state.sr())
    enhanced = enhance(model, df_state, audio)
    save_audio(str(out_wav), enhanced, df_state.sr())


def enhance_resemble(in_wav: Path, out_wav: Path, denoise_only: bool = False) -> None:
    """Run Resemble Enhance generative speech restoration."""
    import torch
    import torchaudio
    from resemble_enhance.enhancer.inference import denoise, enhance

    device = "cuda" if torch.cuda.is_available() else (
        "mps" if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available() else "cpu"
    )
    print(f"[voice] Running Resemble Enhance on {device} (denoise_only={denoise_only})...", flush=True)
    wav, sr = torchaudio.load(str(in_wav))
    wav = wav.mean(dim=0)  # mono
    if denoise_only:
        out, new_sr = denoise(wav, sr, device)
    else:
        out, new_sr = enhance(wav, sr, device, nfe=64, solver="midpoint", lambd=0.6, tau=0.5)
    torchaudio.save(str(out_wav), out.unsqueeze(0).cpu(), new_sr)


def enhance_ffmpeg_fallback(in_wav: Path, out_wav: Path) -> None:
    """Broadcast-grade FFmpeg spectral denoise + EQ + gentle compression."""
    af = (
        "highpass=f=75,"
        "afftdn=nf=-24:tn=1,"
        "equalizer=f=240:width_type=q:width=1.4:g=-1.8,"
        "equalizer=f=3200:width_type=q:width=1.2:g=1.8,"
        "acompressor=threshold=-20dB:ratio=2.8:attack=5:release=75:makeup=2,"
        "alimiter=limit=-1.5dB:level=false"
    )
    _run(
        [
            "ffmpeg", "-y", "-i", str(in_wav),
            "-af", af, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s24le",
            str(out_wav),
        ],
        "running FFmpeg studio voice chain",
    )


def two_pass_loudnorm(
    in_audio: Path,
    out_audio: Path,
    target_i: float = -16.0,
    target_tp: float = -1.5,
    target_lra: float = 11.0,
    pre_filter: str = "highpass=f=75,acompressor=threshold=-20dB:ratio=2.6:attack=5:release=80",
    codec: str = "pcm_s24le",
    bitrate: str | None = None,
) -> dict:
    """Apply true 2-pass EBU R128 loudness normalization without dynamic pumping."""
    prefix = f"{pre_filter}," if pre_filter else ""
    pass1_af = f"{prefix}loudnorm=I={target_i}:TP={target_tp}:LRA={target_lra}:print_format=json"
    proc = _run(
        [
            "ffmpeg", "-y", "-i", str(in_audio),
            "-vn", "-af", pass1_af, "-f", "null", "-",
        ],
        f"EBU R128 pass 1/2 (target {target_i} LUFS)",
    )

    # Extract JSON block printed by loudnorm at the end of stderr
    matches = re.findall(r"\{[^{}]*\"input_i\"[^{}]*\}", proc.stderr, flags=re.DOTALL)
    if not matches:
        raise RuntimeError("Could not parse loudnorm pass-1 JSON measurements from FFmpeg stderr")
    stats = json.loads(matches[-1])

    pass2_af = (
        f"{prefix}"
        f"loudnorm=I={target_i}:TP={target_tp}:LRA={target_lra}:"
        f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
        f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}:linear=true,"
        "aresample=48000,aformat=channel_layouts=stereo"
    )
    cmd = [
        "ffmpeg", "-y", "-i", str(in_audio),
        "-vn", "-af", pass2_af, "-ar", "48000", "-ac", "2", "-c:a", codec,
    ]
    if bitrate:
        cmd.extend(["-b:a", bitrate])
    cmd.append(str(out_audio))
    _run(cmd, f"EBU R128 pass 2/2 (measured {stats['input_i']} -> {target_i} LUFS)")
    return stats


def process_voice(
    input_path: Path,
    output_path: Path,
    engine: str = "auto",
    target_lufs: float = -16.0,
    target_tp: float = -1.5,
    target_lra: float = 11.0,
) -> Path:
    """Full voice cleanup + 2-pass broadcast mastering pipeline."""
    chosen = detect_best_engine() if engine == "auto" else engine
    print(f"[voice] Selected engine: {chosen}", flush=True)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="voice_enh_") as tmp:
        tmp_dir = Path(tmp)
        raw_wav = tmp_dir / "raw_48k.wav"
        clean_wav = tmp_dir / "clean_48k.wav"
        extract_pcm_wav(input_path, raw_wav, sample_rate=48000, channels=1)

        if chosen == "deepfilternet":
            try:
                enhance_deepfilternet(raw_wav, clean_wav)
                pre_filter = "highpass=f=75,acompressor=threshold=-20dB:ratio=2.4:attack=5:release=80"
            except Exception as exc:
                print(f"[voice] DeepFilterNet failed ({exc}), falling back to FFmpeg chain.", file=sys.stderr)
                enhance_ffmpeg_fallback(raw_wav, clean_wav)
                pre_filter = ""
        elif chosen == "resemble":
            try:
                enhance_resemble(raw_wav, clean_wav)
                pre_filter = "highpass=f=70"
            except Exception as exc:
                print(f"[voice] Resemble Enhance failed ({exc}), falling back to FFmpeg chain.", file=sys.stderr)
                enhance_ffmpeg_fallback(raw_wav, clean_wav)
                pre_filter = ""
        else:
            enhance_ffmpeg_fallback(raw_wav, clean_wav)
            pre_filter = ""

        ext = output_path.suffix.lower()
        codec = "aac" if ext in (".m4a", ".aac") else "pcm_s24le"
        bitrate = "192k" if codec == "aac" else None
        two_pass_loudnorm(
            clean_wav,
            output_path,
            target_i=target_lufs,
            target_tp=target_tp,
            target_lra=target_lra,
            pre_filter=pre_filter,
            codec=codec,
            bitrate=bitrate,
        )

    print(f"[voice] Mastered voice written to: {output_path}", flush=True)
    return output_path


def main() -> None:
    p = argparse.ArgumentParser(description="AI Voice Enhancement + 2-Pass EBU R128 Mastering")
    p.add_argument("input", type=Path, help="Input video or audio file")
    p.add_argument("output", type=Path, help="Output mastered WAV/M4A file")
    p.add_argument("--engine", choices=["auto", "deepfilternet", "resemble", "ffmpeg"], default="auto")
    p.add_argument("--lufs", type=float, default=-16.0, help="Target integrated loudness (-16 YouTube, -14 Shorts)")
    p.add_argument("--tp", type=float, default=-1.5, help="True peak ceiling in dBTP")
    p.add_argument("--lra", type=float, default=11.0, help="Target loudness range")
    args = p.parse_args()

    process_voice(
        args.input,
        args.output,
        engine=args.engine,
        target_lufs=args.lufs,
        target_tp=args.tp,
        target_lra=args.lra,
    )


if __name__ == "__main__":
    main()
