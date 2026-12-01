#!/usr/bin/env python3
"""Hybrid Long-Form Video Assembler (Apple Silicon VideoToolbox + Remotion/Blender overlays).

Reads an EDL JSON file describing:
- output resolution/fps (default 1920x1080 @ 30fps or 60fps)
- global audio mastering chain (denoise, highpass, compressor, loudnorm)
- clip list:
    * type="source": cuts from source video with smart crop/zoom preset + optional transparent overlay clips & SFX
    * type="insert": full-screen Remotion/Blender rendered MP4 (e.g. 3D intro, chapter bumper, B-roll card)
- optional background music bed with ducking and optional burned-in ASS subtitles
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import subprocess
import sys
import tempfile
from pathlib import Path


_CACHED_ENCODER: list[str] | None = None


def detect_video_encoder(bitrate: str) -> list[str]:
    """Auto-detect fastest available H.264 encoder (Apple Silicon -> NVIDIA -> CPU libx264)."""
    global _CACHED_ENCODER
    if _CACHED_ENCODER is None:
        enc_out = subprocess.run(
            ["ffmpeg", "-hide_banner", "-encoders"], capture_output=True, text=True
        ).stdout
        if "h264_videotoolbox" in enc_out:
            _CACHED_ENCODER = ["-c:v", "h264_videotoolbox", "-b:v"]
        elif "h264_nvenc" in enc_out:
            _CACHED_ENCODER = ["-c:v", "h264_nvenc", "-preset", "p4", "-b:v"]
        else:
            _CACHED_ENCODER = ["-c:v", "libx264", "-preset", "medium", "-b:v"]
        print(f"[encoder] Using {_CACHED_ENCODER[1]}", flush=True)
    return [*_CACHED_ENCODER, bitrate]


def run(cmd: list[str], label: str = "") -> None:
    if label:
        print(f"[ffmpeg] {label}", flush=True)
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        print(f"[ERROR] Command failed: {' '.join(cmd)}", file=sys.stderr, flush=True)
        print(proc.stderr[-2500:], file=sys.stderr, flush=True)
        raise RuntimeError(f"ffmpeg failed during: {label}")


def build_crop_filter(crop_cfg: dict | None, out_w: int, out_h: int, fps: int) -> str:
    """Build video filter for reframing (e.g. ultrawide 3440x1440 -> 1920x1080).
    Applies fps decimation BEFORE heavy scaling for 2x+ faster Apple Silicon throughput.
    """
    parts = [f"fps={fps}"]
    if crop_cfg:
        mode = crop_cfg.get("mode", "crop")
        if mode == "crop":
            w = crop_cfg["w"]
            h = crop_cfg["h"]
            x = crop_cfg["x"]
            y = crop_cfg["y"]
            parts.append(f"crop={w}:{h}:{x}:{y}")
            parts.append(f"scale={out_w}:{out_h}:flags=bicubic")
        elif mode == "crop_fit":
            w = crop_cfg["w"]
            h = crop_cfg["h"]
            x = crop_cfg["x"]
            y = crop_cfg["y"]
            bg = crop_cfg.get("bg", "0x0B0C10")
            parts.append(f"crop={w}:{h}:{x}:{y}")
            parts.append(f"scale={out_w}:{out_h}:force_original_aspect_ratio=decrease:flags=bicubic")
            parts.append(f"pad={out_w}:{out_h}:(ow-iw)/2:(oh-ih)/2:color={bg}")
        elif mode == "fit_blur":
            return (
                f"fps={fps},split=2[bg][fg];"
                f"[bg]scale={out_w}:{out_h}:force_original_aspect_ratio=increase,"
                f"crop={out_w}:{out_h},boxblur=24:4,eq=brightness=-0.12[bgb];"
                f"[fg]scale={out_w}:{out_h}:force_original_aspect_ratio=decrease[fgf];"
                f"[bgb][fgf]overlay=(W-w)/2:(H-h)/2,setsar=1,format=yuv420p"
            )
        elif mode == "fit_dark":
            bg = crop_cfg.get("bg", "0x0B0D14")
            parts.append(f"scale={out_w}:{out_h}:force_original_aspect_ratio=decrease:flags=bicubic")
            parts.append(f"pad={out_w}:{out_h}:(ow-iw)/2:(oh-ih)/2:color={bg}")
        elif mode == "pip":
            m = crop_cfg["main"]
            p = crop_cfg["pip"]
            bg = crop_cfg.get("bg", "0x0B0C10")
            border = p.get("border", "0xE64002")
            pw = p.get("out_w", 320)
            ph = p.get("out_h", 180)
            px = p.get("out_x", out_w - pw - 36)
            py = p.get("out_y", out_h - ph - 36)
            return (
                f"fps={fps},split=2[m0][p0];"
                f"[m0]crop={m['w']}:{m['h']}:{m['x']}:{m['y']},"
                f"scale={out_w}:{out_h}:force_original_aspect_ratio=decrease:flags=bicubic,"
                f"pad={out_w}:{out_h}:(ow-iw)/2:(oh-ih)/2:color={bg}[main];"
                f"[p0]crop={p['w']}:{p['h']}:{p['x']}:{p['y']},"
                f"scale={pw}:{ph}:flags=bicubic,"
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
        parts.append(f"scale={out_w}:{out_h}:force_original_aspect_ratio=decrease:flags=bicubic")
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
    audio_filter: str,
    bitrate: str,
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

    # Build ffmpeg inputs & detect whether any overlay carries SFX audio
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

    # Build filter_complex
    fc_parts = []
    fc_parts.append(f"[0:v]{vf_base}[v0]")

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

    # Audio chain with slight fade-in/out to avoid cut clicks + optional overlay SFX mix
    af = f"{audio_filter},afade=t=in:st=0:d=0.02,afade=t=out:st={max(0, dur-0.025):.4f}:d=0.025,aresample=48000,aformat=channel_layouts=stereo"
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
        *detect_video_encoder(bitrate),
        "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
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
    bitrate: str,
) -> None:
    src = Path(clip["file"])
    # Check if insert has audio stream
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
        *detect_video_encoder(bitrate), "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
    ])
    if not has_audio:
        cmd.extend(["-shortest", "-map", "0:v:0", "-map", "1:a:0"])
    else:
        cmd.extend(["-af", "aresample=48000"])
    cmd.extend(["-movflags", "+faststart", str(out_path)])
    run(cmd, f"insert clip {src.name} -> {out_path.name}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("edl", type=Path, help="Path to EDL JSON")
    parser.add_argument("--out", type=Path, help="Override output MP4 path")
    parser.add_argument("--resume", action="store_true", help="Reuse valid existing chunks")
    args = parser.parse_args()

    edl = json.loads(args.edl.read_text(encoding="utf-8"))
    out_path = args.out or Path(edl["output"])
    out_path.parent.mkdir(parents=True, exist_ok=True)

    out_w = int(edl.get("width", 1920))
    out_h = int(edl.get("height", 1080))
    fps = int(edl.get("fps", 30))
    bitrate = edl.get("bitrate", "10M")
    default_source = Path(edl["source"])
    presets = edl.get("presets", {})
    audio_filter = edl.get(
        "audio_filter",
        "highpass=f=80,acompressor=threshold=-20dB:ratio=3:attack=5:release=80,loudnorm=I=-16:TP=-1.5:LRA=11",
    )

    tmp_dir = out_path.parent / f"_chunks_{out_path.stem}"
    tmp_dir.mkdir(parents=True, exist_ok=True)

    chunk_paths: list[Path] = [tmp_dir / f"chunk_{i:04d}.mp4" for i in range(len(edl["clips"]))]

    def _process(item: tuple[int, dict]) -> None:
        i, clip = item
        chunk = chunk_paths[i]
        if args.resume and chunk.exists() and chunk.stat().st_size > 50_000:
            # Quick ffprobe sanity check to ensure chunk wasn't truncated
            chk = subprocess.run(
                ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(chunk)],
                capture_output=True, text=True,
            )
            if chk.returncode == 0 and chk.stdout.strip():
                print(f"[resume] Reusing {chunk.name} ({float(chk.stdout.strip()):.1f}s)", flush=True)
                return
        ctype = clip.get("type", "source")
        if ctype == "source":
            render_source_clip(
                clip, default_source, presets, chunk, out_w, out_h, fps, audio_filter, bitrate
            )
        elif ctype == "insert":
            render_insert_clip(clip, chunk, out_w, out_h, fps, bitrate)
        else:
            raise ValueError(f"Unknown clip type: {ctype}")

    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(_process, enumerate(edl["clips"])))

    concat_list = tmp_dir / "concat.txt"
    concat_list.write_text(
        "\n".join(f"file '{p.resolve()}'" for p in chunk_paths) + "\n",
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

    # Optional subtitles: burn ASS if libass is available, otherwise mux soft SRT mov_text track
    subs_ass = edl.get("subtitles_ass")
    subs_srt = edl.get("subtitles_srt")
    has_libass = " ass " in subprocess.run(
        ["ffmpeg", "-filters"], capture_output=True, text=True
    ).stdout

    if subs_ass and Path(subs_ass).exists() and has_libass:
        run(
            [
                "ffmpeg", "-y", "-i", str(raw_concat),
                "-vf", f"ass={Path(subs_ass).resolve()}",
                *detect_video_encoder(bitrate), "-pix_fmt", "yuv420p",
                "-c:a", "copy", "-movflags", "+faststart", str(out_path),
            ],
            f"burning ASS subtitles -> {out_path.name}",
        )
    elif subs_srt and Path(subs_srt).exists():
        run(
            [
                "ffmpeg", "-y", "-i", str(raw_concat), "-i", str(Path(subs_srt).resolve()),
                "-c:v", "copy", "-c:a", "copy", "-c:s", "mov_text",
                "-metadata:s:s:0", "language=rus",
                "-movflags", "+faststart", str(out_path),
            ],
            f"muxing soft Russian SRT subtitles -> {out_path.name}",
        )
    else:
        raw_concat.replace(out_path)

    print(f"\n[DONE] Final video written to: {out_path}")


if __name__ == "__main__":
    main()
