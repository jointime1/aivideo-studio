#!/usr/bin/env python3
"""Transcribe video/audio with word-level timestamps, Neural Silero VAD silence map,
optional WhisperX forced alignment + speaker diarization, and Remotion Caption JSON export.

Backends:
- mlx-whisper (Apple Silicon Metal GPU)
- faster-whisper (auto-detects NVIDIA CUDA float16 on Windows/Linux, CPU int8 fallback)
- gigaam (optional Sber GigaAM v2/v3 — top accuracy on pure Russian speech)
"""

from __future__ import annotations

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


def detect_silences_ffmpeg(wav_path: Path, noise_db: float = -35.0, min_dur: float = 0.7) -> list[dict]:
    print(f"[silence/ffmpeg] Detecting silences (< {noise_db} dB, >= {min_dur}s) ...")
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
    print(f"[silence/ffmpeg] Found {len(silences)} silence intervals.")
    return silences


def detect_silences_silero(wav_path: Path, min_dur: float = 0.7, threshold: float = 0.45) -> list[dict]:
    """Neural Silero VAD via faster-whisper's bundled ONNX Silero VAD (zero extra deps!)."""
    import numpy as np
    from scipy.io import wavfile
    from faster_whisper.vad import VadOptions, get_speech_timestamps

    print(f"[silence/silero-vad] Running neural Silero VAD (threshold={threshold}, min_silence={min_dur}s) ...")
    t0 = time.time()
    sr, audio = wavfile.read(str(wav_path))
    if sr != 16000:
        raise ValueError(f"Expected 16kHz WAV for Silero VAD, got {sr}Hz")
    if audio.ndim > 1:
        audio = audio.mean(axis=1)
    audio_f32 = audio.astype(np.float32) / 32768.0
    total_dur = len(audio_f32) / 16000.0

    vad_opts = VadOptions(
        threshold=threshold,
        min_speech_duration_ms=200,
        min_silence_duration_ms=int(min_dur * 1000),
        speech_pad_ms=120,
    )
    speech_chunks = get_speech_timestamps(audio_f32, vad_options=vad_opts, sampling_rate=16000)

    # Invert speech intervals into exact silence intervals
    silences: list[dict] = []
    cursor = 0.0
    for chunk in speech_chunks:
        s0 = chunk["start"] / 16000.0
        s1 = chunk["end"] / 16000.0
        if s0 - cursor >= min_dur:
            silences.append({
                "start": round(cursor, 3),
                "end": round(s0, 3),
                "duration": round(s0 - cursor, 3),
            })
        cursor = max(cursor, s1)
    if total_dur - cursor >= min_dur:
        silences.append({
            "start": round(cursor, 3),
            "end": round(total_dur, 3),
            "duration": round(total_dur - cursor, 3),
        })
    print(
        f"[silence/silero-vad] Found {len(silences)} neural silence intervals "
        f"({len(speech_chunks)} speech segments) in {time.time() - t0:.1f}s."
    )
    return silences


def detect_silences(wav_path: Path, vad_mode: str, noise_db: float, min_dur: float) -> list[dict]:
    if vad_mode in ("auto", "silero"):
        try:
            return detect_silences_silero(wav_path, min_dur=min_dur)
        except Exception as e:
            print(f"[silence/silero-vad] Unavailable ({e}), falling back to FFmpeg silencedetect.", file=sys.stderr)
            if vad_mode == "silero":
                raise
    return detect_silences_ffmpeg(wav_path, noise_db=noise_db, min_dur=min_dur)


