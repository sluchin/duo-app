# 英語だけの音声 (復習用. 1 つのセクションが 1 ファイル) を音声認識して、例文ごとの音声 (data/english/<番号>.ogg) に切り分ける.
# 使い方: python3 scripts/split-english.py <復習用の音声のディレクトリ> [キャッシュのディレクトリ]
#   (faster-whisper と ffmpeg が要る. 全部で 15 分ほどかかる)
#   pip install faster-whisper
# 音声認識の結果 (単語と時刻) は、キャッシュのディレクトリ (既定は .cache/asr) に、音声ごとに保存する. あれば、飛ばす.
import difflib
import glob
import json
import os
import re
import subprocess
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SENTENCES = os.path.join(ROOT, "data", "sentences.txt")
OUTPUT = os.path.join(ROOT, "data", "english")
SOURCE = sys.argv[1] if len(sys.argv) > 1 else "duo_fukusyu"
CACHE = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, ".cache", "asr")
BITRATE = "48k"
# 文の前後に足す余白 (秒). 隣の文との真ん中までに、切り詰める.
PAD_BEFORE = 0.2
PAD_AFTER = 0.4
# 英文と認識した単語の列が、この割合以上、合っていれば、同じ文とみなす.
MIN_RATIO = 0.8
TOTAL = 560
# 音声認識で合わせられなかった例文の、手で調べた範囲 ({番号: (ファイル名, 始まり, 終わり)} 秒).
# 156 は、例文が "5:00 PM on June 10" で、音声が "5 p.m. on June 10th". 517 は、例文に、読まない注 ("((IN A LETTER))") がある.
OVERRIDES = {
    156: ("14 - Section14.ogg", 1.96, 8.9),
    517: ("42 - Section42.ogg", 62.98, 67.0),
}


def words_of(text):
    """英文を、小文字の英数字の単語の列にする (`don't` は 1 語)."""
    return re.findall(r"[a-z0-9]+(?:'[a-z]+)?", text.lower().replace("’", "'"))


def read_sentences():
    """data/sentences.txt から、{番号: 英文} を読む."""
    result = {}
    with open(SENTENCES, encoding="utf-8-sig") as f:
        for line in f:
            if not line.strip():
                continue
            english = line.split("\t")[0].strip().strip('"').replace('""', '"')
            match = re.match(r"^[. ]*(\d+)\.?(.*)$", english)
            result[int(match.group(1))] = match.group(2).strip()
    return result


def section_files():
    """復習用の音声を、セクションの順に返す."""
    return sorted(glob.glob(os.path.join(SOURCE, "*.ogg")))


def transcribe_all():
    """音声を認識して、キャッシュに保存する."""
    import numpy as np
    from faster_whisper import WhisperModel

    os.makedirs(CACHE, exist_ok=True)
    model = None
    files = section_files()
    for i, path in enumerate(files):
        out = os.path.join(CACHE, os.path.basename(path)[:-4] + ".json")
        if os.path.exists(out):
            continue
        if model is None:
            model = WhisperModel("small", device="cpu", compute_type="int8", cpu_threads=os.cpu_count())
        raw = subprocess.run(
            ["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", "16000", "-"],
            capture_output=True, check=True,
        ).stdout
        segments, _ = model.transcribe(
            np.frombuffer(raw, dtype=np.float32), language="en",
            word_timestamps=True, condition_on_previous_text=False,
        )
        words = [{"w": w.word, "s": round(w.start, 2), "e": round(w.end, 2)} for s in segments for w in (s.words or [])]
        with open(out + ".tmp", "w", encoding="utf-8") as f:
            json.dump(words, f, ensure_ascii=False)
        os.rename(out + ".tmp", out)
        print(f"{i + 1}/{len(files)} {os.path.basename(path)}", flush=True)


