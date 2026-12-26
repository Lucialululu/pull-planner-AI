#!/bin/sh
# Films the app and builds out/pull-planner.mp4 and out/pull-planner.webp.
# Needs Google Chrome, Node 23.6+, uv, node_modules and the data in data/. It works on a copy of it and does not ask Claude.
set -e
cd "$(dirname "$0")"
mkdir -p out
py() { uv run --no-project --with imageio-ffmpeg --with numpy python "$@"; }
FF=$(py -c "import imageio_ffmpeg as i; print(i.get_ffmpeg_exe())")
node capture.mjs
py audio.py cues.json out/soundtrack.wav
"$FF" -y -loglevel error -framerate 60 -pattern_type glob -i 'frames/*.jpg' -i out/soundtrack.wav \
  -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -af "volume=-2dB" \
  -c:v libx264 -preset slow -crf 23 -maxrate 16M -bufsize 32M -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -c:a aac -b:a 256k -movflags +faststart -shortest out/pull-planner.mp4
"$FF" -y -loglevel error -i out/pull-planner.mp4 -an -vf "fps=12,scale=720:-1:flags=lanczos" \
  -c:v libwebp_anim -quality 62 -compression_level 5 -loop 0 out/pull-planner.webp
"$FF" -y -loglevel error -ss 40 -i out/pull-planner.mp4 -frames:v 1 -q:v 2 out/poster.jpg
ls -la out
