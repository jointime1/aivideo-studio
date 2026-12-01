# IT Хозяева — AI Video Pro Studio Pipeline (v2)

Постоянный локальный продакшен-пайплайн для монтажа **длинных записей встреч сообщества «IT Хозяева»**, **гайдов по ИИ** и **нарезки Reels/Shorts** на базе **Blender 5.3 (headless PBR)** + **Remotion 4 / Three.js** + **mlx-whisper (Apple Silicon GPU)** + **FFmpeg (VideoToolbox)**.

## Брендинг и аналитика

- **Палитра**: Obsidian `#0B0C10`, Swiss White `#F7F7F5`, Signal Orange `#E64002`, шрифты `Inter` + `JetBrains Mono`.
- **Точки входа (в кадре)**: `t.me/strdub` и `ithozyaeva.ru`.
- **Трекинг трафика**:
  - Сайт: UTM-метки (`?utm_source=youtube&utm_medium=video&utm_campaign=<slug>&utm_content=description|pinned_comment`).
  - Telegram: отдельная пригласительная ссылка в настройках канала `@strdub` → «Пригласительные ссылки» под каждый выпуск.

## Что умеет v2-пайплайн

1. **Blender 5.3 PBR 3D-бэкграунды** (`blender/render_3d_assets.py`, `blender/render_corridor_3d.py`) — киношные PBR-лупы с отражениями и AgX-цветокором вместо примитивных шейпов.
2. **Велком-слово в 3D-рамке** (`WelcomeFramed3D`) — автообрезка чёрных полос, центрирование лица, тёплый скинтон + виньетка, **кинетические пословные субтитры**, таймированные плашки `IT Хозяева` и `t.me/strdub · ithozyaeva.ru`, плюс роялти-фри тёмно-техно эмбиент с авто-дакингом (`scripts/gen_ambient_bed.py`).
3. **Умная хирургия длинных записей** (`scripts/transcribe.py`, `scripts/silence_tightener.py`, `scripts/assemble.py`):
   - Пословная расшифровка 1-часового видео на Metal GPU (`mlx-whisper`).
   - Автоудаление пустых пауз (`silence_tightener.py`, паузы `> 0.9s` сжимаются до живых `0.4s`).
   - Вырезка болтовни до старта и технических сбоев по транскрипту.
   - Умные пресеты кропа (`slides_windowed_pip` — убирает браузер/закладки и ставит вебку спикера в PiP; `slides_full` — убирает ультраширокие чёрные поля `3440×1440 → 1920×1080`).
   - **Живые L-cut callout-плашки поверх речи** (`KineticCalloutOverlay` в ProRes 4444 alpha + `ding` SFX) — удерживают внимание зрителя на длинных слайдах.
   - **Параллельная сборка в 3 потока на Apple Silicon `h264_videotoolbox`** + мастеринг звука `-16 LUFS` + синхронизированные `.srt` субтитры + готовые таймкоды YouTube.
4. **Нарезка вертикальных Reels/Shorts 9:16** (`scripts/clip_shorts.py`) для перелива трафика из Shorts/Reels в `t.me/strdub` и `ithozyaeva.ru`.

## Быстрый запуск на новом видео

```bash
PY=pipeline-py/.venv/bin/python

# 1. Расшифровка + карта тишины + контакт-лист кадров
$PY scripts/transcribe.py "new_meeting.mp4" --work-dir work --language ru
$PY scripts/edl_tools.py qa "new_meeting.mp4" work/source_qa.jpg

# 2. (Опционально) Сжать длинные паузы в EDL
$PY scripts/silence_tightener.py work/edl_raw.json work/silences.json work/edl_tight.json

# 3. Субтитры по смонтированному таймлайну + параллельная сборка VideoToolbox
$PY scripts/make_subtitles.py work/edl_tight.json work/transcript.json output/final.ass
$PY scripts/assemble.py work/edl_tight.json

# 4. Нарезать вертикальный 9:16 Shorts из лучшего фрагмента
$PY scripts/clip_shorts.py "new_meeting.mp4" --start 3046 --end 3100 --out output/short_01.mp4
```
