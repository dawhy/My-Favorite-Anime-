#!/usr/bin/env bash
# Color-grade a video with FFmpeg.
#   bash video-kit/grade.sh moody in.mp4 out.mp4
#   bash video-kit/grade.sh warm  in.mp4 out.mp4
# moody: highlights -35, blacks +12, saturation -15, soft vignette.
# warm:  gentle lift, warmer whites, a little more saturation.
set -euo pipefail
look=${1:?moody or warm}; in=${2:?input video}; out=${3:?output video}

case "$look" in
  moody) vf="curves=all='0/0.047 0.5/0.48 1/0.65',eq=saturation=0.85,vignette=angle=PI/5" ;;
  warm)  vf="curves=all='0/0.02 0.5/0.53 1/0.97',colorbalance=rs=0.04:rm=0.05:rh=0.04:bs=-0.04:bm=-0.05:bh=-0.04,eq=saturation=1.1" ;;
  *) echo "look must be moody or warm" >&2; exit 1 ;;
esac

ffmpeg -hide_banner -loglevel error -y -i "$in" -vf "$vf" -c:v libx264 -crf 18 -preset medium -c:a copy "$out"
echo "wrote $out"
