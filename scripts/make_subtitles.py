#!/usr/bin/env python3
"""Remap word-level Whisper transcript timestamps onto an edited EDL timeline
and generate stylized ASS subtitles (matching the Swiss/obsidian/#E64002 aesthetic).
"""

import argparse
import json
import subprocess
from pathlib import Path


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "quiet", "-print_format", "json",
            "-show_format", str(path),
        ],
        text=True,
    )
    return float(json.loads(out)["format"]["duration"])


def fmt_ass_time(sec: float) -> str:
    sec = max(0.0, sec)
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    cs = int(round((sec - int(sec)) * 100))
    if cs >= 100:
        cs = 99
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def collect_words(transcript: dict) -> list[dict]:
    words = []
    for seg in transcript.get("segments", []):
        if seg.get("words"):
            for w in seg["words"]:
                txt = w.get("word", "").strip()
                if txt:
                    words.append({
                        "word": txt,
                        "start": float(w["start"]),
                        "end": float(w["end"]),
                    })
        else:
            txt = seg.get("text", "").strip()
            if txt:
                words.append({
                    "word": txt,
                    "start": float(seg["start"]),
                    "end": float(seg["end"]),
                })
    return words


def build_ass(
    edl: dict,
    transcript: dict,
    out_ass: Path,
    max_words_per_line: int = 7,
    welcome_transcript: dict | None = None,
    welcome_trim_start: float = 0.45,
) -> None:
    words = collect_words(transcript)

    # Walk EDL clips to build output timeline offset map
    events: list[tuple[float, float, str]] = []
    out_cursor = 0.0

    for idx_clip, clip in enumerate(edl["clips"]):
        ctype = clip.get("type", "source")
        if ctype == "insert":
            ins_dur = probe_duration(Path(clip["file"]))
            if idx_clip == 0 and welcome_transcript is not None:
                w_words = collect_words(welcome_transcript)
                clip_words = []
                for w in w_words:
                    ws = max(0.0, w["start"] - welcome_trim_start) + out_cursor
                    we = min(ins_dur, w["end"] - welcome_trim_start) + out_cursor
                    if we > ws + 0.03:
                        clip_words.append((ws, we, w["word"]))
                i = 0
                while i < len(clip_words):
                    chunk = clip_words[i : i + max_words_per_line]
                    for j in range(2, len(chunk)):
                        if chunk[j][2].endswith((".", "!", "?", "—")):
                            chunk = chunk[: j + 1]
                            break
                    events.append((chunk[0][0], chunk[-1][1], " ".join(w[2] for w in chunk)))
                    i += len(chunk)
            out_cursor += ins_dur
            continue

        c_start = float(clip["start"])
        c_end = float(clip["end"])
        c_dur = c_end - c_start

        # Find words overlapping [c_start, c_end]
        clip_words = []
        for w in words:
            if w["end"] <= c_start + 0.02 or w["start"] >= c_end - 0.02:
                continue
            ws = max(c_start, w["start"]) - c_start + out_cursor
            we = min(c_end, w["end"]) - c_start + out_cursor
            if we > ws + 0.03:
                clip_words.append((ws, we, w["word"]))

        # Chunk words into crisp 1-line subtitles
        i = 0
        while i < len(clip_words):
            chunk = clip_words[i : i + max_words_per_line]
            # Break early on sentence punctuation if chunk has >= 3 words
            for j in range(2, len(chunk)):
                if chunk[j][2].endswith((".", "!", "?", "—")):
                    chunk = chunk[: j + 1]
                    break
            t0 = chunk[0][0]
            t1 = chunk[-1][1]
            text = " ".join(w[2] for w in chunk).replace("  ", " ")
            events.append((t0, t1, text))
            i += len(chunk)

        out_cursor += c_dur

    header = """[Script Info]
Title: AI Video Pipeline Subtitles
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Inter,40,&H00F7F7F5,&H000240E6,&H00100C0B,&HB4100C0B,-1,0,0,0,100,100,0,0,3,10,0,2,120,120,42,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [header]
    for t0, t1, text in events:
        safe = text.replace("{", "(").replace("}", ")")
        lines.append(f"Dialogue: 0,{fmt_ass_time(t0)},{fmt_ass_time(t1)},Default,,0,0,0,,{safe}")

    out_ass.write_text("\n".join(lines) + "\n", encoding="utf-8")

    # Also write standard .srt alongside .ass (for YouTube upload & soft-sub muxing)
    def fmt_srt_time(sec: float) -> str:
        sec = max(0.0, sec)
        h = int(sec // 3600)
        m = int((sec % 3600) // 60)
        s = int(sec % 60)
        ms = int(round((sec - int(sec)) * 1000))
        if ms >= 1000:
            ms = 999
        return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"

    srt_lines = []
    for idx, (t0, t1, text) in enumerate(events, start=1):
        srt_lines.append(f"{idx}\n{fmt_srt_time(t0)} --> {fmt_srt_time(t1)}\n{text}\n")
    out_srt = out_ass.with_suffix(".srt")
    out_srt.write_text("\n".join(srt_lines), encoding="utf-8")
    print(f"[subs] Wrote {out_ass} & {out_srt} ({len(events)} caption lines, total timeline {out_cursor:.1f}s)")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("edl", type=Path)
    parser.add_argument("transcript", type=Path)
    parser.add_argument("out_ass", type=Path)
    parser.add_argument("--max-words", type=int, default=7)
    parser.add_argument("--welcome-transcript", type=Path, default=None)
    parser.add_argument("--welcome-trim-start", type=float, default=0.45)
    args = parser.parse_args()

    edl = json.loads(args.edl.read_text(encoding="utf-8"))
    transcript = json.loads(args.transcript.read_text(encoding="utf-8"))
    welcome_t = (
        json.loads(args.welcome_transcript.read_text(encoding="utf-8"))
        if args.welcome_transcript and args.welcome_transcript.exists()
        else None
    )
    build_ass(edl, transcript, args.out_ass, args.max_words, welcome_t, args.welcome_trim_start)


if __name__ == "__main__":
    main()
