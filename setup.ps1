# Windows PowerShell bootstrap script for IT Хозяева AI Video Pro Studio
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "==> Setting up IT Хозяева AI Video Pro Studio in: $Root"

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

Write-Host "==> Generating royalty-free ambient synth bed..."
New-Item -ItemType Directory -Force -Path "$Root\work", "$Root\output", "$Root\input" | Out-Null
& "$Root\pipeline-py\.venv\Scripts\python.exe" "$Root\scripts\gen_ambient_bed.py" --duration 45 --out "$Root\studio\public\ambient_bed.wav"

Write-Host "`nSetup complete! Preview Studio: cd studio; npm run dev"
