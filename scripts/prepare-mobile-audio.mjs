// Android と iOS 向けのビルドの前に, 音声 (ogg) を m4a (AAC) に変換して, フロントエンドの資源 (public/audio と public/english) に置く.
// iOS の WebView は ogg を再生できず, Android と iOS は, 同梱した資源を Rust から読めないため.
// 使い方: node scripts/prepare-mobile-audio.mjs [ビットレート (既定 48k)]  (ffmpeg が要る)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

const SOURCE = "data/audio";
const OUTPUT = "public/audio";
// 例文ごとの、英語だけの音声 (`001.ogg`).
const ENGLISH_SOURCE = "data/english";
const ENGLISH_OUTPUT = "public/english";
const bitrate = process.argv[2] ?? "48k";

/** `01 - 001-002.ogg` から, セクションと範囲を取り出す. セクションは, 置いてあるディレクトリの名前 (`09/` なら 9). 形が違えば null. */
function parseName(name, dir) {
  const match = /^(\d+) - (\d+)(?:-(\d+))?\.ogg$/.exec(name);
  if (match === null) return null;
  const start = Number(match[2]);
  const section = Number(basename(dir));
  return { section: Number.isNaN(section) ? Number(match[1]) : section, start, end: Number(match[3] ?? match[2]) };
}

/** ディレクトリと, その下 (セクションごと) の, ファイルの名前と場所を集める. */
function filesIn(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? filesIn(join(dir, entry.name))
      : [{ name: entry.name, path: join(dir, entry.name) }],
  );
}

rmSync(OUTPUT, { recursive: true, force: true });
mkdirSync(OUTPUT, { recursive: true });

const tracks = [];
for (const { name, path } of filesIn(SOURCE).sort((a, b) => a.name.localeCompare(b.name))) {
  const range = parseName(name, dirname(path));
  if (range === null) continue;
  const file = `${String(range.section).padStart(2, "0")}-${range.start}-${range.end}.m4a`;
  execFileSync(
    "ffmpeg",
    ["-y", "-loglevel", "error", "-i", path, "-vn", "-ac", "1", "-c:a", "aac", "-b:a", bitrate, join(OUTPUT, file)],
    { stdio: "inherit" },
  );
  tracks.push({ ...range, path: `/audio/${file}` });
}
if (tracks.length === 0) {
  console.error(`音声 (ogg) が見つからない: ${SOURCE}`);
  process.exit(1);
}
tracks.sort((a, b) => a.start - b.start);
writeFileSync(join(OUTPUT, "tracks.json"), JSON.stringify(tracks));
console.log(`${tracks.length} 個の音声を ${OUTPUT} に置いた (${bitrate})`);

// 例文ごとの、英語だけの音声 (`001.ogg`) を, 同じように変換する. 無ければ, 飛ばす.
rmSync(ENGLISH_OUTPUT, { recursive: true, force: true });
const clips = [];
if (existsSync(ENGLISH_SOURCE)) {
  mkdirSync(ENGLISH_OUTPUT, { recursive: true });
  for (const { name, path } of filesIn(ENGLISH_SOURCE).sort((a, b) => a.name.localeCompare(b.name))) {
    const match = /^(\d+)\.ogg$/.exec(name);
    if (match === null) continue;
    const file = `${match[1]}.m4a`;
    execFileSync(
      "ffmpeg",
      ["-y", "-loglevel", "error", "-i", path, "-vn", "-ac", "1", "-c:a", "aac", "-b:a", bitrate, join(ENGLISH_OUTPUT, file)],
      { stdio: "inherit" },
    );
    clips.push({ no: Number(match[1]), path: `/english/${file}` });
  }
  clips.sort((a, b) => a.no - b.no);
  writeFileSync(join(ENGLISH_OUTPUT, "clips.json"), JSON.stringify(clips));
}
console.log(`${clips.length} 個の、英語だけの音声を ${ENGLISH_OUTPUT} に置いた`);
