# Windows PowerShell bootstrap script for IT Хозяева AI Video Pro Studio v3
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "==> Setting up IT Хозяева AI Video Pro Studio v3 in: $Root"

foreach ($bin in @("ffmpeg", "ffprobe", "node", "npm", "uv")) {
    if (-not (Get-Command $bin -ErrorAction SilentlyContinue)) {
        Write-Error "Missing '$bin'. Install via winget: winget install Gyan.FFmpeg OpenJS.NodeJS.LTS astral-sh.uv"
        exit 1
    }
}

Write-Host "==> Setting up Python 3.12 venv..."
Set-Location "$Root\pipeline-py"
uv venv --python 3.12 .venv
uv pip install --python .venv\Scripts\python.exe faster-whisper pillow numpy scipy

Write-Host "==> Installing Remotion + Three.js studio dependencies..."
Set-Location "$Root\studio"
npm install --legacy-peer-deps

Write-Host "==> Generating v4 Sound Design Library (4 music moods + 18 studio SFX)..."
New-Item -ItemType Directory -Force -Path "$Root\work", "$Root\output", "$Root\input", "$Root\studio\public\sfx", "$Root\studio\public\music" | Out-Null
& "$Root\pipeline-py\.venv\Scripts\python.exe" "$Root\scripts\gen_sound_library.py" --public-dir "$Root\studio\public"

Write-Host "`nSetup complete!"
Write-Host "Optional AI extras (run inside pipeline-py/):"
Write-Host "  uv pip install --python .venv\Scripts\python.exe deepfilternet         # Studio AI voice denoise"
Write-Host "  uv pip install --python .venv\Scripts\python.exe mediapipe opencv-python-headless  # Auto face-tracking Shorts"
Write-Host "  uv pip install --python .venv\Scripts\python.exe whisperx              # Forced alignment + speaker diarization"
Write-Host "Preview Studio: cd studio; npm run dev"
