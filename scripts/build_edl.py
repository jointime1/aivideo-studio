#!/usr/bin/env python3
"""Builds the full IT Хозяева production EDL (Welcome 3D Frame + 3D Intro + Full 53m Cleaned Talk
+ 5 Three.js Chapters + ProRes Alpha Overlays + 3D Metric Card + Blender 5.3 3D Outro)
and generates accurate YouTube chapter timestamps.
"""

import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = str(ROOT / "2026-11-12 19-02-36.mp4")
WORK = ROOT / "work"
OUT = ROOT / "output"
OUT.mkdir(parents=True, exist_ok=True)


def probe_dur(p: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_format", str(p)],
        text=True,
    )
    return float(json.loads(out)["format"]["duration"])


def fmt_yt(sec: float) -> str:
    sec = max(0, int(round(sec)))
    m, s = divmod(sec, 60)
    h, m = divmod(m, 60)
    if h:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m:02d}:{s:02d}"


PRESETS = {
    # Windowed Telemost presentation (172s..341s): crops out browser tabs, bookmarks & macOS bar,
    # keeping crisp slide + speaker webcam PiP in bottom-right with #E64002 frame (green ring inset-cropped out).
    "slides_windowed_pip": {
        "mode": "pip",
        "bg": "0x0B0C10",
        "main": {"x": 802, "y": 252, "w": 1890, "h": 1119},
        "pip": {
            "x": 1358, "y": 142, "w": 180, "h": 96,
            "out_w": 300, "out_h": 160,
            "out_x": 1580, "out_y": 878,
            "border": "0xE64002",
        },
    },
    # Fullscreen presentation (342s..end): strips ultrawide 3440x1440 black bars cleanly into 1920x1080
    "slides_full": {
        "mode": "crop_fit",
        "bg": "0x0B0C10",
        "x": 513, "y": 8, "w": 2414, "h": 1428,
    },
}

AUDIO_MASTER = (
    "highpass=f=80,"
    "acompressor=threshold=-20dB:ratio=2.8:attack=5:release=80,"
    "loudnorm=I=-16:TP=-1.5:LRA=11"
)


def build_full() -> tuple[dict, list[tuple[float, str]]]:
    clips = [
        # 1. Framed Welcome Word (centered face, right black bar removed, IT Хозяева + Telegram CTA)
        {
            "type": "insert",
            "file": str(WORK / "insert_welcome_3d.mp4"),
            "chapter": "Приветствие — IT Хозяева",
        },
        # 2. 3D Three.js Hero Intro (IT Хозяева branded)
        {
            "type": "insert",
            "file": str(WORK / "insert_intro_it_hozyaeva.mp4"),
        },
        # 3. Speaker Intro (windowed -> clean PiP without browser bookmarks) + transparent ProRes speaker badge
        {
            "type": "source",
            "start": 172.0,
            "end": 341.4,
            "preset": "slides_windowed_pip",
            "overlays": [
                {"file": str(WORK / "overlay_speaker.mov"), "at": 10.5, "x": 0, "y": 0}
            ],
            "chapter": "Вступление: почему 95% AI-пилотов не дают эффекта",
        },
        # 4. Seamless switch to fullscreen 16:9 (ultrawide black bars stripped)
        {
            "type": "source",
            "start": 341.8,
            "end": 467.8,
            "preset": "slides_full",
        },
        # Chapter 01
        {
            "type": "insert",
            "file": str(WORK / "ch01.mp4"),
            "chapter": "01. Единица учёта: токены, подписки и цена принятой задачи",
        },
        {
            "type": "source",
            "start": 468.0,
            "end": 1272.6,
            "preset": "slides_full",
        },
        # Chapter 02
        {
            "type": "insert",
            "file": str(WORK / "ch02.mp4"),
            "chapter": "02. Фронтир, рабочие лошади, воркеры и своё железо",
        },
        {
            "type": "source",
            "start": 1273.0,
            "end": 1859.6,
            "preset": "slides_full",
        },
        # Chapter 03 + subtle transparent ProRes Telegram-channel CTA mid-roll
        {
            "type": "insert",
            "file": str(WORK / "ch03.mp4"),
            "chapter": "03. Как удешевлять: маршрутизация, batch-режим, кеш и подписки",
        },
        {
            "type": "source",
            "start": 1860.0,
            "end": 1953.5,
            "preset": "slides_full",
            "overlays": [
                {"file": str(WORK / "overlay_tg_cta.mov"), "at": 8.0, "x": 0, "y": 0}
            ],
        },
        # <-- 18s recording-stopped technical glitch (32:33..32:51) REMOVED seamlessly -->
        {
            "type": "source",
            "start": 1971.6,
            "end": 2430.0,
            "preset": "slides_full",
        },
        # 3D Three.js 23x Metric Card
        {"type": "insert", "file": str(WORK / "insert_metric_23x.mp4")},
        {
            "type": "source",
            "start": 2430.2,
            "end": 2456.8,
            "preset": "slides_full",
        },
        # Chapter 04
        {
            "type": "insert",
            "file": str(WORK / "ch04.mp4"),
            "chapter": "04. Реальные кейсы: аналитика, AI-риэлтор и AI-бухгалтер",
        },
        {
            "type": "source",
            "start": 2457.0,
            "end": 3223.8,
            "preset": "slides_full",
        },
        # Chapter 05
        {
            "type": "insert",
            "file": str(WORK / "ch05.mp4"),
            "chapter": "05. Главные выводы",
        },
        {
            "type": "source",
            "start": 3224.0,
            "end": 3380.6,
            "preset": "slides_full",
        },
        # Final Blender 5.3 EEVEE Next 3D Outro -> Telegram-канал IT Хозяева
        {
            "type": "insert",
            "file": str(WORK / "insert_outro_it_hozyaeva.mp4"),
            "chapter": "Итоги и Telegram-канал IT Хозяева",
        },
    ]

    yt_chapters = []
    cursor = 0.0
    for c in clips:
        if "chapter" in c:
            yt_chapters.append((cursor, c["chapter"]))
        if c["type"] == "insert":
            cursor += probe_dur(Path(c["file"]))
        else:
            cursor += float(c["end"]) - float(c["start"])

    edl = {
        "source": SOURCE,
        "output": str(OUT / "it_hozyaeva_ai_economics_full.mp4"),
        "width": 1920,
        "height": 1080,
        "fps": 30,
        "bitrate": "7M",
        "audio_filter": AUDIO_MASTER,
        "presets": PRESETS,
        "subtitles_srt": str(OUT / "it_hozyaeva_ai_economics_full.srt"),
        "clips": clips,
    }
    return edl, yt_chapters


def main():
    full, chapters = build_full()
    edl_path = WORK / "edl_it_hozyaeva_full.json"
    edl_path.write_text(json.dumps(full, ensure_ascii=False, indent=2), encoding="utf-8")
    yt_text = "\n".join(f"{fmt_yt(ts)} {title}" for ts, title in chapters) + "\n"
    (OUT / "youtube_chapters.txt").write_text(yt_text, encoding="utf-8")
    print(f"[ok] Wrote {edl_path} ({len(full['clips'])} clips)")
    print("[youtube chapters]\n" + yt_text)


if __name__ == "__main__":
    main()
