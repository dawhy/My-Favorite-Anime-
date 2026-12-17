#!/usr/bin/env bash
# Installs the video-editing toolkit: FFmpeg, yt-dlp, Whisper, rembg, HyperFrames.
# Safe to run again. Run from the repository root:  bash video-kit/setup.sh
set -euo pipefail

if ! command -v ffmpeg >/dev/null; then
  if command -v apt-get >/dev/null; then (apt-get update -qq && apt-get install -y -qq ffmpeg) || sudo apt-get install -y ffmpeg
  elif command -v brew >/dev/null; then brew install ffmpeg
  else echo "Install FFmpeg yourself: https://ffmpeg.org/download.html" >&2; fi
fi

python3 -m pip install -q --upgrade yt-dlp "rembg[cpu,cli]" openai-whisper

# HyperFrames skills live in .claude/skills (committed). This refreshes them.
npx -y skills add heygen-com/hyperframes --agent claude-code -y >/dev/null || echo "HyperFrames skills: refresh skipped" >&2

echo "ffmpeg:  $(ffmpeg -version | head -1 | cut -d' ' -f3)"
echo "yt-dlp:  $(yt-dlp --version)"
echo "whisper: $(python3 -c 'import whisper,importlib.metadata as m;print(m.version("openai-whisper"))' 2>/dev/null || echo missing)"
echo "rembg:   $(python3 -c 'import importlib.metadata as m;print(m.version("rembg"))' 2>/dev/null || echo missing)"
echo "hyperframes: $(npx -y hyperframes --version 2>/dev/null || echo missing)"
