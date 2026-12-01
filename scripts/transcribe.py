#!/usr/bin/env python3
"""Transcribe video/audio with word-level timestamps on Apple Silicon (mlx-whisper)
with faster-whisper fallback, plus FFmpeg silence detection.
"""

import argparse
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path


def fmt_ts(seconds: float) -> str:
    m, s = divmod(int(seconds), 60)
    h, m = divmod(m, 60)
    if h:
        return f"{h:02d}:{m:02d}:{s:02d}"
    return f"{m:02d}:{s:02d}"


def extract_wav(input_path: Path, wav_path: Path) -> None:
    if wav_path.exists() and wav_path.stat().st_size > 1000:
        print(f"[audio] Reusing existing WAV: {wav_path}")
        return
    print(f"[audio] Extracting 16kHz mono WAV from {input_path} ...")
    subprocess.run(
        [
            "ffmpeg", "-y", "-i", str(input_path),
            "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le",
            str(wav_path),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def detect_silences(wav_path: Path, noise_db: float = -35.0, min_dur: float = 0.7) -> list[dict]:
    print(f"[silence] Detecting silences (< {noise_db} dB, >= {min_dur}s) ...")
    proc = subprocess.run(
        [
            "ffmpeg", "-i", str(wav_path),
            "-af", f"silencedetect=noise={noise_db}dB:d={min_dur}",
            "-f", "null", "-",
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    silences = []
    cur_start = None
    for line in proc.stderr.splitlines():
        m_start = re.search(r"silence_start:\s*([0-9.]+)", line)
        if m_start:
            cur_start = float(m_start.group(1))
        m_end = re.search(r"silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)", line)
        if m_end and cur_start is not None:
            silences.append({
                "start": round(cur_start, 3),
                "end": round(float(m_end.group(1)), 3),
                "duration": round(float(m_end.group(2)), 3),
            })
            cur_start = None
    print(f"[silence] Found {len(silences)} silence intervals.")
    return silences


def transcribe_mlx(wav_path: Path, model: str, language: str | None) -> dict:
    import mlx_whisper

    print(f"[mlx-whisper] Transcribing with {model} (language={language or 'auto'}) ...")
    t0 = time.time()
    kwargs = {
        "path_or_hf_repo": model,
        "word_timestamps": True,
        "condition_on_previous_text": False,
    }
    if language:
        kwargs["language"] = language
    result = mlx_whisper.transcribe(str(wav_path), **kwargs)
    print(f"[mlx-whisper] Done in {time.time() - t0:.1f}s.")
    return result


def transcribe_faster(wav_path: Path, model: str, language: str | None) -> dict:
    from faster_whisper import WhisperModel

    fw_model = "large-v3-turbo" if "turbo" in model else "medium"
    print(f"[faster-whisper] Transcribing with {fw_model} ...")
    t0 = time.time()
    m = WhisperModel(fw_model, device="cpu", compute_type="int8")
    segments_iter, info = m.transcribe(
        str(wav_path),
        language=language,
        word_timestamps=True,
        vad_filter=True,
    )
    segments = []
    full_text = []
    for seg in segments_iter:
        words = [
            {
                "word": w.word,
                "start": round(w.start, 3),
                "end": round(w.end, 3),
                "probability": round(w.probability, 3),
            }
            for w in (seg.words or [])
        ]
        segments.append({
            "id": seg.id,
            "start": round(seg.start, 3),
            "end": round(seg.end, 3),
            "text": seg.text.strip(),
            "words": words,
        })
        full_text.append(seg.text.strip())
    print(f"[faster-whisper] Done in {time.time() - t0:.1f}s.")
    return {
        "language": info.language,
        "text": " ".join(full_text),
        "segments": segments,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("input", type=Path, help="Input video or audio file")
    parser.add_argument("--work-dir", type=Path, default=Path("work"))
    parser.add_argument("--language", default="ru", help="Language code (ru, en, or empty for auto)")
    parser.add_argument(
        "--model",
        default="mlx-community/whisper-large-v3-turbo",
        help="MLX Whisper HF repo",
    )
    parser.add_argument("--backend", choices=["auto", "mlx", "faster"], default="auto")
    parser.add_argument("--noise-db", type=float, default=-35.0)
    parser.add_argument("--min-silence", type=float, default=0.7)
    args = parser.parse_args()

    args.work_dir.mkdir(parents=True, exist_ok=True)
    wav_path = args.work_dir / "source_16k.wav"
    extract_wav(args.input, wav_path)

    silences = detect_silences(wav_path, args.noise_db, args.min_silence)
    (args.work_dir / "silences.json").write_text(
        json.dumps(silences, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    lang = args.language or None
    result = None
    if args.backend in ("auto", "mlx"):
        try:
            result = transcribe_mlx(wav_path, args.model, lang)
        except Exception as e:
            print(f"[mlx-whisper] Failed ({e}), falling back to faster-whisper...", file=sys.stderr)
            if args.backend == "mlx":
                raise
    if result is None:
        result = transcribe_faster(wav_path, args.model, lang)

    transcript_json = args.work_dir / "transcript.json"
    transcript_json.write_text(
        json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    lines = []
    for seg in result.get("segments", []):
        start = fmt_ts(seg["start"])
        end = fmt_ts(seg["end"])
        text = seg.get("text", "").strip()
        if text:
            lines.append(f"[{start} - {end}] ({seg['start']:.1f}s) {text}")

    transcript_txt = args.work_dir / "transcript.txt"
    transcript_txt.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"[ok] Wrote {transcript_json} and {transcript_txt} ({len(lines)} segments)")


if __name__ == "__main__":
    main()
