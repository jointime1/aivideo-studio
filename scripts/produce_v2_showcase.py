#!/usr/bin/env python3
"""IT Хозяева Pro Studio v2 — reusable showcase & preset builder.
Combines:
- WelcomeFramed3D v2 (Blender PBR backdrop + kinetic word captions + warm skin grade + auto-ducked synth)
- HeroIntro3D v2 (Blender PBR monolith + ambient synth swell)
- Blender PBR Corridor Chapter Bumpers
- ProRes 4444 Alpha Kinetic Callout Overlays (L-cut over speech!)
- Auto-silence tightening (silence_tightener.py)
- Blender 5.3 PBR Outro v2 with ambient synth swell + t.me/strdub & ithozyaeva.ru
"""

import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = str(ROOT / "2026-11-12 19-02-36.mp4")
WORK = ROOT / "work"
V2 = WORK / "v2"
V2.mkdir(parents=True, exist_ok=True)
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
    "slides_full_punch": {
        "mode": "crop_fit",
        "bg": "0x0B0C10",
        "x": 620, "y": 65, "w": 2200, "h": 1300,
    },
}

AUDIO_MASTER = (
    "highpass=f=80,"
    "acompressor=threshold=-20dB:ratio=2.8:attack=5:release=80,"
    "loudnorm=I=-16:TP=-1.5:LRA=11"
)


def main():
    raw_edl = {
        "source": SOURCE,
        "output": str(OUT / "it_hozyaeva_v2_pro_showcase.mp4"),
        "width": 1920,
        "height": 1080,
        "fps": 30,
        "bitrate": "10M",
        "audio_filter": AUDIO_MASTER,
        "presets": PRESETS,
        "subtitles_srt": str(OUT / "it_hozyaeva_v2_pro_showcase.srt"),
        "clips": [
            {"type": "insert", "file": str(V2 / "welcome_v2.mp4")},
            {"type": "insert", "file": str(V2 / "intro_v2.mp4")},
            # Speaker intro + clean PiP + ProRes Speaker lower-third
            {
                "type": "source",
                "start": 180.7,
                "end": 197.4,
                "preset": "slides_windowed_pip",
                "overlays": [{"file": str(WORK / "overlay_speaker.mov"), "at": 1.0, "x": 0, "y": 0}],
            },
            # Blender Corridor Chapter 01
            {"type": "insert", "file": str(V2 / "ch01_v2.mp4")},
            # "Спасибо = 20 ₽" with L-cut Kinetic Callout popping OVER live speech!
            {
                "type": "source",
                "start": 897.0,
                "end": 935.0,
                "preset": "slides_full",
                "overlays": [{"file": str(V2 / "callout_spasibo.mov"), "at": 18.0, "x": 0, "y": 0}],
            },
            # Blender Corridor Chapter 03
            {"type": "insert", "file": str(V2 / "ch03_v2.mp4")},
            # "$200 подписка = $6000 токенов" with L-cut Callout!
            {
                "type": "source",
                "start": 2170.0,
                "end": 2195.0,
                "preset": "slides_full",
                "overlays": [{"file": str(V2 / "callout_sub.mov"), "at": 6.5, "x": 0, "y": 0}],
            },
            # "1.5M -> 70k / 30k RUB" with punch-in + L-cut Callout!
            {
                "type": "source",
                "start": 2407.6,
                "end": 2429.5,
                "preset": "slides_full_punch",
                "overlays": [{"file": str(V2 / "callout_23x.mov"), "at": 3.5, "x": 0, "y": 0}],
            },
            # Blender Corridor Chapter 04
            {"type": "insert", "file": str(V2 / "ch04_v2.mp4")},
            # AI Accountant with Always Approve + L-cut Callout + Tax office punchline!
            {
                "type": "source",
                "start": 3046.3,
                "end": 3070.3,
                "preset": "slides_full",
                "overlays": [{"file": str(V2 / "callout_tax.mov"), "at": 13.0, "x": 0, "y": 0}],
            },
            {
                "type": "source",
                "start": 3135.8,
                "end": 3172.0,
                "preset": "slides_full_punch",
                "overlays": [{"file": str(WORK / "overlay_tg_cta.mov"), "at": 24.0, "x": 0, "y": 0}],
            },
            # Blender 5.3 PBR Outro v2 with ambient synth swell + t.me/strdub & ithozyaeva.ru
            {"type": "insert", "file": str(V2 / "outro_v2.mp4")},
        ],
    }

    raw_path = V2 / "edl_v2_raw.json"
    tight_path = V2 / "edl_v2_tight.json"
    raw_path.write_text(json.dumps(raw_edl, ensure_ascii=False, indent=2), encoding="utf-8")

    # Automatically tighten long dead pauses across all source clips!
    subprocess.run(
        [PY, str(ROOT / "scripts/silence_tightener.py"), str(raw_path), str(WORK / "silences.json"), str(tight_path), "--min-pause", "0.9", "--keep-pad", "0.20"],
        check=True,
    )
    # Build synced SRT subtitles
    subprocess.run(
        [
            PY, str(ROOT / "scripts/make_subtitles.py"),
            str(tight_path), str(WORK / "transcript.json"),
            str(OUT / "it_hozyaeva_v2_pro_showcase.ass"),
            "--welcome-transcript", str(WORK / "welcome/transcript.json"),
            "--welcome-trim-start", "0.45",
        ],
        check=True,
    )
    # Assemble via Apple Silicon VideoToolbox
    subprocess.run([PY, str(ROOT / "scripts/assemble.py"), str(tight_path)], check=True)
    # Clean chunks & generate QA sheet
    subprocess.run(["rm", "-rf", str(OUT / "_chunks_it_hozyaeva_v2_pro_showcase")], check=False)
    subprocess.run(
        [PY, str(ROOT / "scripts/edl_tools.py"), "qa", str(OUT / "it_hozyaeva_v2_pro_showcase.mp4"), str(V2 / "qa_v2_showcase.jpg"), "--cols", "4"],
        check=True,
    )
    print("[DONE] IT Хозяева Pro Studio v2 showcase ready!")


if __name__ == "__main__":
    main()