def detect_faster_whisper_device(device_arg: str, compute_arg: str) -> tuple[str, str]:
    """Auto-detect NVIDIA CUDA GPU on Windows/Linux for 10-20x faster transcription."""
    if sys.platform == "win32":
        # Register pip-installed nvidia-cublas-cu12 / nvidia-cudnn-cu12 DLL folders automatically
        site_pkgs = Path(sys.prefix) / "Lib" / "site-packages" / "nvidia"
        if site_pkgs.exists():
            dll_dirs = [str(p) for p in site_pkgs.glob("*/bin") if p.is_dir()]
            for d in dll_dirs:
                try:
                    os.add_dll_directory(d)
                except Exception:
                    pass
            if dll_dirs:
                os.environ["PATH"] = os.pathsep.join(dll_dirs) + os.pathsep + os.environ.get("PATH", "")

    if device_arg != "auto":
        dev = device_arg
    else:
        dev = "cpu"
        try:
            import ctranslate2

            if ctranslate2.get_cuda_device_count() > 0:
                dev = "cuda"
        except Exception:
            try:
                import torch

                if torch.cuda.is_available():
                    dev = "cuda"
            except Exception:
                pass

    if compute_arg != "auto":
        ctype = compute_arg
    else:
        ctype = "float16" if dev == "cuda" else "int8"
    return dev, ctype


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


def transcribe_faster(
    wav_path: Path,
    model: str,
    language: str | None,
    device_arg: str = "auto",
    compute_arg: str = "auto",
    batch_size: int = 8,
) -> dict:
    from faster_whisper import BatchedInferencePipeline, WhisperModel
    import numpy as np
    from scipy.io import wavfile

    fw_model = "large-v3-turbo" if "turbo" in model else (model if "/" not in model else "large-v3-turbo")
    device, compute_type = detect_faster_whisper_device(device_arg, compute_arg)
    print(f"[faster-whisper] Transcribing with {fw_model} on {device} ({compute_type}) ...")
    t0 = time.time()
    sr, raw_pcm = wavfile.read(str(wav_path))
    if sr != 16000:
        raise ValueError(f"Expected 16kHz WAV, got {sr}Hz")
    if raw_pcm.ndim > 1:
        raw_pcm = raw_pcm.mean(axis=1)
    audio_f32 = raw_pcm.astype(np.float32) / 32768.0

    m = WhisperModel(fw_model, device=device, compute_type=compute_type)
    if device == "cuda" and batch_size > 1:
        pipe = BatchedInferencePipeline(model=m)
        segments_iter, info = pipe.transcribe(
            audio_f32,
            language=language,
            word_timestamps=True,
            vad_filter=True,
            batch_size=batch_size,
        )
    else:
        segments_iter, info = m.transcribe(
            audio_f32,
            language=language,
            word_timestamps=True,
            vad_filter=True,
        )

    segments = []
    full_text = []
    for idx, seg in enumerate(segments_iter):
        words = [
            {
                "word": w.word,
                "start": round(float(w.start), 3),
                "end": round(float(w.end), 3),
                "probability": round(float(w.probability), 3),
            }
            for w in (seg.words or [])
        ]
        segments.append({
            "id": getattr(seg, "id", idx),
            "start": round(float(seg.start), 3),
            "end": round(float(seg.end), 3),
            "text": seg.text.strip(),
            "words": words,
        })
        full_text.append(seg.text.strip())
    print(f"[faster-whisper] Done in {time.time() - t0:.1f}s ({len(segments)} segments).")
    return {
        "language": info.language,
        "text": " ".join(full_text),
        "segments": segments,
    }