def find_sentence(heard, target, from_index):
    """認識した単語の列 `heard` から、`target` に合う、最初の連続した範囲を探す.

    合った割合が `MIN_RATIO` 以上の、最初の位置の近くで、最もよく合うものを選ぶ.

    Returns:
        (最初の単語の位置, 最後の単語の位置, 合った割合). 見つからなければ None.
    """
    n = len(target)

    def best_at(i):
        best = None
        for size in range(max(1, n - 2), n + 3):
            if i + size > len(heard):
                break
            ratio = difflib.SequenceMatcher(None, heard[i:i + size], target, autojunk=False).ratio()
            if best is None or ratio > best[2]:
                best = (i, i + size - 1, ratio)
        return best

    for i in range(from_index, len(heard)):
        first = best_at(i)
        if first is not None and first[2] >= MIN_RATIO:
            nearby = [best_at(k) for k in range(i, min(i + 4, len(heard)))]
            return max((b for b in nearby if b is not None), key=lambda b: b[2])
    return None


def align(sentences):
    """キャッシュから、例文ごとの (音声ファイル, 始まり, 終わり) を求める.

    例文は、番号の順に、セクションの順に並んでいる. 1 つのセクションの中で、続けて探す.
    合わない例文があっても、次の例文が同じセクションにあれば、飛ばして続ける.

    Returns:
        ({番号: (ファイル, 始まり, 終わり)}, 見つからなかった番号の一覧)
    """
    found, failed = {}, []
    no = 1
    for path in section_files():
        if no > TOTAL:
            break
        with open(os.path.join(CACHE, os.path.basename(path)[:-4] + ".json"), encoding="utf-8") as f:
            words = json.load(f)
        heard, index = [], []
        for k, w in enumerate(words):
            for token in words_of(w["w"]):
                heard.append(token)
                index.append(k)
        cursor, spans = 0, []
        while no <= TOTAL:
            hit = None
            # 次の 3 つまでの例文から、このセクションにある最初のものを探す.
            for ahead in range(3):
                if no + ahead > TOTAL:
                    break
                hit = find_sentence(heard, words_of(sentences[no + ahead]), cursor)
                if hit is not None:
                    failed.extend(range(no, no + ahead))
                    no += ahead
                    break
            if hit is None:
                break
            first, last, _ = hit
            spans.append((no, words[index[first]]["s"], words[index[last]]["e"]))
            cursor = last + 1
            no += 1
        # 隣の文との真ん中までに切り詰めて、余白を足す.
        for k, (n, begin, finish) in enumerate(spans):
            before = (spans[k - 1][2] + begin) / 2 if k > 0 else 0.0
            after = (finish + spans[k + 1][1]) / 2 if k + 1 < len(spans) else finish + PAD_AFTER
            found[n] = (path, max(before, begin - PAD_BEFORE), min(after, finish + PAD_AFTER))
    failed.extend(range(no, TOTAL + 1))
    for no, (name, begin, finish) in OVERRIDES.items():
        found[no] = (os.path.join(SOURCE, name), begin, finish)
    return found, [no for no in failed if no not in OVERRIDES]


def cut(found):
    """切り分けて、data/english/<セクション>/<番号>.ogg に書く (モノラル)."""
    for no, (path, begin, finish) in sorted(found.items()):
        # 復習用の音声のファイル名 (`14 - Section14.ogg`) の先頭が、セクション.
        section = os.path.basename(path).split(" - ")[0]
        os.makedirs(os.path.join(OUTPUT, section), exist_ok=True)
        length = finish - begin
        # ogg から直接、切り出して符号化すると、サイズが 3 倍ほどになるので、いったん wav (パイプ) にする.
        decoded = subprocess.run(
            ["ffmpeg", "-v", "error", "-ss", f"{begin:.3f}", "-t", f"{length:.3f}", "-i", path,
             "-vn", "-ac", "1", "-af", f"afade=t=out:st={max(0.0, length - 0.05):.3f}:d=0.05", "-f", "wav", "-"],
            capture_output=True, check=True,
        ).stdout
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-i", "-", "-c:a", "libvorbis", "-b:a", BITRATE,
             os.path.join(OUTPUT, section, f"{no:03d}.ogg")],
            input=decoded, check=True,
        )


if __name__ == "__main__":
    transcribe_all()
    result, missing = align(read_sentences())
    cut(result)
    print(f"{len(result)} 文を {OUTPUT} に書いた. 見つからない文: {missing}")
