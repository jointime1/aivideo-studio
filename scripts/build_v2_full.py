#!/usr/bin/env python3
"""Builds and assembles the FULL IT Хозяева Pro Studio v2 production master:
- WelcomeFramed3D v2 (Blender PBR + kinetic captions + warm skin grade + auto-ducked synth)
- HeroIntro3D v2 (Blender PBR monolith + ambient synth swell + t.me/strdub & ithozyaeva.ru)
- Full 53-minute talk with:
    * 00:00-02:52 pre-meeting chatter stripped
    * 32:33-32:51 recording-stopped glitch stripped
    * 56:20-56:37 Q&A / QR tail stripped
    * Smart organic silence tightening (pauses >= 1.15s trimmed to natural 0.56s)
    * Windowed Telemost -> clean 16:9 PiP (bookmarks & macOS bar removed) + ProRes Speaker badge
    * Fullscreen 3440x1440 -> crisp 16:9 (ultrawide black bars removed)
    * All 5 Blender 5.3 PBR Corridor Chapter Bumpers (ch01_v2..ch05_v2)
    * 9 surgical L-cut ProRes 4444 Alpha Callouts + mid-roll Telegram/site CTA over speech
    * Blender 5.3 PBR 3D Outro v2 with ambient synth swell + t.me/strdub & ithozyaeva.ru
    * Broadcast -16 LUFS audio, embedded Russian .srt subtitles, accurate post-tightening YouTube chapters & description
"""

import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = str(ROOT / "2026-11-12 19-02-36.mp4")
WORK = ROOT / "work"
V2 = WORK / "v2"
OUT = ROOT / "output"
OUT.mkdir(parents=True, exist_ok=True)
import sys
PY = sys.executable

