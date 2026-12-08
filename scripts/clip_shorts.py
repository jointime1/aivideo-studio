#!/usr/bin/env python3
"""Pro Vertical 9:16 Reels / YouTube Shorts / Telegram Video Clipper (v3).

Upgrades over v2:
- Dual render engine:
  * --engine remotion : renders cinema-grade 9:16 via Remotion `ShortVertical916`
    (animated 3s viral hook banner, @remotion/transitions outro, kinetic Russian captions, SFX)
  * --engine ffmpeg   : ultra-fast GPU render with split-screen (slide + speaker face),
    real generated .srt + kinetic word-highlighted .ass captions (Windows-safe escaping!)
- Optional auto-face detection (--auto-face) via MediaPipe or OpenCV Haar cascade
- True 2-pass -14 LUFS social loudness mastering + optional AI voice enhance (--enhance-voice)
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from assemble import detect_video_encoder, escape_ffmpeg_filter_path
from enhance_voice import process_voice, two_pass_loudnorm


def extract_window_words(transcript_path: Path, start: float, end: float) -> list[dict]:
    data = json.loads(transcript_path.read_text(encoding="utf-8"))
    words: list[dict] = []
    for seg in data.get("segments", []):
        for w in seg.get("words") or []:
            ws = float(w["start"])
            we = float(w["end"])
            if we <= start + 0.02 or ws >= end - 0.02:
                continue
            txt = w.get("word", "").strip()
            if not txt:
                continue
            rs = max(0.0, ws - start)
            re_ = min(end - start, max(we - start, rs + 0.05))
            if re_ > rs + 0.01:
                words.append({"word": txt, "start": round(rs, 3), "end": round(re_, 3)})
    return words


def write_short_subtitles(words: list[dict], out_ass: Path, out_srt: Path, max_words: int = 3) -> None:
    def fmt_ass(sec: float) -> str:
        sec = max(0.0, sec)
        h = int(sec // 3600)
        m = int((sec % 3600) // 60)
        s = int(sec % 60)
        cs = min(99, int(round((sec - int(sec)) * 100)))
        return f"{h}:{m:02d}:{s:02d}.{cs:02d}"

    def fmt_srt(sec: float) -> str:
        sec = max(0.0, sec)
        h = int(sec // 3600)
        m = int((sec % 3600) // 60)
        s = int(sec % 60)
        ms = min(999, int(round((sec - int(sec)) * 1000)))
        return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"

    header = """[Script Info]
Title: IT Хозяева Shorts Subtitles
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Inter,64,&H00F7F7F5,&H000240E6,&H00100C0B,&HC0100C0B,-1,0,0,0,100,100,0,0,1,5,2,2,64,64,340,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ass_lines = [header]
    srt_lines: list[str] = []

    i = 0
    idx = 1
    while i < len(words):
        chunk = words[i : i + max_words]
        for j in range(1, len(chunk)):
            if chunk[j]["word"].endswith((".", "!", "?", "—")):
                chunk = chunk[: j + 1]
                break
        t0 = chunk[0]["start"]
        t1 = chunk[-1]["end"]
        plain = " ".join(w["word"] for w in chunk)
        srt_lines.append(f"{idx}\n{fmt_srt(t0)} --> {fmt_srt(t1)}\n{plain}\n")
        idx += 1

        # Kinetic word-by-word highlight in Signal Orange (&H000240E6 in ASS BGR!)
        for active_k, aw in enumerate(chunk):
            parts = []
            for k, w in enumerate(chunk):
                safe = w["word"].replace("{", "(").replace("}", ")")
                if k == active_k:
                    parts.append(r"{\c&H000240E6&\fscx108\fscy108}" + safe + r"{\c&H00F7F7F5&\fscx100\fscy100}")
                else:
                    parts.append(safe)
            w_end = chunk[active_k + 1]["start"] if active_k + 1 < len(chunk) else aw["end"] + 0.12
            ass_lines.append(
                f"Dialogue: 0,{fmt_ass(aw['start'])},{fmt_ass(max(aw['end'], w_end))},Default,,0,0,0,,{' '.join(parts)}"
            )
        i += len(chunk)

    out_ass.write_text("\n".join(ass_lines) + "\n", encoding="utf-8")
    out_srt.write_text("\n".join(srt_lines), encoding="utf-8")
    print(f"[shorts] Wrote kinetic captions -> {out_ass.name} & {out_srt.name} ({idx - 1} phrases)")


