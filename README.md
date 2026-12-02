# IT Хозяева — AI Video Pro Studio (v3)

Локальный гибридный пайплайн для монтажа длинных записей встреч сообщества **«IT Хозяева»** (`t.me/strdub` · `ithozyaeva.ru`), гайдов по ИИ и нарезки вертикальных Reels/Shorts.

**Стек v3**: Blender 5.3 (headless PBR 3D + `.glb`) + Remotion 4 (`@remotion/media` Mediabunny, `@remotion/transitions`, Three.js `.glb`) + Whisper (`mlx-whisper` / `faster-whisper` с авто-CUDA + нейронный **Silero VAD** + опционально **WhisperX / pyannote**) + AI Voice Mastering (**DeepFilterNet 3 / Resemble Enhance** + 2-pass EBU R128) + FFmpeg (quality-based **H.264 / HEVC / AV1** на VideoToolbox / NVENC / CPU) + экспорт **OpenTimelineIO (`.otio`)** для DaVinci Resolve / Premiere.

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

> В репозитории уже лежат готовые переиспользуемые **Blender 5.3 PBR 3D-ассеты** (`studio/public/blender_hero_3d.mp4`, `blender_corridor_3d.mp4`, `blender_thumb_bg.png`, `hero_monolith.glb`) и все **10 AI-скиллов** (`.agents/skills/`), поэтому монтировать можно сразу после `setup` — даже без установки Blender и полностью оффлайн (локальный SFX-пак в `studio/public/sfx/`).

## Структура проекта

- `.agents/skills/` — установленные скиллы (`remotion-*`, `threejs-*`, `blender-*`, `ffmpeg`)
- `studio/` — Remotion 4 + Three.js студия:
  - `WelcomeFramed3D` — велком-слово в 3D-рамке с `KineticCaptions`, авто-дакингом музыки и плашками `IT Хозяева`
  - `HeroIntro3D` — 3D-интро на базе Blender PBR + локальные SFX
  - `ChapterBumper3D` — отбивки глав с 3D-коридором из Blender
  - `KeyMetricCard3D` — карточки метрик поверх реального `hero_monolith.glb` в Three.js
  - `KineticCalloutOverlay` — прозрачные ProRes 4444 L-cut плашки с `ding` SFX поверх речи
  - `LowerThirdOverlay` — прозрачные плашки спикера и Telegram CTA
  - `BlenderHeroOutro` — аутро поверх Blender PBR-рендера
  - `ShortVertical916` — 9:16 Reels/Shorts/Telegram (split-screen слайд+лицо / 3с хук / кинетические субтитры / `@remotion/transitions` аутро)
  - `ThumbnailSwissPBR` — генератор обложек YouTube (`1920×1080`)
- `blender/` — кроссплатформенные headless Python-скрипты Blender 5.3 (NVENC / VideoToolbox / CPU)
- `scripts/` — CLI-инструменты монтажа v3:
  - `transcribe.py` — пословная расшифровка (MLX / CUDA `faster-whisper`) + **Silero VAD** + опциональный WhisperX/диар. + `captions.remotion.json`
  - `enhance_voice.py` — AI-чистка голоса (DeepFilterNet 3 / Resemble Enhance / FFmpeg) + 2-проходный EBU R128
  - `silence_tightener.py` — сжатие пауз + удаление изолированных слов-паразитов (`--remove-fillers`)
  - `make_subtitles.py` — пересборка `.ass` + `.srt` по таймлайну EDL
  - `assemble.py` — quality-based GPU сборка (H.264/HEVC/AV1), глобальный 2-pass мастеринг, авто-главы YouTube и `--export-otio`
  - `export_otio.py` — экспорт EDL в стандартный таймлайн **OpenTimelineIO (`.otio`)** для DaVinci Resolve 18.5+ / Premiere 25.6+
  - `find_hooks.py` — автопоиск виральных 30–60с хуков (LLM или оффлайн RU/IT скорер)
  - `clip_shorts.py` — нарезка 9:16 Shorts через Remotion (`ShortVertical916`) или FFmpeg (split-screen, авто-лицо, кинетические субтитры, `-14 LUFS`)
  - `gen_ambient_bed.py` / `gen_sfx_pack.py` — генератор роялти-фри эмбиента (Dm9 прогрессия) и локальных SFX (`ding/whoosh/whip/pop`)
  - `edl_tools.py` — визуальный QA контакт-лист кадров
- `PIPELINE.md` — подробная шпаргалка по шагам запуска v3 на новом выпуске
