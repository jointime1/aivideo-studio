#!/usr/bin/env python3
"""Edit Decision List (EDL) & Visual QA utilities for long-form video editing."""

import argparse
from fractions import Fraction
import json
import subprocess
from pathlib import Path


def probe_video(path: Path) -> dict:
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "quiet", "-print_format", "json",
            "-show_format", "-show_streams", str(path),
        ],
        text=True,
    )
    data = json.loads(out)
    vstream = next(s for s in data["streams"] if s["codec_type"] == "video")
    return {
        "width": int(vstream["width"]),
        "height": int(vstream["height"]),
        "duration": float(data["format"]["duration"]),
        "fps": float(Fraction(vstream["avg_frame_rate"])),
    }


def build_tight_segments(
    start: float,
    end: float,
    silences: list[dict],
    keep_pad: float = 0.14,
    min_cut: float = 0.55,
) -> list[tuple[float, float]]:
    """Return speech intervals inside [start, end] with long silences tightened."""
    cuts = []
    for s in silences:
        s0 = max(start, s["start"] + keep_pad)
        s1 = min(end, s["end"] - keep_pad)
        if s1 - s0 >= min_cut:
            cuts.append((s0, s1))

    kept = []
    cur = start
    for c0, c1 in sorted(cuts):
        if c0 > cur + 0.05:
            kept.append((round(cur, 3), round(c0, 3)))
        cur = max(cur, c1)
    if end > cur + 0.05:
        kept.append((round(cur, 3), round(end, 3)))
    return kept


def make_qa_strip(video_path: Path, out_image: Path, timestamps: list[float] | None = None, cols: int = 4) -> None:
    """Capture a labeled contact sheet from a video for visual QA."""
    from PIL import Image, ImageDraw

    info = probe_video(video_path)
    dur = info["duration"]
    if not timestamps:
        n = cols * 3
        timestamps = [round(dur * (i + 0.5) / n, 2) for i in range(n)]

    tmp_dir = out_image.parent / "_qa_tmp"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    frames = []
    for i, ts in enumerate(timestamps):
        frame_path = tmp_dir / f"f_{i:02d}.jpg"
        subprocess.run(
            [
                "ffmpeg", "-y", "-ss", str(ts), "-i", str(video_path),
                "-frames:v", "1", "-vf", "scale=640:-1", "-q:v", "3",
                str(frame_path),
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=True,
        )
        img = Image.open(frame_path).convert("RGB")
        draw = ImageDraw.Draw(img)
        m, s = divmod(int(ts), 60)
        label = f"{m:02d}:{s:02d} ({ts:.1f}s)"
        draw.rectangle([8, 8, 170, 34], fill=(0, 0, 0))
        draw.text((14, 14), label, fill=(255, 255, 255))
        frames.append(img)

    w, h = frames[0].size
    rows = (len(frames) + cols - 1) // cols
    sheet = Image.new("RGB", (w * cols, h * rows), (12, 12, 16))
    for idx, im in enumerate(frames):
        r, c = divmod(idx, cols)
        sheet.paste(im, (c * w, r * h))
    sheet.save(out_image, quality=90)
    for p in tmp_dir.glob("*.jpg"):
        p.unlink()
    tmp_dir.rmdir()
    print(f"[qa] Saved {out_image} ({len(frames)} frames)")


def main() -> None:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="cmd", required=True)
    p_qa = sub.add_parser("qa")
    p_qa.add_argument("video", type=Path)
    p_qa.add_argument("out", type=Path)
    p_qa.add_argument("--cols", type=int, default=4)
    args = parser.parse_args()

    if args.cmd == "qa":
        make_qa_strip(args.video, args.out, cols=args.cols)


if __name__ == "__main__":
    main()
