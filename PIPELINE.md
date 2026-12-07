# IT Хозяева — AI Video Pro Studio Pipeline (v3)

Локальный продакшен-пайплайн для монтажа **длинных записей встреч сообщества «IT Хозяева»**, **гайдов по ИИ** и **нарезки Reels/Shorts** на базе **Blender 5.3** + **Remotion 4 / Three.js** + **Whisper (MLX / CUDA) + Silero VAD + WhisperX** + **AI Voice Mastering** + **FFmpeg (H.264 / HEVC / AV1)** + **OpenTimelineIO (`.otio`)**.

## Брендинг и аналитика

- **Палитра**: Obsidian `#0B0C10`, Swiss White `#F7F7F5`, Signal Orange `#E64002`, шрифты `Inter` + `JetBrains Mono`.
- **Точки входа (в кадре)**: `t.me/strdub` и `ithozyaeva.ru`.
- **Трекинг трафика**:
  - Сайт: UTM-метки (`?utm_source=youtube&utm_medium=video&utm_campaign=<slug>&utm_content=description|pinned_comment`).
  - Telegram: отдельная пригласительная ссылка в настройках канала `@strdub` → «Пригласительные ссылки» под каждый выпуск.

## Что нового в v3-пайплайне

1. **Нейронный Silero VAD + авто-CUDA + WhisperX + опциональный Sber GigaAM** (`scripts/transcribe.py`):
   - На Windows/Linux автоматически находит NVIDIA CUDA (`float16` + `BatchedInferencePipeline`), на Apple Silicon — `mlx-whisper`.
   - Для максимальной точности на сложной русской речи доступен опциональный бэкенд **Sber GigaAM** (`--backend gigaam --model v2_rnnt`; установка: `pip install git+https://github.com/salute-developers/GigaAM.git`).
   - Детектор тишины по умолчанию использует нейронный **Silero VAD** (не путает щелчки клавиатуры и шум с речью).
   - Флаги `--align` и `--diarize` включают forced alignment и разметку спикеров (`WhisperX` + `pyannote`).
   - Сразу сохраняет `work/captions.remotion.json` в формате `@remotion/captions`.
2. **Студийная AI-чистка речи и глобальный 2-pass мастеринг** (`scripts/enhance_voice.py`, `scripts/assemble.py`):
   - `loudnorm` больше не плавает между нарезанными кусками — 2-проходный EBU R128 (`-16 LUFS` для YouTube, `-14 LUFS` для Shorts) прогоняется целиком на финальной дорожке.
   - Флаг `--enhance-voice auto|deepfilternet|resemble|ffmpeg` чистит шум/эхо комнат Zoom/Meet.
3. **Умная хирургия пауз и филлеров** (`scripts/silence_tightener.py`):
   - Сжимает паузы `> 0.95s` до живых `0.44s` и с `--remove-fillers` аккуратно вырезает изолированные «эээ / ммм / ааа».
4. **Чёткое кодирование YouTube + мост в DaVinci Resolve (`.otio`)** (`scripts/assemble.py`, `scripts/export_otio.py`):
   - Quality-based VBR (`--codec hevc --quality 18` или `av1`/`h264`) для максимально чёткого текста и кода на слайдах.
   - Автоматически пишет `output/<name>_chapters.txt` с точными таймкодами глав YouTube.
   - Флаг `--export-otio output/episode.otio` создаёт редактируемый проект **OpenTimelineIO** для **DaVinci Resolve 18.5+** / **Premiere 25.6+** (дорожки V1, V2 оверлеи, A1 речь, A2 SFX и маркеры глав).
5. **100% оффлайн Remotion-студия + про-Shorts 9:16** (`studio/`, `scripts/find_hooks.py`, `scripts/clip_shorts.py`):
   - Все SFX (`ding`, `whoosh`, `whip`, `pop`) локально в `studio/public/sfx/`.
   - `KeyMetricCard3D` рендерит настоящий `hero_monolith.glb` из Blender.
   - `find_hooks.py` находит топ-5 виральных фрагментов 30–60с (через LLM или оффлайн RU/IT скорер).
   - `clip_shorts.py` рендерит вертикальные 9:16 ролики через **Remotion (`ShortVertical916`)** или **FFmpeg** со split-screen (`--layout split --auto-face`), кинетическими русскими субтитрами и 2-pass `-14 LUFS`.

## Быстрый запуск v3 на новом видео

