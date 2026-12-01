# IT Хозяева — AI Video Pro Studio

Локальный гибридный пайплайн для монтажа длинных записей встреч сообщества **«IT Хозяева»** (`t.me/strdub` · `ithozyaeva.ru`), гайдов по ИИ и нарезки вертикальных Reels/Shorts.

**Стек**: Blender 5.3 (headless PBR 3D) + Remotion 4 / Three.js + Whisper (`mlx-whisper` на Apple Silicon / `faster-whisper` на Windows & Linux) + FFmpeg (автовыбор `h264_videotoolbox` / `h264_nvenc` / `libx264`).

## Быстрый старт на новом компьютере

### macOS / Linux
```bash
git clone https://github.com/jointime1/aivideo-studio.git
cd aivideo-studio
chmod +x setup.sh && ./setup.sh
```

### Windows (PowerShell)
```powershell
git clone https://github.com/jointime1/aivideo-studio.git
cd aivideo-studio
.\setup.ps1
```

> В репозитории уже лежат готовые переиспользуемые **Blender 5.3 PBR 3D-ассеты** (`studio/public/blender_hero_3d.mp4`, `blender_corridor_3d.mp4`, `blender_thumb_bg.png`, `hero_monolith.glb`) и все **10 AI-скиллов** (`.agents/skills/`), поэтому монтировать можно сразу после `setup.sh` — даже без установки Blender.

## Структура проекта

- `.agents/skills/` — установленные скиллы (`remotion-*`, `threejs-*`, `blender-*`, `ffmpeg`)
- `studio/` — Remotion 4 + Three.js студия:
  - `WelcomeFramed3D` — велком-слово в 3D-рамке с кинетическими субтитрами, авто-дакингом музыки и плашками `IT Хозяева`
  - `HeroIntro3D` — 3D-интро на базе Blender PBR
  - `ChapterBumper3D` — отбивки глав с 3D-коридором из Blender
  - `KineticCalloutOverlay` — прозрачные ProRes 4444 L-cut плашки с `ding` SFX поверх речи
  - `LowerThirdOverlay` — прозрачные плашки спикера и Telegram CTA
  - `BlenderHeroOutro` — аутро поверх Blender PBR-рендера
  - `ThumbnailSwissPBR` — генератор обложек YouTube (`1920×1080`)
- `blender/` — headless Python-скрипты Blender 5.3 для генерации новых 3D PBR-сцен
- `scripts/` — CLI-инструменты монтажа (`transcribe.py`, `silence_tightener.py`, `make_subtitles.py`, `assemble.py`, `gen_ambient_bed.py`, `clip_shorts.py`, `edl_tools.py`)
- `PIPELINE.md` — подробная шпаргалка по шагам запуска на новом выпуске