def transcribe_gigaam(wav_path: Path, model_name: str = "v3_e2e_rnnt") -> dict:
    """Optional Sber GigaAM backend for native Russian ASR (install: pip install gigaam)."""
    import gigaam

    g_model = model_name if model_name.startswith(("v2_", "v3_", "ctc", "rnnt")) else "v3_e2e_rnnt"
    print(f"[gigaam] Loading Sber GigaAM ({g_model}) ...")
    t0 = time.time()
    model = gigaam.load_model(g_model)
    utterances = model.transcribe_longform(str(wav_path))
    segments = []
    full_text = []
    for idx, utt in enumerate(utterances):
        start_s, end_s = utt["boundaries"]
        txt = utt.get("transcription", "").strip()
        if not txt:
            continue
        # Distribute word timestamps proportionally across utterance if native word boundaries are absent
        raw_words = txt.split()
        span = max(0.05, float(end_s) - float(start_s))
        total_chars = sum(len(w) for w in raw_words) or 1
        cur = float(start_s)
        words = []
        for w in raw_words:
            wdur = span * (len(w) / total_chars)
            words.append({
                "word": w,
                "start": round(cur, 3),
                "end": round(cur + wdur, 3),
                "probability": 1.0,
            })
            cur += wdur
        segments.append({
            "id": idx,
            "start": round(float(start_s), 3),
            "end": round(float(end_s), 3),
            "text": txt,
            "words": words,
        })
        full_text.append(txt)
    print(f"[gigaam] Done in {time.time() - t0:.1f}s ({len(segments)} segments).")
    return {
        "language": "ru",
        "text": " ".join(full_text),
        "segments": segments,
    }


def apply_whisperx_postprocess(
    result: dict,
    wav_path: Path,
    do_align: bool,
    do_diarize: bool,
    hf_token: str | None,
) -> dict:
    """Optional WhisperX wav2vec2 forced alignment + pyannote speaker diarization."""
    import torch
    import whisperx

    device = "cuda" if torch.cuda.is_available() else "cpu"
    audio = whisperx.load_audio(str(wav_path))
    lang = result.get("language") or "ru"

    if do_align:
        print(f"[whisperx] Running wav2vec2 forced alignment ({lang}) on {device} ...")
        model_a, metadata = whisperx.load_align_model(language_code=lang, device=device)
        aligned = whisperx.align(
            result["segments"], model_a, metadata, audio, device, return_char_alignments=False
        )
        result["segments"] = aligned["segments"]

    if do_diarize:
        token = hf_token or os.environ.get("HF_TOKEN") or os.environ.get("HUGGINGFACE_TOKEN")
        if not token:
            print("[whisperx] Skipping diarization: set --hf-token or HF_TOKEN env var.", file=sys.stderr)
        else:
            print(f"[whisperx] Running pyannote speaker diarization on {device} ...")
            diarize_model = whisperx.DiarizationPipeline(use_auth_token=token, device=device)
            diarize_segments = diarize_model(audio)
            result = whisperx.assign_word_speakers(diarize_segments, result)

    # Normalize word dicts so downstream scripts get consistent keys
    for seg in result.get("segments", []):
        norm_words = []
        for w in seg.get("words", []):
            if "start" not in w or "end" not in w:
                continue
            norm_words.append({
                "word": w.get("word", ""),
                "start": round(float(w["start"]), 3),
                "end": round(float(w["end"]), 3),
                "probability": round(float(w.get("score", w.get("probability", 1.0))), 3),
                **({"speaker": w["speaker"]} if "speaker" in w else {}),
            })
        if norm_words:
            seg["words"] = norm_words
    return result


