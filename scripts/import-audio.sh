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
# 各セクションの、最初の例文の番号 (45 個). 配布された音声の、ファイル名の先頭の数は、セクションではなく、トラックの番号.
starts=(1 10 22 36 46 63 76 92 101 114 126 137 146 156 166 177 186 198 212 224 241 256 273 282 294 304 314 329 342 354 366 383 393 404 419 433 449 457 466 477 492 507 518 531 548)
for f in "$src"/*.ogg; do
  name="$(basename "$f")"
  # 範囲の最初の例文が入るセクション.
  first=$((10#$(sed -E 's/^[0-9]+ - ([0-9]+).*/\1/' <<< "$name")))
  number=0
  for i in "${!starts[@]}"; do
    [ "$first" -ge "${starts[$i]}" ] && number=$((i + 1))
  done
  section="$(printf '%02d' "$number")"
  mkdir -p "data/audio/$section"
  ffmpeg -y -loglevel error -i "$f" -vn -ac 1 -c:a libvorbis -b:a "$bitrate" "data/audio/$section/$name"
done
echo "$(ls data/audio/*/*.ogg | wc -l) 個の音声を data/audio に置いた ($bitrate)"