PRESETS = {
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


def build_raw_edl() -> dict:
    clips = [
        # Welcome + 3D Blender Intro
        {
            "type": "insert",
            "file": str(V2 / "welcome_v2.mp4"),
            "chapter": "Приветствие — IT Хозяева",
        },
        {
            "type": "insert",
            "file": str(V2 / "intro_v2.mp4"),
        },
        # Intro talk (windowed -> clean PiP) + Speaker Lower-Third + 95% pilots L-cut callout
        {
            "type": "source",
            "start": 172.0,
            "end": 341.4,
            "preset": "slides_windowed_pip",
            "overlays": [
                {"file": str(WORK / "overlay_speaker.mov"), "at": 10.5, "x": 0, "y": 0},
                {"file": str(V2 / "callout_95pct.mov"), "at": 119.0, "x": 0, "y": 0},
            ],
            "chapter": "Вступление: почему 95% AI-пилотов не дают эффекта",
        },
        # Seamless switch to fullscreen 16:9
        {
            "type": "source",
            "start": 341.8,
            "end": 467.8,
            "preset": "slides_full",
        },
        # Chapter 01 (Blender Corridor PBR) + "Спасибо = 20 ₽" & "В 40x дешевле кеш" L-cut callouts
        {
            "type": "insert",
            "file": str(V2 / "ch01_v2.mp4"),
            "chapter": "01. Единица учёта: токены, подписки и цена принятой задачи",
        },
        {
            "type": "source",
            "start": 468.0,
            "end": 1272.6,
            "preset": "slides_full",
            "overlays": [
                {"file": str(V2 / "callout_spasibo.mov"), "at": 447.0, "x": 0, "y": 0},
                {"file": str(V2 / "callout_cache.mov"), "at": 626.0, "x": 0, "y": 0},
            ],
        },
        # Chapter 02 (Blender Corridor PBR) + "35 млн ₽ за H200" L-cut callout
        {
            "type": "insert",
            "file": str(V2 / "ch02_v2.mp4"),
            "chapter": "02. Фронтир, рабочие лошади, воркеры и своё железо",
        },
        {
            "type": "source",
            "start": 1273.0,
            "end": 1859.6,
            "preset": "slides_full",
            "overlays": [
                {"file": str(V2 / "callout_h200.mov"), "at": 424.0, "x": 0, "y": 0},
            ],
        },
        # Chapter 03 (Blender Corridor PBR) + Telegram/site mid-roll CTA + recording glitch removed + $200->$6000 & 23x callouts
        {
            "type": "insert",
            "file": str(V2 / "ch03_v2.mp4"),
            "chapter": "03. Как удешевлять: маршрутизация, batch-режим, кеш и подписки",
        },
        {
            "type": "source",
            "start": 1860.0,
            "end": 1953.5,
            "preset": "slides_full",
            "overlays": [
                {"file": str(WORK / "overlay_tg_cta.mov"), "at": 8.0, "x": 0, "y": 0},
            ],
        },
        # <-- 18s recording drop at 32:33..32:51 cleanly removed -->
        {
            "type": "source",
            "start": 1971.6,
            "end": 2456.8,
            "preset": "slides_full",
            "overlays": [
                {"file": str(V2 / "callout_sub.mov"), "at": 205.0, "x": 0, "y": 0},
                {"file": str(V2 / "callout_23x.mov"), "at": 438.0, "x": 0, "y": 0},
            ],
        },
        # Chapter 04 (Blender Corridor PBR) + "Пауза 5 минут" & "Always Approve" & mid-roll TG CTA
        {
            "type": "insert",
            "file": str(V2 / "ch04_v2.mp4"),
            "chapter": "04. Реальные кейсы: аналитика, AI-риэлтор и AI-бухгалтер",
        },
        {
            "type": "source",
            "start": 2457.0,
            "end": 3223.8,
            "preset": "slides_full",
            "overlays": [
                {"file": str(V2 / "callout_5min.mov"), "at": 350.0, "x": 0, "y": 0},
                {"file": str(V2 / "callout_tax.mov"), "at": 603.0, "x": 0, "y": 0},
                {"file": str(WORK / "overlay_tg_cta.mov"), "at": 710.0, "x": 0, "y": 0},
            ],
        },
        # Chapter 05 (Blender Corridor PBR) + "Решает обвязка" L-cut callout
        {
            "type": "insert",
            "file": str(V2 / "ch05_v2.mp4"),
            "chapter": "05. Главные выводы",
        },
        {
            "type": "source",
            "start": 3224.0,
            "end": 3380.6,
            "preset": "slides_full",
            "overlays": [
                {"file": str(V2 / "callout_harness.mov"), "at": 79.0, "x": 0, "y": 0},
            ],
        },
        # Blender 5.3 PBR Outro v2 with ambient synth swell -> t.me/strdub & ithozyaeva.ru
        {
            "type": "insert",
            "file": str(V2 / "outro_v2.mp4"),
            "chapter": "Итоги и ссылки сообщества IT Хозяева",
        },
    ]

    return {
        "source": SOURCE,
        "output": str(OUT / "it_hozyaeva_ai_economics_v2_full.mp4"),
        "width": 1920,
        "height": 1080,
        "fps": 30,
        "bitrate": "7M",
        "audio_filter": AUDIO_MASTER,
        "presets": PRESETS,
        "subtitles_srt": str(OUT / "it_hozyaeva_ai_economics_v2_full.srt"),
        "clips": clips,
    }


def write_youtube_meta(tight_edl: dict) -> None:
    chapters = []
    cursor = 0.0
    for c in tight_edl["clips"]:
        if "chapter" in c:
            chapters.append((cursor, c["chapter"]))
        if c["type"] == "insert":
            cursor += probe_dur(Path(c["file"]))
        else:
            cursor += float(c["end"]) - float(c["start"])

    ch_lines = "\n".join(f"{fmt_yt(ts)} {title}" for ts, title in chapters)
    (OUT / "youtube_chapters_v2.txt").write_text(ch_lines + "\n", encoding="utf-8")

    desc = f"""Сколько на самом деле стоит AI-агент в проде? Разбираем реальную юнит-экономику LLM на еженедельной встрече закрытого сообщества «IT Хозяева».

Спикер — Эдгар С. (SIPKI Tech): почему считать токены бессмысленно, как маршрутизация и кеш снижают чек в 23 раза, когда (не) окупается своё железо на H200 и три реальных кейса с цифрами — включая историю, как AI-бухгалтер в режиме Always Approve довёл до похода в налоговую.

🔥 Полезные ссылки (с разметкой аналитики):
▸ Telegram-канал (основной вход, анонсы и разборы):
  https://t.me/strdub?utm_source=youtube&utm_medium=video&utm_campaign=ai_economics_2026&utm_content=description
  (⚠️ Для точного подсчёта подписчиков в Telegram: создай в настройках канала @strdub → «Пригласительные ссылки» отдельную ссылку «YouTube: AI-экономика» и подставь её сюда!)

▸ Закрытое сообщество «IT Хозяева» (UTM для Яндекс.Метрики / GA4):
  https://ithozyaeva.ru/?utm_source=youtube&utm_medium=video&utm_campaign=ai_economics_2026&utm_content=description

▸ Для закреплённого комментария под видео (отдельная метка):
  https://ithozyaeva.ru/?utm_source=youtube&utm_medium=video&utm_campaign=ai_economics_2026&utm_content=pinned_comment

⏱ Таймкоды:
{ch_lines}
"""
    (OUT / "youtube_description_v2.txt").write_text(desc, encoding="utf-8")
    print("[youtube chapters v2]\n" + ch_lines)


def main():
    raw_edl = build_raw_edl()
    raw_path = V2 / "edl_v2_full_raw.json"
    tight_path = V2 / "edl_v2_full_tight.json"
    raw_path.write_text(json.dumps(raw_edl, ensure_ascii=False, indent=2), encoding="utf-8")

    # Organic silence tightening: only cuts dead air >= 1.15s, keeping natural 0.56s breathing room
    subprocess.run(
        [
            PY, str(ROOT / "scripts/silence_tightener.py"),
            str(raw_path), str(WORK / "silences.json"), str(tight_path),
            "--min-pause", "1.15", "--keep-pad", "0.28",
        ],
        check=True,
    )

    tight_edl = json.loads(tight_path.read_text(encoding="utf-8"))
    write_youtube_meta(tight_edl)

    # Synced SRT subtitles (Welcome + entire tightened 53m talk)
    subprocess.run(
        [
            PY, str(ROOT / "scripts/make_subtitles.py"),
            str(tight_path), str(WORK / "transcript.json"),
            str(OUT / "it_hozyaeva_ai_economics_v2_full.ass"),
            "--welcome-transcript", str(WORK / "welcome/transcript.json"),
            "--welcome-trim-start", "0.45",
        ],
        check=True,
    )

    # Parallel Apple Silicon VideoToolbox assembly
    subprocess.run([PY, str(ROOT / "scripts/assemble.py"), str(tight_path)], check=True)

    # Clean up temp chunks & run final visual QA strip
    subprocess.run(["rm", "-rf", str(OUT / "_chunks_it_hozyaeva_ai_economics_v2_full")], check=False)
    subprocess.run(
        [
            PY, str(ROOT / "scripts/edl_tools.py"), "qa",
            str(OUT / "it_hozyaeva_ai_economics_v2_full.mp4"),
            str(V2 / "qa_v2_full_master.jpg"), "--cols", "4",
        ],
        check=True,
    )
    print("\n[DONE] Full IT Хозяева Pro Studio v2 master complete!")


if __name__ == "__main__":
    main()