def build_remotion_captions(transcript: dict) -> list[dict]:
    """Export official @remotion/captions Caption[] format (whitespace-prefixed words, ms timestamps)."""
    captions: list[dict] = []
    for seg in transcript.get("segments", []):
        words = seg.get("words") or []
        if words:
            for w in words:
                raw = w.get("word", "").strip()
                if not raw:
                    continue
                start_ms = int(round(float(w["start"]) * 1000))
                end_ms = max(start_ms + 40, int(round(float(w["end"]) * 1000)))
                text = raw if not captions else f" {raw}"
                captions.append({
                    "text": text,
                    "startMs": start_ms,
                    "endMs": end_ms,
                    "timestampMs": (start_ms + end_ms) // 2,
                    "confidence": w.get("probability"),
                })
        else:
            raw = seg.get("text", "").strip()
            if raw:
                start_ms = int(round(float(seg["start"]) * 1000))
                end_ms = max(start_ms + 100, int(round(float(seg["end"]) * 1000)))
                captions.append({
                    "text": raw if not captions else f" {raw}",
                    "startMs": start_ms,
                    "endMs": end_ms,
                    "timestampMs": (start_ms + end_ms) // 2,
                    "confidence": None,
                })
    return captions


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("input", type=Path, help="Input video or audio file")
    parser.add_argument("--work-dir", type=Path, default=Path("work"))
    parser.add_argument("--language", default="ru", help="Language code (ru, en, or empty for auto)")
    parser.add_argument(
        "--model",
        default="mlx-community/whisper-large-v3-turbo",
        help="MLX Whisper HF repo or faster-whisper model name",
    )
    parser.add_argument("--backend", choices=["auto", "mlx", "faster", "gigaam"], default="auto")
    parser.add_argument("--device", choices=["auto", "cuda", "cpu"], default="auto")
    parser.add_argument("--compute-type", choices=["auto", "float16", "int8_float16", "int8"], default="auto")
    parser.add_argument("--vad", choices=["auto", "silero", "ffmpeg"], default="auto")
    parser.add_argument("--noise-db", type=float, default=-35.0)
    parser.add_argument("--min-silence", type=float, default=0.7)
    parser.add_argument("--align", action="store_true", help="Refine word timestamps via WhisperX wav2vec2")
    parser.add_argument("--diarize", action="store_true", help="Assign speaker IDs via WhisperX + pyannote")
    parser.add_argument("--hf-token", default=None, help="HuggingFace token for pyannote diarization")
    args = parser.parse_args()

    args.work_dir.mkdir(parents=True, exist_ok=True)
    wav_path = args.work_dir / "source_16k.wav"
    extract_wav(args.input, wav_path)

    silences = detect_silences(wav_path, args.vad, args.noise_db, args.min_silence)
    (args.work_dir / "silences.json").write_text(
        json.dumps(silences, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    lang = args.language or None
    result = None
    if args.backend == "gigaam":
        try:
            result = transcribe_gigaam(wav_path, args.model)
        except ImportError:
            raise SystemExit(
                "[gigaam] Not installed. Install Sber GigaAM: "
                "pip install git+https://github.com/salute-developers/GigaAM.git"
            )
    if result is None and args.backend in ("auto", "mlx"):
        try:
            result = transcribe_mlx(wav_path, args.model, lang)
        except Exception as e:
            print(f"[mlx-whisper] Unavailable ({e}), using faster-whisper...", file=sys.stderr)
            if args.backend == "mlx":
                raise
    if result is None:
        result = transcribe_faster(
            wav_path, args.model, lang, device_arg=args.device, compute_arg=args.compute_type
        )

    if args.align or args.diarize:
        try:
            result = apply_whisperx_postprocess(result, wav_path, args.align, args.diarize, args.hf_token)
        except ImportError:
            print(
                "[whisperx] Not installed. Install optional extra: uv pip install whisperx",
                file=sys.stderr,
            )

    transcript_json = args.work_dir / "transcript.json"
    transcript_json.write_text(
        json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    captions_json = args.work_dir / "captions.remotion.json"
    captions = build_remotion_captions(result)
    captions_json.write_text(
        json.dumps(captions, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    lines = []
    for seg in result.get("segments", []):
        start = fmt_ts(seg["start"])
        end = fmt_ts(seg["end"])
        text = seg.get("text", "").strip()
        spk = f"[{seg['speaker']}] " if seg.get("speaker") else ""
        if text:
            lines.append(f"[{start} - {end}] ({seg['start']:.1f}s) {spk}{text}")

    transcript_txt = args.work_dir / "transcript.txt"
    transcript_txt.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(
        f"[ok] Wrote {transcript_json}, {transcript_txt}, and {captions_json} "
        f"({len(lines)} segments, {len(captions)} words)"
    )


if __name__ == "__main__":
    main()
