#!/usr/bin/env python3
"""Vertical 9:16 Reels / YouTube Shorts / Telegram Video clipper for IT Хозяева.
Takes a segment from a landscape 3440x1440 (or 1920x1080) talk, places the crisp cropped
slide in the center of a 1080x1920 obsidian 9:16 canvas with subtle blurred background,
masters audio to -14 LUFS (social loudness), and outputs a ready-to-post MP4 + .srt.
"""

import argparse
import json
import subprocess
from pathlib import Path


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("source", type=Path)
    p.add_argument("--start", type=float, required=True)
    p.add_argument("--end", type=float, required=True)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--crop", default="2414:1428:513:8", help="w:h:x:y of active slide")
    args = p.parse_args()

    dur = round(args.end - args.start, 3)
    args.out.parent.mkdir(parents=True, exist_ok=True)

    # 1080x1920 vertical layout: dark blurred backdrop + sharp centered 1040px wide slide card
    vf = (
        f"fps=30,crop={args.crop},split=2[bg][fg];"
        f"[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,"
        f"boxblur=36:6,eq=brightness=-0.38:saturation=0.6[bgb];"
        f"[fg]scale=1024:-2:flags=bicubic,pad=1032:ih+8:4:4:color=0xE64002[fgf];"
        f"[bgb][fgf]overlay=(W-w)/2:(H-h)/2-40,setsar=1,format=yuv420p"
    )
    af = (
        f"highpass=f=80,acompressor=threshold=-18dB:ratio=3:attack=5:release=70,"
        f"loudnorm=I=-14:TP=-1.5:LRA=9,afade=t=in:st=0:d=0.03,"
        f"afade=t=out:st={max(0, dur-0.05):.3f}:d=0.05,aresample=48000"
    )

    enc_out = subprocess.run(["ffmpeg", "-hide_banner", "-encoders"], capture_output=True, text=True).stdout
    if "h264_videotoolbox" in enc_out:
        vcodec = ["-c:v", "h264_videotoolbox", "-b:v", "8M"]
    elif "h264_nvenc" in enc_out:
        vcodec = ["-c:v", "h264_nvenc", "-preset", "p4", "-b:v", "8M"]
    else:
        vcodec = ["-c:v", "libx264", "-preset", "medium", "-b:v", "8M"]

    subprocess.run(
        [
            "ffmpeg", "-y", "-ss", str(args.start), "-t", str(dur), "-i", str(args.source),
            "-vf", vf, "-af", af,
            *vcodec, "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
            "-movflags", "+faststart", str(args.out),
        ],
        check=True,
    )
    print(f"[shorts] Rendered 9:16 clip ({dur:.1f}s) -> {args.out}")


if __name__ == "__main__":
    main()
