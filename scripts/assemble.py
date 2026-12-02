#!/usr/bin/env python3
"""Hybrid Long-Form Video Assembler v3 (Cross-Platform GPU + AI Voice Mastering + OTIO).

Key v3 upgrades:
- Quality-based hardware encoding for H.264, HEVC (10-bit ready), and AV1
  (Apple Silicon VideoToolbox -> NVIDIA NVENC -> CPU libx264/libx265/libsvtav1)
- Global 2-pass EBU R128 loudness normalization (eliminates chunk-to-chunk loudness drift!)
- Optional AI voice enhancement (DeepFilterNet 3 / Resemble Enhance / FFmpeg studio chain)
- Windows-safe FFmpeg ASS subtitle path escaping
- Auto-generated YouTube chapters file (*_chapters.txt)
- Optional OpenTimelineIO (.otio) export for DaVinci Resolve 18.5+ / Premiere 25.6+
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from enhance_voice import process_voice, two_pass_loudnorm

_CACHED_ENCODERS_TXT: str | None = None


def _get_ffmpeg_encoders() -> str:
    global _CACHED_ENCODERS_TXT
    if _CACHED_ENCODERS_TXT is None:
        _CACHED_ENCODERS_TXT = subprocess.run(
            ["ffmpeg", "-hide_banner", "-encoders"], capture_output=True, text=True
        ).stdout
    return _CACHED_ENCODERS_TXT


def detect_video_encoder(
    codec: str = "h264",
    quality: int | None = 19,
    bitrate: str | None = None,
) -> list[str]:
    """Auto-detect fastest hardware/software encoder for h264, hevc, or av1."""
    enc_out = _get_ffmpeg_encoders()
    codec = codec.lower()

    if codec == "hevc":
        if "hevc_videotoolbox" in enc_out:
            args = ["-c:v", "hevc_videotoolbox", "-tag:v", "hvc1"]
            args += ["-b:v", bitrate] if bitrate else ["-q:v", str(max(45, min(85, 100 - (quality or 19) * 2)))]
            return args
        if "hevc_nvenc" in enc_out:
            args = ["-c:v", "hevc_nvenc", "-preset", "p5", "-tag:v", "hvc1"]
            args += ["-b:v", bitrate] if bitrate else ["-rc", "vbr", "-cq", str(quality or 20), "-b:v", "0"]
            return args
        args = ["-c:v", "libx265", "-preset", "medium", "-tag:v", "hvc1"]
        args += ["-b:v", bitrate] if bitrate else ["-crf", str(quality or 20)]
        return args

    if codec == "av1":
        if "av1_nvenc" in enc_out:
            args = ["-c:v", "av1_nvenc", "-preset", "p5"]
            args += ["-b:v", bitrate] if bitrate else ["-rc", "vbr", "-cq", str(quality or 24), "-b:v", "0"]
            return args
        if "libsvtav1" in enc_out:
            args = ["-c:v", "libsvtav1", "-preset", "6"]
            args += ["-b:v", bitrate] if bitrate else ["-crf", str(quality or 26)]
            return args
        # Graceful fallback to HEVC if AV1 encoder isn't built in FFmpeg
        return detect_video_encoder("hevc", quality=quality, bitrate=bitrate)

    # Default: H.264
    if "h264_videotoolbox" in enc_out:
        args = ["-c:v", "h264_videotoolbox"]
        args += ["-b:v", bitrate] if bitrate else ["-q:v", str(max(45, min(85, 100 - (quality or 19) * 2)))]
        return args
    if "h264_nvenc" in enc_out:
        args = ["-c:v", "h264_nvenc", "-preset", "p4"]
        args += ["-b:v", bitrate] if bitrate else ["-rc", "vbr", "-cq", str(quality or 19), "-b:v", "0"]
        return args
    args = ["-c:v", "libx264", "-preset", "medium"]
    args += ["-b:v", bitrate] if bitrate else ["-crf", str(quality or 19)]
    return args


def escape_ffmpeg_filter_path(path: Path) -> str:
    """Safely escape Windows drive colons (C:\\...) and backslashes for FFmpeg filter strings."""
    posix = path.resolve().as_posix()
    posix = posix.replace("\\", "/").replace(":", "\\:").replace("'", "\\'")
    return posix


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_format", str(path)],
        text=True,
    )
    return float(json.loads(out)["format"]["duration"])


def run(cmd: list[str], label: str = "") -> None:
    if label:
        print(f"[ffmpeg] {label}", flush=True)
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        print(f"[ERROR] Command failed: {' '.join(cmd)}", file=sys.stderr, flush=True)
        print(proc.stderr[-2500:], file=sys.stderr, flush=True)
        raise RuntimeError(f"ffmpeg failed during: {label}")


def build_crop_filter(crop_cfg: dict | None, out_w: int, out_h: int, fps: int) -> str:
    """Build video filter for reframing (e.g. ultrawide 3440x1440 -> 1920x1080 or 2560x1440)."""
    parts = [f"fps={fps}"]
    if crop_cfg:
        mode = crop_cfg.get("mode", "crop")
        if mode == "crop":
            w, h, x, y = crop_cfg["w"], crop_cfg["h"], crop_cfg["x"], crop_cfg["y"]
            parts.append(f"crop={w}:{h}:{x}:{y}")
            parts.append(f"scale={out_w}:{out_h}:flags=lanczos")
        elif mode == "crop_fit":
            w, h, x, y = crop_cfg["w"], crop_cfg["h"], crop_cfg["x"], crop_cfg["y"]
            bg = crop_cfg.get("bg", "0x0B0C10")
            parts.append(f"crop={w}:{h}:{x}:{y}")
            parts.append(f"scale={out_w}:{out_h}:force_original_aspect_ratio=decrease:flags=lanczos")
            parts.append(f"pad={out_w}:{out_h}:(ow-iw)/2:(oh-ih)/2:color={bg}")
        elif mode == "fit_blur":
            return (
                f"fps={fps},split=2[bg][fg];"
                f"[bg]scale={out_w}:{out_h}:force_original_aspect_ratio=increase,"
                f"crop={out_w}:{out_h},boxblur=24:4,eq=brightness=-0.12[bgb];"
                f"[fg]scale={out_w}:{out_h}:force_original_aspect_ratio=decrease:flags=lanczos[fgf];"
                f"[bgb][fgf]overlay=(W-w)/2:(H-h)/2,setsar=1,format=yuv420p"
            )
        elif mode == "fit_dark":
            bg = crop_cfg.get("bg", "0x0B0D14")
            parts.append(f"scale={out_w}:{out_h}:force_original_aspect_ratio=decrease:flags=lanczos")
            parts.append(f"pad={out_w}:{out_h}:(ow-iw)/2:(oh-ih)/2:color={bg}")
        elif mode == "pip":
            m = crop_cfg["main"]
            p = crop_cfg["pip"]
            bg = crop_cfg.get("bg", "0x0B0C10")
            border = p.get("border", "0xE64002")
            pw = p.get("out_w", int(out_w * 0.17))
            ph = p.get("out_h", int(out_h * 0.17))
            px = p.get("out_x", out_w - pw - 36)
            py = p.get("out_y", out_h - ph - 36)
            return (
                f"fps={fps},split=2[m0][p0];"
                f"[m0]crop={m['w']}:{m['h']}:{m['x']}:{m['y']},"
                f"scale={out_w}:{out_h}:force_original_aspect_ratio=decrease:flags=lanczos,"
                f"pad={out_w}:{out_h}:(ow-iw)/2:(oh-ih)/2:color={bg}[main];"
                f"[p0]crop={p['w']}:{p['h']}:{p['x']}:{p['y']},"
                f"scale={pw}:{ph}:flags=lanczos,"
                f"pad={pw+6}:{ph+6}:3:3:color={border}[pip];"
                f"[main][pip]overlay={px}:{py},setsar=1,format=yuv420p"
            )
        elif mode == "zoom_smooth":
            w, h, x, y = crop_cfg["w"], crop_cfg["h"], crop_cfg["x"], crop_cfg["y"]
            z_end = crop_cfg.get("zoom_end", 1.08)
            dur_frames = max(1, int(crop_cfg.get("duration", 5.0) * fps))
            parts.append(f"crop={w}:{h}:{x}:{y}")
            parts.append(f"scale={out_w*2}:{out_h*2}:flags=bicubic")
            parts.append(
                f"zoompan=z='1+({z_end}-1)*on/{dur_frames}':"
                f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={out_w}x{out_h}:fps={fps}"
            )
            parts.append("setsar=1,format=yuv420p")
            return ",".join(parts)
    else:
        parts.append(f"scale={out_w}:{out_h}:force_original_aspect_ratio=decrease:flags=lanczos")
        parts.append(f"pad={out_w}:{out_h}:(ow-iw)/2:(oh-ih)/2:color=0x0B0D14")

    parts.append("setsar=1")
    parts.append("format=yuv420p")
    return ",".join(parts)


def render_source_clip(
    clip: dict,
    default_source: Path,
    presets: dict,
    out_path: Path,
    out_w: int,
    out_h: int,
    fps: int,
    chunk_audio_filter: str,
    vcodec_args: list[str],
    fade_sec: float = 0.02,
) -> None:
    src = Path(clip.get("source", default_source))
    start = float(clip["start"])
    end = float(clip["end"])
    dur = round(end - start, 4)

    preset_name = clip.get("preset")
    crop_cfg = dict(presets[preset_name]) if preset_name and preset_name in presets else clip.get("crop")
    if crop_cfg and crop_cfg.get("mode") == "zoom_smooth":
        crop_cfg["duration"] = dur

    vf_base = build_crop_filter(crop_cfg, out_w, out_h, fps)
    overlays = clip.get("overlays", [])

    cmd = ["ffmpeg", "-y", "-ss", f"{start:.4f}", "-t", f"{dur:.4f}", "-i", str(src)]
    ov_has_audio: list[bool] = []
    for ov in overlays:
        ov_path = str(ov["file"])
        cmd.extend(["-i", ov_path])
        probe = subprocess.check_output(
            ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_streams", ov_path],
            text=True,
        )
        has_a = any(s.get("codec_type") == "audio" for s in json.loads(probe).get("streams", []))
        ov_has_audio.append(has_a)

    fc_parts = [f"[0:v]{vf_base}[v0]"]
    cur_v = "v0"
    sfx_labels: list[str] = []
    for idx, (ov, has_a) in enumerate(zip(overlays, ov_has_audio), start=1):
        ov_start = float(ov.get("at", 0.0))
        x = ov.get("x", 0)
        y = ov.get("y", 0)
        fc_parts.append(
            f"[{idx}:v]setpts=PTS-STARTPTS+{ov_start:.3f}/TB[ov{idx}];"
            f"[{cur_v}][ov{idx}]overlay=x={x}:y={y}:eof_action=pass:shortest=0[v{idx}]"
        )
        cur_v = f"v{idx}"
        if has_a:
            delay_ms = max(0, int(round(ov_start * 1000)))
            fc_parts.append(
                f"[{idx}:a]aresample=48000,aformat=channel_layouts=stereo,"
                f"adelay={delay_ms}|{delay_ms}[sfx{idx}]"
            )
            sfx_labels.append(f"[sfx{idx}]")

    # Gentle per-chunk cleanup + anti-click fades (global 2-pass loudnorm runs ONCE at final master!)
    fade_out_st = max(0.0, dur - fade_sec)
    prefix = f"{chunk_audio_filter}," if chunk_audio_filter else ""
    af = (
        f"{prefix}afade=t=in:st=0:d={fade_sec:.4f},"
        f"afade=t=out:st={fade_out_st:.4f}:d={fade_sec:.4f},"
        "aresample=48000,aformat=channel_layouts=stereo"
    )
    if sfx_labels:
        fc_parts.append(f"[0:a]{af}[amain]")
        mix_inputs = "[amain]" + "".join(sfx_labels)
        fc_parts.append(
            f"{mix_inputs}amix=inputs={1 + len(sfx_labels)}:duration=first:dropout_transition=0:normalize=0[aout]"
        )
    else:
        fc_parts.append(f"[0:a]{af}[aout]")

    cmd.extend([
        "-filter_complex", ";".join(fc_parts),
        "-map", f"[{cur_v}]",
        "-map", "[aout]",
        *vcodec_args,
        "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart",
        str(out_path),
    ])
    run(cmd, f"source clip {start:.1f}s-{end:.1f}s ({preset_name or 'default'}) -> {out_path.name}")


def render_insert_clip(
    clip: dict,
    out_path: Path,
    out_w: int,
    out_h: int,
    fps: int,
    vcodec_args: list[str],
) -> None:
    src = Path(clip["file"])
    probe = subprocess.check_output(
        ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_streams", str(src)],
        text=True,
    )
    streams = json.loads(probe).get("streams", [])
    has_audio = any(s.get("codec_type") == "audio" for s in streams)

    cmd = ["ffmpeg", "-y", "-i", str(src)]
    if not has_audio:
        cmd.extend(["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"])

    cmd.extend([
        "-vf", f"scale={out_w}:{out_h}:force_original_aspect_ratio=decrease:flags=lanczos,"
               f"pad={out_w}:{out_h}:(ow-iw)/2:(oh-ih)/2:color=0x0B0D14,fps={fps},format=yuv420p",
        *vcodec_args, "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-ac", "2",
    ])
    if not has_audio:
        cmd.extend(["-shortest", "-map", "0:v:0", "-map", "1:a:0"])
    else:
        cmd.extend(["-af", "aresample=48000,aformat=channel_layouts=stereo"])
    cmd.extend(["-movflags", "+faststart", str(out_path)])
    run(cmd, f"insert clip {src.name} -> {out_path.name}")


def write_youtube_chapters(edl: dict, chunk_paths: list[Path], out_txt: Path) -> None:
    """Compute exact output YouTube chapter timestamps from rendered chunks."""
    cursor = 0.0
    lines: list[str] = []
    for clip, chunk in zip(edl["clips"], chunk_paths):
        ch = clip.get("chapter")
        if ch:
            m, s = divmod(int(round(cursor)), 60)
            h, m = divmod(m, 60)
            ts = f"{h:02d}:{m:02d}:{s:02d}" if h else f"{m:02d}:{s:02d}"
            lines.append(f"{ts} {ch}")
        try:
            cursor += probe_duration(chunk)
        except Exception:
            if clip.get("type", "source") == "source":
                cursor += float(clip["end"]) - float(clip["start"])
    if lines:
        out_txt.write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"[chapters] Wrote {len(lines)} YouTube chapters -> {out_txt}", flush=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Hybrid Long-Form Video Assembler v3")
    parser.add_argument("edl", type=Path, help="Path to EDL JSON")
    parser.add_argument("--out", type=Path, help="Override output MP4 path")
    parser.add_argument("--resume", action="store_true", help="Reuse valid existing chunks")
    parser.add_argument("--codec", choices=["h264", "hevc", "av1"], default=None, help="Video codec override")
    parser.add_argument("--quality", type=int, default=None, help="Quality CRF/CQ (lower=sharper, e.g. 18)")
    parser.add_argument("--bitrate", default=None, help="Optional explicit bitrate (e.g. 12M) instead of CQ/CRF")
    parser.add_argument("--workers", type=int, default=min(4, max(2, (os.cpu_count() or 4) // 2)))
    parser.add_argument(
        "--enhance-voice",
        choices=["none", "auto", "deepfilternet", "resemble", "ffmpeg"],
        default="none",
        help="Run AI voice restoration on the final assembled audio track",
    )
    parser.add_argument("--lufs", type=float, default=-16.0, help="Target loudness for global 2-pass mastering")
    parser.add_argument("--skip-global-master", action="store_true", help="Skip 2-pass global audio loudnorm")
    parser.add_argument("--export-otio", type=Path, default=None, help="Also export editable OpenTimelineIO (.otio)")
    args = parser.parse_args()

    edl = json.loads(args.edl.read_text(encoding="utf-8"))
    out_path = args.out or Path(edl["output"])
    out_path.parent.mkdir(parents=True, exist_ok=True)

    out_w = int(edl.get("width", 1920))
    out_h = int(edl.get("height", 1080))
    fps = int(edl.get("fps", 30))
    codec = args.codec or edl.get("codec", "h264")
    quality = args.quality if args.quality is not None else edl.get("quality", 19)
    bitrate = args.bitrate or edl.get("bitrate")  # None -> quality-based VBR (recommended!)
    vcodec_args = detect_video_encoder(codec=codec, quality=quality, bitrate=bitrate)
    print(f"[encoder] {codec.upper()} args: {' '.join(vcodec_args)} ({out_w}x{out_h}@{fps}fps)", flush=True)

    default_source = Path(edl["source"])
    presets = edl.get("presets", {})
    # Strip per-chunk loudnorm if present in legacy EDLs (global 2-pass loudnorm replaces it cleanly)
    raw_af = edl.get("audio_filter", "highpass=f=80,acompressor=threshold=-20dB:ratio=2.5:attack=5:release=80")
    if not args.skip_global_master and "loudnorm" in raw_af:
        raw_af = ",".join(part for part in raw_af.split(",") if not part.strip().startswith("loudnorm"))

    tmp_dir = out_path.parent / f"_chunks_{out_path.stem}"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    chunk_paths: list[Path] = [tmp_dir / f"chunk_{i:04d}.mp4" for i in range(len(edl["clips"]))]

    def _process(item: tuple[int, dict]) -> None:
        i, clip = item
        chunk = chunk_paths[i]
        if args.resume and chunk.exists() and chunk.stat().st_size > 50_000:
            chk = subprocess.run(
                [
                    "ffprobe", "-v", "error", "-show_entries", "format=duration",
                    "-of", "default=noprint_wrappers=1:nokey=1", str(chunk),
                ],
                capture_output=True, text=True,
            )
            if chk.returncode == 0 and chk.stdout.strip():
                print(f"[resume] Reusing {chunk.name} ({float(chk.stdout.strip()):.1f}s)", flush=True)
                return
        ctype = clip.get("type", "source")
        if ctype == "source":
            render_source_clip(
                clip, default_source, presets, chunk, out_w, out_h, fps, raw_af, vcodec_args
            )
        elif ctype == "insert":
            render_insert_clip(clip, chunk, out_w, out_h, fps, vcodec_args)
        else:
            raise ValueError(f"Unknown clip type: {ctype}")

    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        list(pool.map(_process, enumerate(edl["clips"])))

    write_youtube_chapters(edl, chunk_paths, out_path.with_name(f"{out_path.stem}_chapters.txt"))

    concat_list = tmp_dir / "concat.txt"
    concat_list.write_text(
        "\n".join(f"file '{p.resolve().as_posix()}'" for p in chunk_paths) + "\n",
        encoding="utf-8",
    )

    raw_concat = tmp_dir / "concat_raw.mp4"
    run(
        [
            "ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list),
            "-c", "copy", "-movflags", "+faststart", str(raw_concat),
        ],
        f"concatenating {len(chunk_paths)} chunks",
    )

    # Global audio mastering pass (true 2-pass EBU R128 + optional AI voice enhance)
    mastered_video = raw_concat
    if not args.skip_global_master or args.enhance_voice != "none":
        mastered_audio = tmp_dir / "master_audio.m4a"
        if args.enhance_voice != "none":
            process_voice(
                raw_concat,
                mastered_audio,
                engine=args.enhance_voice,
                target_lufs=args.lufs,
            )
        else:
            two_pass_loudnorm(
                raw_concat,
                mastered_audio,
                target_i=args.lufs,
                target_tp=-1.5,
                target_lra=11.0,
                pre_filter="",
                codec="aac",
                bitrate="192k",
            )
        muxed = tmp_dir / "concat_mastered.mp4"
        run(
            [
                "ffmpeg", "-y", "-i", str(raw_concat), "-i", str(mastered_audio),
                "-map", "0:v:0", "-map", "1:a:0",
                "-c:v", "copy", "-c:a", "copy", "-movflags", "+faststart",
                str(muxed),
            ],
            "muxing globally mastered audio track",
        )
        mastered_video = muxed

    # Optional subtitles: burn ASS (Windows-safe path escaping) or mux soft SRT
    subs_ass = edl.get("subtitles_ass")
    subs_srt = edl.get("subtitles_srt")
    has_libass = " ass " in subprocess.run(
        ["ffmpeg", "-filters"], capture_output=True, text=True
    ).stdout

    if subs_ass and Path(subs_ass).exists() and has_libass:
        esc_ass = escape_ffmpeg_filter_path(Path(subs_ass))
        run(
            [
                "ffmpeg", "-y", "-i", str(mastered_video),
                "-vf", f"ass='{esc_ass}'",
                *vcodec_args, "-pix_fmt", "yuv420p",
                "-c:a", "copy", "-movflags", "+faststart", str(out_path),
            ],
            f"burning ASS subtitles -> {out_path.name}",
        )
    elif subs_srt and Path(subs_srt).exists():
        run(
            [
                "ffmpeg", "-y", "-i", str(mastered_video), "-i", str(Path(subs_srt).resolve()),
                "-c:v", "copy", "-c:a", "copy", "-c:s", "mov_text",
                "-metadata:s:s:0", "language=rus",
                "-movflags", "+faststart", str(out_path),
            ],
            f"muxing soft Russian SRT subtitles -> {out_path.name}",
        )
    else:
        mastered_video.replace(out_path)

    if args.export_otio:
        from export_otio import export_edl_to_otio

        export_edl_to_otio(args.edl, args.export_otio)

    print(f"\n[DONE] Final video written to: {out_path}")


if __name__ == "__main__":
    main()