def detect_face_crop_box(source: Path, sample_time: float, aspect: float = 9 / 16) -> str | None:
    """Detect speaker face center using MediaPipe (preferred) or OpenCV if installed."""
    with tempfile.TemporaryDirectory() as tmp:
        jpg = Path(tmp) / "sample.jpg"
        subprocess.run(
            ["ffmpeg", "-y", "-ss", str(sample_time), "-i", str(source), "-frames:v", "1", str(jpg)],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
        )
        cx_norm: float | None = None
        cy_norm: float | None = None
        img_w = img_h = 0

        try:
            import cv2

            img = cv2.imread(str(jpg))
            if img is None:
                return None
            img_h, img_w = img.shape[:2]
            try:
                import mediapipe as mp

                rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
                with mp.solutions.face_detection.FaceDetection(min_detection_confidence=0.5) as fd:
                    res = fd.process(rgb)
                    if res.detections:
                        box = res.detections[0].location_data.relative_bounding_box
                        cx_norm = box.xmin + box.width * 0.5
                        cy_norm = box.ymin + box.height * 0.45
            except Exception:
                gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
                cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
                faces = cascade.detectMultiScale(gray, 1.1, 5)
                if len(faces) > 0:
                    fx, fy, fw, fh = max(faces, key=lambda f: f[2] * f[3])
                    cx_norm = (fx + fw * 0.5) / img_w
                    cy_norm = (fy + fh * 0.45) / img_h
        except Exception as exc:
            print(f"[shorts/face] Auto-face unavailable ({exc}); install mediapipe or opencv-python.", file=sys.stderr)
            return None

        if cx_norm is None or cy_norm is None:
            return None

        crop_h = img_h
        crop_w = min(img_w, int(round(crop_h * aspect)))
        cx = int(round(cx_norm * img_w))
        x = max(0, min(img_w - crop_w, cx - crop_w // 2))
        y = 0
        crop_str = f"{crop_w}:{crop_h}:{x}:{y}"
        print(f"[shorts/face] Auto-detected speaker face crop: {crop_str}")
        return crop_str


def render_via_remotion(
    args: argparse.Namespace,
    dur: float,
    words: list[dict],
    studio_dir: Path,
) -> None:
    """Prepare trimmed media + captions JSON and render ShortVertical916 via Remotion CLI."""
    fps = 30
    outro_sec = 2.2
    total_frames = max(90, int(round((dur + outro_sec) * fps)))
    pub_tmp = studio_dir / "public" / "_short_tmp"
    pub_tmp.mkdir(parents=True, exist_ok=True)

    main_clip = pub_tmp / "main_clip.mp4"
    vcodec = detect_video_encoder("h264", quality=18)

    # Extract trimmed main clip (with mastered audio)
    vf_main = f"fps={fps},crop={args.crop},setsar=1,format=yuv420p" if args.crop else f"fps={fps},setsar=1,format=yuv420p"
    raw_clip = pub_tmp / "main_raw.mp4"
    subprocess.run(
        [
            "ffmpeg", "-y", "-ss", str(args.start), "-t", str(dur), "-i", str(args.source),
            "-vf", vf_main, *vcodec, "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
            str(raw_clip),
        ],
        check=True,
    )

    master_a = pub_tmp / "master.m4a"
    if args.enhance_voice != "none":
        process_voice(raw_clip, master_a, engine=args.enhance_voice, target_lufs=-14.0, target_lra=9.0)
    else:
        two_pass_loudnorm(raw_clip, master_a, target_i=-14.0, target_tp=-1.5, target_lra=9.0, codec="aac", bitrate="192k")

    subprocess.run(
        [
            "ffmpeg", "-y", "-i", str(raw_clip), "-i", str(master_a),
            "-map", "0:v:0", "-map", "1:a:0", "-c", "copy", str(main_clip),
        ],
        check=True,
    )

    face_rel = None
    if args.layout == "split" and args.face_crop:
        face_clip = pub_tmp / "face_clip.mp4"
        subprocess.run(
            [
                "ffmpeg", "-y", "-ss", str(args.start), "-t", str(dur), "-i", str(args.source),
                "-vf", f"fps={fps},crop={args.face_crop},setsar=1,format=yuv420p",
                "-an", *vcodec, "-pix_fmt", "yuv420p", str(face_clip),
            ],
            check=True,
        )
        face_rel = "_short_tmp/face_clip.mp4"

    captions_payload = [
        {
            "text": w["word"] if idx == 0 else f" {w['word']}",
            "startMs": int(round(w["start"] * 1000)),
            "endMs": int(round(w["end"] * 1000)),
            "timestampMs": int(round(((w["start"] + w["end"]) / 2) * 1000)),
            "confidence": None,
        }
        for idx, w in enumerate(words)
    ]

    props = {
        "durationInFrames": total_frames,
        "videoFile": "_short_tmp/main_clip.mp4",
        "layout": args.layout,
        "hookTitle": args.hook_title,
        "captions": captions_payload,
        "withSfx": True,
    }
    if face_rel:
        props["faceVideoFile"] = face_rel

    props_path = pub_tmp / "short_props.json"
    props_path.write_text(json.dumps(props, ensure_ascii=False, indent=2), encoding="utf-8")

    npx = shutil.which("npx") or "npx"
    print(f"[shorts/remotion] Rendering ShortVertical916 ({total_frames} frames) -> {args.out}")
    subprocess.run(
        [
            npx, "remotion", "render", "ShortVertical916",
            str(args.out.resolve()),
            f"--props={props_path.resolve()}",
        ],
        cwd=str(studio_dir),
        check=True,
    )


def main() -> None:
    p = argparse.ArgumentParser(description="Pro 9:16 Shorts/Reels Clipper v3")
    p.add_argument("source", type=Path)
    p.add_argument("--start", type=float, required=True)
    p.add_argument("--end", type=float, required=True)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--engine", choices=["ffmpeg", "remotion"], default="ffmpeg")
    p.add_argument("--layout", choices=["slide", "split", "face"], default="slide")
    p.add_argument("--crop", default="2414:1428:513:8", help="w:h:x:y of active slide or main frame")
    p.add_argument("--face-crop", default=None, help="Optional w:h:x:y of speaker webcam for split layout")
    p.add_argument("--auto-face", action="store_true", help="Auto-detect speaker face crop via MediaPipe/OpenCV")
    p.add_argument("--transcript", type=Path, default=None, help="work/transcript.json for kinetic captions + .srt")
    p.add_argument("--hook-title", default="Главное из разбора", help="Top 3s hook title (Remotion engine)")
    p.add_argument("--codec", choices=["h264", "hevc", "av1"], default="h264")
    p.add_argument("--enhance-voice", choices=["none", "auto", "deepfilternet", "resemble", "ffmpeg"], default="none")
    args = p.parse_args()

    dur = round(args.end - args.start, 3)
    args.out.parent.mkdir(parents=True, exist_ok=True)

    if args.auto_face and not args.face_crop:
        detected = detect_face_crop_box(
            args.source, args.start + min(3.0, dur * 0.3), aspect=(1016 / 740 if args.layout == "split" else 9 / 16)
        )
        if detected:
            if args.layout == "face":
                args.crop = detected
            else:
                args.face_crop = detected

    words: list[dict] = []
    out_ass = args.out.with_suffix(".ass")
    out_srt = args.out.with_suffix(".srt")
    if args.transcript and args.transcript.exists():
        words = extract_window_words(args.transcript, args.start, args.end)
        if words:
            write_short_subtitles(words, out_ass, out_srt)

    if args.engine == "remotion":
        studio_dir = Path(__file__).resolve().parent.parent / "studio"
        render_via_remotion(args, dur, words, studio_dir)
        print(f"[shorts] Rendered cinema 9:16 Short via Remotion ({dur:.1f}s) -> {args.out}")
        return

    # Ultra-fast FFmpeg GPU engine
    vcodec = detect_video_encoder(codec=args.codec, quality=18)
    has_libass = " ass " in subprocess.run(["ffmpeg", "-filters"], capture_output=True, text=True).stdout
    sub_suffix = ""
    if words and out_ass.exists() and has_libass:
        sub_suffix = f",ass='{escape_ffmpeg_filter_path(out_ass)}'"

    if args.layout == "face":
        vf = (
            f"fps=30,crop={args.crop},"
            f"scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,"
            f"crop=1080:1920,setsar=1{sub_suffix},format=yuv420p"
        )
    elif args.layout == "split" and args.face_crop:
        vf = (
            f"fps=30,split=3[bg][sl][fc];"
            f"[bg]crop={args.crop},scale=1080:1920:force_original_aspect_ratio=increase,"
            f"crop=1080:1920,boxblur=36:6,eq=brightness=-0.42:saturation=0.5[bgb];"
            f"[sl]crop={args.crop},scale=1016:580:force_original_aspect_ratio=decrease:flags=lanczos,"
            f"pad=1024:ih+8:4:4:color=0xE64002[slc];"
            f"[fc]crop={args.face_crop},scale=1016:740:force_original_aspect_ratio=increase:flags=lanczos,"
            f"crop=1016:740,pad=1024:748:4:4:color=0x2A2F3D[fcc];"
            f"[bgb][slc]overlay=(W-w)/2:140[m1];"
            f"[m1][fcc]overlay=(W-w)/2:760,setsar=1{sub_suffix},format=yuv420p"
        )
    else:
        vf = (
            f"fps=30,crop={args.crop},split=2[bg][fg];"
            f"[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,"
            f"boxblur=36:6,eq=brightness=-0.38:saturation=0.6[bgb];"
            f"[fg]scale=1024:-2:flags=lanczos,pad=1032:ih+8:4:4:color=0xE64002[fgf];"
            f"[bgb][fgf]overlay=(W-w)/2:(H-h)/2-100,setsar=1{sub_suffix},format=yuv420p"
        )

    with tempfile.TemporaryDirectory(prefix="short_v3_") as tmp:
        tmp_dir = Path(tmp)
        vid_only = tmp_dir / "video.mp4"
        aud_master = tmp_dir / "audio.m4a"
        raw_aud = tmp_dir / "raw_audio.wav"

        subprocess.run(
            [
                "ffmpeg", "-y", "-ss", str(args.start), "-t", str(dur), "-i", str(args.source),
                "-vn", "-ac", "1", "-ar", "48000", "-c:a", "pcm_s16le", str(raw_aud),
            ],
            check=True,
        )
        if args.enhance_voice != "none":
            process_voice(raw_aud, aud_master, engine=args.enhance_voice, target_lufs=-14.0, target_lra=9.0)
        else:
            two_pass_loudnorm(raw_aud, aud_master, target_i=-14.0, target_tp=-1.5, target_lra=9.0, codec="aac", bitrate="192k")

        subprocess.run(
            [
                "ffmpeg", "-y", "-ss", str(args.start), "-t", str(dur), "-i", str(args.source),
                "-an", "-vf", vf, *vcodec, "-pix_fmt", "yuv420p", str(vid_only),
            ],
            check=True,
        )

        subprocess.run(
            [
                "ffmpeg", "-y", "-i", str(vid_only), "-i", str(aud_master),
                "-map", "0:v:0", "-map", "1:a:0", "-c", "copy", "-movflags", "+faststart",
                str(args.out),
            ],
            check=True,
        )

    print(f"[shorts] Rendered 9:16 clip ({dur:.1f}s, {vcodec[1]}) -> {args.out}")


if __name__ == "__main__":
    main()
