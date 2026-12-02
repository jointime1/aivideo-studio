#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
echo "==> Setting up IT Хозяева AI Video Pro Studio v3 in: $ROOT"

# 1. Check required CLI tools
for bin in ffmpeg ffprobe node npm uv; do
  if ! command -v "$bin" >/dev/null 2>&1; then
    echo "[ERROR] Missing '$bin'. Install it first (macOS: brew install ffmpeg node uv)."
    exit 1
  fi
done

if ! command -v blender >/dev/null 2>&1; then
  echo "[WARN] Blender not found (optional unless regenerating 3D PBR loops). macOS: brew install --cask blender"
fi

# 2. Set up Python 3.12 venv via uv
echo "==> Installing Python pipeline dependencies..."
cd "$ROOT/pipeline-py"
uv venv --python 3.12 .venv
if [[ "$(uname -s)" == "Darwin" && "$(uname -m)" == "arm64" ]]; then
  uv pip install --python .venv/bin/python mlx-whisper faster-whisper pillow numpy scipy
else
  uv pip install --python .venv/bin/python faster-whisper pillow numpy scipy
fi

# 3. Install Remotion + Three.js studio dependencies
echo "==> Installing Remotion + Three.js studio dependencies..."
cd "$ROOT/studio"
npm install --legacy-peer-deps

# 4. Generate v4 Sound Design Library (4 music moods + 18 studio SFX)
echo "==> Generating v4 Sound Design Library (4 music moods + 18 studio SFX)..."
mkdir -p "$ROOT/work" "$ROOT/output" "$ROOT/input" "$ROOT/studio/public/sfx" "$ROOT/studio/public/music"
"$ROOT/pipeline-py/.venv/bin/python" "$ROOT/scripts/gen_sound_library.py" \
  --public-dir "$ROOT/studio/public"

echo ""
echo "Setup complete! Drop your video in $ROOT/input/ and start editing."
echo "Optional AI extras:"
echo "  uv pip install --python pipeline-py/.venv/bin/python deepfilternet                   # Studio AI voice denoise"
echo "  uv pip install --python pipeline-py/.venv/bin/python mediapipe opencv-python-headless # Auto face-tracking Shorts"
echo "  uv pip install --python pipeline-py/.venv/bin/python whisperx                        # Forced alignment + diarization"
echo "Preview Remotion Studio: cd studio && npm run dev"
