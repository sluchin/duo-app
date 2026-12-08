#!/usr/bin/env bash
# DUO 3.0 の音声 (ogg) を, モノラルの 48kbps (Vorbis) に変換して, アプリに同梱するディレクトリ (data/audio/<セクション>) へ置く.
# 元の音声 (160kbps のステレオ) は, 人の声には大きすぎ, Git LFS の転送量を増やすため.
# 使い方: bash scripts/import-audio.sh [音声のディレクトリ] [ビットレート (既定 48k)]  (ffmpeg が要る. 既定のディレクトリは ./duo)
set -euo pipefail
cd "$(dirname "$0")/.."
src="${1:-duo}"
bitrate="${2:-48k}"
if ! ls "$src"/*.ogg >/dev/null 2>&1; then
  echo "音声 (ogg) が見つからない: $src" >&2
  exit 1
fi
for f in "$src"/*.ogg; do
  name="$(basename "$f")"
  section="${name%% - *}"
  mkdir -p "data/audio/$section"
  ffmpeg -y -loglevel error -i "$f" -vn -ac 1 -c:a libvorbis -b:a "$bitrate" "data/audio/$section/$name"
done
echo "$(ls data/audio/*/*.ogg | wc -l) 個の音声を data/audio に置いた ($bitrate)"