```powershell
# Windows (на macOS/Linux: PY=pipeline-py/.venv/bin/python)
$PY = "pipeline-py\.venv\Scripts\python.exe"

# 1. Расшифровка (auto CUDA/MLX + Silero VAD + captions.remotion.json) + QA контакт-лист
& $PY scripts/transcribe.py "input/new_meeting.mp4" --work-dir work --language ru
& $PY scripts/edl_tools.py qa "input/new_meeting.mp4" work/source_qa.jpg

# 2. Сжать длинные паузы и убрать изолированные "эээ/ммм" в EDL
& $PY scripts/silence_tightener.py work/edl_raw.json work/silences.json work/edl_tight.json `
  --transcript work/transcript.json --remove-fillers

# 3. Субтитры + сборка (HEVC quality-based + AI-чистка голоса + экспорт .otio для DaVinci Resolve)
& $PY scripts/make_subtitles.py work/edl_tight.json work/transcript.json output/final.ass
& $PY scripts/assemble.py work/edl_tight.json --codec hevc --quality 18 `
  --enhance-voice auto --export-otio output/episode.otio

# 4. Найти топ-5 виральных моментов для Shorts/Reels
& $PY scripts/find_hooks.py work/transcript.json --top 5 --out work/short_candidates.json

# 5. Нарезать 9:16 Shorts с кинетическими субтитрами:
#    Вариант А: быстрый FFmpeg split-screen с авто-лицом и субтитрами
& $PY scripts/clip_shorts.py "input/new_meeting.mp4" --start 3046 --end 3100 `
  --layout split --auto-face --transcript work/transcript.json `
  --enhance-voice auto --out output/short_01.mp4

#    Вариант Б: киношный Remotion ShortVertical916 (хук-баннер + @remotion/transitions аутро)
& $PY scripts/clip_shorts.py "input/new_meeting.mp4" --engine remotion --start 3046 --end 3100 `
  --hook-title "Почему AI-агент стоит в 23× дешевле" --transcript work/transcript.json `
  --out output/short_01_remotion.mp4

#    Вариант В (v4 Мультик): полноэкранная 2D-анимация с выбором стиля, музыки и сайдчейн авто-дакингом
#    Стили (--style): swiss_dark | paper_editorial | neon_cyber | warm_comic
#    Музыка (--music): dark_tech | playful_groove | tension_pulse | lofi_chill
& $PY scripts/prepare_cartoon_reel.py "input/new_meeting.mp4" --transcript work/transcript.json `
  --start 3046 --end 3100 --slug reel_new --hook-title "Почему AI экономит 23×" `
  --style paper_editorial --music playful_groove --render
```

## Звуковая библиотека v4 (кастомные и реальные SFX + музыка)

- **18 фоли/UI-эффектов Remotion** лежат в `studio/public/sfx/` (`ding`, `pop`, `pop_high`, `bubble_msg`, `whoosh`, `whoosh_fast`, `whoosh_deep`, `whip`, `stamp_thud`, `slash_strike`, `cash_register`, `coin_drop`, `alarm_buzz`, `boom_impact`, `riser_tension`, `clock_tick`, `glitch_cut`, `type_click`).
- **110 реальных студийных SFX** (Freesound + Kenney `.ogg`, CC0/CC-BY, с `manifest.json`, `TOP-PICKS.md` и скриптом `scripts/sound_pass.py`) лежат в `.agents/skills/sound-effects/` — их можно миксовать напрямую поверх видео через `sound_pass.py` или копировать в `studio/public/sfx/` с нужным именем.
- **4 музыкальных настроения** лежат в `studio/public/music/` (`dark_tech`, `playful_groove`, `tension_pulse`, `lofi_chill`).
- Чтобы подменить любой звук в Remotion на свой (например, из `.agents/skills/sound-effects/`, ElevenLabs SFX или Epidemic Sound), достаточно положить свой `.wav` с тем же именем в `studio/public/sfx/` — `SoundKit.tsx` подхватит его автоматически без правки кода.
- Перегенерация базовой синтезированной библиотеки одной командой: `$PY scripts/gen_sound_library.py`.

## Библиотека AI-скиллов (`.agents/skills/`, 21 скилл)

- **Моушн и композитинг**: `openmotion-director`, `openmotion-recreate`, `explainer-engaging`, `explainer-high-energy`, `object-separation`, `remotion-*`, `threejs-*`, `blender-*`, `ffmpeg`.
- **Звук**: `sound-effects` (110 реальных SFX + `sound_pass.py`).
- **AI фото/видео и бренд**: `ai-visual-production` (5-агентная система: референсы → фото/ракурсы → видео-движение → QA-выпуск → контрольные примеры), `html-brandbook`.
- **Тексты и предрелизный QA**: `humanizer-ru` (де-AI редактура на русском + стилометрия), `vyveri` (проверка фактов и артефактов перед публикацией).
